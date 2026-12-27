'use strict';
/**
 * Disposable scout ("batedor descartável").
 *
 * The Sensei never clicks a suspicious link on her own computer.
 * She spawns a disposable Sprite clone — no data, no keys — sends it to
 * inspect the link in isolation, reads its report, and destroys it.
 *
 * On a Sprite, SpriteScout drives the in-Sprite `sprite-env` CLI:
 *   sprite-env sprite create '{"name":"batedor-<rand>","labels":["scout"],"start":true}'
 *   sprite-env sprite exec <name> -- python3 -c <inspect-script> <url>
 *   sprite-env sprite destroy <name>
 * This only works because service grants (sprite.create / sprite.exec /
 * sprite.destroy) authorize the Sensei over Sprites labeled "scout".
 * Locally (no sprite-env binary) SimulatedScout produces the same report
 * shape without touching the network.
 *
 * Safety rules, in order:
 *  - The URL is validated before anything spawns: public http/https only,
 *    no credentials, no localhost/private/link-local/metadata addresses,
 *    standard ports only. Redirect hops and DNS answers are re-validated
 *    inside the scout before each curl.
 *  - Inspection is read-only: GET only, max 3 redirects, size/time caps,
 *    never submits a form, never downloads executables.
 *  - The scout is ALWAYS destroyed in a finally block — and only ever a
 *    name this process generated with the "batedor-" prefix.
 */
const { execFile } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { t, normalizeLang } = require('./i18n');

const SCOUT_NAME_RE = /^batedor-[a-z0-9][a-z0-9-]{2,40}$/;
const TOTAL_TIMEOUT_MS = 60000;
const MAX_BODY_BYTES = 262144;

/** Hard guard: we only ever destroy scouts we named ourselves. */
function assertScoutName(name) {
  if (!SCOUT_NAME_RE.test(String(name || ''))) {
    throw new Error(`Recusando destruir sprite fora do padrão batedor-*: ${name}`);
  }
  return name;
}

function isPrivateIpv4(ip) {
  const [a, b] = ip.split('.').map(Number);
  return (
    a === 0 || // "this network"
    a === 10 || // private
    a === 127 || // loopback
    (a === 169 && b === 254) || // link-local + cloud metadata 169.254.169.254
    (a === 172 && b >= 16 && b <= 31) || // private
    (a === 192 && b === 168) || // private
    (a === 100 && b >= 64 && b <= 127) || // CGNAT shared space
    (a === 192 && b === 0) || // IETF special / TEST-NET-1 (192.0.2.0/24)
    (a === 198 && (b === 18 || b === 19)) || // benchmarking
    (a === 198 && b === 51) || // TEST-NET-2
    (a === 203 && b === 0) || // TEST-NET-3
    a >= 224 // multicast + reserved + broadcast
  );
}

function isPrivateIp(ip) {
  const kind = net.isIP(ip);
  if (kind === 4) return isPrivateIpv4(ip);
  if (kind === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true; // loopback / unspecified
    if (/^fe[89ab]/.test(lower)) return true; // link-local fe80::/10
    if (/^f[cd]/.test(lower)) return true; // unique-local fc00::/7
    if (lower.startsWith('ff')) return true; // multicast
    const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIpv4(mapped[1]);
    const mappedHex = lower.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (mappedHex) {
      const hi = parseInt(mappedHex[1], 16);
      const lo = parseInt(mappedHex[2], 16);
      return isPrivateIpv4(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }
    return false;
  }
  return true; // not an IP at all -> treat as unsafe when an IP was expected
}

/**
 * Validate + normalize a suspicious URL before a scout is spawned.
 * Accepts bare domains ("banco-falso.xyz/login") from chat messages.
 * @returns {{ok:true, url:string} | {ok:false, reason:string}}
 */
function validateScoutUrl(raw, lang = 'pt') {
  let input = String(raw || '').trim();
  if (!input) return { ok: false, reason: t(lang, 'scout.noLink.reason') };
  if (!/^[a-z][a-z0-9+.-]*:/i.test(input)) input = `https://${input}`;
  let url;
  try {
    url = new URL(input);
  } catch {
    return { ok: false, reason: t(lang, 'scout.malformed.reason') };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, reason: t(lang, 'scout.protocol.reason', { protocol: url.protocol }) };
  }
  if (url.username || url.password) {
    return { ok: false, reason: t(lang, 'scout.credentials.reason') };
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!host) return { ok: false, reason: t(lang, 'scout.noHost.reason') };
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return { ok: false, reason: t(lang, 'scout.internal.reason') };
  }
  if (net.isIP(host) && isPrivateIp(host)) {
    return { ok: false, reason: t(lang, 'scout.privateIp.reason') };
  }
  if (url.port && url.port !== '80' && url.port !== '443') {
    return { ok: false, reason: t(lang, 'scout.port.reason', { port: url.port }) };
  }
  url.hash = '';
  return { ok: true, url: url.toString() };
}

/**
 * Read-only inspection script that runs INSIDE the scout Sprite.
 * For each hop (max 3 redirects) it re-validates the URL, resolves DNS and
 * refuses private answers, then fetches with curl (GET only, time/size
 * caps). Prints one JSON line. Never submits forms or saves files.
 */
const INSPECT_SCRIPT = String.raw`
import ipaddress, json, socket, subprocess, sys
from urllib.parse import urljoin, urlparse

def blocked(url):
    p = urlparse(url)
    if p.scheme not in ("http", "https"): return "blocked:protocol"
    if p.username or p.password: return "blocked:credentials"
    host = (p.hostname or "").lower().rstrip(".")
    if not host or host == "localhost" or host.endswith((".localhost", ".local", ".internal")):
        return "blocked:internal"
    if p.port and p.port not in (80, 443): return "blocked:port"
    try:
        infos = socket.getaddrinfo(host, p.port or (443 if p.scheme == "https" else 80), proto=socket.IPPROTO_TCP)
    except Exception as e:
        return "blocked:dns"
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if not ip.is_global:
            return "blocked:private-ip"
    return None

url = sys.argv[1]
redirects = []
result = {"status": None, "finalUrl": url, "redirects": redirects, "contentType": None, "body": "", "error": None}
for hop in range(4):
    reason = blocked(url)
    if reason:
        result["error"] = reason
        result["finalUrl"] = url
        break
    try:
        proc = subprocess.run(
            ["curl", "-sS", "-i", "--proto", "=http,https", "--proto-redir", "=http,https",
             "--connect-timeout", "5", "--max-time", "12", "--max-filesize", "262144",
             "-A", "SeizaSenseiScout/1.0 (read-only inspection)", url],
            capture_output=True, timeout=16)
        raw = proc.stdout or b""
        curl_err = proc.stderr.decode("utf-8", "replace").strip()
    except Exception as e:
        result["error"] = "blocked:fetch"
        break
    head, _, body = raw.partition(b"\r\n\r\n")
    if not _:
        head, _, body = raw.partition(b"\n\n")
    lines = head.decode("iso-8859-1", "replace").splitlines()
    status = None
    headers = {}
    if lines and lines[0].startswith("HTTP/"):
        try: status = int(lines[0].split()[1])
        except Exception: status = None
        for line in lines[1:]:
            if ":" in line:
                k, v = line.split(":", 1)
                headers[k.strip().lower()] = v.strip()
    result["status"] = status
    result["finalUrl"] = url
    result["contentType"] = headers.get("content-type")
    if status in (301, 302, 303, 307, 308) and headers.get("location"):
        if hop == 3:
            result["error"] = "blocked:redirects"
            break
        nxt = urljoin(url, headers["location"])
        redirects.append({"from": url, "to": nxt, "status": status})
        url = nxt
        continue
    result["body"] = body[:262144].decode("utf-8", "replace")
    if curl_err and status is None:
        result["error"] = curl_err[:300]
    break
print(json.dumps(result))
`;

const URGENCY_WORDS = [
  'urgente', 'agora mesmo', 'última chance', 'ultima chance', 'expira',
  'bloqueada', 'bloqueado', 'imediatamente', 'não perca', 'nao perca',
  'confirme seus dados', 'atualize seu cadastro', 'senha', 'pix',
  'urgent', 'act now', 'immediately', 'final notice', 'expires', 'blocked',
  'suspended', 'password', 'verify your account', 'confirm your identity',
];

/** Turn the scout's raw page capture into plain findings. */
function summarizeFindings(raw, originalUrl, lang = 'pt') {
  const body = String(raw.body || '');
  const titleMatch = body.match(/<title[^>]*>([^<]{1,200})<\/title>/i);
  const lower = body.toLowerCase();
  const findings = {
    status: raw.status ?? null,
    finalUrl: raw.finalUrl || originalUrl,
    redirected: Array.isArray(raw.redirects) && raw.redirects.length > 0,
    redirects: raw.redirects || [],
    contentType: raw.contentType || null,
    title: titleMatch ? titleMatch[1].trim().replace(/\s+/g, ' ') : null,
    hasForm: /<form[\s>]/i.test(body),
    hasPasswordField: /type\s*=\s*["']?password/i.test(body),
    urgencyWords: URGENCY_WORDS.filter((w) => lower.includes(w)),
    bytesInspected: Buffer.byteLength(body),
    error: raw.error ? (String(raw.error).startsWith('blocked:') ? t(lang, 'scout.' + String(raw.error).replace(':', '.')) : raw.error) : null,
    notes: [],
  };
  if (findings.redirected) findings.notes.push(t(lang, 'scout.note.redirected', { count: findings.redirects.length, finalUrl: findings.finalUrl }));
  if (findings.hasPasswordField) findings.notes.push(t(lang, 'scout.note.password'));
  else if (findings.hasForm) findings.notes.push(t(lang, 'scout.note.form'));
  if (findings.urgencyWords.length) findings.notes.push(t(lang, 'scout.note.pressure', { words: findings.urgencyWords.slice(0, 4).join(', ') }));
  if (findings.title) findings.notes.push(t(lang, 'scout.note.title', { title: findings.title }));
  if (findings.error) findings.notes.push(findings.error);
  if (!findings.notes.length) findings.notes.push(t(lang, 'scout.note.clean'));
  return findings;
}

function defaultRunner(bin, args, { timeout }) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { timeout, maxBuffer: 1024 * 1024, windowsHide: true }, (err, stdout, stderr) => {
      if (err) {
        err.stdout = stdout;
        err.stderr = stderr;
        reject(err);
      } else {
        resolve({ stdout, stderr });
      }
    });
  });
}


/**
 * sprite-env sprite exec streams JSON lines; the final {"type":"exec"}
 * line carries the command stdout, which itself is our inspect JSON.
 * Accept that shape and a bare inspect-JSON line (local/fake runners).
 */
function parseScoutExecOutput(stdout) {
  const lines = String(stdout).trim().split('\n').filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    let obj;
    try { obj = JSON.parse(lines[i]); } catch { continue; }
    if (obj && obj.type === 'exec' && typeof obj.stdout === 'string') {
      const inner = obj.stdout.trim().split('\n').filter(Boolean).pop();
      return JSON.parse(inner);
    }
    if (obj && ('status' in obj || 'finalUrl' in obj)) return obj;
  }
  throw new Error(t('en', 'scout.illegible'));
}

class SimulatedScout {
  constructor() { this.mode = 'simulated'; }

  async inspect(url, rawLang) {
    const lang = normalizeLang(rawLang);
    const steps = [
      { id: 'spawn', label: t(lang, 'scout.step.spawnSim.label'), detail: t(lang, 'scout.step.spawnSim.detail') },
      { id: 'visit', label: t(lang, 'scout.step.visitSim.label'), detail: url ? t(lang, 'scout.step.visitSim.detail', { url }) : t(lang, 'scout.step.visitSim.noLink') },
      { id: 'report', label: t(lang, 'scout.step.report.label'), detail: t(lang, 'scout.step.reportSim.detail') },
      { id: 'destroy', label: t(lang, 'scout.step.destroy.label'), detail: t(lang, 'scout.step.destroy.detail') },
    ];
    return { mode: this.mode, url: url || null, steps, destroyed: true, findings: null };
  }
}

class SpriteScout {
  constructor({ bin = 'sprite-env', runner = defaultRunner, totalTimeoutMs = TOTAL_TIMEOUT_MS } = {}) {
    this.mode = 'sprite';
    this.bin = bin;
    this.runner = runner;
    this.totalTimeoutMs = totalTimeoutMs;
  }

  async inspect(rawUrl, rawLang) {
    const lang = normalizeLang(rawLang);
    if (!rawUrl) {
      return {
        mode: this.mode, url: null, destroyed: false, findings: null,
        steps: [{ id: 'visit', label: t(lang, 'scout.step.noLink.label'), detail: t(lang, 'scout.step.noLink.detail') }],
      };
    }
    const check = validateScoutUrl(rawUrl, lang);
    if (!check.ok) {
      return {
        mode: this.mode, url: rawUrl, destroyed: false, blocked: true,
        findings: { error: check.reason, notes: [check.reason] },
        steps: [
          { id: 'visit', label: t(lang, 'scout.step.refused.label'), detail: check.reason },
          { id: 'destroy', label: t(lang, 'scout.step.noneCreated.label'), detail: t(lang, 'scout.step.noneCreated.detail') },
        ],
      };
    }

    const url = check.url;
    const name = assertScoutName(`batedor-${crypto.randomBytes(4).toString('hex')}`);
    const deadline = Date.now() + this.totalTimeoutMs;
    const remaining = (floor) => Math.max(floor, deadline - Date.now());
    const steps = [];
    let findings = null;
    let created = false;
    let destroyed = false;

    try {
      await this.runner(this.bin, ['sprite', 'create', JSON.stringify({ name, labels: ['scout'], start: true })], { timeout: remaining(15000) });
      created = true;
      steps.push({ id: 'spawn', label: t(lang, 'scout.step.spawned.label'), detail: t(lang, 'scout.step.spawned.detail', { name }) });

      const { stdout } = await this.runner(
        this.bin,
        ['sprite', 'exec', name, '--', 'python3', '-c', INSPECT_SCRIPT, url],
        { timeout: remaining(20000) },
      );
      const raw = parseScoutExecOutput(stdout);
      findings = summarizeFindings(raw, url, lang);
      steps.push({ id: 'visit', label: t(lang, 'scout.step.visited.label'), detail: t(lang, 'scout.step.visited.detail', { finalUrl: findings.finalUrl, status: findings.status ?? '—' }) });
      steps.push({ id: 'report', label: t(lang, 'scout.step.report.label'), detail: findings.notes[0] });
    } catch (err) {
      const detail = String((err && (err.stderr || err.message)) || err).trim().slice(0, 300);
      findings = { error: detail, notes: [t(lang, 'scout.step.trouble', { detail })] };
      steps.push({ id: 'visit', label: t(lang, 'scout.step.failed.label'), detail });
    } finally {
      // Always destroy — even if create/exec failed midway (a timed-out
      // create may still have produced the Sprite). Name is prefix-guarded.
      try {
        await this.runner(this.bin, ['sprite', 'destroy', assertScoutName(name)], { timeout: 20000 });
        destroyed = true;
        steps.push({ id: 'destroy', label: t(lang, 'scout.step.destroy.label'), detail: t(lang, 'scout.step.destroy.detail') });
      } catch (err) {
        steps.push({ id: 'destroy', label: t(lang, 'scout.step.destroyFailed.label'), detail: String((err && err.message) || err).slice(0, 200) });
      }
    }

    return { mode: this.mode, url, scoutName: name, created, destroyed, steps, findings };
  }
}

function spriteEnvAvailable(bin = 'sprite-env') {
  if (bin.includes('/')) {
    try { fs.accessSync(bin, fs.constants.X_OK); return true; } catch { return false; }
  }
  return (process.env.PATH || '').split(path.delimiter).some((dir) => {
    try { fs.accessSync(path.join(dir, bin), fs.constants.X_OK); return true; } catch { return false; }
  });
}

function createScout() {
  if (process.env.SCOUT_MODE === 'simulated') return new SimulatedScout();
  if (process.env.SCOUT_MODE === 'sprite' || spriteEnvAvailable()) return new SpriteScout();
  return new SimulatedScout();
}

module.exports = {
  SimulatedScout, SpriteScout, createScout,
  validateScoutUrl, assertScoutName, isPrivateIp, summarizeFindings, spriteEnvAvailable, parseScoutExecOutput,
  INSPECT_SCRIPT, MAX_BODY_BYTES,
};
