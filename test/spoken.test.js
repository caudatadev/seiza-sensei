'use strict';
/**
 * Texto falado do veredito+relatório (public/app.js): precisa ser curto
 * (<= ~450 chars) para a geração Deepgram não estourar e cair na voz do
 * navegador, sem perder veredito, risco, golpe conhecido, destino do
 * link, o que a página pede e a ação. Carrega o app.js num vm com DOM
 * mínimo de mentira.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadApp() {
  const els = {};
  const mk = () => ({
    addEventListener() {}, style: {}, dataset: {},
    classList: { add() {}, remove() {} },
    querySelector: () => mk(),
    textContent: '', innerHTML: '', hidden: false, disabled: false, value: '',
  });
  const sandbox = {
    console, setTimeout, URL,
    document: { getElementById: (id) => (els[id] ??= mk()) },
    window: {},
    Audio: class {},
    SpeechSynthesisUtterance: class {},
    fetch: async (url) => (String(url).includes('/api/speak')
      ? { ok: true, blob: async () => new Blob(['x']) }
      : {
          json: async () => ({
            lesson: { title: 'T', body: 'B', minutes: 1, benefit: 'x' },
            lessonDoneToday: false,
            progress: { belt: { current: 'Branca', xp: 0, next: 'Amarela', xpToNext: 10 }, scamLog: [] },
            scamKnowledge: { catalog: 32, seenHere: 0 },
          }),
        }),
  };
  vm.createContext(sandbox);
  // Mesma ordem do index.html: i18n.js define STRINGS/t antes do app.js.
  // Sem navigator/localStorage no sandbox, o idioma padrão é pt.
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'i18n.js'), 'utf8'), sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8'), sandbox);
  return sandbox;
}

const { buildLinkReport } = loadApp();

test('spoken verdict+report is short and keeps the essentials', () => {
  const analysis = {
    verdict: 'golpe', score: 92,
    explanation: 'Pai, isso é golpe. '.repeat(30), // explicação longa fica na tela
    matchedScam: { name: 'golpe da falsa dívida ativa' },
    signals: [{ label: 'Endereço falso imitando órgão' }],
  };
  const scout = {
    url: 'https://portalgovofc.com/site-receita/consulta.html?cpf',
    findings: {
      finalUrl: 'https://portalgovofc.com/site-receita/consulta.html?cpf',
      status: 200, redirected: true, redirects: ['https://x.example/'],
      title: 'Portal Oficial', hasPasswordField: true, hasForm: true,
      urgencyWords: ['urgente', 'bloqueio'],
    },
  };
  const { spoken, html } = buildLinkReport(analysis, scout);
  assert.ok(spoken.length <= 450, `falado com ${spoken.length} chars`);
  assert.match(spoken, /É golpe, risco 92 de 100/);
  assert.match(spoken, /falsa dívida ativa/);
  assert.match(spoken, /portalgovofc ponto com/);
  assert.match(spoken, /pede senha/);
  assert.match(spoken, /Não clique, não responda, não faça Pix/);
  assert.match(html, /Relatório do link/, 'relatório visual continua completo');
});

test('spoken text stays under the cap even with a huge host', () => {
  const host = `${'subdominio-muito-longo-'.repeat(12)}exemplo.com`;
  const { spoken } = buildLinkReport(
    { verdict: 'suspeito', score: 55, explanation: 'x'.repeat(500), signals: [{ label: 'pressão e link' }] },
    { url: `https://${host}/a`, findings: { finalUrl: `https://${host}/a`, hasForm: true, urgencyWords: ['agora'] } },
  );
  assert.ok(spoken.length <= 450, `falado com ${spoken.length} chars`);
  assert.match(spoken, /É suspeito, risco 55 de 100/);
});

test('spoken text without link or with blocked visit is short too', () => {
  const noLink = buildLinkReport(
    { verdict: 'golpe', score: 80, explanation: 'y'.repeat(400), matchedScam: { name: 'golpe do falso parente' }, signals: [] },
    null,
  ).spoken;
  assert.ok(noLink.length <= 450);
  assert.match(noLink, /Sem link: analisei só o texto/);
  assert.match(noLink, /Não clique/);

  const blocked = buildLinkReport(
    { verdict: 'golpe', score: 90, explanation: 'z'.repeat(400), signals: [{ label: 'link interno' }] },
    { url: 'http://169.254.169.254/', blocked: true, findings: { error: 'endereço interno recusado' } },
  ).spoken;
  assert.ok(blocked.length <= 450);
  assert.match(blocked, /perigoso demais até para o batedor/);
});

test('spoken verdict+report in English after setLang(en)', () => {
  const app = loadApp();
  app.setLang('en');
  const { spoken, html } = app.buildLinkReport(
    {
      verdict: 'golpe', score: 92,
      explanation: 'Dad, this is a scam. '.repeat(30),
      matchedScam: { name: 'fake tax-debt scam' },
      signals: [{ label: 'Fake address imitating an agency' }],
    },
    {
      url: 'https://portalgovofc.com/site-receita/consulta.html?cpf',
      findings: {
        finalUrl: 'https://portalgovofc.com/site-receita/consulta.html?cpf',
        status: 200, redirected: true, redirects: ['https://x.example/'],
        title: 'Official Portal', hasPasswordField: true, hasForm: true,
        urgencyWords: ['urgent', 'blocked'],
      },
    },
  );
  assert.ok(spoken.length <= 450, `spoken with ${spoken.length} chars`);
  assert.match(spoken, /It's a scam, risk 92 out of 100/);
  assert.match(spoken, /fake tax-debt scam/);
  assert.match(spoken, /portalgovofc dot com/);
  assert.match(spoken, /asks for a password/);
  assert.match(spoken, /Don't click, don't reply, don't send money/);
  assert.match(html, /Link report/);
  assert.doesNotMatch(html, /Relatório|batedor|Conclusão/);
});
