'use strict';
const it = {
  skip:'Vai al contenuto', language:'Lingua', nServices:'Servizi', nApproach:'Metodo', nMember:'Abbonamenti',
  join:'Unisciti su Telegram', heroLabel:'Community di trading Forex e oro', hero1:'Fai trading con un piano.', hero2:'Non d’impulso.',
  heroText:'Esplora idee operative strutturate per Forex e oro. Valuta il setup, i livelli e il rischio prima di decidere se aprire una posizione.',
  heroJoin:'Scopri la community', heroPlans:'Vedi gli abbonamenti', heroFoot:'FOREX · ORO · TELEGRAM', heroRisk:'Il trading comporta rischi. I rendimenti non sono garantiti.',
  serviceLabel:'L’offerta di Drew FX', serviceTitle:'Trova ciò che fa per te.', serviceIntro:'Parti dalla community, scopri la Signal Room premium o parla con il team di automazione e copy trading.',
  freeTitle:'La community', freeText:'Un punto di partenza gratuito su Telegram per aggiornamenti Drew FX, commenti di mercato e per conoscere il team.',freeLink:'Apri la community',
  signalTitle:'Signal Room', signalText:'Idee operative premium su Forex e oro con livelli di ingresso, stop-loss e take-profit, oltre ad analisi e supporto.',signalLink:'Scopri cosa è incluso',
  copyTitle:'Copy trading ed EA', copyText:'Chiedi informazioni sul copy trading e sugli Expert Advisor, inclusi i requisiti di configurazione e i controlli del rischio.',copyLink:'Contatta il team',
  approachLabel:'Dentro la Signal Room', approachTitle:'Valuta il setup. Conosci il rischio.',
  plan1:'Comprendi il punto di ingresso',plan1Text:'Controlla le condizioni e il livello di prezzo prima di aprire una posizione.',
  plan2:'Capisci quando l’idea non è più valida',plan2Text:'Considera lo stop-loss indicato nel tuo piano di rischio. Non garantisce il prezzo finale di uscita.',
  plan3:'Pianifica l’uscita prima di entrare',plan3Text:'Valuta il livello di take-profit rispetto al rischio e decidi se il setup è adatto a te.',
  exMark:'ESEMPIO ILLUSTRATIVO',exPill:'Anatomia del setup',legendTarget:'Take-profit',legendEntry:'Ingresso',legendStop:'Stop-loss',
  exNote:'Grafico didattico. Non rappresenta dati di mercato, segnali in tempo reale o risultati.',
  priceLabel:'Abbonamenti',priceTitle:'Accesso alla Signal Room.',priceIntro:'Inizia con l’accesso mensile alla Signal Room. Per una soluzione più ampia, chiedi al team di All Access.',
  pricePrimaryLabel:'Abbonamento mensile',month:'/ mese',perk1:'Segnali premium su Forex e oro',perk2:'Livelli di ingresso, stop-loss e take-profit',perk3:'Analisi di mercato e supporto su Telegram',
  getAccess:'Apri il checkout su Telegram',priceSecondaryLabel:'Su richiesta',allAccess:'All Access',custom:'Prezzo su misura',
  customCopy:'Parla con il team dell’accesso alla Signal Room, del supporto e della configurazione più adatta. Conferma cosa è incluso e le condizioni prima di pagare.',
  askTeam:'Scrivi al team', checkoutNote:'Il pagamento avviene su Telegram. Verifica il prezzo finale e le condizioni dell’abbonamento prima di pagare.',
  faqLabel:'Da sapere',faqTitle:'Prima di iscriverti.',faqIntro:'Hai ancora dubbi? Chiedi direttamente al team Drew FX su Telegram.',
  q1:'Posso conoscere Drew FX gratuitamente?',a1:'Sì. La community Telegram è il punto di partenza gratuito. La Signal Room premium è un abbonamento mensile separato.',
  q2:'Cosa include un’idea della Signal Room?',a2:'Un setup tipico indica lo strumento e i livelli di ingresso, stop-loss e take-profit. Decidi tu se e come operare.',
  q3:'Copy trading ed EA sono inclusi?',a3:'Chiedi informazioni separatamente. Conferma compatibilità, configurazione, costi e controlli del rischio prima di utilizzare questi servizi.',
  q4:'I segnali garantiscono risultati?',a4:'No. Il Forex e l’oro possono muoversi rapidamente e la leva può amplificare le perdite. Le operazioni passate non prevedono i risultati futuri.',
  footerText:'Idee operative su Forex e oro. Una community che valorizza preparazione e consapevolezza del rischio.',
  connect:'Contatti',community:'Community Telegram',channel:'Canale Drew FX Hub',info:'Informazioni',privacy:'Informativa sulla privacy',terms:'Informazioni sull’abbonamento',
  risk:'Avvertenza sui rischi',footerRisk:'Il trading comporta rischi e potresti perdere denaro. Queste informazioni non sono consulenza finanziaria personalizzata.',close:'Chiudi'
};
const policy = {
  en:{
    privacy:['Privacy notice','This preview does not ask you to enter account, payment or contact details. It stores your language preference in this browser. The host and font provider may process connection data. External links take you to separate services such as Telegram, whose own privacy terms apply. Ask Drew FX for the current privacy policy before sharing personal information.'],
    terms:['Membership information','The listed price is $70 per month for the Signal Room. Confirm the actual price, currency, renewal, cancellation and refund terms with Drew FX in Telegram before paying. All Access and automation services are quoted separately.'],
    risk:['Risk disclosure','Forex and gold trading involve significant risk and may result in loss. Leverage can magnify gains and losses, and stop-loss orders may execute at a different price than intended. Signals and examples are informational, not personalized investment advice or a guarantee of results. Copy trading and automation do not remove market or execution risk.']
  },
  it:{
    privacy:['Informativa sulla privacy','Questa anteprima non richiede dati di accesso, pagamento o contatto. Memorizza la tua lingua in questo browser. Il servizio di hosting e il fornitore dei font possono trattare dati di connessione. Ai link esterni, come Telegram, si applicano le informative dei rispettivi servizi. Chiedi a Drew FX l’informativa aggiornata prima di condividere dati personali.'],
    terms:['Informazioni sull’abbonamento','Il prezzo indicato per la Signal Room è di 70 dollari al mese. Prima di pagare, conferma con Drew FX su Telegram prezzo effettivo, valuta, rinnovo, cancellazione e rimborsi. All Access e i servizi automatizzati sono quotati separatamente.'],
    risk:['Avvertenza sui rischi','Il trading su Forex e oro comporta rischi significativi e può causare perdite. La leva può amplificare guadagni e perdite; gli stop-loss possono essere eseguiti a un prezzo diverso da quello previsto. Segnali ed esempi sono informativi e non rappresentano consulenza personalizzata o garanzia di risultati. Copy trading e automazione non eliminano i rischi di mercato o di esecuzione.']
  }
};
const copy = [...document.querySelectorAll('[data-i]')];
const english = new Map(copy.map(el => [el, el.innerHTML]));
const select = document.querySelector('#language');
const chartTitle = document.querySelector('#chart-title');
const originalChartTitle = chartTitle.textContent;
const menu = document.querySelector('.menu');
const nav = document.querySelector('#navigation');
function setLanguage(value){
  const lang = value === 'it' ? 'it' : 'en';
  document.documentElement.lang = lang;
  select.value = lang;
  for(const el of copy){
    if(lang === 'it' && Object.hasOwn(it,el.dataset.i)) el.textContent=it[el.dataset.i];
    else el.innerHTML=english.get(el);
  }
  chartTitle.textContent=lang==='it'?'Grafico a candele illustrativo con livelli di take-profit, ingresso e stop-loss':originalChartTitle;
  nav.setAttribute('aria-label',lang==='it'?'Navigazione principale':'Main navigation');
  document.querySelector('.close').setAttribute('aria-label',lang==='it'?'Chiudi':'Close');
  try{localStorage.setItem('drew-fx-language',lang);}catch{}
}
let initial='en';
try{initial=localStorage.getItem('drew-fx-language')||'en';}catch{}
setLanguage(initial);
select.addEventListener('change',()=>setLanguage(select.value));
function closeMenu(focus=false){
  delete nav.dataset.open; menu.setAttribute('aria-expanded','false');
  if(focus) menu.focus();
}
menu.addEventListener('click',()=>{
  if(menu.getAttribute('aria-expanded')==='true') closeMenu();
  else {nav.dataset.open='true';menu.setAttribute('aria-expanded','true');}
});
nav.addEventListener('click',(ev)=>{if(ev.target.closest('a'))closeMenu();});
document.addEventListener('keydown',(ev)=>{if(ev.key==='Escape'&&menu.getAttribute('aria-expanded')==='true')closeMenu(true);});
window.matchMedia('(max-width:760px)').addEventListener('change',()=>closeMenu());
const dialog=document.querySelector('#policy');
document.querySelectorAll('[data-policy]').forEach(button=>button.addEventListener('click',()=>{
  const [title,content]=policy[document.documentElement.lang][button.dataset.policy];
  document.querySelector('#policy-title').textContent=title;
  document.querySelector('#policy-content').textContent=content;
  dialog.showModal();
}));
document.querySelector('[data-close]').addEventListener('click',()=>dialog.close());
document.querySelector('#year').textContent=new Date().getFullYear();
