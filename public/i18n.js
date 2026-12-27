'use strict';
/**
 * Internacionalização do frontend (EN/PT).
 *
 * STRINGS é o dicionário único: chaves planas com ponto, {var} interpola.
 * t(key, vars) traduz no idioma ativo (fallback: pt, depois a própria chave).
 * Idioma inicial: ?lang= força; senão localStorage 'seiza-lang'; senão
 * navigator.language começando com 'en' => en, qualquer outro => pt.
 * Trocar pelo seletor salva em localStorage (?lang= vale só para a visita).
 *
 * Tudo pendurado em globalThis de propósito: scripts clássicos no navegador
 * e o sandbox vm do teste (test/spoken.test.js) enxergam do mesmo jeito.
 * Carregar ANTES de app.js. Nenhum acesso a DOM/storage sem guarda, para o
 * arquivo poder ser carregado num ambiente mínimo sem quebrar.
 */
globalThis.STRINGS = {
  pt: {
    'meta.title': 'Seiza Sensei — ensina meu pai, guarda ele dos golpes',
    'meta.description': 'Agente pessoal que ensina informática ao meu pai e manda clones descartáveis caírem nos golpes no lugar dele.',

    'lang.label': 'Idioma',
    'lang.switchEn': 'Mudar para inglês',
    'lang.switchPt': 'Mudar para português',

    'topbar.status': 'De plantão no Sprite',
    'topbar.note': 'Demo pública · dados fictícios',

    'hero.kicker': 'Agente pessoal · feito para o meu pai',
    'hero.title': 'Ela ensina.<br><em>Ela guarda.</em>',
    'hero.lead': 'De dia, uma aula de informática por vez, no ritmo dele. Quando chega mensagem de golpe, ela <strong>não clica</strong>: manda um <strong>clone descartável</strong> cair na armadilha no lugar dele, lê o relatório e destrói o clone.',
    'hero.fact1': '<strong>Mora</strong> num Sprite da Fly.io — dorme, acorda e lembra',
    'hero.fact2': '<strong>Fala</strong> em voz alta, sem pressa — português ou inglês',
    'hero.fact3': '<strong>Um clone</strong> por golpe. Nenhuma chave dentro da máquina',
    'hero.caption': 'Continência feita. O dojo está aberto.',
    'hero.imgAlt': 'Seiza Sensei batendo continência, cabelo rosa e chamas azuis ao redor',
    'photo.credit': 'Arte: @MorryEvans',

    'belt.ariaLabel': 'Progresso do pai no dojo',
    'belt.label': 'Progresso do pai',
    'belt.namePlaceholder': 'Faixa —',
    'belt.name': 'Faixa {belt}',
    'belt.trackLabel': 'Barra de progresso da faixa',
    'belt.xpToNext': 'Faltam {xp} XP para a faixa {belt}',
    'belt.xpToNextOne': 'Falta {xp} XP para a faixa {belt}',
    'belt.blackReached': 'Faixa preta alcançada. Oss!',

    'lesson.kicker': 'Aula',
    'lesson.heading': 'A aula de hoje',
    'lesson.rhythm': 'Uma aula por dia. Concluiu, ganhou XP e a faixa avança.',
    'lesson.loading': 'Carregando…',
    'lesson.meta': 'Vídeo curtinho de {minutes} min para {benefit}.',
    'lesson.speakBtn': 'Ouvir a Sensei ler',
    'lesson.completeBtn': 'Terminei a aula · +10 XP',
    'lesson.doneBtn': '✓ Aula de hoje concluída — volta amanhã',
    'lesson.doneFeedback': 'Aula de hoje concluída. Continência, pai!',
    'lesson.alreadyDone': 'Já estava concluída.',
    'lesson.xpFeedback': '+{xp} XP. Muito bem, pai!',
    'lesson.tomorrow': 'Amanhã: {title}.',
    'lesson.spoken': 'Aula de hoje: {title}. {body}',
    'lesson.weekLabel': 'Semana do dojo: dias com aula concluída',
    'lesson.caption': 'Sem pressa. Um gole, uma aula.',
    'lesson.imgAlt': 'Seiza Sensei ajoelhada em seiza, segurando uma xícara de chá com as duas mãos',

    'week.today': 'hoje',
    'week.titleDone': '{date} · aula feita',
    'week.streak': '{n} dias seguidos de aula',
    'week.streakOne': '1 dia de aula',

    'guard.kicker': 'Guarda',
    'guard.heading': 'Caixa de entrada vigiada',
    'guard.intro': 'As mensagens chegam e a Sensei lê primeiro. Se for golpe, o aviso vem antes do clique — aqui, com mensagens simuladas.',
    'guard.nextBtn': 'Simular uma mensagem chegando',
    'guard.speakBtn': 'Ouvir o aviso da guarda',
    'inbox.empty': 'Nenhuma mensagem ainda. A Sensei está de olho.',
    'inbox.analyzing': 'Sensei analisando…',
    'inbox.line.golpe': 'É golpe — não clique.',
    'inbox.line.suspeito': 'Suspeito — não clique ainda.',
    'inbox.line.seguro': 'Parece seguro.',
    'inbox.risk': 'Risco {score} de 100.',

    'judge.kicker': 'Modo juiz',
    'judge.heading': 'Tente enganar a Sensei',
    'judge.intro': 'Cole uma mensagem suspeita, com link se tiver. Ela nunca abre o link no computador dela: um batedor descartável inspeciona em isolamento e é destruído em seguida.',
    'judge.fieldLabel': 'Mensagem suspeita',
    'judge.placeholder': 'Ex.: URGENTE, sua conta foi bloqueada. Confirme agora em banco-falso.xyz',
    'judge.analyzeBtn': 'Mandar o batedor',
    'judge.speakBtn': 'Ouvir o veredito',
    'judge.caption': 'De olhos fechados, ela escuta. Quem abre o link é o clone.',
    'judge.imgAlt': 'Seiza Sensei meditando de olhos fechados, cercada por chamas azuis',
    'judge.channel': 'modo-juiz',

    'verdict.golpe': 'É golpe.',
    'verdict.suspeito': 'Suspeito.',
    'verdict.seguro': 'Parece seguro.',
    'verdict.riskLabel': 'risco de 100',
    'verdict.signals': 'Sinais: {list}',
    'verdict.brain': 'cérebro consultado',
    'verdict.brainTitle': 'Um modelo de IA deu a segunda opinião; as regras continuam decidindo',
    'verdictWord.golpe': 'golpe',
    'verdictWord.suspeito': 'suspeito',
    'verdictWord.seguro': 'seguro',

    'report.title': 'Relatório do link',
    'report.seal': 'batedor',
    'report.conclusionLabel': 'Conclusão:',
    'report.conclusion.golpe': 'Não clique, não responda, não faça Pix. Apague a mensagem.',
    'report.conclusion.suspeito': 'Não clique ainda. Confirme pelo canal oficial antes de qualquer coisa.',
    'report.conclusion.seguro': 'Nada de golpe apareceu, mas continue desconfiando de link em mensagem.',
    'report.rowLink': 'Link',
    'report.noLink': 'A mensagem não tinha link para visitar. A análise foi só do texto.',
    'report.rowSentLink': 'Link enviado',
    'report.rowVisit': 'Visita',
    'report.visitBlocked': 'O batedor nem saiu: {reason}',
    'report.blockedReason': 'visita recusada por segurança',
    'report.visitNoDetails': 'O batedor foi e voltou, mas não trouxe detalhes da página.',
    'report.rowFinalDest': 'Destino final',
    'report.httpStatus': ' · respondeu HTTP {status}',
    'report.rowRedirects': 'Desvios',
    'report.redirectsOne': 'O link desviou {n} vez antes de chegar — destino escondido é sinal clássico de golpe.',
    'report.redirectsMany': 'O link desviou {n} vezes antes de chegar — destino escondido é sinal clássico de golpe.',
    'report.rowPageTitle': 'A página se apresenta como',
    'report.rowPageDoes': 'O que a página faz',
    'report.asksPassword': 'pede senha',
    'report.hasForm': 'tem formulário pedindo dados',
    'report.pressureWords': 'usa palavras de pressão ({words})',
    'report.joiner': ' e ',
    'report.pageDoes': 'Ela {list}.',
    'report.pageDoesNothing': 'Não achamos formulário nem pressão óbvia nela.',
    'report.rowNote': 'Observação',

    'report.spokenVerdict.golpe': 'É golpe',
    'report.spokenVerdict.suspeito': 'É suspeito',
    'report.spokenVerdict.seguro': 'Parece seguro',
    'report.spokenRisk': '{word}, risco {score} de 100.',
    'report.spokenMatched': 'Parece o {name}.',
    'report.spokenSignal': 'Sinal principal: {label}.',
    'report.spokenNoLink': 'Sem link: analisei só o texto.',
    'report.spokenBlocked': 'O link era perigoso demais até para o batedor visitar.',
    'report.spokenNoDetails': 'O link leva para {host}, sem detalhes da página.',
    'report.spokenDest': 'O link leva para {host}.',
    'report.spokenRedirectOne': 'Desviou {n} vez no caminho.',
    'report.spokenRedirectMany': 'Desviou {n} vezes no caminho.',
    'report.spokenPassword': 'A página pede senha — banco de verdade não pede senha por link.',
    'report.spokenForm': 'A página pede dados num formulário.',
    'report.spokenPressure': 'A página usa palavras de pressão.',
    'report.spokenAction.golpe': 'Não clique, não responda, não faça Pix.',
    'report.spokenAction.suspeito': 'Não clique ainda; confirme no canal oficial.',
    'report.spokenAction.seguro': 'Mesmo assim, desconfie de link em mensagem.',

    'host.dot': 'ponto',
    'host.dash': 'hífen',

    'log.kicker': 'Registro',
    'log.heading': 'Livro do dojo',
    'log.intro': 'Cada golpe analisado fica anotado. É assim que ela reconhece o próximo — e que ele vê o quanto já aprendeu.',
    'log.empty': 'Nenhum golpe registrado ainda.',
    'log.knowledge': 'A Sensei conhece <strong>{catalog} tipos de golpe</strong> e já registrou <strong>{seen}</strong> aqui no dojo.',

    'footer.line': 'Seiza Sensei <span lang="ja">正座</span> — feita para o Fly.io Hack-mas.',
    'footer.body': 'Agente pessoal rodando num Sprite · voz via Deepgram, pelo conector, sem chave na máquina · batedores descartáveis de verdade, criados e destruídos a cada golpe.',

    'audio.barLabel': 'Controle da voz da Sensei',
    'audio.speaking': 'A Sensei está falando',
    'audio.pause': 'Pausar a Sensei',
    'audio.resume': 'Continuar',
    'audio.stop': 'Parar',
    'voice.preparing': 'Preparando a voz…',
    'voice.retrying': 'Tentando de novo…',
    'voice.fallbackNotice': 'Voz da Sensei indisponível, usando a voz do navegador.',
  },

  en: {
    'meta.title': 'Seiza Sensei — teaches my dad, guards him from scams',
    'meta.description': 'A personal agent that teaches my dad computing and sends disposable clones to fall for scams in his place.',

    'lang.label': 'Language',
    'lang.switchEn': 'Switch to English',
    'lang.switchPt': 'Switch to Portuguese',

    'topbar.status': 'On duty in the Sprite',
    'topbar.note': 'Public demo · fictional data',

    'hero.kicker': 'Personal agent · made for my dad',
    'hero.title': 'She teaches.<br><em>She guards.</em>',
    'hero.lead': "By day, one computing lesson at a time, at his pace. When a scam message arrives, she <strong>doesn't click</strong>: she sends a <strong>disposable clone</strong> to fall into the trap in his place, reads the report, and destroys the clone.",
    'hero.fact1': '<strong>Lives</strong> in a Fly.io Sprite — sleeps, wakes, and remembers',
    'hero.fact2': '<strong>Speaks</strong> out loud, unhurried — in English or Portuguese',
    'hero.fact3': '<strong>One clone</strong> per scam. No keys inside the machine',
    'hero.caption': 'Salute done. The dojo is open.',
    'hero.imgAlt': 'Seiza Sensei saluting, pink hair and blue flames around her',
    'photo.credit': 'Art: @MorryEvans',

    'belt.ariaLabel': "Dad's progress in the dojo",
    'belt.label': "Dad's progress",
    'belt.namePlaceholder': 'Belt —',
    'belt.name': '{belt} belt',
    'belt.trackLabel': 'Belt progress bar',
    'belt.xpToNext': '{xp} XP to the {belt} belt',
    'belt.xpToNextOne': '{xp} XP to the {belt} belt',
    'belt.blackReached': 'Black belt reached. Oss!',

    'lesson.kicker': 'Lesson',
    'lesson.heading': "Today's lesson",
    'lesson.rhythm': 'One lesson a day. Finish it, earn XP, and the belt moves up.',
    'lesson.loading': 'Loading…',
    'lesson.meta': 'A short {minutes}-min video — {benefit}.',
    'lesson.speakBtn': 'Hear the Sensei read it',
    'lesson.completeBtn': 'I finished the lesson · +10 XP',
    'lesson.doneBtn': "✓ Today's lesson done — come back tomorrow",
    'lesson.doneFeedback': "Today's lesson is done. Salute, Dad!",
    'lesson.alreadyDone': 'Already done.',
    'lesson.xpFeedback': '+{xp} XP. Well done, Dad!',
    'lesson.tomorrow': 'Tomorrow: {title}.',
    'lesson.spoken': "Today's lesson: {title}. {body}",
    'lesson.weekLabel': 'Dojo week: days with a finished lesson',
    'lesson.caption': 'No rush. One sip, one lesson.',
    'lesson.imgAlt': 'Seiza Sensei kneeling in seiza, holding a cup of tea with both hands',

    'week.today': 'today',
    'week.titleDone': '{date} · lesson done',
    'week.streak': '{n}-day lesson streak',
    'week.streakOne': '1 day of lessons',

    'guard.kicker': 'Guard',
    'guard.heading': 'A watched inbox',
    'guard.intro': "Messages arrive and the Sensei reads them first. If it's a scam, the warning comes before the click — here, with simulated messages.",
    'guard.nextBtn': 'Simulate an incoming message',
    'guard.speakBtn': "Hear the guard's warning",
    'inbox.empty': 'No messages yet. The Sensei is watching.',
    'inbox.analyzing': 'Sensei is checking…',
    'inbox.line.golpe': "It's a scam — don't click.",
    'inbox.line.suspeito': "Suspicious — don't click yet.",
    'inbox.line.seguro': 'Looks safe.',
    'inbox.risk': 'Risk {score} out of 100.',

    'judge.kicker': 'Judge mode',
    'judge.heading': 'Try to fool the Sensei',
    'judge.intro': 'Paste a suspicious message, with a link if it has one. She never opens the link on her own computer: a disposable scout inspects it in isolation and is destroyed right after.',
    'judge.fieldLabel': 'Suspicious message',
    'judge.placeholder': 'E.g.: URGENT, your account has been blocked. Confirm now at fake-bank.xyz',
    'judge.analyzeBtn': 'Send the scout',
    'judge.speakBtn': 'Hear the verdict',
    'judge.caption': 'Eyes closed, she listens. The clone is the one who opens the link.',
    'judge.imgAlt': 'Seiza Sensei meditating with her eyes closed, surrounded by blue flames',
    'judge.channel': 'judge-mode',

    'verdict.golpe': "It's a scam.",
    'verdict.suspeito': 'Suspicious.',
    'verdict.seguro': 'Looks safe.',
    'verdict.riskLabel': 'risk out of 100',
    'verdict.signals': 'Signals: {list}',
    'verdict.brain': 'brain consulted',
    'verdict.brainTitle': 'An AI model gave the second opinion; the rules still decide',
    'verdictWord.golpe': 'scam',
    'verdictWord.suspeito': 'suspicious',
    'verdictWord.seguro': 'safe',

    'report.title': 'Link report',
    'report.seal': 'scout',
    'report.conclusionLabel': 'Conclusion:',
    'report.conclusion.golpe': "Don't click, don't reply, don't send money. Delete the message.",
    'report.conclusion.suspeito': "Don't click yet. Confirm through the official channel before doing anything.",
    'report.conclusion.seguro': 'Nothing scam-like showed up, but keep distrusting links in messages.',
    'report.rowLink': 'Link',
    'report.noLink': 'The message had no link to visit. Only the text was analyzed.',
    'report.rowSentLink': 'Link sent',
    'report.rowVisit': 'Visit',
    'report.visitBlocked': 'The scout never left: {reason}',
    'report.blockedReason': 'visit refused for safety',
    'report.visitNoDetails': 'The scout went and came back, but brought no details about the page.',
    'report.rowFinalDest': 'Final destination',
    'report.httpStatus': ' · answered HTTP {status}',
    'report.rowRedirects': 'Redirects',
    'report.redirectsOne': 'The link redirected {n} time before arriving — a hidden destination is a classic scam sign.',
    'report.redirectsMany': 'The link redirected {n} times before arriving — a hidden destination is a classic scam sign.',
    'report.rowPageTitle': 'The page presents itself as',
    'report.rowPageDoes': 'What the page does',
    'report.asksPassword': 'asks for a password',
    'report.hasForm': 'has a form asking for personal data',
    'report.pressureWords': 'uses pressure words ({words})',
    'report.joiner': ' and ',
    'report.pageDoes': 'It {list}.',
    'report.pageDoesNothing': 'We found no form and no obvious pressure on it.',
    'report.rowNote': 'Note',

    'report.spokenVerdict.golpe': "It's a scam",
    'report.spokenVerdict.suspeito': "It's suspicious",
    'report.spokenVerdict.seguro': 'It looks safe',
    'report.spokenRisk': '{word}, risk {score} out of 100.',
    'report.spokenMatched': 'It looks like the {name}.',
    'report.spokenSignal': 'Main signal: {label}.',
    'report.spokenNoLink': 'No link: I only analyzed the text.',
    'report.spokenBlocked': 'The link was too dangerous even for the scout to visit.',
    'report.spokenNoDetails': 'The link goes to {host}, with no page details.',
    'report.spokenDest': 'The link goes to {host}.',
    'report.spokenRedirectOne': 'It redirected {n} time along the way.',
    'report.spokenRedirectMany': 'It redirected {n} times along the way.',
    'report.spokenPassword': 'The page asks for a password — a real bank never asks for a password through a link.',
    'report.spokenForm': 'The page asks for data in a form.',
    'report.spokenPressure': 'The page uses pressure words.',
    'report.spokenAction.golpe': "Don't click, don't reply, don't send money.",
    'report.spokenAction.suspeito': "Don't click yet; confirm through the official channel.",
    'report.spokenAction.seguro': 'Even so, be wary of links in messages.',

    'host.dot': 'dot',
    'host.dash': 'dash',

    'log.kicker': 'Log',
    'log.heading': 'The dojo logbook',
    'log.intro': 'Every analyzed scam is written down. That is how she recognizes the next one — and how he sees how much he has already learned.',
    'log.empty': 'No scams logged yet.',
    'log.knowledge': 'The Sensei knows <strong>{catalog} types of scams</strong> and has logged <strong>{seen}</strong> here in the dojo.',

    'footer.line': 'Seiza Sensei <span lang="ja">正座</span> — made for the Fly.io Hack-mas.',
    'footer.body': 'A personal agent running in a Sprite · voice via Deepgram, through the connector, with no key on the machine · real disposable scouts, created and destroyed for every scam.',

    'audio.barLabel': 'Sensei voice controls',
    'audio.speaking': 'The Sensei is speaking',
    'audio.pause': 'Pause the Sensei',
    'audio.resume': 'Resume',
    'audio.stop': 'Stop',
    'voice.preparing': 'Preparing the voice…',
    'voice.retrying': 'Trying again…',
    'voice.fallbackNotice': "The Sensei's voice is unavailable — using the browser voice.",
  },
};

let currentLang = 'pt';

globalThis.getLang = function getLang() {
  return currentLang;
};

globalThis.t = function t(key, vars) {
  const dict = globalThis.STRINGS[currentLang] || {};
  const fallback = globalThis.STRINGS.pt || {};
  const template = dict[key] ?? fallback[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    (name in vars ? String(vars[name]) : match));
};

/** ?lang= força; senão localStorage; senão navigator.language. */
globalThis.detectLang = function detectLang() {
  const search = (globalThis.location && globalThis.location.search) || '';
  const fromUrl = search.match(/[?&]lang=(en|pt)\b/);
  if (fromUrl) return fromUrl[1];
  try {
    const saved = globalThis.localStorage && globalThis.localStorage.getItem('seiza-lang');
    if (saved === 'en' || saved === 'pt') return saved;
  } catch { /* storage bloqueado: segue para o navegador */ }
  const nav = ((globalThis.navigator && globalThis.navigator.language) || '').toLowerCase();
  return nav.startsWith('en') ? 'en' : 'pt';
};

/** Aplica data-i18n / data-i18n-html / data-i18n-attr no DOM atual. */
globalThis.applyI18n = function applyI18n() {
  const doc = globalThis.document;
  if (!doc || !doc.querySelectorAll) return;
  doc.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = globalThis.t(el.dataset.i18n);
  });
  doc.querySelectorAll('[data-i18n-html]').forEach((el) => {
    el.innerHTML = globalThis.t(el.dataset.i18nHtml);
  });
  doc.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    el.dataset.i18nAttr.split(',').forEach((pair) => {
      const [attr, key] = pair.split(':').map((s) => s.trim());
      if (attr && key) el.setAttribute(attr, globalThis.t(key));
    });
  });
};

/** Reflete o idioma ativo em <html lang>, título/meta, textos e seletor. */
function applyLang() {
  const doc = globalThis.document;
  if (!doc) return;
  if (doc.documentElement) doc.documentElement.lang = currentLang === 'en' ? 'en' : 'pt-BR';
  doc.title = globalThis.t('meta.title');
  const meta = doc.querySelector && doc.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute('content', globalThis.t('meta.description'));
  globalThis.applyI18n();
  if (doc.querySelectorAll) {
    doc.querySelectorAll('[data-lang]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === currentLang));
    });
  }
}

/** Idioma inicial (sem salvar: ?lang= é só desta visita). */
globalThis.initLang = function initLang() {
  currentLang = globalThis.detectLang();
  applyLang();
  return currentLang;
};

/** Troca pelo seletor: salva a escolha e re-renderiza os textos estáticos. */
globalThis.setLang = function setLang(next) {
  if (next !== 'en' && next !== 'pt') return currentLang;
  currentLang = next;
  try {
    if (globalThis.localStorage) globalThis.localStorage.setItem('seiza-lang', next);
  } catch { /* sem storage, vale para esta visita */ }
  applyLang();
  return currentLang;
};
