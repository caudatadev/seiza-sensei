'use strict';
/** Daily computer lessons, rotating by day of year. Fictional/demo content. */
const { t, normalizeLang, localized } = require('./i18n');
const LESSONS = [
  { id: 'phishing-banco', title: 'Reconhecer e-mail falso de banco', minutes: 4, benefit: 'desconfiar de e-mail e SMS falso antes de clicar', body: 'Banco de verdade não pede senha nem código por e-mail. Se a mensagem apressa você, pare e respire: pressa é o truque.' , en: { title: "Spotting a fake bank email", benefit: "spot a fake email or text before you click", body: "A real bank never asks for your password or a code by email. If a message rushes you, stop and breathe: the rush is the trick." } },
  { id: 'pix-seguro', title: 'Pix com segurança', minutes: 5, benefit: 'conferir nome e valor antes de confirmar', body: 'Antes de confirmar um Pix, leia o nome de quem vai receber. Nome estranho, pare na hora.' , en: { title: "Sending money safely", benefit: "check the name and amount before you confirm", body: "Before you confirm a payment with Zelle or instant transfer, read the name of the person receiving it. If the name looks wrong, stop right away." } },
  { id: 'senha-forte', title: 'Senhas que protegem', minutes: 4, benefit: 'criar senha forte sem decorar tudo', body: 'Use uma frase que só você sabe, com números. E nunca repita a mesma senha do banco em outros lugares.' , en: { title: "Passwords that protect you", benefit: "make a strong password without memorizing everything", body: "Use a phrase only you know, with numbers. And never reuse your bank password anywhere else." } },
  { id: 'link-seguro', title: 'Antes de clicar num link', minutes: 3, benefit: 'olhar o endereço antes de abrir', body: 'Passe o dedo ou o mouse sobre o link e leia o endereço. Se não é o site oficial, não abra — me mostre primeiro.' , en: { title: "Before you click a link", benefit: "look at the address before you open it", body: "Hover over the link, or press and hold it, and read the address. If it is not the official website, do not open it. Show me first." } },
  { id: 'whatsapp-golpe', title: 'Golpe do parente no WhatsApp', minutes: 4, benefit: 'confirmar antes de ajudar quem pede dinheiro', body: 'Se um “filho” com número novo pedir Pix, ligue para o número antigo dele antes de qualquer coisa.' , en: { title: "The fake relative scam on WhatsApp", benefit: "check first before helping someone who asks for money", body: "If a so-called son or daughter with a new number asks for money, call their old number before you do anything." } },
  { id: 'govbr', title: 'Usando o Gov.br sem medo', minutes: 6, benefit: 'entrar só pelo endereço oficial gov.br', body: 'O endereço oficial termina em gov.br. Qualquer outro parecido é imitação.' , en: { title: "Using official government websites without fear", benefit: "only enter through the official .gov address", body: "Official government websites end in .gov, like irs.gov or ssa.gov. Anything that only looks similar is an imitation." } },
  { id: 'backup-fotos', title: 'Guardando suas fotos', minutes: 5, benefit: 'não perder as fotos da família', body: 'Foto guardada em dois lugares não se perde. Hoje a gente confere a cópia na nuvem.' , en: { title: "Keeping your photos safe", benefit: "never lose your family photos", body: "A photo saved in two places does not get lost. Today we check the copy in the cloud." } },
];

function localizeLesson(lesson, lang) {
  if (!lesson) return lesson;
  return {
    id: lesson.id, minutes: lesson.minutes,
    title: localized(lesson, 'title', lang),
    benefit: localized(lesson, 'benefit', lang),
    body: localized(lesson, 'body', lang),
  };
}

function lessonForDate(date = new Date(), lang = 'pt') {
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date - start) / 86400000);
  return localizeLesson(LESSONS[dayOfYear % LESSONS.length], lang);
}

/** A aula de amanhã (prévia mostrada depois de concluir a de hoje). */
function nextLesson(date = new Date(), lang = 'pt') {
  const tomorrow = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return lessonForDate(tomorrow, lang);
}



function dateKeyUtc(date) { return date.toISOString().slice(0, 10); }

/**
 * Semana do dojo: últimos 7 dias (terminando hoje) com aula concluída
 * marcada, a partir de completedLessons ({ 'YYYY-MM-DD': lessonId },
 * chaves em UTC, como o Store grava). Streak = dias seguidos com aula,
 * contando de hoje para trás; se hoje ainda não foi feita, a sequência
 * de ontem continua valendo (não quebra antes da aula do dia).
 */
function lessonWeek(completedLessons = {}, date = new Date(), lang = 'pt') {
  const labels = t(lang, 'weekdays');
  const todayUtc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(todayUtc.getTime() - i * 86400000);
    const key = dateKeyUtc(d);
    days.push({
      date: key,
      label: labels[d.getUTCDay()],
      done: Boolean(completedLessons[key]),
      today: i === 0,
    });
  }
  let streak = 0;
  const cursor = new Date(todayUtc);
  if (!completedLessons[dateKeyUtc(cursor)]) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (completedLessons[dateKeyUtc(cursor)]) {
    streak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return { days, streak };
}

module.exports = { LESSONS, lessonForDate, nextLesson, lessonWeek, localizeLesson };
