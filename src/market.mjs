/**
 * Progressive enhancement for TradingView's public, attributed iframe widgets.
 * https://www.tradingview.com/widget/
 * https://www.tradingview.com/widget-docs/whats-new/ (legacy embeds remain supported)
 * https://www.tradingview.com/widget-docs/faq/data/
 *
 * Partner quotes can be delayed, and are not executable prices. No API key,
 * quote proxy, account connection, telemetry, or order execution is provided.
 */
const embedHost = 'https://s3.tradingview.com/external-embedding/';
const tradingView = 'https://www.tradingview.com';
const currencies = ['USD', 'EUR', 'JPY', 'GBP', 'CHF', 'AUD', 'CAD', 'NZD'];
const pairs = [
  { symbol: 'FX:EURUSD', label: 'EUR / USD', path: 'EURUSD', currency: 'Euro / US Dollar' },
  { symbol: 'FX:GBPUSD', label: 'GBP / USD', path: 'GBPUSD', currency: 'British Pound / US Dollar' },
  { symbol: 'FX:USDJPY', label: 'USD / JPY', path: 'USDJPY', currency: 'US Dollar / Yen' },
  { symbol: 'FX:AUDUSD', label: 'AUD / USD', path: 'AUDUSD', currency: 'Australian Dollar / US Dollar' },
  { symbol: 'FX:USDCHF', label: 'USD / CHF', path: 'USDCHF', currency: 'US Dollar / Swiss Franc' },
  { symbol: 'FX:USDCAD', label: 'USD / CAD', path: 'USDCAD', currency: 'US Dollar / Canadian Dollar' },
  { symbol: 'OANDA:XAUUSD', label: 'XAU / USD', path: 'XAUUSD', currency: 'Gold / US Dollar' }
];
const keys = ['chart', 'rates', 'heatmap', 'trends', 'calendar', 'news'];
const dictionaries = {
  en: {
    flag:'The market desk', title:'Read the market.', intro:'Explore major currency pairs, compare relative strength, and check upcoming releases before making a decision.',
    tabs:'Market tools', pair:'Chart instrument', data:'Provider feed · data may be delayed', setting:'Quotes depend on the instrument and data source. They may be delayed and may differ from your broker’s prices. For information only.',
    chart:['Interactive chart','Inspect a currency pair or gold across timeframes.'], rates:['FX rates','Compare quoted exchange rates between major currencies.'],
    heatmap:['Heatmap','Compare the percentage moves of major currencies today.'], trends:['Market trends','Compare selected forex and gold market trends.'],
    calendar:['Economic calendar','Check upcoming economic announcements and the currencies they may affect.'],
    news:['Financial news','Browse market headlines from TradingView and its news providers.'],
    powered:'Market data by TradingView', direct:'Open on TradingView', loading:'Loading the TradingView feed…',
    unavailable:'The embedded feed is unavailable here. The original TradingView tool is available below.', retry:'Retry feed'
  },
  it: {
    flag:'Osservatorio dei mercati', title:'Leggi il mercato.', intro:'Esplora le principali coppie valutarie, confronta la forza relativa e controlla le prossime pubblicazioni prima di decidere.',
    tabs:'Strumenti di mercato', pair:'Strumento del grafico', data:'Feed del fornitore · possibili ritardi', setting:'Le quotazioni dipendono dallo strumento e dalla fonte. Possono essere in ritardo e differire dai prezzi del tuo intermediario. Solo a scopo informativo.',
    chart:['Grafico interattivo','Osserva una coppia valutaria o l’oro su diversi intervalli.'], rates:['Tassi Forex','Confronta i tassi di cambio quotati tra le principali valute.'],
    heatmap:['Mappa di calore','Confronta le variazioni percentuali odierne delle principali valute.'], trends:['Tendenze di mercato','Confronta le tendenze di alcune coppie Forex e dell’oro.'],
    calendar:['Calendario economico','Controlla i prossimi annunci economici e le valute che potrebbero influenzare.'],
    news:['Notizie finanziarie','Sfoglia le notizie di mercato di TradingView e dei suoi fornitori.'],
    powered:'Dati di mercato da TradingView', direct:'Apri su TradingView', loading:'Caricamento del feed TradingView…',
    unavailable:'Il feed incorporato non è disponibile qui. Puoi aprire lo strumento originale di TradingView.', retry:'Riprova'
  }
};
const esc = value => String(value).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[ch]);
const langOf = value => /^it(?:-|$)/i.test(value || '') ? 'it' : 'en';
const pairFor = symbol => pairs.find(pair => pair.symbol === symbol) || pairs[0];
const marketURL = {
  rates: tradingView + '/markets/currencies/rates-major/',
  heatmap: tradingView + '/markets/currencies/cross-rates-overview-heat-map/',
  trends: tradingView + '/markets/currencies/',
  calendar: tradingView + '/economic-calendar/',
  news: tradingView + '/news/'
};
const linkFor = (key, symbol) => key === 'chart' ? tradingView + '/symbols/' + pairFor(symbol).path + '/' : marketURL[key];
const labelFor = (key, copy) => copy[key][0];
const embeddableLinks = 'target="_blank" rel="noopener noreferrer nofollow"';
const widgetHeight = { chart:560, rates:500, heatmap:500, trends:500, calendar:540, news:540 };
const optionsFor = (key, pairSymbol, locale, widthLabel) => {
  switch (key) {
    case 'chart':
      return ['advanced-chart', {
        autosize:true, symbol:pairFor(pairSymbol).symbol, interval:'60', timezone:'Etc/UTC', theme:'dark',
        style:'1', locale, allow_symbol_change:false, hide_side_toolbar:widthLabel === 'compact', hide_top_toolbar:false,
        hide_volume:true, withdateranges:widthLabel !== 'compact', save_image:false, calendar:false,
        backgroundColor:'#081510', gridColor:'rgba(154, 255, 201, .08)'
      }];
    case 'rates':
      return ['forex-cross-rates', { width:'100%', height:'100%', currencies, colorTheme:'dark', isTransparent:false, locale }];
    case 'heatmap':
      return ['forex-heat-map', { width:'100%', height:'100%', currencies, colorTheme:'dark', isTransparent:false, locale }];
    case 'trends':
      return ['market-overview', {
        width:'100%', height:'100%', colorTheme:'dark', dateRange:'1M', locale,
        isTransparent:false, showSymbolLogo:true, showChart:true, showFloatingTooltip:true,
        plotLineColorGrowing:'rgba(52, 211, 153, 1)', plotLineColorFalling:'rgba(252, 120, 127, 1)',
        tabs:[{ title:'Forex / Gold', symbols:pairs.map(({ symbol:s, label:d }) => ({s,d})) }]
      }];
    case 'calendar':
      return ['events', {
        width:'100%', height:'100%', colorTheme:'dark', isTransparent:false, locale,
        importanceFilter:'0,1', countryFilter:'us,eu,gb,jp,au,ca,ch,nz'
      }];
    case 'news':
      return ['timeline', {
        width:'100%', height:'100%', colorTheme:'dark', isTransparent:false, locale,
        displayMode:'regular', feedMode:'all_symbols'
      }];
    default: throw new RangeError('Invalid market widget');
  }
};

export function marketMarkup(language = 'en') {
  const locale = langOf(language);
  const copy = dictionaries[locale];
  const panelFor = (key, index) => `
    <div class="fx-market-panel" id="fx-market-panel-${key}" role="tabpanel" tabindex="0" aria-labelledby="fx-market-tab-${key}"${index ? ' hidden' : ''}>
      <div class="fx-market-panel-head">
        <div><h3>${esc(labelFor(key,copy))}</h3><p>${esc(copy[key][1])}</p></div>
        ${key === 'chart' ? `<label class="fx-market-pair" for="fx-market-instrument"><span>${esc(copy.pair)}</span>
          <select id="fx-market-instrument" name="market-instrument">${pairs.map(pair =>
            `<option value="${pair.symbol}">${pair.label}</option>`).join('')}</select></label>` : ''}
      </div>
      <div class="fx-market-feed" style="--fx-market-height:${widgetHeight[key]}px" data-feed="${key}" aria-busy="false">
        <div class="fx-market-skeleton" aria-hidden="true" hidden><i></i><i></i><i></i></div>
        <div class="fx-market-embed"></div>
        <div class="fx-market-message" hidden>
          <p class="fx-market-status" role="status"></p>
          <button class="fx-market-retry" type="button" hidden>${esc(copy.retry)}</button>
        </div>
      </div>
      <div class="fx-market-panel-foot">
        <a class="fx-market-direct" href="${linkFor(key,pairs[0].symbol)}" ${embeddableLinks}>${esc(copy.direct)}</a>
        <a href="${tradingView}/widget/" ${embeddableLinks}>${esc(copy.powered)}</a>
      </div>
    </div>`;
  return `
  <section id="markets" class="fx-market" data-market-lang="${locale}" aria-labelledby="fx-market-heading">
    <div class="fx-market-inner">
      <header class="fx-market-head">
        <div><p class="fx-market-kicker">${esc(copy.flag)}</p><h2 id="fx-market-heading">${esc(copy.title)}</h2><p>${esc(copy.intro)}</p></div>
        <p class="fx-market-badge">${esc(copy.data)}</p>
      </header>
      <div class="fx-market-terminal">
        <div class="fx-market-tabs" role="tablist" aria-label="${esc(copy.tabs)}">
          ${keys.map((key,index) => `<button type="button" role="tab" id="fx-market-tab-${key}" aria-controls="fx-market-panel-${key}" aria-selected="${!index}" tabindex="${index ? -1 : 0}" data-market-tab="${key}">${esc(labelFor(key,copy))}</button>`).join('')}
        </div>
        ${keys.map(panelFor).join('')}
      </div>
      <p class="fx-market-note">${esc(copy.setting)}</p>
      <noscript><ul class="fx-market-noscript">${keys.map(key => `<li><a href="${linkFor(key,pairs[0].symbol)}" ${embeddableLinks}>${esc(labelFor(key,copy))}</a></li>`).join('')}</ul></noscript>
    </div>
  </section>`;
}

export function enhanceMarkets(root = document) {
  const section = root?.matches?.('#markets') ? root : root?.querySelector?.('#markets');
  if (!section || section.dataset.enhanced) return;
  section.dataset.enhanced = 'true';
  const doc = section.ownerDocument;
  const locale = langOf(section.dataset.marketLang || doc.documentElement.lang);
  const copy = dictionaries[locale];
  const timers = doc.defaultView;
  const tabs = Array.from(section.querySelectorAll('[data-market-tab]'));
  const panels = Array.from(section.querySelectorAll('[role="tabpanel"]'));
  const select = section.querySelector('#fx-market-instrument');
  let active = 'chart';
  let nearViewport = false;
  let symbol = pairFor(select?.value).symbol;
  const states = new Map();

  function load(key, force = false) {
    const node = section.querySelector('[data-feed="' + key + '"]');
    if (!node) return;
    const previous = states.get(key);
    if (previous && !force) return;
    if (previous) previous.stop();
    const slot = node.querySelector('.fx-market-embed');
    const message = node.querySelector('.fx-market-message');
    const status = node.querySelector('.fx-market-status');
    const retry = node.querySelector('.fx-market-retry');
    const skeleton = node.querySelector('.fx-market-skeleton');
    const currentSymbol = symbol;
    const [widget, settings] = optionsFor(key, currentSymbol, locale, node.clientWidth < 490 ? 'compact' : 'wide');
    const source = linkFor(key,currentSymbol);
    node.closest('[role="tabpanel"]').querySelector('.fx-market-direct').href = source;
    node.classList.remove('fx-market-ready','fx-market-failed');
    node.classList.add('fx-market-loading');
    node.setAttribute('aria-busy','true');
    status.textContent = copy.loading;
    message.hidden = false;
    retry.hidden = true;
    skeleton.hidden = false;

    const container = doc.createElement('div');
    container.className = 'tradingview-widget-container';
    const mount = doc.createElement('div');
    mount.className = 'tradingview-widget-container__widget';
    const credits = doc.createElement('div');
    credits.className = 'tradingview-widget-copyright';
    const creditLink = doc.createElement('a');
    creditLink.href = source;
    creditLink.target = '_blank';
    creditLink.rel = 'nofollow noopener noreferrer';
    const creditText = doc.createElement('span');
    creditText.className = 'blue-text';
    creditText.textContent = labelFor(key,copy);
    creditLink.append(creditText);
    const trademark = doc.createElement('span');
    trademark.className = 'trademark';
    trademark.textContent = ' · TradingView';
    credits.append(creditLink,trademark);
    const script = doc.createElement('script');
    script.type = 'text/javascript';
    script.async = true;
    script.src = embedHost + 'embed-widget-' + widget + '.js';
    script.textContent = JSON.stringify(settings);
    container.append(mount, credits);
    slot.replaceChildren(container);

    let settled = false;
    let watch;
    let deadline;
    function stop() {
      settled = true;
      watch?.disconnect();
      timers.clearTimeout(deadline);
    }
    states.set(key,{ stop });
    function finish(ok) {
      if (settled || !container.isConnected) return;
      stop();
      node.setAttribute('aria-busy','false');
      node.classList.remove('fx-market-loading');
      node.classList.add(ok ? 'fx-market-ready' : 'fx-market-failed');
      skeleton.hidden = true;
      message.hidden = ok;
      retry.hidden = ok;
      status.textContent = ok ? '' : copy.unavailable;
      if (!ok) slot.replaceChildren();
    }
    function wireIframe() {
      const iframe = container.querySelector('iframe');
      if (!iframe || iframe.dataset.fxWatched) return;
      iframe.dataset.fxWatched = 'true';
      iframe.setAttribute('title',labelFor(key,copy) + ' · TradingView');
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.addEventListener('load',() => finish(true),{once:true});
      iframe.addEventListener('error',() => finish(false),{once:true});
    }
    if (timers.MutationObserver) {
      watch = new timers.MutationObserver(wireIframe);
      watch.observe(container,{childList:true,subtree:true});
    }
    script.addEventListener('load',wireIframe,{once:true});
    script.addEventListener('error',() => finish(false),{once:true});
    deadline = timers.setTimeout(() => finish(false),16000);
    container.append(script);
  }

  function activate(key, focus) {
    if (!keys.includes(key)) return;
    active = key;
    tabs.forEach(tab => {
      const selected = tab.dataset.marketTab === key;
      tab.setAttribute('aria-selected',String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focus) tab.focus();
    });
    panels.forEach(panel => { panel.hidden = panel.id !== 'fx-market-panel-' + key; });
    nearViewport = true;
    load(key);
  }

  tabs.forEach((tab,index) => {
    tab.addEventListener('click',() => activate(tab.dataset.marketTab,false));
    tab.addEventListener('keydown',event => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      activate(tabs[next].dataset.marketTab,true);
    });
  });
  select?.addEventListener('change',() => {
    symbol = pairFor(select.value).symbol;
    if (nearViewport) load('chart',true);
  });
  section.querySelectorAll('.fx-market-retry').forEach(button => {
    button.addEventListener('click',() => {
      load(button.closest('[data-feed]').dataset.feed,true);
      button.closest('[role="tabpanel"]').focus();
    });
  });
  if (timers.IntersectionObserver) {
    const observer = new timers.IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      nearViewport = true;
      observer.disconnect();
      load(active);
    }, { rootMargin:'180px' });
    observer.observe(section);
  } else {
    nearViewport = true;
    load(active);
  }
}
