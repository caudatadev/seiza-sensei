'use strict';
/**
 * Catálogo curado de golpes conhecidos (Brasil e mundo).
 *
 * Cada tipo traz as frases que o golpista costuma usar, quem ele finge
 * ser, qual é o endereço oficial de verdade e a explicação em linguagem
 * simples. O analyzer casa a mensagem com este catálogo; a memória
 * (lib/scam-memory.js) guarda os golpes já vistos aqui e aprende com eles.
 *
 * phrases: trechos típicos, comparados sem acento e sem caixa.
 * brands: nomes imitados. official: terminações de endereço verdadeiras.
 */

const SCAMS = [
  {
    id: 'falsa-divida-ativa', name: 'golpe da falsa dívida ativa', category: 'governo',
    phrases: ['divida ativa', 'pendencias em seu nome', 'regularize', 'bloqueio de valores', 'contas bancarias', 'descontos de ate', 'portal oficial', 'inscritas na divida', 'contribuinte', 'debito vinculado ao seu cpf', 'acao de cobranca', 'tax debt', 'you owe taxes', 'back taxes', 'warrant for your arrest', 'settle your tax debt'],
    brands: ['receita', 'gov', 'portal'], official: ['gov.br'],
    explanation: 'Finge ser a Receita Federal cobrando uma dívida no seu CPF, com ameaça de bloqueio e desconto para você clicar. A Receita de verdade não cobra assim por mensagem: dívida se consulta no site gov.br, digitado por você.',
    action: 'Não clique. Se quiser conferir, digite gov.br você mesmo no navegador.',
    en: { name: "the fake tax debt scam", explanation: "It pretends to be the IRS collecting a tax debt, with threats and a discount if you click. The real IRS does not collect taxes this way by text message. You check tax debts only on irs.gov, typed by you.", action: "Do not click. If you want to check, type irs.gov yourself in your browser." },
  },
  {
    id: 'falso-gov-beneficio', name: 'golpe do falso benefício do governo', category: 'governo',
    phrases: ['dinheiro esquecido', 'beneficio liberado', 'auxilio liberado', 'resgate seu beneficio', 'valores a receber', 'saque disponivel', 'beneficio aprovado', 'consulta de beneficios', 'unclaimed money', 'government benefit', 'claim your benefit', 'unclaimed funds', 'stimulus check'],
    brands: ['gov', 'caixa', 'inss'], official: ['gov.br', 'caixa.gov.br'],
    explanation: 'Promete dinheiro do governo esperando por você e manda clicar para resgatar. Benefício de verdade se consulta no gov.br ou no aplicativo oficial, nunca por link de mensagem.',
    action: 'Não clique. Consulte só pelo gov.br digitado por você ou na agência.',
    en: { name: "the fake government benefit scam", explanation: "It promises government money waiting for you and tells you to click to claim it. A real benefit is checked on the official government website, never through a link in a message.", action: "Do not click. Check only on the official government website, typed by you." },
  },
  {
    id: 'falso-inss-fgts', name: 'golpe do falso INSS ou FGTS', category: 'governo',
    phrases: ['revisao do beneficio', 'fgts liberado', 'saque do fgts', 'aposentadoria bloqueada', 'prova de vida', 'beneficio suspenso', 'atualize seus dados no inss', 'saldo do fgts', 'social security benefits suspended', 'your social security number has been suspended', 'your benefits will be suspended', 'retirement account alert'],
    brands: ['inss', 'fgts', 'caixa'], official: ['gov.br', 'caixa.gov.br'],
    explanation: 'Usa INSS ou FGTS como isca para pegar seus dados ou uma taxa. INSS e Caixa não pedem dados nem pagamento por mensagem.',
    action: 'Não clique nem pague taxa. Use o aplicativo Meu INSS ou a agência.',
    en: { name: "the fake Social Security scam", explanation: "It uses Social Security or retirement money as bait to steal your information or charge a fee. Social Security does not ask for personal information or payment by text message.", action: "Do not click and do not pay any fee. Use the official Social Security website or call them yourself." },
  },
  {
    id: 'correios-taxa', name: 'golpe dos Correios e da encomenda retida', category: 'entrega',
    phrases: ['encomenda retida', 'objeto retido', 'taxa de entrega', 'pague a taxa', 'alfandega', 'endereco incompleto', 'sua encomenda', 'rastreie seu pedido', 'taxa alfandegaria', 'package is being held', 'pay the delivery fee', 'delivery fee', 'package held at customs', 'incomplete address', 'your package could not be delivered'],
    brands: ['correios'], official: ['correios.com.br'],
    explanation: 'Diz que sua encomenda ficou retida e pede uma taxinha para liberar. Os Correios não cobram taxa por link de SMS ou WhatsApp.',
    action: 'Não pague. Rastreie só em correios.com.br, digitado por você.',
    en: { name: "the fake package delivery scam", explanation: "It says your package is being held and asks for a small fee to release it. USPS and other delivery companies do not charge a fee through a link in a text message.", action: "Do not pay. Track your package only on usps.com, typed by you." },
  },
  {
    id: 'falsa-central-banco', name: 'golpe da falsa central do banco', category: 'banco',
    phrases: ['central de seguranca', 'compra suspeita', 'movimentacao suspeita', 'ligamos do banco', 'fale com o gerente', 'transacao nao reconhecida', 'confirme se foi voce', 'setor de fraudes', 'suspicious purchase', 'fraud department', 'did you make this purchase', 'unrecognized transaction', 'calling from your bank', 'suspicious activity on your card'],
    brands: ['banco', 'bradesco', 'itau', 'santander', 'caixa', 'nubank'], official: ['bradesco.com.br', 'itau.com.br', 'santander.com.br', 'caixa.gov.br', 'nubank.com.br'],
    explanation: 'Finge ser a central do banco avisando de compra suspeita, para você entregar senha ou fazer Pix de "proteção". Banco de verdade nunca pede isso.',
    action: 'Desligue e ligue você para o número atrás do cartão.',
    en: { name: "the fake bank fraud department scam", explanation: "It pretends to be your bank's fraud department warning you about a suspicious purchase, so you give your password or move money to a so-called safe account. A real bank never asks for that.", action: "Hang up and call the number on the back of your card yourself." },
  },
  {
    id: 'banco-bloqueio-cadastro', name: 'golpe do bloqueio e atualização do banco', category: 'banco',
    phrases: ['conta sera bloqueada', 'atualize seu cadastro', 'cadastro desatualizado', 'acesso suspenso', 'valide sua identidade', 'regularize sua conta', 'token expirado', 'chave de seguranca vencida', 'your account will be locked', 'update your information', 'your account will be closed', 'verify your identity now', 'your access has been suspended'],
    brands: ['banco', 'bradesco', 'itau', 'santander', 'caixa', 'nubank'], official: ['bradesco.com.br', 'itau.com.br', 'santander.com.br', 'caixa.gov.br', 'nubank.com.br'],
    explanation: 'Ameaça bloquear sua conta se você não atualizar dados pelo link. O link leva a uma página falsa que rouba sua senha.',
    action: 'Não clique. Abra o aplicativo do banco do jeito de sempre.',
    en: { name: "the fake account locked scam", explanation: "It threatens to lock your account if you do not update your information through the link. The link goes to a fake page that steals your password.", action: "Do not click. Open your bank app the way you always do." },
  },
  {
    id: 'falso-parente-pix', name: 'golpe do falso parente no número novo', category: 'familia',
    phrases: ['troquei de numero', 'meu celular quebrou', 'salva meu numero novo', 'preciso de um favor', 'pode fazer um pix', 'depois te devolvo', 'to sem acesso ao banco', 'oi pai', 'oi mae', 'hi dad', 'hi mom', 'i changed my number', 'new number', 'my phone broke', 'can you send me money', 'i will pay you back', 'save my new number'],
    brands: [], official: [],
    explanation: 'Finge ser filho ou parente com número novo pedindo Pix urgente. É o golpe mais comum contra pai e mãe.',
    action: 'Ligue para o número antigo da pessoa antes de qualquer Pix.',
    en: { name: "the fake relative with a new number scam", explanation: "It pretends to be your child or a relative with a new number asking for urgent money. This is one of the most common scams against parents.", action: "Call the person's old number before sending any money." },
  },
  {
    id: 'voz-clonada', name: 'golpe da voz clonada', category: 'familia',
    phrases: ['audio do seu filho', 'reconhece minha voz', 'fui sequestrado', 'preciso de dinheiro agora', 'nao liga pra policia', 'estou em perigo', 'manda o pix que eu explico', 'i need money now', 'do not call the police', 'i am in danger', 'recognize my voice', 'send the money and i will explain'],
    brands: [], official: [],
    explanation: 'Hoje dá para imitar a voz de alguém com poucos segundos de áudio. Voz conhecida pedindo dinheiro urgente não prova nada.',
    action: 'Desligue e ligue para o número de sempre da pessoa.',
    en: { name: "the cloned voice scam", explanation: "Today, a scammer can copy someone's voice with just a few seconds of audio. A familiar voice asking for urgent money proves nothing.", action: "Hang up and call the person's usual number yourself." },
  },
  {
    id: 'falso-sequestro', name: 'golpe do falso sequestro', category: 'familia',
    phrases: ['seu filho esta comigo', 'sequestramos', 'pague o resgate', 'nao desligue', 'sem policia', 'deposite agora', 'vamos machucar', 'we have your son', 'we kidnapped', 'pay the ransom', 'do not hang up', 'we will hurt him'],
    brands: [], official: [],
    explanation: 'Liga dizendo que sequestrou alguém da família e exige depósito na pressa. Quase sempre é blefe de presídio.',
    action: 'Desligue e ligue para a pessoa supostamente sequestrada.',
    en: { name: "the fake kidnapping scam", explanation: "Someone calls saying they kidnapped a family member and demands money right away. Almost every time, it is a lie meant to scare you into paying fast.", action: "Hang up and call the family member who was supposedly kidnapped." },
  },
  {
    id: 'codigo-whatsapp', name: 'golpe do código do WhatsApp', category: 'conta',
    phrases: ['codigo de 6 digitos', 'codigo que chegou', 'me passa o codigo', 'codigo de verificacao', 'confirme o codigo', 'enviamos um codigo', 'para confirmar sua conta', 'verification code', '6-digit code', 'send me the code', 'code we sent you', 'confirm the code', 'we sent you a code'],
    brands: ['whatsapp'], official: ['whatsapp.com'],
    explanation: 'Pede o código que chegou no seu celular. Com ele, o golpista rouba seu WhatsApp e pede dinheiro aos seus contatos.',
    action: 'Nunca passe código nenhum para ninguém. Nem para "suporte".',
    en: { name: "the fake verification code scam", explanation: "It asks for the code that arrived on your phone. With that code, the scammer steals your WhatsApp account and asks your contacts for money.", action: "Never give any code to anyone. Not even to someone claiming to be support." },
  },
  {
    id: 'falso-suporte', name: 'golpe do falso suporte', category: 'conta',
    phrases: ['suporte do whatsapp', 'sua conta sera desativada', 'violacao dos termos', 'suporte do instagram', 'conta verificada', 'selo de verificacao', 'recupere sua conta', 'your account will be deleted', 'your account will be deactivated', 'violation of our terms', 'recover your account', 'verified badge'],
    brands: ['whatsapp', 'instagram', 'facebook', 'meta'], official: ['whatsapp.com', 'instagram.com', 'facebook.com', 'meta.com'],
    explanation: 'Finge ser o suporte da rede social ameaçando desativar sua conta. Suporte de verdade não chama por mensagem pedindo código.',
    action: 'Não responda. Ajustes de conta só dentro do aplicativo oficial.',
    en: { name: "the fake support team scam", explanation: "It pretends to be support from a social media app and threatens to delete your account. Real support does not message you asking for a code.", action: "Do not reply. Account settings belong only inside the official app." },
  },
  {
    id: 'mao-fantasma', name: 'golpe da mão fantasma (acesso remoto)', category: 'banco',
    phrases: ['instale o aplicativo', 'acesso remoto', 'compartilhe sua tela', 'anydesk', 'teamviewer', 'vou te ajudar a cancelar', 'instale para sua seguranca', 'nao desligue o celular', 'install this app', 'remote access', 'share your screen', 'let me help you cancel it', 'install it for your safety', 'do not hang up the phone'],
    brands: ['banco'], official: [],
    explanation: 'Convence você a instalar um programa que dá controle do seu celular ao golpista. Ele mexe no seu banco como se fosse você.',
    action: 'Nunca instale aplicativo a pedido de quem ligou. Desligue.',
    en: { name: "the fake remote access scam", explanation: "It talks you into installing an app that gives the scammer control of your phone. Then they use your bank app as if they were you.", action: "Never install an app because a caller told you to. Hang up." },
  },
  {
    id: 'motoboy-cartao', name: 'golpe do motoboy do cartão', category: 'banco',
    phrases: ['cartao clonado', 'motoboy vai buscar', 'entregue seu cartao', 'corte o cartao ao meio', 'recolher o cartao', 'cartao comprometido', 'your card was cloned', 'a courier will pick up your card', 'hand over your card', 'cut your card in half', 'your card has been compromised'],
    brands: ['banco'], official: [],
    explanation: 'Diz que o cartão foi clonado e manda um motoboy buscar. Banco nenhum recolhe cartão em casa.',
    action: 'Não entregue nada. Ligue para o número atrás do cartão.',
    en: { name: "the fake card courier scam", explanation: "It says your card was cloned and sends a courier to pick it up at your home. No bank ever collects cards from your house.", action: "Do not hand over anything. Call the number on the back of your card." },
  },
  {
    id: 'boleto-falso', name: 'golpe do boleto falso', category: 'pagamento',
    phrases: ['boleto atualizado', 'segunda via do boleto', 'boleto em aberto', 'pague com desconto', 'codigo de barras', 'fatura vencida', 'negocie sua divida', 'boleto com desconto', 'updated bill', 'overdue invoice', 'second copy of your bill', 'settle your debt', 'pay your bill with a discount'],
    brands: [], official: [],
    explanation: 'Manda boleto com desconto ou segunda via. O dinheiro vai para a conta do golpista, e a dívida de verdade continua.',
    action: 'Pegue a segunda via só no aplicativo ou site oficial da empresa.',
    en: { name: "the fake bill payment scam", explanation: "It sends a bill with a discount or a new copy of a bill you owe. The money goes to the scammer, and your real bill is still unpaid.", action: "Get your bill only in the company's official app or website." },
  },
  {
    id: 'ipva-multa-cnh', name: 'golpe do IPVA, multa ou CNH falsa', category: 'governo',
    phrases: ['ipva com desconto', 'multa em aberto', 'cnh suspensa', 'pontos na cnh', 'licenciamento vencido', 'iptu com desconto', 'debito do veiculo', 'regularize seu veiculo', 'unpaid traffic ticket', 'your license has been suspended', 'points on your license', 'vehicle registration expired', 'pay your fine now'],
    brands: ['detran', 'gov'], official: ['gov.br'],
    explanation: 'Usa IPVA, multa ou CNH como isca, com desconto para pagar pelo link. Órgão de trânsito não cobra assim por mensagem.',
    action: 'Consulte só no site do Detran do seu estado, digitado por você.',
    en: { name: "the fake traffic ticket scam", explanation: "It uses a traffic ticket, a fine, or your driver's license as bait, with a discount if you pay through the link. The DMV does not collect fines this way by text message.", action: "Check only on your state DMV website, typed by you." },
  },
  {
    id: 'falso-advogado', name: 'golpe do falso advogado', category: 'justica',
    phrases: ['seu processo foi ganho', 'taxa do processo', 'alvara liberado', 'custas judiciais', 'escritorio de advocacia', 'valor da causa', 'pague a taxa para liberar', 'you won your case', 'court fees', 'pay the fee to release your money', 'law firm', 'your settlement is ready'],
    brands: [], official: [],
    explanation: 'Finge ser advogado dizendo que você ganhou um processo, mas precisa pagar uma taxa antes. Taxa antes de receber é sinal clássico.',
    action: 'Ligue para o advogado pelo número que você já tinha.',
    en: { name: "the fake lawyer scam", explanation: "It pretends to be a lawyer saying you won a case, but you must pay a fee first. Paying a fee before you receive anything is a classic warning sign.", action: "Call your lawyer at the number you already had." },
  },
  {
    id: 'emprestimo-taxa', name: 'golpe do empréstimo com taxa antecipada', category: 'dinheiro',
    phrases: ['emprestimo aprovado', 'credito consignado', 'taxa de liberacao', 'sem consulta ao spc', 'dinheiro na conta hoje', 'pague a taxa e receba', 'limite pre aprovado', 'loan approved', 'pay the release fee', 'no credit check', 'money in your account today', 'pre-approved loan', 'pay the fee and receive your loan'],
    brands: [], official: [],
    explanation: 'Promete empréstimo fácil, mas pede uma taxa antes de liberar. Empréstimo de verdade desconta tudo depois, nunca cobra antes.',
    action: 'Não pague taxa nenhuma. Procure seu banco pelo canal oficial.',
    en: { name: "the fake loan fee scam", explanation: "It promises an easy loan, but asks for a fee before releasing the money. A real loan takes its costs out later. It never charges you first.", action: "Do not pay any fee. Go to your own bank through its official channels." },
  },
  {
    id: 'loja-falsa', name: 'golpe da loja falsa', category: 'compra',
    phrases: ['preco imperdivel', 'ultimas unidades', '90% de desconto', 'liquidacao total', 'frete gratis hoje', 'pague no pix e ganhe', 'estoque acabando', 'unbeatable price', 'last units', '90% off', 'clearance sale', 'free shipping today', 'almost sold out'],
    brands: [], official: [],
    explanation: 'Loja com preço bom demais para ser verdade, pagando no Pix. A mercadoria nunca chega.',
    action: 'Desconfie de preço milagroso. Compre em loja conhecida.',
    en: { name: "the fake online store scam", explanation: "A store with prices that are too good to be true, asking for payment right away. The product never arrives.", action: "Be suspicious of miracle prices. Buy from a store you know." },
  },
  {
    id: 'premio-taxa', name: 'golpe do prêmio com taxa', category: 'dinheiro',
    phrases: ['voce ganhou', 'foi sorteado', 'resgate seu premio', 'taxa de envio do premio', 'ganhador do sorteio', 'premio aguardando', 'confirme para receber', 'you won a prize', 'claim your prize', 'your prize is waiting', 'pay the shipping fee for your prize', 'winner of the sweepstakes', 'confirm to receive your prize'],
    brands: [], official: [],
    explanation: 'Diz que você ganhou um prêmio, mas precisa pagar taxa ou passar dados para receber. Quem ganhou não paga para ganhar.',
    action: 'Não pague nem passe dados. Prêmio que você não disputou não existe.',
    en: { name: "the fake prize scam", explanation: "It says you won a prize, but you must pay a fee or give your information to receive it. A real winner does not pay to win.", action: "Do not pay and do not give your information. A prize you never entered does not exist." },
  },
  {
    id: 'investimento-tarefas', name: 'golpe do investimento e das tarefas', category: 'dinheiro',
    phrases: ['renda extra', 'ganhe por tarefa', 'curtir videos e ganhar', 'investimento garantido', 'lucro diario', 'deposite e dobre', 'plataforma de investimentos', 'saque apos depositar', 'extra income', 'earn money doing tasks', 'like videos and earn', 'guaranteed investment', 'daily profit', 'deposit and double your money'],
    brands: [], official: [],
    explanation: 'Promete ganhar dinheiro com tarefas simples ou investimento garantido, e pede depósito para sacar. O depósito some.',
    action: 'Não deposite. Dinheiro fácil e garantido não existe.',
    en: { name: "the fake investment and tasks scam", explanation: "It promises easy money from simple tasks or a guaranteed investment, then asks for a deposit before you can take money out. The deposit disappears.", action: "Do not deposit anything. Easy, guaranteed money does not exist." },
  },
  {
    id: 'romance', name: 'golpe do romance', category: 'familia',
    phrases: ['meu amor', 'estou no exterior', 'preciso de ajuda para voltar', 'envie dinheiro', 'presente retido na alfandega', 'quero te conhecer pessoalmente', 'minha conta esta bloqueada', 'my love', 'i am overseas', 'help me come home', 'send me money for a ticket', 'gift held at customs', 'i want to meet you in person'],
    brands: [], official: [],
    explanation: 'Cria um namoro pela internet e, depois da confiança, pede dinheiro para passagem, presente retido ou emergência.',
    action: 'Nunca mande dinheiro para quem você só conhece pela tela.',
    en: { name: "the fake romance scam", explanation: "Someone builds a relationship with you online and, once you trust them, asks for money for a ticket, a held gift, or an emergency.", action: "Never send money to someone you only know through a screen." },
  },
  {
    id: 'emprego-falso', name: 'golpe do emprego falso', category: 'trabalho',
    phrases: ['vaga de emprego', 'foi selecionado', 'taxa do exame admissional', 'curso obrigatorio pago', 'trabalhe de casa', 'salario alto sem experiencia', 'envie seus documentos', 'you were selected for the job', 'pay for the medical exam', 'mandatory paid training', 'high salary no experience', 'send your documents'],
    brands: [], official: [],
    explanation: 'Oferece emprego fácil e pede taxa de exame ou curso antes de contratar. Empresa de verdade não cobra de quem vai contratar.',
    action: 'Não pague taxa para trabalhar. Pesquise a empresa fora da mensagem.',
    en: { name: "the fake job scam", explanation: "It offers an easy job and asks you to pay for an exam or training before you start. A real company does not charge the person it is hiring.", action: "Do not pay to get a job. Research the company outside the message." },
  },
  {
    id: 'pix-engano', name: 'golpe do Pix por engano', category: 'pagamento',
    phrases: ['pix por engano', 'transferi errado', 'devolve o pix', 'caiu na sua conta', 'foi engano devolve', 'estorno do pix', 'sent money by mistake', 'i sent it by accident', 'please send it back', 'it landed in your account by mistake', 'refund the payment'],
    brands: [], official: [],
    explanation: 'Diz que mandou Pix por engano e pede devolução para outra chave. Você devolve o seu dinheiro e o dele era falso ou volta pelo banco.',
    action: 'Não devolva por conta própria. Fale com seu banco.',
    en: { name: "the fake mistaken payment scam", explanation: "Someone says they sent you money by mistake and asks you to send it back to a different account. You send your own money, and theirs was fake or gets reversed by the bank.", action: "Do not send it back on your own. Talk to your bank first." },
  },
  {
    id: 'comprovante-pix-falso', name: 'golpe do comprovante de Pix falso', category: 'pagamento',
    phrases: ['comprovante do pix', 'ja fiz o pix', 'segue o comprovante', 'pagamento realizado', 'pix agendado', 'confere ai o comprovante', 'payment receipt', 'i already paid', 'here is the receipt', 'payment sent', 'check the receipt', 'scheduled payment'],
    brands: [], official: [],
    explanation: 'Manda comprovante bonito de Pix que nunca caiu. Comprovante se faz em aplicativo de edição em minutos.',
    action: 'Só entregue depois de ver o dinheiro na sua conta, no seu aplicativo.',
    en: { name: "the fake payment receipt scam", explanation: "Someone sends a nice-looking receipt for a payment that never arrived. A fake receipt can be made in minutes with an editing app.", action: "Only hand anything over after you see the money in your account, in your own bank app." },
  },
  {
    id: 'falso-medico', name: 'golpe do falso médico ou exame', category: 'saude',
    phrases: ['resultado do exame', 'seu exame ficou pronto', 'plano de saude', 'taxa do exame', 'consulta confirmada', 'hospital ligando', 'parente internado', 'your test results are ready', 'lab results', 'health insurance alert', 'pay for your exam', 'your relative is in the hospital', 'appointment confirmed'],
    brands: [], official: [],
    explanation: 'Usa exame, hospital ou plano de saúde para assustar e pedir pagamento ou dados.',
    action: 'Ligue para o hospital ou laboratório pelo número conhecido.',
    en: { name: "the fake doctor scam", explanation: "It uses a lab test, a hospital, or health insurance to scare you into paying or giving your information.", action: "Call the hospital or lab at the number you already know." },
  },
  {
    id: 'pedagio-multa', name: 'golpe do pedágio e da multa (toll)', category: 'governo',
    phrases: ['unpaid toll', 'toll balance', 'pedagio em aberto', 'multa de pedagio', 'pay your toll', 'final notice toll', 'evite multa maior', 'toll payment due', 'outstanding toll balance', 'avoid a bigger fine'],
    brands: ['detran', 'gov'], official: ['gov.br'],
    explanation: 'Cobra pedágio ou multa em aberto por mensagem, muito comum também fora do Brasil. Concessionária não cobra assim por SMS.',
    action: 'Não clique. Consulte no site oficial da concessionária ou do Detran.',
    en: { name: "the fake unpaid toll scam", explanation: "It charges you for an unpaid toll or fine by text message. Toll agencies do not collect money this way by text.", action: "Do not click. Check on the toll agency's official website." },
  },
  {
    id: 'tax-refund', name: 'golpe da restituição de imposto falsa', category: 'governo',
    phrases: ['tax refund', 'irs refund', 'hmrc', 'restituicao do imposto', 'imposto de renda a restituir', 'refund pending', 'claim your refund', 'your tax refund', 'refund is pending', 'tax refund pending', 'claim your tax refund'],
    brands: ['irs', 'hmrc', 'receita', 'gov'], official: ['gov.br', 'irs.gov', 'gov.uk'],
    explanation: 'Promete restituição de imposto pelo link. Receita de nenhum país devolve dinheiro pedindo dados por mensagem.',
    action: 'Não clique. Restituição se acompanha no canal oficial.',
    en: { name: "the fake tax refund scam", explanation: "It promises a tax refund through a link. No tax agency in any country sends refunds by asking for your information in a message.", action: "Do not click. Follow your refund only through official channels, like irs.gov." },
  },
  {
    id: 'delivery-internacional', name: 'golpe da entrega internacional falsa', category: 'entrega',
    phrases: ['dhl', 'usps', 'fedex', 'package held', 'delivery failed', 'redelivery fee', 'customs fee', 'your parcel', 'your package is on hold', 'pay the customs fee', 'delivery attempt failed', 'reschedule your delivery'],
    brands: ['dhl', 'usps', 'fedex', 'ups'], official: ['dhl.com', 'usps.com', 'fedex.com', 'ups.com'],
    explanation: 'Finge ser transportadora internacional cobrando taxa de entrega ou alfândega pelo link.',
    action: 'Não pague. Rastreie no site oficial da transportadora.',
    en: { name: "the fake international delivery scam", explanation: "It pretends to be a delivery company charging a delivery or customs fee through a link.", action: "Do not pay. Track your package on the delivery company's official website." },
  },
  {
    id: 'bank-alert-internacional', name: 'golpe do alerta de banco internacional', category: 'banco',
    phrases: ['unusual activity', 'verify your account', 'account suspended', 'suspicious login', 'confirm your identity', 'bank alert', 'immediate action required', 'suspicious activity on your account', 'unauthorized login', 'verify your account now'],
    brands: ['bank', 'paypal', 'chase', 'wells'], official: ['paypal.com'],
    explanation: 'Alerta de banco em inglês pedindo verificação urgente pelo link. É phishing clássico, igual no mundo inteiro.',
    action: 'Não clique. Abra o aplicativo do banco do jeito de sempre.',
    en: { name: "the fake bank alert scam", explanation: "A bank alert asking you to verify your account urgently through a link. This is classic phishing, the same all over the world.", action: "Do not click. Open your bank app the way you always do." },
  },
  {
    id: 'job-offer', name: 'golpe da oferta de emprego internacional', category: 'trabalho',
    phrases: ['job offer', 'work from home', 'earn per day', 'hiring now', 'no experience needed', 'whatsapp us to apply', 'daily salary', 'earn money from home', 'apply on whatsapp', 'daily pay', 'hiring immediately'],
    brands: [], official: [],
    explanation: 'Oferta de emprego fácil com salário alto, chamando para o WhatsApp. Depois pede taxa ou seus dados.',
    action: 'Não pague nada para trabalhar e não envie documentos.',
    en: { name: "the fake job offer scam", explanation: "An easy job offer with high pay that moves the conversation to WhatsApp. Then it asks for a fee or your personal documents.", action: "Do not pay anything to get a job, and do not send your documents." },
  },
  {
    id: 'qr-phishing', name: 'golpe do QR code falso', category: 'pagamento',
    phrases: ['escaneie o qr code', 'qr code para pagar', 'aponte a camera', 'pague pelo qr', 'scan to pay', 'qr de pagamento', 'scan the qr code', 'point your camera', 'pay with this qr code', 'qr code to pay'],
    brands: [], official: [],
    explanation: 'QR code colado ou enviado pode levar a página falsa ou Pix para o golpista. O desenho não mostra o destino.',
    action: 'Confira o nome de quem recebe antes de confirmar qualquer pagamento.',
    en: { name: "the fake QR code scam", explanation: "A QR code that is pasted over a real one, or sent to you, can lead to a fake page or send your payment to a scammer. The picture does not show where it goes.", action: "Check the name of the person receiving the money before you confirm any payment." },
  },
  {
    id: 'crypto-giveaway', name: 'golpe do sorteio de criptomoeda', category: 'dinheiro',
    phrases: ['bitcoin giveaway', 'double your bitcoin', 'send crypto', 'elon musk giveaway', 'free crypto', 'dobre suas criptomoedas', 'sorteio de bitcoin', 'double your crypto', 'send bitcoin and get double', 'free bitcoin', 'crypto giveaway'],
    brands: [], official: [],
    explanation: 'Promete dobrar criptomoeda ou sorteio de famoso. Quem manda, perde. Ninguém devolve o dobro.',
    action: 'Não envie nada. Sorteio que pede depósito é golpe.',
    en: { name: "the fake crypto giveaway scam", explanation: "It promises to double your cryptocurrency, or a giveaway from a famous person. If you send crypto, you lose it. Nobody sends back double.", action: "Do not send anything. A giveaway that asks for a deposit is a scam." },
  },
];

/** Marcas/órgãos e seus endereços oficiais, para pegar domínio imitador. */
const BRAND_DOMAINS = [
  { token: 'gov', official: ['gov.br'] },
  { token: 'receita', official: ['gov.br'] },
  { token: 'inss', official: ['gov.br'] },
  { token: 'fgts', official: ['gov.br', 'caixa.gov.br'] },
  { token: 'detran', official: ['gov.br'] },
  { token: 'correios', official: ['correios.com.br'] },
  { token: 'caixa', official: ['caixa.gov.br', 'caixa.com.br'] },
  { token: 'bradesco', official: ['bradesco.com.br'] },
  { token: 'itau', official: ['itau.com.br'] },
  { token: 'santander', official: ['santander.com.br'] },
  { token: 'nubank', official: ['nubank.com.br'] },
  { token: 'whatsapp', official: ['whatsapp.com'] },
  { token: 'instagram', official: ['instagram.com'] },
  { token: 'paypal', official: ['paypal.com'] },
  { token: 'dhl', official: ['dhl.com'] },
  { token: 'usps', official: ['usps.com'] },
  { token: 'fedex', official: ['fedex.com'] },
  { token: 'irs', official: ['irs.gov'] },
  { token: 'hmrc', official: ['gov.uk'] },
];

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ');
}

module.exports = { SCAMS, BRAND_DOMAINS, normalize };
