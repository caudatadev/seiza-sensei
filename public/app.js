'use strict';
const $ = (id) => document.getElementById(id);

// i18n.js (carregado antes) define STRINGS/t/getLang/setLang/initLang.
// Se ele não carregar, degrada para pt com as chaves cruas em vez de quebrar
// a página inteira — o HTML estático já nasce em português.
if (typeof t !== 'function' || typeof getLang !== 'function') {
  globalThis.getLang = () => 'pt';
  globalThis.t = (key) => key;
  globalThis.initLang = () => 'pt';
  globalThis.setLang = () => 'pt';
  globalThis.applyI18n = () => {};
}

// Voz separada por seção: o botão do juiz fala SÓ do modo juiz;
// a simulação da guarda tem o botão dela e não sequestra a voz.
let judgeState = { text: null, spoken: '' };
let inboxSpoken = '';
let lesson = null;

// ---- reprodução atual (áudio Deepgram ou, no limite, voz do navegador) ----
let currentAudio = null;       // HTMLAudioElement da voz da Sensei
let currentUtterance = null;   // SpeechSynthesisUtterance do fallback
let currentObjectUrl = null;   // blob URL a revogar ao terminar (null = pré-buscada)
let playbackToken = 0;         // invalida callbacks de reproduções antigas

function showAudioBar(notice) {
  const bar = $('audioBar');
  const note = $('voiceNotice');
  note.textContent = notice || '';
  note.hidden = !notice;
  $('audioPause').textContent = t('audio.pause');
  bar.hidden = false;
}

function hideAudioBar() {
  $('audioBar').hidden = true;
  $('voiceNotice').hidden = true;
}

/** Para o que estiver tocando (áudio ou fallback) e esconde a barra. */
function stopCurrentAudio() {
  playbackToken += 1;
  if (currentAudio) { currentAudio.pause(); currentAudio = null; }
  if (currentUtterance && 'speechSynthesis' in window) speechSynthesis.cancel();
  currentUtterance = null;
  if (currentObjectUrl) { URL.revokeObjectURL(currentObjectUrl); currentObjectUrl = null; }
  hideAudioBar();
}

function speakWithBrowser(text, token) {
  if (!('speechSynthesis' in window) || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = getLang() === 'en' ? 'en-US' : 'pt-BR';
  u.rate = 0.95;
  currentUtterance = u;
  const done = () => {
    if (token !== playbackToken) return;
    currentUtterance = null;
    hideAudioBar();
  };
  u.onend = done;
  u.onerror = done;
  // Fallback nunca é silencioso: o pai sabe que não é a voz da Sensei.
  showAudioBar(t('voice.fallbackNotice'));
  speechSynthesis.speak(u);
}

let lessonAudioUrl = null; // pré-buscado ao carregar: clique toca na hora

async function fetchSpeechUrl(text) {
  const res = await fetch('/api/speak', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, lang: getLang() }),
  });
  if (!res.ok) throw new Error(`speak ${res.status}`);
  return URL.createObjectURL(await res.blob());
}

/**
 * Voz real da Sensei via /api/speak. Texto longo é gerado em pedaços no
 * servidor e pode levar ~10-20s na primeira vez (depois é cache), então:
 * botão avisa "Preparando a voz…", uma falha tenta de novo uma vez, e só
 * então cai para a voz do navegador — com aviso na tela.
 */
async function speak(text, btn, prefetchedUrl) {
  if (!text) return;
  stopCurrentAudio();
  const token = playbackToken;
  const speakLang = getLang();
  const originalLabel = btn ? btn.textContent : null;
  const setPreparing = (label) => {
    if (btn) { btn.disabled = true; btn.textContent = label; }
  };
  try {
    let url = prefetchedUrl || null;
    let lastErr = null;
    for (let attempt = 0; attempt < 2 && token === playbackToken; attempt++) {
      try {
        if (!url) {
          setPreparing(attempt === 0 ? t('voice.preparing') : t('voice.retrying'));
          url = await fetchSpeechUrl(text);
        }
        if (token !== playbackToken) { if (!prefetchedUrl) URL.revokeObjectURL(url); return; }
        const audio = new Audio(url);
        currentAudio = audio;
        currentObjectUrl = prefetchedUrl ? null : url;
        audio.addEventListener('ended', () => {
          if (token !== playbackToken) return;
          currentAudio = null;
          if (currentObjectUrl) { URL.revokeObjectURL(currentObjectUrl); currentObjectUrl = null; }
          hideAudioBar();
        });
        await audio.play();
        if (token === playbackToken) showAudioBar();
        return;
      } catch (err) {
        lastErr = err;
        currentAudio = null;
        if (url && !prefetchedUrl) URL.revokeObjectURL(url);
        url = null; // segunda tentativa busca áudio fresco
      }
    }
    if (token === playbackToken && lastErr) speakWithBrowser(text, token);
  } finally {
    if (btn) {
      btn.disabled = false;
      // Se o idioma trocou no meio, o rótulo antigo não volta: relê a chave.
      const key = btn.dataset && btn.dataset.i18n;
      btn.textContent = getLang() === speakLang || !key ? originalLabel : t(key);
    }
  }
}

// Barra global de pausa: vale para aula, guarda e veredito (e fallback).
$('audioPause').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  if (currentAudio) {
    if (currentAudio.paused) {
      try { await currentAudio.play(); btn.textContent = t('audio.pause'); } catch { /* segue pausado */ }
    } else {
      currentAudio.pause();
      btn.textContent = t('audio.resume');
    }
  } else if (currentUtterance && 'speechSynthesis' in window) {
    if (speechSynthesis.paused) {
      speechSynthesis.resume();
      btn.textContent = t('audio.pause');
    } else {
      speechSynthesis.pause();
      btn.textContent = t('audio.resume');
    }
  }
});
$('audioStop').addEventListener('click', stopCurrentAudio);

// A cor da faixa no CSS usa o slug em português; o nome exibido vem do
// backend já traduzido, então mapeia os dois idiomas para o mesmo slug.
const BELT_SLUGS = {
  branca: 'branca', white: 'branca',
  amarela: 'amarela', yellow: 'amarela',
  laranja: 'laranja', orange: 'laranja',
  verde: 'verde', green: 'verde',
  azul: 'azul', blue: 'azul',
  marrom: 'marrom', brown: 'marrom',
  preta: 'preta', black: 'preta',
};

function renderProgress(progress) {
  const belt = progress.belt;
  $('beltName').textContent = t('belt.name', { belt: belt.current });
  $('beltStrip').dataset.belt = BELT_SLUGS[String(belt.current).toLowerCase()] || String(belt.current).toLowerCase();
  $('xpLabel').textContent = `${belt.xp} XP`;
  const pct = belt.next ? Math.min(100, (belt.xp / (belt.xp + belt.xpToNext)) * 100) : 100;
  $('xpBar').style.width = `${pct}%`;
  $('xpNext').textContent = belt.next
    ? t(belt.xpToNext === 1 ? 'belt.xpToNextOne' : 'belt.xpToNext', { xp: belt.xpToNext, belt: belt.next })
    : t('belt.blackReached');
  const log = $('scamLog');
  log.innerHTML = progress.scamLog.length
    ? progress.scamLog.map((e) => `<li><span class="log-verdict ${e.verdict}">${escapeHtml(t(`verdictWord.${e.verdict}`))}</span><span class="log-score">${e.score}/100</span><span>${escapeHtml(e.channel)} · ${escapeHtml(e.preview)}…</span></li>`).join('')
    : `<li class="log-empty">${escapeHtml(t('log.empty'))}</li>`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Semana do dojo: 7 dias, pontinho cheio = aula feita; sequência ao lado. */
function renderLessonWeek(week) {
  const box = $('lessonWeek');
  if (!box || !week || !week.days) return;
  const dots = week.days.map((d) =>
    `<span class="week-day${d.done ? ' done' : ''}${d.today ? ' today' : ''}" title="${escapeHtml(d.done ? t('week.titleDone', { date: d.date }) : d.date)}">` +
    `<span class="week-dot" aria-hidden="true">${d.done ? '✓' : ''}</span>` +
    `<span class="week-label">${escapeHtml(d.today ? t('week.today') : d.label)}</span></span>`).join('');
  const streak = week.streak > 1
    ? `<span class="week-streak">${escapeHtml(t('week.streak', { n: week.streak }))}</span>`
    : week.streak === 1 ? `<span class="week-streak">${escapeHtml(t('week.streakOne'))}</span>` : '';
  box.innerHTML = `<span class="week-days">${dots}</span>${streak}`;
}

/** Estado "feito" do botão: concluída hoje, próxima só amanhã. */
function markLessonDone(next) {
  const btn = $('completeLesson');
  btn.disabled = true;
  btn.classList.add('done');
  btn.textContent = t('lesson.doneBtn');
  if (next && next.title) {
    const el = $('lessonTomorrow');
    el.textContent = t('lesson.tomorrow', { title: next.title });
    el.hidden = false;
  }
}

async function loadState() {
  const reqLang = getLang();
  const data = await (await fetch(`/api/state?lang=${reqLang}`)).json();
  if (reqLang !== getLang()) return; // trocou de idioma no meio: descarta
  lesson = data.lesson;
  $('lessonTitle').textContent = lesson.title;
  $('lessonBody').textContent = lesson.body;
  $('lessonMeta').textContent = t('lesson.meta', { minutes: lesson.minutes, benefit: lesson.benefit });
  renderLessonWeek(data.lessonWeek);
  if (data.lessonDoneToday) {
    markLessonDone(data.nextLesson);
    $('lessonFeedback').textContent = t('lesson.doneFeedback');
  }
  renderProgress(data.progress);
  renderKnowledge(data.scamKnowledge);
  // Pré-busca o áudio da aula (servidor já pré-aqueceu o cache):
  // quando o pai clicar, toca instantâneo.
  fetchSpeechUrl(t('lesson.spoken', { title: lesson.title, body: lesson.body }))
    .then((url) => {
      if (reqLang !== getLang()) { URL.revokeObjectURL(url); return; }
      lessonAudioUrl = url;
    })
    .catch(() => { if (reqLang === getLang()) lessonAudioUrl = null; });
}

$('completeLesson').addEventListener('click', async () => {
  const reqLang = getLang();
  const data = await (await fetch('/api/lesson/complete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lang: reqLang }),
  })).json();
  if (reqLang !== getLang()) return;
  markLessonDone(data.nextLesson);
  renderLessonWeek(data.lessonWeek);
  $('lessonFeedback').textContent = data.alreadyDone ? t('lesson.alreadyDone') : t('lesson.xpFeedback', { xp: data.xpGained });
  renderProgress(data.progress);
});

$('speakLesson').addEventListener('click', (e) => lesson && speak(t('lesson.spoken', { title: lesson.title, body: lesson.body }), e.currentTarget, lessonAudioUrl));
$('speakInbox').addEventListener('click', (e) => inboxSpoken && speak(inboxSpoken, e.currentTarget));

// "Ouvir o veredito" fala a análise do que está NA CAIXA do modo juiz,
// com o relatório do link. Se o texto mudou (ou nunca foi analisado),
// analisa primeiro, mostra passos/veredito/relatório, e então fala.
$('speakVerdict').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const text = $('judgeText').value.trim();
  if (!text) { $('judgeText').focus(); return; }
  if (judgeState.text !== text) {
    btn.disabled = true;
    $('analyzeBtn').disabled = true;
    try { await runJudgeAnalysis(text); }
    finally { $('analyzeBtn').disabled = false; btn.disabled = false; }
  }
  if (judgeState.spoken) speak(judgeState.spoken, btn);
});

async function analyze(text, channel) {
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, channel, lang: getLang() }),
  });
  return res.json();
}

async function showScout(scout) {
  const box = $('scoutSteps');
  const scoutLang = getLang();
  box.innerHTML = '';
  if (!scout) return;
  let n = 0;
  for (const step of scout.steps) {
    if (scoutLang !== getLang()) return; // idioma trocou: não vaza passo antigo
    n += 1;
    const el = document.createElement('div');
    el.className = `step step-${step.id} active`;
    el.innerHTML = `<span class="step-mark" aria-hidden="true">${n}</span><div><strong>${escapeHtml(step.label)}</strong><small>${escapeHtml(step.detail)}</small></div>`;
    box.appendChild(el);
    await new Promise((r) => setTimeout(r, 550));
    el.classList.remove('active');
    el.classList.add('done');
  }
}


/** Host legível/falável de uma URL, sem jargão. */
function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return String(url || ''); }
}
function spokenHost(url) {
  return hostOf(url).replace(/\./g, ` ${t('host.dot')} `).replace(/-/g, ` ${t('host.dash')} `);
}

/**
 * Relatório pequeno do link, a partir de scout.findings + veredito.
 * Devolve o HTML para mostrar abaixo do veredito e o texto falado
 * (veredito + relatório) para o botão "Ouvir o veredito".
 */
function buildLinkReport(analysis, scout) {
  const f = scout && scout.findings;
  const rows = [];
  const spokenParts = [];
  // Texto falado CURTO (mirar <= ~450 chars): veredito, risco, golpe
  // conhecido, destino do link, o que a página pede e a ação. A
  // explicação completa fica na tela; falar tudo estourava a geração.
  spokenParts.push(t('report.spokenRisk', {
    word: t(`report.spokenVerdict.${analysis.verdict}`),
    score: analysis.score,
  }));
  if (analysis.matchedScam && analysis.matchedScam.name) {
    spokenParts.push(t('report.spokenMatched', { name: analysis.matchedScam.name }));
  } else if (analysis.signals && analysis.signals.length) {
    spokenParts.push(t('report.spokenSignal', { label: analysis.signals[0].label.toLowerCase() }));
  }

  if (!scout || !scout.url) {
    rows.push([t('report.rowLink'), escapeHtml(t('report.noLink'))]);
    spokenParts.push(t('report.spokenNoLink'));
  } else if (scout.blocked || (f && f.error && !f.finalUrl)) {
    const reason = (f && f.error) || t('report.blockedReason');
    rows.push([t('report.rowSentLink'), escapeHtml(scout.url)]);
    rows.push([t('report.rowVisit'), escapeHtml(t('report.visitBlocked', { reason }))]);
    spokenParts.push(t('report.spokenBlocked'));
  } else if (!f) {
    rows.push([t('report.rowSentLink'), escapeHtml(scout.url)]);
    rows.push([t('report.rowVisit'), escapeHtml(t('report.visitNoDetails'))]);
    spokenParts.push(t('report.spokenNoDetails', { host: spokenHost(scout.url) }));
  } else {
    const destino = f.finalUrl || scout.url;
    rows.push([t('report.rowFinalDest'), `<span class="destino">${escapeHtml(hostOf(destino))}</span>${f.status ? escapeHtml(t('report.httpStatus', { status: f.status })) : ''}<br><small>${escapeHtml(destino)}</small>`]);
    spokenParts.push(t('report.spokenDest', { host: spokenHost(destino) }));
    if (f.redirected) {
      const many = f.redirects.length !== 1;
      rows.push([t('report.rowRedirects'), escapeHtml(t(many ? 'report.redirectsMany' : 'report.redirectsOne', { n: f.redirects.length }))]);
      spokenParts.push(t(many ? 'report.spokenRedirectMany' : 'report.spokenRedirectOne', { n: f.redirects.length }));
    }
    if (f.title) rows.push([t('report.rowPageTitle'), `“${escapeHtml(f.title)}”`]);
    const pede = [];
    if (f.hasPasswordField) pede.push(t('report.asksPassword'));
    else if (f.hasForm) pede.push(t('report.hasForm'));
    if (f.urgencyWords && f.urgencyWords.length) pede.push(t('report.pressureWords', { words: f.urgencyWords.slice(0, 4).map(escapeHtml).join(', ') }));
    // pede mistura texto do dicionário com palavras já escapadas: sem escape duplo.
    rows.push([t('report.rowPageDoes'), pede.length ? t('report.pageDoes', { list: pede.join(t('report.joiner')) }) : escapeHtml(t('report.pageDoesNothing'))]);
    if (f.hasPasswordField) spokenParts.push(t('report.spokenPassword'));
    else if (f.hasForm) spokenParts.push(t('report.spokenForm'));
    else if (f.urgencyWords && f.urgencyWords.length) spokenParts.push(t('report.spokenPressure'));
    if (f.error) rows.push([t('report.rowNote'), escapeHtml(f.error)]);
  }

  const html = `
    <h3>${escapeHtml(t('report.title'))} <span class="report-seal">${escapeHtml(t('report.seal'))}</span></h3>
    <dl class="report-rows">
      ${rows.map(([k, v]) => `<div class="report-row"><dt>${escapeHtml(k)}</dt><dd>${v}</dd></div>`).join('')}
    </dl>
    <p class="report-conclusion"><strong>${escapeHtml(t('report.conclusionLabel'))}</strong> ${escapeHtml(t(`report.conclusion.${analysis.verdict}`))}</p>`;
  spokenParts.push(t(`report.spokenAction.${analysis.verdict}`));
  // Teto duro do texto falado: corta o miolo, nunca veredito nem ação final.
  while (spokenParts.join(' ').length > 450 && spokenParts.length > 3) {
    spokenParts.splice(1, 1);
  }
  let spoken = spokenParts.join(' ');
  if (spoken.length > 450) spoken = `${spoken.slice(0, 447).replace(/\s+\S*$/, '')}…`;
  return { html, spoken };
}

function renderKnowledge(k) {
  if (!k) return;
  // Números do backend dentro do template; o <strong> é do dicionário.
  $('scamKnowledge').innerHTML = t('log.knowledge', { catalog: k.catalog, seen: k.seenHere });
}

/** Mostra veredito+relatório na seção 03 e devolve o texto falado. */
function showVerdict(analysis, scout) {
  const report = buildLinkReport(analysis, scout);
  const reportBox = $('linkReport');
  reportBox.innerHTML = report.html;
  reportBox.className = 'link-report show';
  $('verdict').className = `verdict ${analysis.verdict}`;
  $('verdict').innerHTML = `
    <div class="verdict-head">
      <span class="verdict-word">${escapeHtml(t(`verdict.${analysis.verdict}`))}</span>
      ${analysis.brain && analysis.brain.consulted ? `<span class="brain-badge" title="${escapeHtml(t('verdict.brainTitle'))}">${escapeHtml(t('verdict.brain'))}</span>` : ''}
      <span class="verdict-risk"><span class="risk-num">${analysis.score}</span><span class="risk-label">${escapeHtml(t('verdict.riskLabel'))}</span></span>
    </div>
    <p>${escapeHtml(analysis.explanation)}</p>
    ${analysis.signals.length ? `<p class="signals">${escapeHtml(t('verdict.signals', { list: analysis.signals.map((sig) => sig.label).join(' · ') }))}</p>` : ''}
    <ul>${analysis.actions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>`;
  return report.spoken;
}

async function runJudgeAnalysis(text) {
  const reqLang = getLang();
  const data = await analyze(text, t('judge.channel'));
  if (reqLang !== getLang()) return data;
  await showScout(data.scout);
  if (reqLang !== getLang()) return data;
  const spoken = showVerdict(data.analysis, data.scout);
  judgeState = { text, spoken };
  $('speakVerdict').disabled = false;
  renderProgress(data.progress);
  renderKnowledge(data.scamKnowledge);
  return data;
}

$('analyzeBtn').addEventListener('click', async () => {
  const text = $('judgeText').value.trim();
  if (!text) { $('judgeText').focus(); return; }
  $('analyzeBtn').disabled = true;
  try { await runJudgeAnalysis(text); }
  finally { $('analyzeBtn').disabled = false; }
});

$('nextMessage').addEventListener('click', async () => {
  const reqLang = getLang();
  const { message } = await (await fetch('/api/inbox/next', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lang: reqLang }),
  })).json();
  if (reqLang !== getLang()) return;
  const inbox = $('inbox');
  if (inbox.querySelector('.inbox-empty')) inbox.innerHTML = '';
  const el = document.createElement('div');
  el.className = 'msg';
  el.innerHTML = `<div class="from">${escapeHtml(message.channel)} · ${escapeHtml(message.from)}</div><div>${escapeHtml(message.text)}</div><div class="verdict-line">${escapeHtml(t('inbox.analyzing'))}</div>`;
  inbox.prepend(el);
  const data = await analyze(message.text, message.channel);
  if (reqLang !== getLang()) return;
  const verdictLine = el.querySelector('.verdict-line');
  verdictLine.dataset.verdict = data.analysis.verdict;
  verdictLine.textContent = `${t(`inbox.line.${data.analysis.verdict}`)} ${t('inbox.risk', { score: data.analysis.score })}`;
  inboxSpoken = buildLinkReport(data.analysis, data.scout).spoken;
  $('speakInbox').disabled = false;
  renderProgress(data.progress);
  renderKnowledge(data.scamKnowledge);
});

/**
 * Troca de idioma: salva, re-renderiza o estático (setLang) e limpa tudo
 * que foi gerado no idioma antigo — veredito, relatório, caixa, feedback —
 * antes de recarregar o estado já traduzido pelo backend.
 */
function switchLang(next) {
  if (next === getLang()) return;
  stopCurrentAudio();
  setLang(next);
  judgeState = { text: null, spoken: '' };
  inboxSpoken = '';
  lesson = null;
  if (lessonAudioUrl) { URL.revokeObjectURL(lessonAudioUrl); lessonAudioUrl = null; }
  $('scoutSteps').innerHTML = '';
  $('verdict').innerHTML = '';
  $('verdict').className = 'verdict';
  $('linkReport').innerHTML = '';
  $('linkReport').className = 'link-report';
  $('inbox').innerHTML = `<p class="inbox-empty">${escapeHtml(t('inbox.empty'))}</p>`;
  $('speakInbox').disabled = true;
  $('lessonBody').textContent = '';
  $('lessonMeta').textContent = '';
  $('lessonFeedback').textContent = '';
  $('lessonTomorrow').textContent = '';
  $('lessonTomorrow').hidden = true;
  $('lessonWeek').innerHTML = '';
  const completeBtn = $('completeLesson');
  completeBtn.disabled = false;
  completeBtn.classList.remove('done');
  $('xpNext').textContent = '';
  $('scamKnowledge').innerHTML = '';
  $('scamLog').innerHTML = `<li class="log-empty">${escapeHtml(t('log.empty'))}</li>`;
  $('audioPause').textContent = t('audio.pause');
  loadState();
}

$('langEn').addEventListener('click', () => switchLang('en'));
$('langPt').addEventListener('click', () => switchLang('pt'));

initLang();
loadState();
