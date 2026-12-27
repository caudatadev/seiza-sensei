'use strict';
/** Simulated inbox feed — fictional messages only, for the public demo.
 *  Real roadmap: email via connector + Android notification listener with consent.
 *  WhatsApp personal accounts have no official API, so we never automate them. */
const FEED = [
  { channel: 'SMS', from: 'BancoSeguro', text: 'URGENTE: sua conta foi bloqueada. Confirme seus dados agora em banco-seguro-verifica.xyz/login para não perder o acesso.' , en: { channel: "SMS", from: "SecureBank", text: "URGENT: your account has been locked. Confirm your information now at securebank-verify.xyz/login so you do not lose access." } },
  { channel: 'WhatsApp', from: 'Número desconhecido', text: 'Oi pai, troquei de número, meu celular quebrou. Preciso de um favor urgente, pode fazer um Pix pra mim?' , en: { channel: "WhatsApp", from: "Unknown number", text: "Hi Dad, I changed my number, my phone broke. I need an urgent favor. Can you send me money with Zelle?" } },
  { channel: 'E-mail', from: 'Correios Entregas', text: 'Parabéns! Seu pacote está retido. Pague a taxa de liberação em correios-entrega.top/pagar dentro de 2 horas.' , en: { channel: "Email", from: "USPS Delivery", text: "Congratulations! Your package is being held. Pay the release fee at usps-delivery.top/pay within 2 hours." } },
  { channel: 'SMS', from: 'Operadora', text: 'Sua fatura do mês já está disponível no aplicativo oficial da operadora.' , en: { channel: "SMS", from: "Mobile carrier", text: "Your monthly bill is now available in your carrier's official app." } },
  { channel: 'E-mail', from: 'Receita Federal', text: 'Você tem dinheiro esquecido para resgatar. Atualize seu cadastro em receita-resgate.click e informe sua senha do Gov.br.' , en: { channel: "Email", from: "IRS", text: "You have unclaimed money to claim. Update your information at irs-refund-claim.click and enter your IRS account password." } },
];

function messageAt(index, lang = 'pt') {
  const msg = FEED[((index % FEED.length) + FEED.length) % FEED.length];
  if (String(lang).toLowerCase().startsWith('en') && msg.en) {
    return { channel: msg.en.channel, from: msg.en.from, text: msg.en.text };
  }
  return { channel: msg.channel, from: msg.from, text: msg.text };
}

module.exports = { FEED, messageAt };
