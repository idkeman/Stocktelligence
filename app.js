'use strict';

(function () {
  const API_ROOT = 'https://proxy.cors.dev/https://query1.finance.yahoo.com';
  const MARKET_TZ = 'America/New_York';
  const DEFAULT_WATCHLIST = ['AAPL', 'MSFT', 'NVDA', 'TSLA', 'AMZN', 'GOOGL'];
  const RANGES = {
    '1d': { range: '1d', interval: '1m', label: '1 day · 1-minute bars', intraday: true },
    '15m': { range: '5d', interval: '15m', label: '5 days · 15-minute bars', intraday: true },
    '5d': { range: '5d', interval: '5m', label: '5 days · 5-minute bars', intraday: true },
    '1mo': { range: '1mo', interval: '5m', label: '1 month · 5-minute bars', intraday: true },
    '3mo': { range: '3mo', interval: '15m', label: '3 months · 15-minute bars', intraday: true },
    '1y': { range: '1y', interval: '1d', label: '1 year · daily bars', intraday: false }
  };
  const COMPANY_NAMES = {
    AAPL: 'Apple Inc.', MSFT: 'Microsoft Corporation', NVDA: 'NVIDIA Corporation',
    TSLA: 'Tesla, Inc.', AMZN: 'Amazon.com, Inc.', GOOGL: 'Alphabet Inc.',
    GOOG: 'Alphabet Inc.', META: 'Meta Platforms, Inc.', NFLX: 'Netflix, Inc.',
    AMD: 'Advanced Micro Devices, Inc.', INTC: 'Intel Corporation', JPM: 'JPMorgan Chase & Co.',
    SPY: 'SPDR S&P 500 ETF', QQQ: 'Invesco QQQ Trust', PLTR: 'Palantir Technologies Inc.'
  };
  const DEFAULT_CHART_LINES = { price: true, support: true, resistance: true, previous: true, opening: true, marketOpen: true, sweep: true };
  const $ = function (selector) { return document.querySelector(selector); };
  const state = {
    selected: 'AAPL', range: '1d', chartType: loadChartType(), chartLines: loadChartLines(), watchlist: loadWatchlist(),
    chartZoom: loadChartZoom(), chartPan: 0.5, quotes: Object.create(null), quoteErrors: Object.create(null), tickerPulseSymbols: loadTickerPulseSymbols(),
    chartBars: [], chartMeta: null, sneakyPivotBars: [], sneakyPivotError: null, chartAnalysis: null, chartDrawQueued: false, chartHoverQueued: false, chartDataCache: Object.create(null), chartDataPromises: Object.create(null), spikeRefreshInFlight: false, spikeSamples: [], plummetSamples: [],
    spikeCache: Object.create(null), spikePromises: Object.create(null), longTermCache: Object.create(null), longTermPromises: Object.create(null), chartToken: 0, searchToken: 0,
    searchTimer: null, refreshTimer: null, chartRefreshTimer: null, spikeRefreshTimer: null, longTermRefreshTimer: null, toastTimer: null,
    quoteRefreshInFlight: false,
    lastUpdated: null, hoverIndex: null,
    newsCache: Object.create(null), newsPromises: Object.create(null), newsRefreshTimer: null, newsToken: 0,
    marketFluctuationLeaders: [], marketScanUniverseCount: 0, marketScanInFlight: false, marketScanUpdatedAt: 0, marketScanError: '', marketScanTimer: null,
    lowOpportunityResults: [], lowOpportunityUpdatedAt: 0, lowOpportunityInFlight: false, lowOpportunityError: '', lowOpportunityTimer: null,
    marketCatalysts: [], marketCatalystUpdatedAt: 0, marketCatalystError: '', marketCatalystInFlight: false, marketCatalystTimer: null, marketPulseSymbols: loadMarketPulseSymbols(),
    portfolioHoldings: loadPortfolioHoldings(), portfolioImportName: '', portfolioRefreshInFlight: false, portfolioAccount: loadPortfolioAccount(), portfolioAccountAtPurchase: loadPortfolioAccountAtPurchase()
  };


  function loadChartType() {
    try { return localStorage.getItem('stocktelligence-chart-type') === 'candles' ? 'candles' : 'line'; }
    catch (error) { return 'line'; }
  }
  function loadChartLines() {
    try {
      const saved = JSON.parse(localStorage.getItem('stocktelligence-chart-lines') || 'null');
      return Object.assign({}, DEFAULT_CHART_LINES, saved && typeof saved === 'object' ? saved : {});
    } catch (error) { return Object.assign({}, DEFAULT_CHART_LINES); }
  }
  function saveChartPreferences() {
    try {
      localStorage.setItem('stocktelligence-chart-type', state.chartType);
      localStorage.setItem('stocktelligence-chart-lines', JSON.stringify(state.chartLines));
    } catch (error) { console.warn('Could not save chart preferences:', error); }
  }
  function syncChartControls() {
    document.querySelectorAll('[data-chart-type]').forEach(function (button) {
      button.classList.toggle('active', button.dataset.chartType === state.chartType);
      button.setAttribute('aria-pressed', button.dataset.chartType === state.chartType ? 'true' : 'false');
    });
    document.querySelectorAll('[data-chart-line]').forEach(function (input) {
      input.checked = state.chartLines[input.dataset.chartLine] !== false;
    });
  }

  function loadChartZoom() {
    try { const value = Number(localStorage.getItem('stocktelligence-chart-zoom')); return Number.isFinite(value) ? Math.max(1, Math.min(12, value)) : 1; }
    catch (error) { return 1; }
  }
  function saveChartZoom() {
    try { localStorage.setItem('stocktelligence-chart-zoom', String(state.chartZoom)); } catch (error) { /* Session-only fallback. */ }
  }
  function setChartZoom(nextZoom) {
    state.chartZoom = Math.max(1, Math.min(12, nextZoom));
    if (state.chartZoom === 1) state.chartPan = 0.5;
    else state.chartPan = Math.max(0.5 / state.chartZoom, Math.min(1 - 0.5 / state.chartZoom, state.chartPan));
    saveChartZoom(); syncZoomControls(); drawChart();
  }
  function syncZoomControls() {
    const label = $('#chart-zoom-level');
    if (label) label.textContent = Math.round((state.chartZoom || 1) * 100) + '%';
    const out = $('#chart-zoom-out');
    if (out) out.disabled = (state.chartZoom || 1) <= 1;
    const reset = $('#chart-zoom-reset');
    if (reset) reset.disabled = (state.chartZoom || 1) === 1 && state.chartPan === 0.5;
  }

  function validSymbol(symbol) { return /^[A-Z][A-Z0-9.-]{0,9}$/.test(symbol); }

  function loadWatchlist() {
    try {
      const stored = JSON.parse(localStorage.getItem('stocktelligence-watchlist') || 'null');
      if (Array.isArray(stored) && stored.length) {
        const cleaned = Array.from(new Set(stored.map(function (v) {
          return String(v).trim().toUpperCase();
        }).filter(validSymbol))).slice(0, 15);
        if (cleaned.length) return cleaned;
      }
    } catch (error) { console.warn('Could not read saved watchlist:', error); }
    return DEFAULT_WATCHLIST.slice();
  }

  function loadTickerPulseSymbols() {
    try {
      const stored = JSON.parse(localStorage.getItem('stocktelligence-ticker-pulse') || 'null');
      if (Array.isArray(stored)) {
        return Array.from(new Set(stored.map(function (value) {
          return String(value).trim().toUpperCase();
        }).filter(validSymbol))).slice(0, 30);
      }
    }
    catch (error) { console.warn('Could not read ticker-strip symbols:', error); }
    return [];
  }
  function saveTickerPulseSymbols() {
    try {
      localStorage.setItem(
        'stocktelligence-ticker-pulse',
        JSON.stringify(state.tickerPulseSymbols)
      );
    } catch (error) {
      console.warn('Could not save ticker-strip symbols:', error);
    }
  }
  function getTickerPulseSymbols() { return state.tickerPulseSymbols.length ? state.tickerPulseSymbols : state.watchlist.slice(0, 5); }
  function addTickerPulseSymbol(raw) {
    const symbol = String(raw || '').trim().toUpperCase();
    if (!validSymbol(symbol)) { showToast('Enter a valid stock ticker symbol.'); return; }
    const current = getTickerPulseSymbols();
    if (current.includes(symbol)) { showToast(symbol + ' is already in your ticker strip.'); return; }
    if (current.length >= 30) { showToast('Your Market Pulse ticker strip supports up to 30 companies.'); return; }
    state.tickerPulseSymbols = current.concat(symbol); saveTickerPulseSymbols(); renderTickerStrip(); refreshQuotes(); showToast(symbol + ' added to your Market Pulse ticker strip.');
  }
  function removeTickerPulseSymbol(symbol) { state.tickerPulseSymbols = getTickerPulseSymbols().filter(function (item) { return item !== symbol; }); saveTickerPulseSymbols(); renderTickerStrip(); }

  function loadMarketPulseSymbols() {
    try {
      const stored = JSON.parse(localStorage.getItem('stocktelligence-market-pulse') || 'null');
      if (Array.isArray(stored)) return Array.from(new Set(stored.map(function (v) {
        return String(v).trim().toUpperCase();
      }).filter(validSymbol))).slice(0, 30);
    } catch (error) { console.warn('Could not read saved Market Pulse symbols:', error); }
    return [];
  }

  function saveMarketPulseSymbols() {
    try { localStorage.setItem('stocktelligence-market-pulse', JSON.stringify(state.marketPulseSymbols)); }
    catch (error) { console.warn('Could not save Market Pulse symbols:', error); }
  }

  function saveWatchlist() {
    try { localStorage.setItem('stocktelligence-watchlist', JSON.stringify(state.watchlist)); }
    catch (error) { console.warn('Could not save watchlist:', error); }
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character];
    });
  }

  function currency(value, digits) {
    if (!Number.isFinite(Number(value))) return '—';
    return new Intl.NumberFormat('en-US', {
      style: 'currency', currency: 'USD',
      minimumFractionDigits: digits == null ? 2 : digits,
      maximumFractionDigits: digits == null ? 2 : digits
    }).format(Number(value));
  }

  function compactNumber(value) {
    if (!Number.isFinite(Number(value))) return '—';
    return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(Number(value));
  }

  function signedPercent(value) {
    if (!Number.isFinite(Number(value))) return '—';
    return (value > 0 ? '+' : '') + Number(value).toFixed(2) + '%';
  }

  function getEtParts(timestamp) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: MARKET_TZ, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hourCycle: 'h23', weekday: 'short'
    }).formatToParts(new Date(timestamp));
    const result = {};
    parts.forEach(function (part) { result[part.type] = part.value; });
    result.hour = Number(result.hour);
    result.minute = Number(result.minute);
    result.second = Number(result.second);
    result.minuteOfDay = result.hour * 60 + result.minute;
    result.dayKey = result.year + '-' + result.month + '-' + result.day;
    return result;
  }

  function formatEtTime(timestamp, withSeconds) {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: MARKET_TZ, hour: 'numeric', minute: '2-digit',
      second: withSeconds ? '2-digit' : undefined, hour12: true
    }).format(new Date(timestamp));
  }

  function formatEtDate(timestamp, includeYear) {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: MARKET_TZ, month: 'short', day: 'numeric',
      year: includeYear ? 'numeric' : undefined
    }).format(new Date(timestamp));
  }

  function formatDateLabel(timestamp, range) {
    if (range === '1d' || range === '5d' || range === '15m') return formatEtTime(timestamp, false).replace(' ', '');
    return new Intl.DateTimeFormat('en-US', {
      timeZone: MARKET_TZ, month: 'numeric', day: 'numeric'
    }).format(new Date(timestamp));
  }

  function showToast(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 3200);
  }

  // Limit concurrent Yahoo/proxy requests. Bursting 10+ requests during startup
  // can trigger upstream throttling and make every dashboard panel appear empty.
  const MAX_CONCURRENT_REQUESTS = 3;
  let activeRequests = 0;
  let requestSequence = 0;
  const requestQueue = [];

  // Chart requests outrank bulk quote/scanner work so the primary graph never
  // sits behind a large background queue.
  function scheduleRequest(task, priority) {
    return new Promise(function (resolve, reject) {
      requestQueue.push({
        task: task, resolve: resolve, reject: reject,
        priority: Number(priority) || 0, sequence: requestSequence++
      });
      requestQueue.sort(function (a, b) {
        return b.priority - a.priority || a.sequence - b.sequence;
      });
      drainRequestQueue();
    });
  }

  function drainRequestQueue() {
    while (requestQueue.length) {
      // Keep one connection available for chart-priority requests. Without
      // this reservation, three slow scanners can occupy every slot before
      // the selected chart is even queued.
      const chartWaiting = requestQueue.some(function (item) { return item.priority >= 50; });
      const nextIndex = requestQueue.findIndex(function (item) {
        if (activeRequests >= MAX_CONCURRENT_REQUESTS) return false;
        if (item.priority < 50 && activeRequests >= MAX_CONCURRENT_REQUESTS - 1) return false;
        return true;
      });
      if (nextIndex < 0) return;
      const item = requestQueue.splice(nextIndex, 1)[0];
      activeRequests += 1;
      Promise.resolve().then(item.task).then(item.resolve, item.reject).finally(function () {
        activeRequests -= 1;
        drainRequestQueue();
      });
      // If a chart request is waiting, always continue looking for it rather
      // than filling the remaining slot with another background request.
      if (chartWaiting && activeRequests >= MAX_CONCURRENT_REQUESTS) return;
    }
  }

  function wait(milliseconds) {
    return new Promise(function (resolve) { setTimeout(resolve, milliseconds); });
  }

  async function fetchJson(url, priority) {
    return scheduleRequest(async function () {
      let lastError;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const controller = new AbortController();
        const timeout = setTimeout(function () { controller.abort(); }, 20000);
        try {
          const response = await fetch(url, {
            cache: 'no-store',
            credentials: 'omit',
            signal: controller.signal
          });
          const corsError = response.headers.get('X-Cors-Error');
          const body = await response.json().catch(function () { return null; });
          if (!response.ok) {
            const detail = corsError || (body && body.chart && body.chart.error && body.chart.error.description);
            const error = new Error(detail || ('Market data request failed (' + response.status + ').'));
            error.status = response.status;
            throw error;
          }
          if (!body) throw new Error('The market data service returned an empty or invalid JSON response.');
          if (body.chart && body.chart.error) {
            throw new Error(body.chart.error.description || 'The market data provider returned an error.');
          }
          return body;
        } catch (error) {
          lastError = error;
          const retryable = error.name === 'AbortError' || error.status === 429 || error.status >= 500 ||
            /failed to fetch|network|timeout|temporarily unavailable/i.test(error.message || '');
          if (!retryable || attempt === 2) break;
        } finally {
          clearTimeout(timeout);
        }
        await wait(500 * Math.pow(2, attempt));
      }
      if (lastError && lastError.name === 'AbortError') {
        throw new Error('Market data request timed out after 20 seconds. The data relay or provider may be unavailable.');
      }
      throw lastError || new Error('Market data request failed.');
    }, priority);
  }

  function formatNewsAge(timestamp) {
    if (!Number.isFinite(timestamp)) return 'Time unavailable';
    const age = Math.max(0, Date.now() - timestamp);
    if (age < 60 * 60 * 1000) return Math.max(1, Math.floor(age / 60000)) + ' min ago';
    if (age < 24 * 60 * 60 * 1000) return Math.floor(age / 3600000) + ' hr ago';
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(timestamp));
  }

  function renderCompanyNews() {
    const root = $('#company-news-list');
    const status = $('#company-news-status');
    const cached = state.newsCache[state.selected];
    if (!root || !status) return;
    if (!cached) {
      root.innerHTML = '<div class="empty-inline">Loading recent company headlines…</div>';
      status.textContent = 'Connecting to news feed';
      return;
    }
    status.textContent = cached.updatedAt ? 'Updated ' + formatNewsAge(cached.updatedAt) : 'News feed unavailable';
    if (cached.error && !cached.items.length) {
      root.innerHTML = '<div class="empty-inline">Could not load news: ' + escapeHtml(cached.error) + '</div>';
      return;
    }
    if (!cached.items.length) {
      root.innerHTML = '<div class="empty-inline">No recent headlines found for ' + escapeHtml(state.selected) + '.</div>';
      return;
    }
    root.innerHTML = cached.items.map(function (item) {
      const published = item.publishedAt ? formatNewsAge(item.publishedAt) : 'Publication time unavailable';
      return '<article class="company-news-item"><div class="company-news-meta"><span>' +
        escapeHtml(item.publisher || 'News source') + '</span><time>' + escapeHtml(published) +
        '</time></div><a class="company-news-title" href="' + escapeHtml(item.url) +
        '" target="_blank" rel="noopener noreferrer">' + escapeHtml(item.title) +
        '</a></article>';
    }).join('');
  }

  async function loadCompanyNews(force) {
    const symbol = state.selected;
    if (!symbol || document.hidden) return;
    const cached = state.newsCache[symbol];
    if (!force && cached && cached.updatedAt && Date.now() - cached.updatedAt < 5 * 60 * 1000) {
      renderCompanyNews();
      return;
    }
    if (state.newsPromises[symbol]) return state.newsPromises[symbol];
    const token = ++state.newsToken;
    renderCompanyNews();
    const request = (async function () {
      try {
        const url = API_ROOT + '/v1/finance/search?q=' + encodeURIComponent(symbol) +
          '&newsCount=10&quotesCount=0';
        const data = await fetchJson(url);
        const items = (Array.isArray(data.news) ? data.news : []).map(function (item) {
          const rawTime = Number(item.providerPublishTime);
          const link = item.link || (item.canonicalUrl && item.canonicalUrl.url);
          return {
            title: String(item.title || '').trim(),
            publisher: String(item.publisher || '').trim(),
            url: typeof link === 'string' ? link : '',
            publishedAt: Number.isFinite(rawTime) && rawTime > 0 ? rawTime * 1000 : NaN
          };
        }).filter(function (item) {
          return item.title && /^https:\/\//i.test(item.url);
        }).slice(0, 10);
        state.newsCache[symbol] = { items: items, updatedAt: Date.now(), error: '' };
      } catch (error) {
        const previous = state.newsCache[symbol];
        state.newsCache[symbol] = {
          items: previous && previous.items ? previous.items : [],
          updatedAt: previous && previous.updatedAt ? previous.updatedAt : 0,
          error: error.message || 'News service unavailable'
        };
      } finally {
        delete state.newsPromises[symbol];
        if (state.selected === symbol && token === state.newsToken) renderCompanyNews();
      }
    })();
    state.newsPromises[symbol] = request;
    return request;
  }

  async function getChart(symbol, range, interval, priority) {
    const key = symbol + '|' + range + '|' + interval;
    const now = Date.now();
    const cached = state.chartDataCache[key];
    if (cached && cached.expiresAt > now) return cached.data;
    if (state.chartDataPromises[key]) return state.chartDataPromises[key];

    const request = (async function () {
      const url = API_ROOT + '/v8/finance/chart/' + encodeURIComponent(symbol) +
        '?range=' + encodeURIComponent(range) + '&interval=' + encodeURIComponent(interval) +
        '&includePrePost=false&events=div%2Csplits';
      const data = await fetchJson(url, priority);
      const result = data && data.chart && data.chart.result && data.chart.result[0];
      if (!result) throw new Error('No chart data returned for ' + symbol + '. Check the ticker and try again.');
      const quote = result.indicators && result.indicators.quote && result.indicators.quote[0];
      const timestamps = result.timestamp || [];
      const bars = [];
      if (quote) {
        timestamps.forEach(function (timestamp, index) {
          const close = quote.close && quote.close[index];
          if (close == null || !Number.isFinite(Number(close))) return;
          bars.push({
            timestamp: Number(timestamp) * 1000,
            open: quote.open && quote.open[index] != null ? Number(quote.open[index]) : Number(close),
            high: quote.high && quote.high[index] != null ? Number(quote.high[index]) : Number(close),
            low: quote.low && quote.low[index] != null ? Number(quote.low[index]) : Number(close),
            close: Number(close),
            volume: quote.volume && quote.volume[index] != null ? Number(quote.volume[index]) : 0
          });
        });
      }
      const output = { meta: result.meta || {}, bars: bars };
      const ttl = range === '10y' ? 24 * 60 * 60 * 1000 :
        range === '1d' ? 20 * 1000 :
        (range === '1mo' && interval === '5m') ? 5 * 60 * 1000 :
        60 * 1000;
      state.chartDataCache[key] = { data: output, expiresAt: Date.now() + ttl, savedAt: Date.now() };
      const keys = Object.keys(state.chartDataCache);
      if (keys.length > 70) {
        keys.sort(function (a, b) { return state.chartDataCache[a].savedAt - state.chartDataCache[b].savedAt; });
        keys.slice(0, keys.length - 70).forEach(function (oldKey) { delete state.chartDataCache[oldKey]; });
      }
      return output;
    })();
    state.chartDataPromises[key] = request;
    try { return await request; }
    finally { if (state.chartDataPromises[key] === request) delete state.chartDataPromises[key]; }
  }

  function normalizeQuote(symbol, payload) {
    const meta = payload.meta || {};
    const bars = payload.bars || [];
    const lastBar = bars.length ? bars[bars.length - 1] : null;
    const regularBars = bars.filter(isRegularBar).sort(function (a, b) { return a.timestamp - b.timestamp; });
    const latestSessionKey = regularBars.length
      ? getEtParts(regularBars[regularBars.length - 1].timestamp).dayKey : getEtParts(Date.now()).dayKey;
    const sessionBars = regularBars.filter(function (bar) {
      return getEtParts(bar.timestamp).dayKey === latestSessionKey;
    });
    const sessionOpen = sessionBars.length ? sessionBars[0].open : Number(meta.regularMarketOpen);
    const sessionHigh = sessionBars.length
      ? Math.max.apply(null, sessionBars.map(function (bar) { return bar.high; }))
      : Number(meta.regularMarketDayHigh != null ? meta.regularMarketDayHigh : (lastBar ? lastBar.high : NaN));
    const sessionLow = sessionBars.length
      ? Math.min.apply(null, sessionBars.map(function (bar) { return bar.low; }))
      : Number(meta.regularMarketDayLow != null ? meta.regularMarketDayLow : (lastBar ? lastBar.low : NaN));
    const rawPrice = meta.regularMarketPrice != null ? meta.regularMarketPrice : (lastBar ? lastBar.close : NaN);
    const price = Number(rawPrice);
    const previous = Number(meta.chartPreviousClose != null ? meta.chartPreviousClose :
      meta.previousClose != null ? meta.previousClose : price);
    const change = price - previous;
    return {
      symbol: symbol,
      name: meta.longName || meta.shortName || COMPANY_NAMES[symbol] || symbol,
      exchange: meta.fullExchangeName || meta.exchangeName || 'US MARKET',
      price: price, previous: previous, change: change,
      changePercent: previous ? change / previous * 100 : 0,
      high: sessionHigh, low: sessionLow, dayOpen: sessionOpen,
      sessionDate: latestSessionKey, sessionBars: sessionBars.length,
      volume: Number(meta.regularMarketVolume != null ? meta.regularMarketVolume : (lastBar ? lastBar.volume : NaN)),
      marketState: meta.marketState || '', currency: meta.currency || 'USD',
      updatedAt: Date.now()
    };
  }

  function isRegularBar(bar) {
    const parts = getEtParts(bar.timestamp);
    return parts.weekday !== 'Sat' && parts.weekday !== 'Sun' &&
      parts.minuteOfDay >= 570 && parts.minuteOfDay < 960;
  }

  function prepareChartBars(bars, range) {
    return RANGES[range].intraday ? bars.filter(isRegularBar) : bars;
  }

  function renderQuoteHeader() {
    const quote = state.quotes[state.selected];
    const name = quote ? quote.name : (COMPANY_NAMES[state.selected] || state.selected);
    $('#chart-title').textContent = name;
    $('#selected-symbol').textContent = state.selected;
    const newsSymbol = $('#company-news-symbol');
    if (newsSymbol) newsSymbol.textContent = state.selected;
    renderCompanyNews();
    $('#selected-avatar').textContent = state.selected.slice(0, 1);
    $('#selected-exchange').textContent = quote ? quote.exchange : 'US MARKET';
    if (!quote || !Number.isFinite(quote.price)) {
      $('#selected-price').textContent = '—';
      $('#selected-change').textContent = 'Waiting for quote';
      $('#selected-change').className = 'price-change neutral';
      $('#quote-context').textContent = state.quoteErrors[state.selected] || 'Latest available price';
      ['#metric-high', '#metric-high-percent', '#metric-low', '#metric-low-percent', '#metric-previous', '#metric-volume'].forEach(function (id) {
        $(id).textContent = '—';
      });
      renderSelectedActionSignal();
      renderLongTermPanel();
      return;
    }
    $('#selected-price').textContent = currency(quote.price);
    $('#selected-change').textContent = currency(quote.change) + ' (' + signedPercent(quote.changePercent) + ')';
    $('#selected-change').className = 'price-change ' + (quote.change > 0 ? 'up' : quote.change < 0 ? 'down' : 'neutral');
    $('#quote-context').textContent = quote.marketState ? formatMarketState(quote.marketState) : 'Latest available price';
    $('#metric-high').textContent = currency(quote.high);
    $('#metric-low').textContent = currency(quote.low);
    $('#metric-high-percent').textContent = quote.dayOpen > 0 ? signedPercent((quote.high - quote.dayOpen) / quote.dayOpen * 100) + ' from open' : 'Open unavailable';
    $('#metric-low-percent').textContent = quote.dayOpen > 0 ? signedPercent((quote.low - quote.dayOpen) / quote.dayOpen * 100) + ' from open' : 'Open unavailable';
    $('#metric-previous').textContent = currency(quote.previous);
    $('#metric-volume').textContent = compactNumber(quote.volume);
    renderSelectedActionSignal();
    renderLongTermPanel();
  }

  function formatMarketState(value) {
    const states = {
      REGULAR: 'Regular session', PRE: 'Pre-market', PREPRE: 'Pre-market',
      POST: 'After-hours', POSTPOST: 'After-hours', CLOSED: 'Market closed'
    };
    return states[value] || 'Latest available price';
  }

  // Compare today's session extremes against the historical average largest
  // five-minute rise/drop. Both sides use the current session's opening price
  // as a common baseline; this is a heuristic trigger, not a forecast.
  function getCompanySignal(symbol) {
    const quote = state.quotes[symbol];
    const history = state.spikeCache[symbol];
    const spikes = history && history.samples ? history.samples : [];
    const plummets = history && history.plummetSamples ? history.plummetSamples : [];
    const result = {
      overall: 'WAIT', buy: 'WAIT', sell: 'WAIT',
      buyMove: NaN, sellMove: NaN, buyThreshold: NaN, sellThreshold: NaN,
      strongBuyThreshold: NaN, strongSellThreshold: NaN,
      dayLow: quote ? quote.low : NaN, dayHigh: quote ? quote.high : NaN,
      dayOpen: quote ? quote.dayOpen : NaN, samples: Math.min(spikes.length, plummets.length),
      reason: ''
    };
    if (!quote || !Number.isFinite(quote.dayOpen) || quote.dayOpen <= 0 ||
        !Number.isFinite(quote.low) || !Number.isFinite(quote.high)) {
      result.reason = 'Waiting for today’s session range';
      return result;
    }
    if (!history || history.unavailable) {
      result.reason = 'Historical spike/plummet data unavailable';
      return result;
    }
    if (spikes.length < 5 || plummets.length < 5) {
      result.reason = 'Need at least 5 completed sessions for both patterns';
      return result;
    }
    const spikeAverage = summarizeSpikeSamples(spikes).averageMove;
    const plummetAverage = summarizeSpikeSamples(plummets).averageMove;
    if (!Number.isFinite(spikeAverage) || !Number.isFinite(plummetAverage) ||
        spikeAverage <= 0 || plummetAverage >= 0) {
      result.reason = 'Historical averages are not usable';
      return result;
    }
    result.buyMove = (quote.low - quote.dayOpen) / quote.dayOpen * 100;
    result.sellMove = (quote.high - quote.dayOpen) / quote.dayOpen * 100;
    result.buyThreshold = plummetAverage;
    result.sellThreshold = spikeAverage;
    // Strong signals require a move at least 1.5x the historical average move.
    result.strongBuyThreshold = plummetAverage * 1.5;
    result.strongSellThreshold = spikeAverage * 1.5;
    result.buy = result.buyMove <= result.strongBuyThreshold ? 'STRONG BUY' :
      (result.buyMove <= result.buyThreshold ? 'BUY' : 'HOLD');
    result.sell = result.sellMove >= result.strongSellThreshold ? 'STRONG SELL' :
      (result.sellMove >= result.sellThreshold ? 'SELL' : 'HOLD');
    const buyActive = result.buy !== 'HOLD';
    const sellActive = result.sell !== 'HOLD';
    if (buyActive && sellActive) {
      result.overall = 'HOLD';
      result.reason = 'Both buy-side and sell-side thresholds were reached; signal is conflicting';
    } else if (result.buy === 'STRONG BUY') {
      result.overall = 'STRONG BUY';
      result.reason = 'Today’s low moved at least 1.5× the average historical plummet';
    } else if (result.buy === 'BUY') {
      result.overall = 'BUY';
      result.reason = 'Today’s low reached the average historical plummet';
    } else if (result.sell === 'STRONG SELL') {
      result.overall = 'STRONG SELL';
      result.reason = 'Today’s high moved at least 1.5× the average historical spike';
    } else if (result.sell === 'SELL') {
      result.overall = 'SELL';
      result.reason = 'Today’s high reached the average historical spike';
    } else {
      result.overall = 'HOLD';
      result.reason = 'Neither historical move threshold has been reached';
    }
    return result;
  }

  // Long-range price context: compare the latest quote with monthly closes from prior years.
  // This is price performance only; it does not measure valuation, earnings, debt, or business quality.
  function analyzeLongTermHistory(symbol, bars, currentPrice) {
    const periods = [1, 2, 3, 5, 10];
    const now = Date.now();
    const comparisons = periods.map(function (years) {
      const target = now - years * 365.25 * 24 * 60 * 60 * 1000;
      let closest = null;
      let distance = Infinity;
      bars.forEach(function (bar) {
        const delta = Math.abs(bar.timestamp - target);
        if (delta < distance) { distance = delta; closest = bar; }
      });
      if (!closest || distance > 55 * 24 * 60 * 60 * 1000 || !Number.isFinite(closest.close) || closest.close <= 0) {
        return { years: years, price: NaN, change: NaN, date: null };
      }
      return {
        years: years, price: closest.close,
        change: (currentPrice / closest.close - 1) * 100,
        date: closest.timestamp
      };
    });
    const valid = comparisons.filter(function (item) { return Number.isFinite(item.change); });
    const rangeComparisons = periods.map(function (years) {
      const cutoff = now - years * 365.25 * 24 * 60 * 60 * 1000;
      const sample = bars.filter(function (bar) {
        return bar.timestamp >= cutoff && bar.timestamp <= now &&
          Number.isFinite(bar.high) && Number.isFinite(bar.low) && bar.high > 0 && bar.low > 0;
      });
      if (!sample.length) return {
        years: years, averageHigh: NaN, averageLow: NaN, spread: NaN,
        spreadPercent: NaN, upsidePercent: NaN, downsidePercent: NaN,
        upsideDollars: NaN, downsideDollars: NaN, months: 0
      };
      const averageHigh = sample.reduce(function (sum, bar) { return sum + bar.high; }, 0) / sample.length;
      const averageLow = sample.reduce(function (sum, bar) { return sum + bar.low; }, 0) / sample.length;
      const spread = averageHigh - averageLow;
      const upsidePercent = (averageHigh / currentPrice - 1) * 100;
      const downsidePercent = (averageLow / currentPrice - 1) * 100;
      return {
        years: years, averageHigh: averageHigh, averageLow: averageLow, spread: spread,
        spreadPercent: averageLow > 0 ? spread / averageLow * 100 : NaN,
        upsidePercent: upsidePercent, downsidePercent: downsidePercent,
        upsideDollars: 1000 * upsidePercent / 100,
        downsideDollars: 1000 * downsidePercent / 100,
        months: sample.length
      };
    });
    const positive = valid.filter(function (item) { return item.change > 0; }).length;
    const fiveYear = comparisons.find(function (item) { return item.years === 5; });
    const tenYear = comparisons.find(function (item) { return item.years === 10; });
    let verdict = 'MIXED';
    let reason = 'Long-term price history is mixed or incomplete.';
    if (valid.length < 3) {
      verdict = 'WAIT';
      reason = 'Not enough historical price points to assess this company.';
    } else if (positive >= 4 && Number.isFinite(fiveYear.change) && fiveYear.change > 0 &&
        Number.isFinite(tenYear.change) && tenYear.change > 0) {
      verdict = 'POSITIVE';
      reason = 'Most measured periods are positive, including the 5- and 10-year comparisons.';
    } else if (positive >= 3) {
      verdict = 'MIXED';
      reason = 'More measured periods are positive than negative, but the long-term trend is not consistently strong.';
    } else {
      verdict = 'WEAK';
      reason = 'Most measured periods are flat or negative versus today’s price.';
    }
    const ordered = bars.filter(function (bar) { return Number.isFinite(bar.close) && bar.close > 0; })
      .sort(function (a, b) { return a.timestamp - b.timestamp; });
    let peak = 0;
    let maxDrawdown = 0;
    ordered.forEach(function (bar) {
      peak = Math.max(peak, bar.close);
      if (peak > 0) maxDrawdown = Math.min(maxDrawdown, (bar.close / peak - 1) * 100);
    });
    return {
      symbol: symbol, time: Date.now(), currentPrice: currentPrice,
      comparisons: comparisons, rangeComparisons: rangeComparisons, positive: positive, available: valid.length,
      verdict: verdict, reason: reason, maxDrawdown: maxDrawdown,
      historyStart: ordered.length ? ordered[0].timestamp : null, bars: bars
    };
  }

  async function getLongTermAnalysis(symbol, currentPrice, force) {
    const cached = state.longTermCache[symbol];
    if (!force && cached && Date.now() - cached.time < 24 * 60 * 60 * 1000 &&
        Math.abs(cached.currentPrice - currentPrice) / currentPrice < 0.03) return cached;
    if (state.longTermPromises[symbol]) return state.longTermPromises[symbol];
    state.longTermPromises[symbol] = (async function () {
      try {
        const payload = await getChart(symbol, '10y', '1mo');
        const result = analyzeLongTermHistory(symbol, payload.bars || [], currentPrice);
        state.longTermCache[symbol] = result;
        return result;
      } catch (error) {
        const result = {
          symbol: symbol, time: Date.now(), currentPrice: currentPrice,
          comparisons: [], positive: 0, available: 0, verdict: 'WAIT',
          reason: error.message || 'Long-term price history is unavailable.',
          maxDrawdown: NaN, unavailable: true
        };
        state.longTermCache[symbol] = result;
        return result;
      }
    })();
    const result = await state.longTermPromises[symbol];
    delete state.longTermPromises[symbol];
    return result;
  }

  function getLongTermAssessment(symbol) {
    const quote = state.quotes[symbol];
    const cached = state.longTermCache[symbol];
    if (!quote || !Number.isFinite(quote.price)) {
      return { verdict: 'WAIT', reason: 'Waiting for the latest price.', comparisons: [] };
    }
    if (!cached || cached.currentPrice !== quote.price) {
      return cached && cached.bars ? analyzeLongTermHistory(symbol, cached.bars, quote.price) :
        (cached ? Object.assign({}, cached, { currentPrice: quote.price }) :
          { verdict: 'WAIT', reason: 'Loading up to 10 years of monthly price history.', comparisons: [] });
    }
    return cached;
  }

  function renderLongTermPanel() {
    const assessment = getLongTermAssessment(state.selected);
    const verdict = $('#longterm-verdict');
    if (!verdict) return;
    verdict.textContent = assessment.verdict;
    verdict.className = 'longterm-verdict ' + assessment.verdict.toLowerCase();
    $('#longterm-reason').textContent = assessment.reason;
    const comparisons = assessment.comparisons || [];
    $('#longterm-comparisons').innerHTML = comparisons.length
      ? comparisons.map(function (item) {
          return '<div class="longterm-period"><span>' + item.years + 'Y</span><strong>' +
            (Number.isFinite(item.change) ? signedPercent(item.change) : '—') + '</strong><small>' +
            (Number.isFinite(item.price) ? currency(item.price) + ' then' : 'No data') + '</small></div>';
        }).join('')
      : '<div class="empty-inline">Historical comparison is loading…</div>';
    $('#longterm-drawdown').textContent = Number.isFinite(assessment.maxDrawdown)
      ? signedPercent(assessment.maxDrawdown) : '—';
    $('#longterm-sample').textContent = assessment.available
      ? assessment.available + ' of 5 historical periods available' : 'Waiting for historical data';
    const ranges = assessment.rangeComparisons || [];
    $('#longterm-ranges').innerHTML = ranges.length
      ? ranges.map(function (item) {
          const validRange = Number.isFinite(item.averageHigh) && Number.isFinite(item.averageLow);
          return '<div class="longterm-range-card"><div class="longterm-range-title"><strong>' + item.years + '-YEAR RANGE</strong><small>' +
            (validRange ? item.months + ' monthly bars' : 'No data') + '</small></div>' +
            '<div class="longterm-range-values"><span>Avg. low<strong>' + (validRange ? currency(item.averageLow) : '—') + '</strong></span>' +
            '<span>Avg. high<strong>' + (validRange ? currency(item.averageHigh) : '—') + '</strong></span></div>' +
            '<div class="longterm-range-spread"><span>Average high–low gap</span><strong>' +
            (validRange ? currency(item.spread) + ' / ' + signedPercent(item.spreadPercent) : '—') + '</strong></div>' +
            '<div class="longterm-range-outcomes"><span>At today’s price → avg. high<strong class="' +
            (item.upsidePercent >= 0 ? 'range-up' : 'range-down') + '">' +
            (validRange ? signedPercent(item.upsidePercent) : '—') + '</strong></span>' +
            '<span>$1,000 example<strong class="' + (item.upsideDollars >= 0 ? 'range-up' : 'range-down') + '">' +
            (validRange ? (item.upsideDollars >= 0 ? '+' : '−') + currency(Math.abs(item.upsideDollars)) : '—') + '</strong></span>' +
            '<span>To avg. low<strong class="' + (item.downsidePercent >= 0 ? 'range-up' : 'range-down') + '">' +
            (validRange ? signedPercent(item.downsidePercent) : '—') + '</strong></span></div></div>';
        }).join('')
      : '<div class="empty-inline">Average high/low ranges are loading…</div>';
  }

  async function refreshLongTermHistory(force) {
    const symbols = Array.from(new Set(state.watchlist.concat(getTickerPulseSymbols(), [state.selected])));
    await Promise.all(symbols.map(async function (symbol) {
      const quote = state.quotes[symbol];
      if (!quote || !Number.isFinite(quote.price)) return;
      await getLongTermAnalysis(symbol, quote.price, Boolean(force));
    }));
    renderWatchlist();
    renderFluctuationLeaders();
    renderLongTermPanel();
  }

  function renderSelectedActionSignal() {
    const signal = getCompanySignal(state.selected);
    const overall = $('#action-overall');
    if (!overall) return;
    overall.textContent = signal.overall;
    overall.className = 'action-overall ' + signal.overall.toLowerCase().replaceAll(' ', '-');
    $('#action-buy').textContent = signal.buy;
    $('#action-sell').textContent = signal.sell;
    $('#action-buy-detail').textContent = Number.isFinite(signal.buyMove)
      ? 'Today low ' + signedPercent(signal.buyMove) + ' · trigger ' + signedPercent(signal.buyThreshold)
      : signal.reason;
    $('#action-sell-detail').textContent = Number.isFinite(signal.sellMove)
      ? 'Today high ' + signedPercent(signal.sellMove) + ' · trigger +' + signal.sellThreshold.toFixed(2) + '%'
      : signal.reason;
    $('#action-reason').textContent = signal.reason;
    $('#action-samples').textContent = signal.samples
      ? signal.samples + ' completed sessions per pattern' : 'Historical sample: —';
    $('#action-session').textContent = signal.dayOpen > 0
      ? 'Session open ' + currency(signal.dayOpen) + ' · low ' + currency(signal.dayLow) + ' · high ' + currency(signal.dayHigh)
      : 'Waiting for session price range';
  }

  function renderWatchlist() {
    $('#watchlist-count').textContent = String(state.watchlist.length);
    const body = $('#watchlist-body');
    if (!state.watchlist.length) {
      body.innerHTML = '<tr><td colspan="8" class="table-empty">Your watchlist is empty. Search for a ticker above to add one.</td></tr>';
      return;
    }
    body.innerHTML = state.watchlist.map(function (symbol) {
      const quote = state.quotes[symbol];
      const selected = symbol === state.selected;
      if (!quote) {
        return '<tr class="' + (selected ? 'selected-row' : '') + '">' +
          '<td><button class="stock-select" data-select-symbol="' + escapeHtml(symbol) + '" type="button"><span class="stock-avatar">' + escapeHtml(symbol.slice(0, 1)) + '</span><span class="stock-name"><strong>' + escapeHtml(COMPANY_NAMES[symbol] || symbol) + '</strong><small>' + escapeHtml(symbol) + '</small></span></button></td>' +
          '<td colspan="7" class="table-empty">' + (state.quoteErrors[symbol] ? 'Quote unavailable' : 'Loading…') + '</td>' +
          '<td><button class="remove-stock" data-remove-symbol="' + escapeHtml(symbol) + '" aria-label="Remove ' + escapeHtml(symbol) + '" type="button">×</button></td></tr>';
      }
      const className = quote.change > 0 ? 'change-up' : quote.change < 0 ? 'change-down' : '';
      const span = quote.high - quote.low;
      const position = span > 0 ? Math.max(0, Math.min(100, (quote.price - quote.low) / span * 100)) : 50;
      const signal = getCompanySignal(symbol);
      const longTerm = getLongTermAssessment(symbol);
      const tenYearRange = (longTerm.rangeComparisons || []).find(function (item) { return item.years === 10; });
      return '<tr class="' + (selected ? 'selected-row' : '') + '">' +
        '<td><button class="stock-select" data-select-symbol="' + escapeHtml(symbol) + '" type="button"><span class="stock-avatar">' + escapeHtml(symbol.slice(0, 1)) + '</span><span class="stock-name"><strong>' + escapeHtml(quote.name) + '</strong><small>' + escapeHtml(symbol) + '</small></span></button></td>' +
        '<td>' + currency(quote.price) + '</td><td class="' + className + '">' + signedPercent(quote.changePercent) + '</td>' +
        '<td><div class="range-cell"><span>' + currency(quote.low) + '</span><span class="range-track"><i style="width:' + position.toFixed(1) + '%"></i></span><span>' + currency(quote.high) + '</span></div></td>' +
        '<td class="spike-watch-cell">' + (state.spikeCache[symbol] ? (state.spikeCache[symbol].unavailable ? 'Unavailable' : (summarizeSpikeSamples(state.spikeCache[symbol].samples).display || 'No pattern')) : 'Analyzing…') + '</td>' +
        '<td class="plummet-watch-cell">' + (state.spikeCache[symbol] ? (state.spikeCache[symbol].unavailable ? 'Unavailable' : (summarizeSpikeSamples(state.spikeCache[symbol].plummetSamples || []).display || 'No pattern')) : 'Analyzing…') + '</td>' +
        '<td class="company-signal-cell"><span class="signal-pill ' + signal.overall.toLowerCase().replaceAll(' ', '-') + '">' + signal.overall + '</span><small>Buy: ' + signal.buy + ' · Sell: ' + signal.sell + '</small></td>' +
        '<td class="longterm-watch-cell"><span class="signal-pill ' + longTerm.verdict.toLowerCase() + '">' + longTerm.verdict + '</span><small>' +
          (tenYearRange && Number.isFinite(tenYearRange.spread) ? '10Y avg. range ' + currency(tenYearRange.spread) + ' / ' + signedPercent(tenYearRange.spreadPercent) : '10Y range loading') + '</small></td>' +
        '<td><button class="remove-stock" data-remove-symbol="' + escapeHtml(symbol) + '" aria-label="Remove ' + escapeHtml(symbol) + '" type="button">×</button></td></tr>';
    }).join('');
  }

  // Build a broad US equity universe from multiple Yahoo Finance screeners.
  // Yahoo caps each predefined screener response at 250 symbols; the combined
  // scan is market-wide discovery, not a claim to cover every listed security.
  async function loadMarketFluctuationLeaders(force) {
    if (state.marketScanInFlight || document.hidden) return;
    if (!force && state.marketScanUpdatedAt && Date.now() - state.marketScanUpdatedAt < 5 * 60 * 1000) {
      renderFluctuationLeaders();
      return;
    }
    state.marketScanInFlight = true;
    state.marketScanError = '';
    renderFluctuationLeaders();
    const screeners = ['most_actives', 'small_cap_gainers', 'day_gainers', 'day_losers', 'aggressive_small_caps'];
    try {
      const responses = await Promise.allSettled(screeners.map(async function (screenId) {
        const url = API_ROOT + '/v1/finance/screener/predefined/saved?formatted=false&lang=en-US&region=US&scrIds=' +
          encodeURIComponent(screenId) + '&count=250&corsDomain=finance.yahoo.com';
        const payload = await fetchJson(url);
        const result = payload && payload.finance && payload.finance.result && payload.finance.result[0];
        return result && Array.isArray(result.quotes) ? result.quotes : [];
      }));
      const successfulResponses = responses.filter(function (item) { return item.status === 'fulfilled'; });
      const unique = Object.create(null);
      successfulResponses.forEach(function (response) {
        response.value.forEach(function (quote) {
          const symbol = String(quote.symbol || '').toUpperCase();
          const quoteType = String(quote.quoteType || 'EQUITY').toUpperCase();
          const high = Number(quote.regularMarketDayHigh != null ? quote.regularMarketDayHigh : quote.dayHigh);
          const low = Number(quote.regularMarketDayLow != null ? quote.regularMarketDayLow : quote.dayLow);
          const baseline = Number(quote.regularMarketOpen != null ? quote.regularMarketOpen : quote.regularMarketPrice);
          if (!validSymbol(symbol) || quoteType !== 'EQUITY' || !Number.isFinite(high) ||
              !Number.isFinite(low) || high <= 0 || low <= 0 || high < low) return;
          const spread = high - low;
          const existing = unique[symbol];
          if (!existing || spread > existing.spread) {
            unique[symbol] = {
              symbol: symbol,
              name: quote.longName || quote.shortName || COMPANY_NAMES[symbol] || symbol,
              high: high, low: low, spread: spread,
              spreadPercent: baseline > 0 ? spread / baseline * 100 : NaN,
              price: Number(quote.regularMarketPrice),
              volume: Number(quote.regularMarketVolume)
            };
          }
        });
      });
      state.marketFluctuationLeaders = Object.keys(unique).map(function (symbol) {
        return unique[symbol];
      }).sort(function (a, b) { return b.spread - a.spread; });
      state.marketScanUniverseCount = Object.keys(unique).length;
      state.marketScanUpdatedAt = Date.now();
      state.marketScanError = state.marketFluctuationLeaders.length ? '' :
        (successfulResponses.length ? 'The screeners returned no usable daily high/low data.' :
          'All market screener requests failed. Check the data relay and try again.');
    } catch (error) {
      state.marketScanError = error.message || 'Market-wide scan failed.';
    } finally {
      state.marketScanInFlight = false;
      renderFluctuationLeaders();
      if (state.marketFluctuationLeaders.length) {
        loadMarketCatalysts(true);
        loadLowOpportunities(true);
      }
    }
  }

  function getDailyFluctuationLeaders() {
    return state.marketFluctuationLeaders.slice(0, 8);
  }

  function renderFluctuationLeaders() {
    const root = $('#fluctuation-leaders');
    const status = $('#fluctuation-status');
    if (!root) return;
    if (status) {
      if (state.marketScanInFlight) status.textContent = 'Scanning US market…';
      else if (state.marketScanError && state.marketScanUpdatedAt) status.textContent = 'Showing cached results · refresh failed';
      else if (state.marketScanUpdatedAt) status.textContent = compactNumber(state.marketScanUniverseCount) + ' stocks ranked · ' + formatNewsAge(state.marketScanUpdatedAt);
      else if (state.marketScanError) status.textContent = 'Scan unavailable';
      else status.textContent = 'Awaiting market scan';
    }
    const leaders = getDailyFluctuationLeaders();
    if (!leaders.length) {
      root.innerHTML = '<div class="empty-inline">' +
        (state.marketScanError ? 'Could not load market-wide movers: ' + escapeHtml(state.marketScanError) :
          state.marketScanInFlight ? 'Discovering stocks across multiple market screeners…' : 'Market-wide daily high/low data will appear after the scan.') +
        '</div>';
      return;
    }
    root.innerHTML = '<div class="fluctuation-table"><div class="fluctuation-row fluctuation-header"><span>RANK / COMPANY</span><span>DAY LOW → HIGH</span><span>PRICE RANGE</span></div>' +
      leaders.map(function (item,index) {
        return '<button class="fluctuation-row" data-select-symbol="' + escapeHtml(item.symbol) + '" type="button">' +
          '<span class="fluctuation-company"><b>' + (index + 1) + '</b><span><strong>' + escapeHtml(item.name) +
          '</strong><small>' + escapeHtml(item.symbol) + '</small></span></span>' +
          '<span class="fluctuation-prices">' + currency(item.low) + ' → ' + currency(item.high) + '</span>' +
          '<span class="fluctuation-spread"><strong>' + currency(item.spread) + '</strong><small>' +
          (Number.isFinite(item.spreadPercent) ? signedPercent(item.spreadPercent) : '—') + ' of open</small></span></button>';
      }).join('') + '</div>';
  }


  // Finds liquid stocks trading near today's low that have repeatedly rebounded
  // from intraday lows during the preceding four sessions.
  async function loadLowOpportunities(force) {
    if (state.lowOpportunityInFlight || document.hidden) return;
    if (!force && state.lowOpportunityUpdatedAt && Date.now() - state.lowOpportunityUpdatedAt < 5 * 60 * 1000) {
      renderLowOpportunities();
      return;
    }
    if (!state.marketFluctuationLeaders.length) {
      renderLowOpportunities();
      return;
    }
    state.lowOpportunityInFlight = true;
    state.lowOpportunityError = '';
    renderLowOpportunities();
    try {
      const candidates = state.marketFluctuationLeaders.map(function (item) {
        const range = item.high - item.low;
        const price = Number(item.price);
        const position = range > 0 && Number.isFinite(price) ? (price - item.low) / range : 1;
        return Object.assign({}, item, { position: position });
      }).filter(function (item) {
        return Number.isFinite(item.position) && item.position >= 0 && item.position <= 0.35 &&
          Number.isFinite(item.volume) && item.volume >= 100000;
      }).sort(function (a, b) {
        return a.position - b.position || b.volume - a.volume;
      }).slice(0, 12);

      const analyzed = await Promise.allSettled(candidates.map(async function (candidate) {
        const payload = await getChart(candidate.symbol, '1mo', '5m');
        const sessions = Object.create(null);
        payload.bars.filter(isRegularBar).sort(function (a, b) { return a.timestamp - b.timestamp; })
          .forEach(function (bar) {
            const key = getEtParts(bar.timestamp).dayKey;
            if (!sessions[key]) sessions[key] = [];
            sessions[key].push(bar);
          });
        const days = Object.keys(sessions).sort();
        if (days.length < 5) return null;
        const recentDays = days.slice(-5);
        const pastDays = recentDays.slice(0, 4).map(function (key) {
          const bars = sessions[key];
          const lowIndex = bars.reduce(function (best, bar, index) {
            return bar.low < bars[best].low ? index : best;
          }, 0);
          const low = bars[lowIndex].low;
          const laterHigh = bars.slice(lowIndex).reduce(function (max, bar) {
            return Math.max(max, bar.high);
          }, low);
          const rebound = low > 0 ? (laterHigh - low) / low * 100 : 0;
          return { rebound: rebound, qualifies: rebound >= 1.5 };
        });
        const todayBars = sessions[recentDays[4]];
        const dayLow = todayBars.reduce(function (value, bar) { return Math.min(value, bar.low); }, Infinity);
        const dayHigh = todayBars.reduce(function (value, bar) { return Math.max(value, bar.high); }, 0);
        const latestBar = todayBars[todayBars.length - 1];
        const livePrice = Number(candidate.price);
        const price = Number.isFinite(livePrice) && livePrice > 0 ? livePrice : latestBar.close;
        const dayRange = dayHigh - dayLow;
        const lowPosition = dayRange > 0 ? (price - dayLow) / dayRange : 1;
        const spikeDays = pastDays.filter(function (day) { return day.qualifies; }).length;
        const averageRebound = pastDays.reduce(function (sum, day) { return sum + day.rebound; }, 0) / pastDays.length;
        const firstClose = sessions[recentDays[0]][0].open;
        const lastClose = latestBar.close;
        const fiveDayChange = firstClose > 0 ? (lastClose - firstClose) / firstClose * 100 : 0;
        if (lowPosition < -0.05 || lowPosition > 0.35 || spikeDays < 2 || fiveDayChange < -5) return null;
        const proximityScore = Math.max(0, 1 - lowPosition / 0.35) * 50;
        const spikeScore = spikeDays / 4 * 40;
        const trendScore = Math.max(0, Math.min(10, 5 + fiveDayChange));
        return {
          symbol: candidate.symbol, name: candidate.name, price: price,
          low: dayLow, high: dayHigh, lowPosition: lowPosition,
          spikeDays: spikeDays, averageRebound: averageRebound,
          fiveDayChange: fiveDayChange, score: Math.round(proximityScore + spikeScore + trendScore),
          volume: candidate.volume
        };
      }));
      state.lowOpportunityResults = analyzed.filter(function (item) {
        return item.status === 'fulfilled' && item.value;
      }).map(function (item) { return item.value; }).sort(function (a, b) {
        return b.score - a.score;
      }).slice(0, 8);
      const failures = analyzed.filter(function (item) { return item.status === 'rejected'; }).length;
      state.lowOpportunityError = !state.lowOpportunityResults.length && failures === candidates.length
        ? 'Historical price requests failed. Try scanning again shortly.' : '';
      state.lowOpportunityUpdatedAt = Date.now();
    } catch (error) {
      state.lowOpportunityError = error.message || 'The low-opportunity scan failed.';
    } finally {
      state.lowOpportunityInFlight = false;
      renderLowOpportunities();
    }
  }

  function renderLowOpportunities() {
    const root = $('#low-opportunity-results');
    const status = $('#low-opportunity-status');
    if (!root) return;
    if (status) {
      status.textContent = state.lowOpportunityInFlight ? 'Analyzing 5-day patterns…' :
        state.lowOpportunityUpdatedAt ? 'Updated ' + formatNewsAge(state.lowOpportunityUpdatedAt) :
        'Awaiting market scan';
    }
    if (!state.lowOpportunityResults.length) {
      root.innerHTML = '<div class="empty-inline">' +
        (state.lowOpportunityError ? escapeHtml(state.lowOpportunityError) :
          state.lowOpportunityInFlight ? 'Checking stocks near their daily lows against their previous four sessions…' :
          'No stocks currently meet the low-price and historical-rebound filters. This is normal; the scanner does not force picks.') +
        '</div>';
      return;
    }
    root.innerHTML = '<div class="low-opportunity-table"><div class="low-opportunity-row low-opportunity-header"><span>STOCK / SCORE</span><span>PRICE VS DAY LOW</span><span>5-DAY REBOUND HISTORY</span></div>' +
      state.lowOpportunityResults.map(function (item, index) {
        return '<button class="low-opportunity-row" data-select-symbol="' + escapeHtml(item.symbol) + '" type="button">' +
          '<span class="low-opportunity-company"><b>' + (index + 1) + '</b><span><strong>' + escapeHtml(item.name) +
          '</strong><small>' + escapeHtml(item.symbol) + ' · score ' + item.score + '/100</small></span></span>' +
          '<span class="low-opportunity-price"><strong>' + currency(item.price) + '</strong><small>' +
          (item.lowPosition * 100).toFixed(0) + '% of today\'s range above low · low ' + currency(item.low) + '</small></span>' +
          '<span class="low-opportunity-history"><strong>' + item.spikeDays + ' of 4 days</strong><small>Avg. low-to-later-high rebound ' +
          signedPercent(item.averageRebound) + ' · 5-day change ' + signedPercent(item.fiveDayChange) + '</small></span></button>';
      }).join('') + '</div>';
  }

  function renderMarketPulseSymbols() {
    const root = $('#market-pulse-symbols');
    const count = $('#market-pulse-count');
    if (!root) return;
    if (count) count.textContent = state.marketPulseSymbols.length + ' / 30 selected';
    root.innerHTML = state.marketPulseSymbols.length ? state.marketPulseSymbols.map(function(symbol) {
      return '<span class="market-pulse-chip"><strong>' + escapeHtml(symbol) + '</strong><button type="button" data-remove-pulse-symbol="' + escapeHtml(symbol) + '" aria-label="Remove ' + escapeHtml(symbol) + ' from Market Pulse">×</button></span>';
    }).join('') : '<span class="market-pulse-default">Automatic market leaders + watchlist are being used until you add custom companies.</span>';
  }

  function addMarketPulseSymbol(raw) {
    const symbol = String(raw || '').trim().toUpperCase();
    if (!validSymbol(symbol)) { showToast('Enter a valid stock ticker symbol.'); return; }
    if (state.marketPulseSymbols.includes(symbol)) { showToast(symbol + ' is already in Market Pulse.'); return; }
    if (state.marketPulseSymbols.length >= 30) { showToast('Market Pulse can contain up to 30 custom companies.'); return; }
    state.marketPulseSymbols.push(symbol);
    saveMarketPulseSymbols();
    renderMarketPulseSymbols();
    loadMarketCatalysts(true);
    showToast(symbol + ' added to Market Pulse.');
  }

  function removeMarketPulseSymbol(symbol) {
    state.marketPulseSymbols = state.marketPulseSymbols.filter(function(item) { return item !== symbol; });
    saveMarketPulseSymbols();
    renderMarketPulseSymbols();
    loadMarketCatalysts(true);
  }

  function classifyCatalyst(title) {
    const value = String(title || '').toLowerCase();
    const positive = /partnership|collaborat|contract win|acquires|acquisition|merger|buyout|stock split|launch|approval|beats estimates|earnings beat|raises guidance|upgrade|price target raised|dividend increase|record revenue|buyback|share repurchase/
      .test(value);
    const negative = /lawsuit|sued|investigation|probe|fraud|recall|downgrade|cuts guidance|lowers guidance|misses estimates|earnings miss|layoff|bankruptcy|default|offering|dilution|data breach|cyberattack|fine|ban|rejection|dividend cut|ceo resign|accounting issue/
      .test(value);
    if (positive && negative) return {label:'MIXED / REVIEW',tone:'mixed',rationale:'Headline contains favorable and adverse catalyst language; read the full report.'};
    if (positive) return {label:'POTENTIAL POSITIVE',tone:'positive',rationale:'Keyword screen detected a potentially favorable business catalyst.'};
    if (negative) return {label:'POTENTIAL NEGATIVE',tone:'negative',rationale:'Keyword screen detected a potentially adverse business catalyst.'};
    return {label:'UNCLEAR',tone:'unclear',rationale:'No clear catalyst pattern detected; context is required.'};
  }

  function renderMarketCatalysts() {
    const positiveRoot = $('#market-positive-news'), negativeRoot = $('#market-negative-news'), mixedRoot = $('#market-mixed-news'), status = $('#market-news-status');
    if (!positiveRoot || !negativeRoot) return;
    if (status) {
      status.textContent = state.marketCatalystInFlight
        ? 'Scanning headlines…'
        : state.marketCatalystUpdatedAt
          ? 'Updated ' + formatNewsAge(state.marketCatalystUpdatedAt)
          : state.marketCatalystError
            ? 'Feed unavailable'
            : 'Awaiting headlines';
    }
    function group(items, root, empty) {
      root.innerHTML = items.length
        ? items.map(function (item) {
            return '<article class="market-news-item">' +
              '<div class="market-news-meta">' +
                '<strong>' + escapeHtml(item.symbol) + '</strong>' +
                '<span>' + escapeHtml(item.publisher || 'News source') + ' · ' + escapeHtml(item.age) + '</span>' +
              '</div>' +
              '<span class="catalyst-tag ' + item.classification.tone + '">' +
                item.classification.label +
              '</span>' +
              '<a href="' + escapeHtml(item.url) + '" target="_blank" rel="noopener noreferrer">' +
                escapeHtml(item.title) +
              '</a>' +
              '<p>' + escapeHtml(item.classification.rationale) + '</p>' +
            '</article>';
          }).join('')
        : '<div class="empty-inline">' + escapeHtml(empty) + '</div>';
    }
    group(state.marketCatalysts.filter(function(x){return x.classification.tone==='positive';}).slice(0,12),positiveRoot,state.marketCatalystError || 'No potential positive catalysts found.');
    group(state.marketCatalysts.filter(function(x){return x.classification.tone==='negative';}).slice(0,12),negativeRoot,state.marketCatalystError || 'No potential negative catalysts found.');
    if (mixedRoot) group(state.marketCatalysts.filter(function(x){return x.classification.tone==='mixed' || x.classification.tone==='unclear';}).slice(0,12),mixedRoot,'No mixed or unclear headlines in this scan.');
  }

  async function loadMarketCatalysts(force) {
    if (state.marketCatalystInFlight || document.hidden) return;
    if (!force && state.marketCatalystUpdatedAt && Date.now()-state.marketCatalystUpdatedAt < 300000) { renderMarketCatalysts(); return; }
    const automaticSymbols = state.marketFluctuationLeaders.slice(0,12).map(function(x){return x.symbol;}).concat(state.watchlist.slice(0,4));
    const symbols = state.marketPulseSymbols.length ? state.marketPulseSymbols.slice(0,30) : Array.from(new Set(automaticSymbols)).slice(0,16);
    if (!symbols.length) { renderMarketCatalysts(); return; }
    state.marketCatalystInFlight = true; state.marketCatalystError = ''; renderMarketCatalysts();
    try {
      const responses = await Promise.allSettled(symbols.map(async function(symbol) {
        const payload = await fetchJson(API_ROOT + '/v1/finance/search?q=' + encodeURIComponent(symbol) + '&newsCount=8&quotesCount=0');
        return (Array.isArray(payload.news)?payload.news:[]).map(function(item){
          const raw=Number(item.providerPublishTime), link=item.link || (item.canonicalUrl && item.canonicalUrl.url), title=String(item.title || '').trim();
          return {symbol:symbol,title:title,publisher:String(item.publisher || ''),url:typeof link==='string'?link:'',publishedAt:Number.isFinite(raw)&&raw>0?raw*1000:0};
        }).filter(function(x){return x.title && x.url.indexOf('https://')===0 && x.publishedAt && Date.now()-x.publishedAt<604800000;});
      }));
      const unique=Object.create(null);
      responses.forEach(function (response) {
        if (response.status !== 'fulfilled') return;

        response.value.forEach(function (item) {
          const key = item.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
          if (!unique[key] || item.publishedAt > unique[key].publishedAt) {
            unique[key] = item;
          }
        });
      });
      state.marketCatalysts = Object.keys(unique)
        .map(function (key) {
          const item = unique[key];
          item.classification = classifyCatalyst(item.title);
          item.age = formatNewsAge(item.publishedAt);
          return item;
        })
        .sort(function (left, right) {
          return right.publishedAt - left.publishedAt;
        });
      state.marketCatalystUpdatedAt=Date.now();
      if(!state.marketCatalysts.length && responses.every(function(x){return x.status==='rejected';})) state.marketCatalystError='All ticker news requests failed.';
    } catch(error) { state.marketCatalystError=error.message || 'Market news scan failed.'; }
    finally { state.marketCatalystInFlight=false; renderMarketCatalysts(); }
  }
  function renderTickerStrip() {
    const symbols = getTickerPulseSymbols();
    const root = $('#ticker-items');
    root.innerHTML = symbols.map(function (symbol) {
      const quote = state.quotes[symbol];
      if (!quote) return '<button class="ticker-item" data-select-symbol="' + escapeHtml(symbol) + '" type="button"><strong>' + escapeHtml(symbol) + '</strong><span>Loading…</span></button>';
      const direction = quote.change > 0 ? 'up' : quote.change < 0 ? 'down' : '';
      return '<button class="ticker-item" data-select-symbol="' + escapeHtml(symbol) + '" type="button"><strong>' + escapeHtml(symbol) + '</strong><span>' + currency(quote.price) + '</span><span class="' + direction + '">' + signedPercent(quote.changePercent) + '</span></button>';
    }).join('') || '<span class="ticker-placeholder">Add a company to start tracking.</span>';
    const chips = $('#ticker-pulse-symbols'), count = $('#ticker-pulse-count');
    if (chips) chips.innerHTML = symbols.map(function (symbol) { return '<span class="ticker-pulse-chip">' + escapeHtml(symbol) + '<button type="button" data-remove-ticker-pulse="' + escapeHtml(symbol) + '" aria-label="Remove ' + escapeHtml(symbol) + '">×</button></span>'; }).join('');
    if (count) count.textContent = symbols.length + ' / 30';
  }

  function updateMarketClock(meta) {
    const now = Date.now();
    $('#ny-clock').textContent = formatEtTime(now, true);
    $('#market-date').textContent = new Intl.DateTimeFormat('en-US', {
      timeZone: MARKET_TZ, weekday: 'long', month: 'long', day: 'numeric'
    }).format(new Date(now));
    const quote = state.quotes[state.selected];
    const marketState = (meta && meta.marketState) || (quote && quote.marketState) || '';
    let label = 'SESSION STATUS';
    let detail = 'NYSE core session · 9:30 AM–4:00 PM ET';
    let open = false;
    if (marketState === 'REGULAR') { label = 'MARKET OPEN'; detail = 'Core session is active · closes 4:00 PM ET'; open = true; }
    else if (marketState === 'PRE' || marketState === 'PREPRE') { label = 'PRE-MARKET'; detail = 'Core session opens 9:30 AM ET'; }
    else if (marketState === 'POST' || marketState === 'POSTPOST') { label = 'AFTER-HOURS'; detail = 'Core session closed · extended trading may continue'; }
    else if (marketState === 'CLOSED') { label = 'MARKET CLOSED'; detail = 'Next session follows the exchange calendar'; }
    else {
      const parts = getEtParts(now);
      open = parts.weekday !== 'Sat' && parts.weekday !== 'Sun' && parts.minuteOfDay >= 570 && parts.minuteOfDay < 960;
      label = open ? 'MARKET OPEN' : 'MARKET CLOSED';
      detail = open ? 'Core session is active · closes 4:00 PM ET' : 'NYSE core session · 9:30 AM–4:00 PM ET';
    }
    $('#market-status').textContent = label;
    $('#market-status').className = 'status-live' + (open ? ' open' : '');
    $('#market-status-dot').className = 'status-indicator' + (open ? ' open' : '');
    $('#market-status-detail').textContent = detail;
  }

  function updateLastUpdated() {
    if (state.lastUpdated) $('#last-updated').textContent = formatEtTime(state.lastUpdated, false);
  }

  async function refreshQuotes() {
    if (state.quoteRefreshInFlight || document.hidden) return;
    state.quoteRefreshInFlight = true;
    try {
      const portfolioSymbols = state.portfolioHoldings.map(function (holding) { return holding.symbol; });
      const symbols = Array.from(new Set(state.watchlist.concat(getTickerPulseSymbols(), portfolioSymbols, [state.selected])));
      const results = await Promise.all(symbols.map(async function (symbol) {
        try {
          const payload = await getChart(symbol, '1d', '1m');
          state.quotes[symbol] = normalizeQuote(symbol, payload);
          delete state.quoteErrors[symbol];
          return { symbol: symbol, meta: payload.meta };
        } catch (error) {
          state.quoteErrors[symbol] = error.message || 'Quote unavailable';
          return { symbol: symbol, error: true };
        }
      }));
      state.lastUpdated = Date.now();
      const selectedResult = results.find(function (result) { return result.symbol === state.selected && !result.error; });
      renderQuoteHeader();
      renderWatchlist();
      renderFluctuationLeaders();
      renderSelectedActionSignal();
      renderLongTermPanel();
      renderTickerStrip();
      renderPortfolio();
      updateMarketClock(selectedResult ? selectedResult.meta : null);
      updateLastUpdated();
      const connected = results.some(function (result) { return !result.error; });
      $('#connection-dot').classList.toggle('connected', connected);
      $('#connection-label').textContent = connected ? 'Market data connected' : 'Market data unavailable';
      $('#footer-feed-status').textContent = connected ?
        'Last update ' + formatEtTime(state.lastUpdated, false) + ' ET' :
        'Feed connection failed · ' + (state.quoteErrors[state.selected] || 'Check your connection');
      if (state.quoteErrors[state.selected] && !connected) {
        $('#quote-context').textContent = 'Feed unavailable: ' + state.quoteErrors[state.selected];
      }
    } finally {
      state.quoteRefreshInFlight = false;
    }
  }

  async function loadChart() {
    const token = ++state.chartToken;
    const symbol = state.selected;
    const rangeKey = state.range;
    const config = RANGES[rangeKey];
    const loading = $('#chart-loading');
    loading.hidden = false;
    loading.innerHTML = '<span class="loader"></span><span>Loading ' + escapeHtml(config.label) + '…</span>';
    state.hoverIndex = null;
    $('#chart-tooltip').hidden = true;
    state.sneakyPivotError = null;
    state.sneakyPivotBars = [];
    state.chartAnalysis = null;

    try {
      // Fetch and paint the selected timeframe first. Setup indicators are
      // secondary and must never hold the entire price chart behind the queue.
      const payload = await getChart(symbol, config.range, config.interval, 100);
      if (token !== state.chartToken) return;

      state.chartMeta = payload.meta;
      state.chartBars = prepareChartBars(payload.bars, rangeKey);
      $('#chart-source').textContent = config.label;
      if (state.chartBars.length >= 2) {
        loading.hidden = true;
      } else {
        loading.hidden = false;
        loading.innerHTML = '<span>No trading bars were returned for this range.</span>';
      }
      drawChart();
      updateMarketClock(payload.meta);

      // Load five-minute setup data in the background. It only updates the
      // overlays/scanners; the main chart is already visible and usable.
      const setupRequest = rangeKey === '5d'
        ? Promise.resolve(payload)
        : getChart(symbol, '5d', '5m', 50);
      setupRequest.then(function (setupPayload) {
        if (token !== state.chartToken) return;
        state.sneakyPivotBars = prepareChartBars(setupPayload.bars, '5d');
        state.sneakyPivotError = state.sneakyPivotBars.length < 20
          ? 'The market-data feed returned only ' + state.sneakyPivotBars.length +
            ' usable five-minute bars. The scanner needs at least 20 bars across two regular sessions.'
          : null;
        state.chartAnalysis = null;
        drawChart();
      }).catch(function (setupError) {
        if (token !== state.chartToken) return;
        state.sneakyPivotBars = [];
        state.sneakyPivotError = 'Five-day setup data request failed: ' +
          (setupError.message || 'Unknown market-data error');
        state.chartAnalysis = null;
        drawChart();
      });
    } catch (error) {
      if (token !== state.chartToken) return;
      state.chartBars = [];
      state.sneakyPivotBars = [];
      state.chartAnalysis = null;
      state.sneakyPivotError = error.message || 'Could not load chart data.';
      loading.hidden = false;
      loading.innerHTML = '<span>' + escapeHtml(error.message || 'Could not load chart data.') + '</span>';
      drawChart();
    }
  }

  function findOpeningMarkers(bars) {
    const markers = [];
    let currentDay = '';
    bars.forEach(function (bar, index) {
      const dayKey = getEtParts(bar.timestamp).dayKey;
      if (dayKey !== currentDay) {
        currentDay = dayKey;
        markers.push({ index: index, value: bar.open, time: bar.timestamp });
      }
    });
    return markers;
  }


  function detectTrendlines(bars) {
    if (!bars || bars.length < 18) return { support: null, resistance: null, signal: 'Not enough chart history', detail: 'Load a longer timeframe to identify three confirmed swing points.' };
    const windowSize = Math.max(2, Math.min(5, Math.floor(bars.length / 35)));
    const pivots = { low: [], high: [] };
    for (let i = windowSize; i < bars.length - windowSize; i += 1) {
      let isLow = true, isHigh = true;
      for (let j = i - windowSize; j <= i + windowSize; j += 1) {
        if (j === i) continue;
        if (bars[j].low <= bars[i].low) isLow = false;
        if (bars[j].high >= bars[i].high) isHigh = false;
      }
      if (isLow) pivots.low.push({ index: i, value: bars[i].low });
      if (isHigh) pivots.high.push({ index: i, value: bars[i].high });
    }
    const prices = bars.slice(-Math.min(40, bars.length));
    const avgRange = prices.reduce(function (sum, bar) { return sum + Math.max(0, bar.high - bar.low); }, 0) / prices.length;
    const avgPrice = prices.reduce(function (sum, bar) { return sum + bar.close; }, 0) / prices.length;
    const tolerance = Math.max(avgRange * 0.65, avgPrice * 0.0025);
    function bestLine(points, direction) {
      let best = null;
      for (let a = 0; a < points.length - 2; a += 1) {
        for (let b = a + 1; b < points.length - 1; b += 1) {
          const slope = (points[b].value - points[a].value) / (points[b].index - points[a].index);
          if ((direction === 'up' && slope <= 0) || (direction === 'down' && slope >= 0)) continue;
          const intercept = points[a].value - slope * points[a].index;
          const touches = points.filter(function (point) {
            return Math.abs(point.value - (slope * point.index + intercept)) <= tolerance;
          });
          if (touches.length < 3) continue;
          const line = { slope: slope, intercept: intercept, touches: touches, tolerance: tolerance };
          const score = touches.length * 100 + touches[touches.length - 1].index;
          if (!best || score > best.score) best = Object.assign({ score: score }, line);
        }
      }
      if (!best) return null;
      const xs = best.touches.map(function (point) { return point.index; });
      const ys = best.touches.map(function (point) { return point.value; });
      const meanX = xs.reduce(function (s, v) { return s + v; }, 0) / xs.length;
      const meanY = ys.reduce(function (s, v) { return s + v; }, 0) / ys.length;
      let numerator = 0, denominator = 0;
      xs.forEach(function (value, index) { numerator += (value - meanX) * (ys[index] - meanY); denominator += Math.pow(value - meanX, 2); });
      best.slope = denominator ? numerator / denominator : best.slope;
      best.intercept = meanY - best.slope * meanX;
      best.startIndex = best.touches[0].index;
      best.endIndex = bars.length - 1;
      best.valueAt = function (index) { return best.slope * index + best.intercept; };
      return best;
    }
    const support = bestLine(pivots.low, 'up');
    const resistance = bestLine(pivots.high, 'down');
    const line = support || resistance;
    if (!line) return { support: null, resistance: null, signal: 'No confirmed trendline', detail: 'The chart does not currently contain three aligned swing highs or lows. Try another timeframe.' };
    const active = support || resistance;
    const last = bars[bars.length - 1], previous = bars[bars.length - 2];
    const lineNow = active.valueAt(bars.length - 1);
    const linePrev = active.valueAt(bars.length - 2);
    const near = Math.abs(last.close - lineNow) <= tolerance * 1.6 || Math.abs(last.low - lineNow) <= tolerance * 1.6 || Math.abs(last.high - lineNow) <= tolerance * 1.6;
    let signal = 'Trendline intact · wait';
    let detail = (support ? 'Rising support' : 'Falling resistance') + ' has ' + active.touches.length + ' swing-point touches. Wait for a candle close and follow-through.';
    if (support) {
      if (previous.close < linePrev - tolerance && last.close > lineNow + tolerance * 0.25) {
        signal = 'Possible false breakdown';
        detail = 'Price moved back above rising support after trading below it. Wait for another confirming close.';
      } else if (last.close < lineNow - tolerance && previous.close < linePrev - tolerance) {
        signal = 'Support breakdown confirmed';
        detail = 'Two consecutive closes are below rising support. The prior uptrend may be weakening.';
      } else if (near && last.close > last.open && last.close > lineNow) {
        signal = 'Support rejection · confirmation forming';
        detail = 'Price tested rising support and closed bullish above it. Look for follow-through; this is not an automatic buy.';
      }
    } else {
      if (previous.close > linePrev + tolerance && last.close < lineNow - tolerance * 0.25) {
        signal = 'Possible false breakout';
        detail = 'Price moved back below falling resistance after trading above it. Wait for another confirming close.';
      } else if (last.close > lineNow + tolerance && previous.close > linePrev + tolerance) {
        signal = 'Resistance breakout confirmed';
        detail = 'Two consecutive closes are above falling resistance. Watch for a retest before treating it as support.';
      } else if (near && last.close < last.open && last.close < lineNow) {
        signal = 'Resistance rejection · confirmation forming';
        detail = 'Price tested falling resistance and closed bearish below it. Look for follow-through; this is not an automatic short.';
      }
    }
    return { support: support, resistance: resistance, signal: signal, detail: detail };
  }

  function renderTrendlineAnalysis(analysis) {
    const signal = $('#trendline-signal');
    const detail = $('#trendline-detail');
    const touches = $('#trendline-touches');
    if (!signal || !detail || !touches) return;
    signal.textContent = analysis.signal;
    signal.className = 'trendline-signal ' + (/confirmed|rejection/.test(analysis.signal.toLowerCase()) ? 'active' : 'wait');
    detail.textContent = analysis.detail;
    const active = analysis.support || analysis.resistance;
    touches.textContent = active ? active.touches.length + ' confirmed swing touches · ' +
      (analysis.support ? 'rising support' : 'falling resistance') : '3 touches required';
  }

  function analyzeSneakyPivot(bars, nowTimestamp) {
    if (!Array.isArray(bars) || bars.length < 20) return { status:'Intraday history unavailable', detail:'The five-day market-data request returned too few usable bars. Try Refresh, or check whether the market-data provider is reachable.', ready:false };
    const now = Number.isFinite(nowTimestamp) ? nowTimestamp : Date.now();
    const sessions=new Map();
    // The five-minute provider timestamps mark candle starts. Exclude the
    // still-forming candle from sweeps and trigger confirmation.
    bars.filter(function(bar){return bar && Number.isFinite(bar.timestamp) && Number.isFinite(bar.high) && Number.isFinite(bar.low) && Number.isFinite(bar.close) && bar.timestamp + 5 * 60 * 1000 <= now && isRegularBar(bar);})
      .sort(function(a,b){return a.timestamp-b.timestamp;})
      .forEach(function(bar){const key=getEtParts(bar.timestamp).dayKey;if(!sessions.has(key))sessions.set(key,[]);sessions.get(key).push(bar);});
    const keys=Array.from(sessions.keys()).sort();
    if(keys.length<2)return {status:'Waiting for two complete sessions',detail:'The feed has not supplied enough regular-session history to calculate previous-day levels.',ready:false,barCount:bars.length,sessionCount:keys.length};
    const sessionKey=keys[keys.length-1], priorKey=keys[keys.length-2];
    const today=sessions.get(sessionKey), prior=sessions.get(priorKey);
    if(!today||today.length<4||!prior||prior.length<4)return {status:'Insufficient session data',detail:'At least four regular-session bars are required for both the latest session and the previous session.',ready:false,barCount:bars.length,sessionCount:keys.length};
    const previousHigh=Math.max.apply(null,prior.map(function(b){return b.high;}));
    const previousLow=Math.min.apply(null,prior.map(function(b){return b.low;}));
    const first15Complete=today.some(function(b){return getEtParts(b.timestamp).minuteOfDay>=585;});
    if(!first15Complete)return {status:'Wait for the first 15 minutes',detail:'The latest session has not produced a bar at or after 9:45 AM Eastern. No setup is evaluated before the opening filter completes.',previousHigh:previousHigh,previousLow:previousLow,sessionKey:sessionKey,priorKey:priorKey,ready:true};
    const afterOpen=today.filter(function(b){return getEtParts(b.timestamp).minuteOfDay>=585;});
    let sweep=null, direction=null, sweepIndex=-1;
    for(let i=0;i<afterOpen.length;i+=1){
      const b=afterOpen[i];
      if(b.low<previousLow&&b.close>previousLow){sweep=b;direction='bullish';sweepIndex=i;break;}
      if(b.high>previousHigh&&b.close<previousHigh){sweep=b;direction='bearish';sweepIndex=i;break;}
    }
    if(!sweep){
      const lowPierced=afterOpen.some(function(b){return b.low<previousLow;});
      const highPierced=afterOpen.some(function(b){return b.high>previousHigh;});
      let status='Waiting for a sweep', detail='After 9:45 AM ET, watch for price to trade beyond either previous-day extreme and close back inside the prior range.';
      if(lowPierced||highPierced){status='Level breached — reclaim not confirmed';detail='Price has crossed a previous-day level, but no candle has yet closed back inside the prior-day range. A wick through a level alone is not a confirmed pivot.';}
      return {status:status,detail:detail,previousHigh:previousHigh,previousLow:previousLow,sessionKey:sessionKey,priorKey:priorKey,ready:true};
    }
    const later=afterOpen.slice(sweepIndex+1);
    const trigger=direction==='bullish'
      ? later.find(function(b){return b.high>sweep.high;})
      : later.find(function(b){return b.low<sweep.low;});
    const buffer=Math.max((direction==='bullish'?previousLow:previousHigh)*0.0005,0.01);
    const entry=direction==='bullish'?sweep.high:sweep.low;
    const stop=direction==='bullish'?sweep.low-buffer:sweep.high+buffer;
    const target=direction==='bullish'?previousHigh:previousLow;
    const risk=Math.abs(entry-stop), reward=direction==='bullish'?target-entry:entry-target;
    return {status:trigger?(direction==='bullish'?'Bullish pivot confirmed':'Bearish pivot confirmed'):(direction==='bullish'?'Bullish reclaim — wait for trigger':'Bearish reclaim — wait for trigger'),
      detail:trigger?('Price swept the previous-day '+(direction==='bullish'?'low':'high')+', closed back inside the prior range, and a later bar crossed the sweep candle trigger. The prior opposite extreme is a reference target, not a forecast.'):'A candle swept the previous-day '+(direction==='bullish'?'low':'high')+' and closed back inside the prior range. Wait for price to break the sweep candle '+(direction==='bullish'?'high':'low')+'; the reclaim alone is not the entry trigger.',
      previousHigh:previousHigh,previousLow:previousLow,sessionKey:sessionKey,priorKey:priorKey,sweep:sweep,direction:direction,trigger:trigger||null,
      entry:entry,stop:stop,target:target,riskReward:risk>0?reward/risk:NaN,ready:true};
  }

  function renderSneakyPivot(a,errorMessage) {
    const status=$('#sneaky-pivot-status'),detail=$('#sneaky-pivot-detail'),levels=$('#sneaky-pivot-levels');
    if(!status||!detail||!levels)return;
    if(errorMessage){status.textContent='Market data unavailable';status.className='trendline-signal wait';detail.textContent=errorMessage;levels.innerHTML='<span class="sneaky-level-note">Could not calculate levels. Use Refresh to retry.</span>';return;}
    status.textContent=a.status;status.className='trendline-signal '+(a.trigger?'active':'wait');detail.textContent=a.detail;
    if(!Number.isFinite(a.previousHigh)||!Number.isFinite(a.previousLow)){
      levels.innerHTML='<span class="sneaky-level-note">'+escapeHtml((a.barCount||0)+' bars · '+(a.sessionCount||0)+' sessions received. Waiting for two valid sessions.')+'</span>';return;
    }
    let out='<div><small>PREVIOUS DAY HIGH</small><strong>'+currency(a.previousHigh)+'</strong></div><div><small>PREVIOUS DAY LOW</small><strong>'+currency(a.previousLow)+'</strong></div>';
    if(a.sessionKey)out+='<div><small>SESSION ANALYZED</small><strong>'+escapeHtml(a.sessionKey)+'</strong></div>';
    if(Number.isFinite(a.entry))out+='<div><small>'+(a.direction==='bullish'?'LONG':'SHORT')+' TRIGGER</small><strong>'+currency(a.entry)+'</strong></div><div><small>INVALIDATION</small><strong>'+currency(a.stop)+'</strong></div><div><small>REFERENCE TARGET</small><strong>'+currency(a.target)+'</strong></div><div><small>THEORETICAL R:R</small><strong>'+(Number.isFinite(a.riskReward)?a.riskReward.toFixed(2)+' : 1':'—')+'</strong></div>';
    levels.innerHTML=out;
  }


  // Opening-range breakout: the first 15 minutes of regular trading define
  // the session high/low. A later candle must CLOSE outside that range.
  function analyzeOpeningRange(bars, nowTimestamp) {
    if (!Array.isArray(bars) || !bars.length) return { status: 'Intraday data unavailable', detail: 'Load five-minute intraday data to calculate the opening range.' };
    const now = Number.isFinite(nowTimestamp) ? nowTimestamp : Date.now();
    // Yahoo timestamps mark the START of each five-minute candle. Only use
    // candles whose full interval has elapsed, so 9:40 is not treated as
    // closed until 9:45 and a live candle cannot create a false signal.
    const completedBars = bars.filter(function (bar) {
      return bar && Number.isFinite(bar.timestamp) && Number.isFinite(bar.high) &&
        Number.isFinite(bar.low) && Number.isFinite(bar.close) &&
        bar.timestamp + 5 * 60 * 1000 <= now && isRegularBar(bar);
    });
    const sessions = new Map();
    completedBars
      .sort(function (a, b) { return a.timestamp - b.timestamp; })
      .forEach(function (bar) {
        const parts = getEtParts(bar.timestamp);
        if (!sessions.has(parts.dayKey)) sessions.set(parts.dayKey, []);
        sessions.get(parts.dayKey).push(bar);
      });
    const keys = Array.from(sessions.keys()).sort();
    if (!keys.length) return { status: 'Waiting for regular session data', detail: 'No regular-session bars were returned.' };
    const sessionKey = keys[keys.length - 1];
    const dayBars = sessions.get(sessionKey);
    const openingBars = dayBars.filter(function (bar) {
      const minute = getEtParts(bar.timestamp).minuteOfDay;
      return minute >= 570 && minute < 585;
    });
    if (openingBars.length < 3 || getEtParts(openingBars[openingBars.length - 1].timestamp).minuteOfDay < 580) return {
      status: 'Building the 15-minute opening range',
      detail: 'Waiting for the full 9:30–9:45 AM Eastern opening window. No breakout is evaluated before the range is complete.',
      sessionKey: sessionKey
    };
    const high = Math.max.apply(null, openingBars.map(function (bar) { return bar.high; }));
    const low = Math.min.apply(null, openingBars.map(function (bar) { return bar.low; }));
    const laterBars = dayBars.filter(function (bar) { return getEtParts(bar.timestamp).minuteOfDay >= 585; });
    let breakout = null;
    for (let i = 0; i < laterBars.length; i += 1) {
      if (laterBars[i].close > high) { breakout = { direction: 'bullish', bar: laterBars[i] }; break; }
      if (laterBars[i].close < low) { breakout = { direction: 'bearish', bar: laterBars[i] }; break; }
    }
    const width = high - low;
    if (!breakout) {
      const latest = laterBars.length ? laterBars[laterBars.length - 1] : null;
      const pierced = latest && (latest.high > high || latest.low < low);
      return {
        status: pierced ? 'Wick outside range — close confirmation needed' : 'Waiting for range breakout',
        detail: pierced ? 'Price has wicked beyond an opening-range boundary, but the latest completed candle has not confirmed a close outside it.' : 'The opening range is set. Wait for a later candle to close above the high for a long setup or below the low for a short setup.',
        sessionKey: sessionKey, high: high, low: low, width: width
      };
    }
    const bullish = breakout.direction === 'bullish';
    const entry = breakout.bar.close;
    const stop = bullish ? low : high;
    const risk = Math.abs(entry - stop);
    return {
      status: bullish ? 'Bullish opening-range breakout confirmed' : 'Bearish opening-range breakout confirmed',
      detail: 'A later candle closed ' + (bullish ? 'above the opening-range high' : 'below the opening-range low') + '. The opposite range boundary is the structural stop reference; choose a profit target from a separately defined risk/reward plan.',
      sessionKey: sessionKey, high: high, low: low, width: width,
      direction: breakout.direction, entry: entry, stop: stop, risk: risk,
      breakoutTime: breakout.bar.timestamp
    };
  }

  function renderOpeningRange(a) {
    const status = $('#opening-range-status'), detail = $('#opening-range-detail'), levels = $('#opening-range-levels');
    if (!status || !detail || !levels) return;
    status.textContent = a.status;
    status.className = 'trendline-signal ' + (a.direction ? 'active' : 'wait');
    detail.textContent = a.detail;
    let out = '';
    if (a.sessionKey) out += '<div><small>SESSION</small><strong>' + escapeHtml(a.sessionKey) + '</strong></div>';
    if (Number.isFinite(a.high)) out += '<div><small>15-MIN RANGE HIGH</small><strong>' + currency(a.high) + '</strong></div>';
    if (Number.isFinite(a.low)) out += '<div><small>15-MIN RANGE LOW</small><strong>' + currency(a.low) + '</strong></div>';
    if (Number.isFinite(a.width)) out += '<div><small>RANGE WIDTH</small><strong>' + currency(a.width) + '</strong></div>';
    if (Number.isFinite(a.entry)) out += '<div><small>' + (a.direction === 'bullish' ? 'LONG' : 'SHORT') + ' CLOSE / ENTRY REF</small><strong>' + currency(a.entry) + '</strong></div><div><small>OPPOSITE RANGE STOP REF</small><strong>' + currency(a.stop) + '</strong></div>';
    levels.innerHTML = out || '<span class="sneaky-level-note">Opening-range levels will appear when intraday data is available.</span>';
  }

  function scheduleChartDraw() {
    if (state.chartDrawQueued) return;
    state.chartDrawQueued = true;
    requestAnimationFrame(function () {
      state.chartDrawQueued = false;
      drawChart();
    });
  }

  function drawChart() {
    const canvas = $('#price-chart');
    if (!canvas) return;
    canvas.dataset.chartType = state.chartType || 'line';
    const width = canvas.clientWidth || 600;
    const height = canvas.clientHeight || 270;
    const ratio = Math.max(1, window.devicePixelRatio || 1);
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const bars = state.chartBars;
    const setupBars = state.sneakyPivotBars && state.sneakyPivotBars.length ? state.sneakyPivotBars : bars;
    if (!state.chartAnalysis || state.chartAnalysis.bars !== bars || state.chartAnalysis.setupBars !== setupBars) {
      state.chartAnalysis = {
        bars: bars,
        setupBars: setupBars,
        sneakyPivot: analyzeSneakyPivot(setupBars),
        openingRange: state.sneakyPivotBars && state.sneakyPivotBars.length
          ? analyzeOpeningRange(state.sneakyPivotBars)
          : {
              status: state.sneakyPivotError ? 'Opening-range data unavailable' : 'Waiting for intraday data',
              detail: state.sneakyPivotError || 'Waiting for five-minute intraday history. The opening-range scanner needs five-minute candles.'
            },
        trendlines: bars && bars.length >= 2 ? detectTrendlines(bars) : null,
        openingMarkers: bars ? findOpeningMarkers(bars) : []
      };
      renderSneakyPivot(state.chartAnalysis.sneakyPivot, state.sneakyPivotError);
      renderOpeningRange(state.chartAnalysis.openingRange);
      renderTrendlineAnalysis(state.chartAnalysis.trendlines || { support: null, resistance: null, signal: 'Trendline unavailable', detail: 'Load chart history to calculate trendlines.' });
    }
    const sneakyPivot = state.chartAnalysis.sneakyPivot;
    const openingRange = state.chartAnalysis.openingRange;
    if (!bars || bars.length < 2) {
      ctx.fillStyle = '#8191a3'; ctx.font = '11px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('Price history will appear here when data is available.', width / 2, height / 2);
      return;
    }
    const pad = { left: 57, right: 15, top: 18, bottom: 31 };
    const plotWidth = width - pad.left - pad.right;
    const plotHeight = height - pad.top - pad.bottom;
    const zoom = state.chartZoom || 1;
    const pan = state.chartPan == null ? 0.5 : state.chartPan;
    const visibleStart = Math.max(0, Math.floor((pan - 0.5 / zoom) * (bars.length - 1)));
    const visibleEnd = Math.min(bars.length - 1, Math.ceil((pan + 0.5 / zoom) * (bars.length - 1)));
    const visibleBars = bars.slice(visibleStart, visibleEnd + 1);
    let min = Infinity, max = -Infinity;
    for (let i = 0; i < visibleBars.length; i += 1) {
      const bar = visibleBars[i];
      min = Math.min(min, bar.low, bar.close);
      max = Math.max(max, bar.high, bar.close);
    }
    if (state.chartLines.previous !== false && Number.isFinite(sneakyPivot.previousHigh)) max=Math.max(max,sneakyPivot.previousHigh);
    if (state.chartLines.previous !== false && Number.isFinite(sneakyPivot.previousLow)) min=Math.min(min,sneakyPivot.previousLow);
    if (state.chartLines.opening !== false && Number.isFinite(openingRange.high)) max=Math.max(max,openingRange.high);
    if (state.chartLines.opening !== false && Number.isFinite(openingRange.low)) min=Math.min(min,openingRange.low);
    const spread = Math.max(max - min, max * .002, .01);
    min -= spread * .1; max += spread * .1;
    const x = function (index) { return pad.left + (0.5 + (index / (bars.length - 1) - pan) * zoom) * plotWidth; };
    const y = function (value) { return pad.top + (max - value) / (max - min) * plotHeight; };

    ctx.font = '9px system-ui'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i += 1) {
      const value = max - (max - min) * i / 4;
      const yPos = pad.top + plotHeight * i / 4;
      ctx.strokeStyle = 'rgba(128,151,173,.14)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pad.left, yPos); ctx.lineTo(width - pad.right, yPos); ctx.stroke();
      ctx.fillStyle = '#718196'; ctx.fillText(currency(value), pad.left - 9, yPos);
    }
    const ticks = Math.min(5, visibleBars.length);
    for (let i = 0; i < ticks; i += 1) {
      const index = visibleStart + Math.round(i * (visibleEnd - visibleStart) / Math.max(1, ticks - 1));
      const xPos = x(index);
      ctx.strokeStyle = 'rgba(128,151,173,.08)'; ctx.beginPath();
      ctx.moveTo(xPos, pad.top); ctx.lineTo(xPos, pad.top + plotHeight); ctx.stroke();
      ctx.fillStyle = '#718196'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(formatDateLabel(bars[index].timestamp, state.range), xPos, height - 20);
    }

    ctx.save(); ctx.beginPath(); ctx.rect(pad.left, pad.top, plotWidth, plotHeight); ctx.clip();
    (state.chartLines.marketOpen !== false ? state.chartAnalysis.openingMarkers : []).filter(function (marker) { return marker.index >= visibleStart && marker.index <= visibleEnd; }).forEach(function (marker, index) {
      const markerX = x(marker.index);
      ctx.save(); ctx.setLineDash([3, 5]); ctx.strokeStyle = 'rgba(241,185,110,.43)';
      ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(markerX, pad.top);
      ctx.lineTo(markerX, pad.top + plotHeight); ctx.stroke(); ctx.restore();
      const markerY = y(marker.value);
      ctx.beginPath(); ctx.arc(markerX, markerY, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#f1b96e'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#17212a'; ctx.stroke();
      if (index === 0 || (width > 760 && index % 3 === 0)) {
        ctx.fillStyle = '#d8b783'; ctx.font = '8px system-ui'; ctx.textAlign = 'left';
        ctx.fillText('OPEN', Math.min(markerX + 6, width - 45), pad.top + 10);
      }
    });

    const positive = bars[bars.length - 1].close >= bars[0].open;
    const lineColor = positive ? '#42d6a2' : '#ff7a83';
    if (state.chartType === 'candles') {
      const candleWidth = Math.max(3, Math.min(13, plotWidth / Math.max(1, bars.length - 1) * zoom * .72));
      visibleBars.forEach(function (bar, visibleIndex) {
        const index = visibleStart + visibleIndex;
        const center = x(index);
        const open = Number.isFinite(bar.open) ? bar.open : bar.close;
        const high = Number.isFinite(bar.high) ? Math.max(bar.high, open, bar.close) : Math.max(open, bar.close);
        const low = Number.isFinite(bar.low) ? Math.min(bar.low, open, bar.close) : Math.min(open, bar.close);
        const openY = y(open), closeY = y(bar.close);
        const rising = bar.close >= open;
        const color = rising ? '#42d6a2' : '#ff7a83';
        ctx.save();
        ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(1, candleWidth * .18);
        // Draw the full high-low wick, then a clearly visible open-close body.
        ctx.beginPath(); ctx.moveTo(center, y(high)); ctx.lineTo(center, y(low)); ctx.stroke();
        const bodyTop = Math.min(openY, closeY);
        const bodyHeight = Math.max(2, Math.abs(closeY - openY));
        ctx.fillRect(center - candleWidth / 2, bodyTop, candleWidth, bodyHeight);
        ctx.strokeStyle = color; ctx.lineWidth = 1;
        ctx.strokeRect(center - candleWidth / 2, bodyTop, candleWidth, bodyHeight);
        ctx.restore();
      });
    } else if (state.chartLines.price !== false) {
      const fill = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotHeight);
      fill.addColorStop(0, positive ? 'rgba(57,214,160,.20)' : 'rgba(255,114,125,.18)');
      fill.addColorStop(1, 'rgba(15,25,35,0)');
      ctx.beginPath();
      visibleBars.forEach(function (bar, visibleIndex) { const index = visibleStart + visibleIndex; if (visibleIndex === 0) ctx.moveTo(x(index), y(bar.close)); else ctx.lineTo(x(index), y(bar.close)); });
      ctx.lineTo(x(visibleEnd), pad.top + plotHeight); ctx.lineTo(x(visibleStart), pad.top + plotHeight);
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
      ctx.beginPath();
      visibleBars.forEach(function (bar, visibleIndex) { const index = visibleStart + visibleIndex; if (visibleIndex === 0) ctx.moveTo(x(index), y(bar.close)); else ctx.lineTo(x(index), y(bar.close)); });
      ctx.strokeStyle = lineColor; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    }

    const trendlines = state.chartAnalysis.trendlines;
    [state.chartLines.support !== false ? trendlines.support : null, state.chartLines.resistance !== false ? trendlines.resistance : null].filter(Boolean).forEach(function (trendline, lineIndex) {
      const start = Math.max(0, trendline.startIndex);
      const end = bars.length - 1;
      ctx.save();
      ctx.strokeStyle = lineIndex === 0 && trendlines.support ? '#48cda4' : '#e7ad69';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(x(start), y(trendline.valueAt(start)));
      ctx.lineTo(x(end), y(trendline.valueAt(end)));
      ctx.stroke();
      ctx.setLineDash([]);
      trendline.touches.forEach(function (point) {
        ctx.beginPath(); ctx.arc(x(point.index), y(point.value), 3.5, 0, Math.PI * 2);
        ctx.fillStyle = lineIndex === 0 && trendlines.support ? '#48cda4' : '#e7ad69';
        ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#14202b'; ctx.stroke();
      });
      ctx.restore();
    });

    if(state.chartLines.previous !== false && Number.isFinite(sneakyPivot.previousHigh)&&Number.isFinite(sneakyPivot.previousLow)){
      [{value:sneakyPivot.previousHigh,label:'PREV HIGH'},{value:sneakyPivot.previousLow,label:'PREV LOW'}].forEach(function(level){
        const yy=y(level.value);ctx.save();ctx.strokeStyle='#b879ef';ctx.lineWidth=1.2;ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(pad.left,yy);ctx.lineTo(width-pad.right,yy);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#c99bf2';ctx.font='8px system-ui';ctx.textAlign='right';ctx.fillText(level.label,width-pad.right-3,yy-4);ctx.restore();
      });
      if(state.chartLines.sweep !== false && sneakyPivot.sweep){let si=0;for(let k=1;k<bars.length;k+=1){if(Math.abs(bars[k].timestamp-sneakyPivot.sweep.timestamp)<Math.abs(bars[si].timestamp-sneakyPivot.sweep.timestamp))si=k;}if(Math.abs(bars[si].timestamp-sneakyPivot.sweep.timestamp)<30*60*1000){ctx.save();ctx.strokeStyle='#f1c46e';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x(si),y(sneakyPivot.direction==='bearish'?sneakyPivot.sweep.high:sneakyPivot.sweep.low),5,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#f1c46e';ctx.font='8px system-ui';ctx.textAlign='left';ctx.fillText('SNEAKY',Math.min(width-pad.right-42,x(si)+7),y(sneakyPivot.direction==='bearish'?sneakyPivot.sweep.high:sneakyPivot.sweep.low)-8);ctx.restore();}}
    }


    if (state.chartLines.opening !== false && Number.isFinite(openingRange.high) && Number.isFinite(openingRange.low)) {
      [{value:openingRange.high,label:'OR HIGH'},{value:openingRange.low,label:'OR LOW'}].forEach(function(level,index){
        const yy=y(level.value);ctx.save();ctx.strokeStyle=index===0?'#4fc9a5':'#e6a45f';ctx.lineWidth=1.5;ctx.setLineDash([6,4]);ctx.beginPath();ctx.moveTo(pad.left,yy);ctx.lineTo(width-pad.right,yy);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle=index===0?'#69dfba':'#f0b77a';ctx.font='8px system-ui';ctx.textAlign='right';ctx.fillText(level.label,width-pad.right-3,yy-4);ctx.restore();
      });
    }

    const last = bars[bars.length - 1];
    if (state.chartType === 'line' && state.chartLines.price !== false) {
      ctx.beginPath(); ctx.arc(x(bars.length - 1), y(last.close), 3.5, 0, Math.PI * 2); ctx.fillStyle = lineColor; ctx.fill();
    }
    ctx.restore();
    if (state.hoverIndex != null && bars[state.hoverIndex]) {
      const bar = bars[state.hoverIndex]; const hoverX = x(state.hoverIndex); const hoverY = y(bar.close);
      ctx.save(); ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(205,220,232,.38)';
      ctx.beginPath(); ctx.moveTo(hoverX, pad.top); ctx.lineTo(hoverX, pad.top + plotHeight); ctx.stroke(); ctx.restore();
      ctx.beginPath(); ctx.arc(hoverX, hoverY, 4, 0, Math.PI * 2); ctx.fillStyle = '#e9f1f7'; ctx.fill();
    }
  }

  function showChartTooltip(index) {
    const bar = state.chartBars[index];
    if (!bar) return;
    $('#chart-tooltip').innerHTML = '<strong>' + currency(bar.close) + '</strong><span>' +
      escapeHtml(formatEtDate(bar.timestamp, true) + ' · ' + formatEtTime(bar.timestamp, false)) + '</span>';
    $('#chart-tooltip').hidden = false;
  }

  function analyzeSpikes(bars, direction) {
    const groups = new Map();
    const currentEt = getEtParts(Date.now());
    const currentSessionIncomplete = currentEt.minuteOfDay < 960;
    bars.forEach(function (bar) {
      if (!isRegularBar(bar)) return;
      const dayKey = getEtParts(bar.timestamp).dayKey;
      if (!groups.has(dayKey)) groups.set(dayKey, []);
      groups.get(dayKey).push(bar);
    });
    const samples = [];
    groups.forEach(function (dayBars, dayKey) {
      if (currentSessionIncomplete && dayKey === currentEt.dayKey) return;
      dayBars.sort(function (a, b) { return a.timestamp - b.timestamp; });
      if (dayBars.length < 2) return;
      let best = null;
      for (let index = 1; index < dayBars.length; index += 1) {
        const previous = dayBars[index - 1];
        const current = dayBars[index];
        if (!previous.close || !current.close) continue;
        if (current.timestamp - previous.timestamp > 5 * 60 * 1000) continue;
        const move = (current.close - previous.close) / previous.close * 100;
        if (!best || (direction === 'down' ? move < best.move : move > best.move)) best = { move: move, timestamp: current.timestamp + 5 * 60 * 1000 };
      }
      if (best && (direction === 'down' ? best.move < 0 : best.move > 0)) samples.push({ dayKey: dayKey, timestamp: best.timestamp, move: best.move });
    });
    samples.sort(function (a, b) { return a.timestamp - b.timestamp; });
    return samples;
  }

  function summarizeSpikeSamples(samples) {
    if (!samples || !samples.length) return { display: '', timeText: '', ampm: '', averageMove: NaN, count: 0, minuteOfDay: 0 };
    const averageMinute = samples.reduce(function (total, sample) {
      return total + getEtParts(sample.timestamp).minuteOfDay;
    }, 0) / samples.length;
    const roundedMinute = Math.round(averageMinute);
    const hour24 = Math.floor(roundedMinute / 60);
    const minute = roundedMinute % 60;
    const ampm = hour24 >= 12 ? 'PM' : 'AM';
    const hour12 = hour24 % 12 || 12;
    const timeText = hour12 + ':' + String(minute).padStart(2, '0');
    const averageMove = samples.reduce(function (total, sample) { return total + sample.move; }, 0) / samples.length;
    return {
      display: timeText + ' ' + ampm,
      timeText: timeText,
      ampm: ampm,
      averageMove: averageMove,
      count: samples.length,
      minuteOfDay: roundedMinute
    };
  }


  function formatMinuteOfDay(minuteOfDay) {
    const rounded = Math.max(0, Math.min(1439, Math.round(minuteOfDay)));
    const hour24 = Math.floor(rounded / 60);
    const minute = rounded % 60;
    return (hour24 % 12 || 12) + ':' + String(minute).padStart(2, '0') + (hour24 >= 12 ? ' PM' : ' AM');
  }

  function renderTimingOutlook() {
    const now = getEtParts(Date.now());
    const weekday = now.weekday !== 'Sat' && now.weekday !== 'Sun';
    const coreSession = weekday && now.minuteOfDay >= 570 && now.minuteOfDay < 960;
    [
      { key: 'buy', samples: state.plummetSamples || [], target: '#buy-window', status: '#buy-status', count: '#buy-sample' },
      { key: 'sell', samples: state.spikeSamples || [], target: '#sell-window', status: '#sell-status', count: '#sell-sample' }
    ].forEach(function (item) {
      const summary = summarizeSpikeSamples(item.samples);
      const target = $(item.target), status = $(item.status), count = $(item.count);
      if (summary.count < 5) {
        target.textContent = 'Insufficient history';
        target.className = 'outlook-window muted';
        status.textContent = 'At least 5 completed sessions are needed.';
        count.textContent = summary.count + ' / 5 minimum sessions';
        return;
      }
      const start = Math.max(570, summary.minuteOfDay - 15);
      const end = Math.min(955, summary.minuteOfDay + 15);
      target.textContent = formatMinuteOfDay(start) + ' – ' + formatMinuteOfDay(end) + ' ET';
      target.className = 'outlook-window ' + item.key;
      count.textContent = summary.count + ' sessions · average move ' + signedPercent(summary.averageMove);
      if (!weekday) status.textContent = 'Market closed today. Window applies to the next trading session.';
      else if (!coreSession && now.minuteOfDay < 570) status.textContent = 'Pre-market. Estimated window begins at ' + formatMinuteOfDay(start) + '.';
      else if (!coreSession) status.textContent = 'Core session ended. Reassess during the next trading session.';
      else if (now.minuteOfDay < start) status.textContent = 'Estimated window opens in ' + (start - now.minuteOfDay) + ' minutes.';
      else if (now.minuteOfDay <= end) status.textContent = item.key === 'buy' ? 'BUY WATCH WINDOW ACTIVE · historical drop-time window' : 'SELL WATCH WINDOW ACTIVE · historical rise-time window';
      else status.textContent = 'Estimated window has passed for today.';
    });
  }

  function renderSpikeAnalysis() {
    const samples = state.spikeSamples;
    const plummets = state.plummetSamples || [];
    const summary = summarizeSpikeSamples(samples);
    const plummetSummary = summarizeSpikeSamples(plummets);
    if (!samples.length) {
      $('#spike-time').innerHTML = '—<small></small>';
      $('#spike-subline').textContent = 'No positive five-minute moves found in the available sample.';
      $('#spike-average-move').textContent = '—';
      $('#spike-typical-move').textContent = 'Typical move unavailable';
      $('#spike-samples').textContent = '0';
      $('#spike-confidence').textContent = 'NO SAMPLE';
      $('#spike-list').innerHTML = '<div class="empty-inline">Try again during or after a trading session when intraday bars are available.</div>';
      $('#spike-meter-fill').style.width = '0%';
      $('#plummet-time').innerHTML = plummetSummary.count
        ? escapeHtml(plummetSummary.timeText) + '<small>' + plummetSummary.ampm + '</small>' : '—<small></small>';
      $('#plummet-subline').textContent = plummetSummary.count
        ? 'Average time of the strongest 5-minute drop' : 'No negative five-minute moves in the sample.';
      $('#plummet-average-move').textContent = plummetSummary.count ? plummetSummary.averageMove.toFixed(2) + '%' : '—';
      $('#plummet-typical-move').textContent = plummetSummary.count ? plummetSummary.averageMove.toFixed(2) + '% average move per daily plummet' : 'Typical move unavailable';
      $('#plummet-samples').textContent = String(plummetSummary.count);
      $('#plummet-confidence').textContent = plummetSummary.count >= 15 ? 'GOOD SAMPLE' : plummetSummary.count >= 8 ? 'MODERATE' : plummetSummary.count ? 'LIMITED SAMPLE' : 'NO SAMPLE';
      $('#plummet-list').innerHTML = plummets.slice().reverse().slice(0, 8).map(function (sample) {
        return '<div class="spike-row"><span class="spike-day">' + escapeHtml(formatEtDate(sample.timestamp, false)) +
          '</span><span class="spike-detail"><time>' + escapeHtml(formatEtTime(sample.timestamp, false)) +
          '</time><em class="plummet-move">' + sample.move.toFixed(2) + '%</em></span></div>';
      }).join('') || '<div class="empty-inline">No qualifying daily drops found in the available sample.</div>';
      renderTimingOutlook();
      return;
    }
    const confidence = samples.length >= 15 ? 'GOOD SAMPLE' : samples.length >= 8 ? 'MODERATE' : 'LIMITED SAMPLE';
    const marketMinutes = Math.max(0, Math.min(390, summary.minuteOfDay - 570));
    $('#spike-time').innerHTML = escapeHtml(summary.timeText) + '<small>' + summary.ampm + '</small>';
    $('#spike-subline').textContent = 'Average time of the strongest 5-minute rise';
    $('#spike-average-move').textContent = '+' + summary.averageMove.toFixed(2) + '%';
    $('#spike-typical-move').textContent = '+' + summary.averageMove.toFixed(2) + '% average move per daily spike';
    $('#spike-samples').textContent = String(summary.count);
    $('#spike-confidence').textContent = confidence;
    $('#spike-meter-fill').style.width = (marketMinutes / 390 * 100).toFixed(1) + '%';
    $('#spike-list').innerHTML = samples.slice().reverse().slice(0, 8).map(function (sample) {
      return '<div class="spike-row"><span class="spike-day">' + escapeHtml(formatEtDate(sample.timestamp, false)) +
        '</span><span class="spike-detail"><time>' + escapeHtml(formatEtTime(sample.timestamp, false)) +
        '</time><em>+' + sample.move.toFixed(2) + '%</em></span></div>';
    }).join('');
    $('#plummet-time').innerHTML = plummetSummary.count
      ? escapeHtml(plummetSummary.timeText) + '<small>' + plummetSummary.ampm + '</small>' : '—<small></small>';
    $('#plummet-subline').textContent = plummetSummary.count
      ? 'Average time of the strongest 5-minute drop' : 'No negative five-minute moves in the sample.';
    $('#plummet-average-move').textContent = plummetSummary.count
      ? plummetSummary.averageMove.toFixed(2) + '%' : '—';
    $('#plummet-typical-move').textContent = plummetSummary.count
      ? plummetSummary.averageMove.toFixed(2) + '% average move per daily plummet' : 'Typical move unavailable';
    $('#plummet-samples').textContent = String(plummetSummary.count);
    $('#plummet-confidence').textContent = plummetSummary.count >= 15 ? 'GOOD SAMPLE' : plummetSummary.count >= 8 ? 'MODERATE' : plummetSummary.count ? 'LIMITED SAMPLE' : 'NO SAMPLE';
    $('#plummet-list').innerHTML = plummets.slice().reverse().slice(0, 8).map(function (sample) {
      return '<div class="spike-row"><span class="spike-day">' + escapeHtml(formatEtDate(sample.timestamp, false)) +
        '</span><span class="spike-detail"><time>' + escapeHtml(formatEtTime(sample.timestamp, false)) +
        '</time><em class="plummet-move">' + sample.move.toFixed(2) + '%</em></span></div>';
    }).join('') || '<div class="empty-inline">No qualifying daily drops found in the available sample.</div>';
  }

  async function getSpikeSamples(symbol) {
    const cached = state.spikeCache[symbol];
    const cacheAge = cached && cached.unavailable ? 60 * 1000 : 5 * 60 * 1000;
    if (cached && Date.now() - cached.time < cacheAge) return cached;
    if (state.spikePromises[symbol]) return state.spikePromises[symbol];
    state.spikePromises[symbol] = (async function () {
      try {
        const payload = await getChart(symbol, '1mo', '5m');
        const entry = { time: Date.now(), samples: analyzeSpikes(payload.bars, 'up'), plummetSamples: analyzeSpikes(payload.bars, 'down'), unavailable: false };
        state.spikeCache[symbol] = entry;
        return entry;
      } catch (error) {
        const entry = { time: Date.now(), samples: [], plummetSamples: [], unavailable: true, error: error.message || 'Intraday history is unavailable.' };
        state.spikeCache[symbol] = entry;
        return entry;
      }
    })();
    const result = await state.spikePromises[symbol];
    delete state.spikePromises[symbol];
    return result;
  }

  async function loadSpikeAnalysis() {
    const symbol = state.selected;
    $('#spike-time').innerHTML = '—<small></small>';
    $('#spike-subline').textContent = 'Analyzing recent sessions…';
    $('#spike-list').innerHTML = '<div class="empty-inline">Loading historical intraday bars…</div>';
    const entry = await getSpikeSamples(symbol);
    if (state.selected !== symbol) return;
    state.spikeSamples = entry.samples;
    state.plummetSamples = entry.plummetSamples || [];
    renderWatchlist();
    renderSelectedActionSignal();
    if (entry.unavailable) {
      $('#spike-time').innerHTML = '—<small></small>';
      $('#spike-subline').textContent = 'Could not calculate this pattern.';
      $('#spike-list').innerHTML = '<div class="empty-inline">' + escapeHtml(entry.error) + '</div>';
      $('#spike-confidence').textContent = 'UNAVAILABLE';
      $('#spike-samples').textContent = '—';
      $('#spike-average-move').textContent = '—';
      $('#plummet-time').innerHTML = '—<small></small>';
      $('#plummet-subline').textContent = 'Could not calculate this pattern.';
      $('#plummet-average-move').textContent = '—';
      $('#plummet-typical-move').textContent = 'Typical move unavailable';
      $('#plummet-samples').textContent = '—';
      $('#plummet-confidence').textContent = 'UNAVAILABLE';
      $('#plummet-list').innerHTML = '<div class="empty-inline">' + escapeHtml(entry.error) + '</div>';
      renderTimingOutlook();
      return;
    }
    renderSpikeAnalysis();
  }

  async function refreshSpikePatterns() {
    if (state.spikeRefreshInFlight || document.hidden) return;
    state.spikeRefreshInFlight = true;
    const symbols = state.watchlist.slice();
    try { await Promise.all(symbols.map(function (symbol) { return getSpikeSamples(symbol); }));
    renderWatchlist();
    renderSelectedActionSignal();
    refreshLongTermHistory(false);
    if (state.selected && state.spikeCache[state.selected]) {
      state.spikeSamples = state.spikeCache[state.selected].samples;
      state.plummetSamples = state.spikeCache[state.selected].plummetSamples || [];
      if (!state.spikeCache[state.selected].unavailable) renderSpikeAnalysis();
    }
    } finally { state.spikeRefreshInFlight = false; }
  }

  async function loadSelectedInstrument() {
    state.spikeSamples = [];
    state.plummetSamples = [];
    renderQuoteHeader(); renderSpikeAnalysis();
    await Promise.all([loadChart(), loadSpikeAnalysis(), loadCompanyNews(false)]);
  }

  function setActiveView(view) {
    const activeView = view === "portfolio" ? "portfolio" : "market";
    document.body.dataset.activeView = activeView;
    document.querySelectorAll("[data-nav]").forEach(function (item) {
      item.classList.toggle("active", item.dataset.nav === activeView);
    });
    const breadcrumb = document.querySelector(".breadcrumb strong");
    if (breadcrumb) breadcrumb.textContent = activeView === "portfolio" ? "Portfolio tracker" : "Market overview";
    if (activeView === "portfolio") history.replaceState(null, "", "#portfolio-page");
    else if (location.hash === "#portfolio-page") history.replaceState(null, "", "#market-dashboard");
  }

  function setSelected(symbol) {
    if (!validSymbol(symbol)) return;
    setActiveView("market");
    state.selected = symbol;
    if (!state.watchlist.includes(symbol)) {
      if (state.watchlist.length >= 15) state.watchlist.shift();
      state.watchlist.push(symbol); saveWatchlist();
    }
    renderWatchlist(); renderFluctuationLeaders(); renderTickerStrip(); loadSelectedInstrument(); refreshQuotes(); refreshSpikePatterns();
    document.querySelectorAll('[data-nav]').forEach(function (item) {
      item.classList.toggle('active', item.dataset.nav === 'market');
    });
  }

  function addSymbol(symbol, name) {
    const normalized = String(symbol || '').trim().toUpperCase();
    if (!validSymbol(normalized)) { showToast('Enter a valid stock ticker.'); return; }
    if (state.watchlist.includes(normalized)) {
      setSelected(normalized); showToast(normalized + ' is already in your watchlist.'); return;
    }
    if (state.watchlist.length >= 15) {
      showToast('Watchlist limit reached (15). Remove a ticker before adding another.'); return;
    }
    if (name) COMPANY_NAMES[normalized] = name;
    state.watchlist.push(normalized); saveWatchlist(); setSelected(normalized);
    showToast(normalized + ' added to your watchlist.');
  }

  function removeSymbol(symbol) {
    state.watchlist = state.watchlist.filter(function (item) { return item !== symbol; });
    delete state.quotes[symbol]; delete state.spikeCache[symbol]; delete state.longTermCache[symbol]; saveWatchlist();
    if (!state.watchlist.length) {
      state.watchlist.push('AAPL'); state.selected = 'AAPL'; saveWatchlist(); loadSelectedInstrument();
    } else if (state.selected === symbol) {
      state.selected = state.watchlist[0]; loadSelectedInstrument();
    }
    renderWatchlist(); renderFluctuationLeaders(); renderTickerStrip(); refreshQuotes();
    showToast(symbol + ' removed from your watchlist.');
  }

  async function searchStocks(query) {
    const token = ++state.searchToken;
    const url = API_ROOT + '/v1/finance/search?q=' + encodeURIComponent(query) + '&quotesCount=8&newsCount=0';
    try {
      const data = await fetchJson(url);
      if (token !== state.searchToken) return [];
      const results = (data.quotes || []).filter(function (item) {
        return item.symbol && (item.quoteType === 'EQUITY' || item.quoteType === 'ETF');
      }).slice(0, 7);
      renderSearchResults(results); return results;
    } catch (error) {
      if (token === state.searchToken) {
        $('#search-results').innerHTML = '<div class="empty-inline">Search is temporarily unavailable. Try a ticker symbol.</div>';
        $('#search-results').hidden = false;
      }
      return [];
    }
  }

  function renderSearchResults(results) {
    const container = $('#search-results');
    if (!results.length) container.innerHTML = '<div class="empty-inline">No matching stocks found.</div>';
    else {
      container.innerHTML = results.map(function (item) {
        const symbol = escapeHtml(item.symbol);
        const name = escapeHtml(item.shortname || item.longname || item.symbol);
        const exchange = escapeHtml(item.exchDisp || item.exchange || 'US');
        return '<button class="search-result" type="button" data-search-symbol="' + symbol +
          '" data-search-name="' + name + '"><span><strong>' + symbol + '</strong><small>' + name +
          '</small></span><em>' + exchange + '</em></button>';
      }).join('');
    }
    container.hidden = false;
  }

  function closeSearchResults() { $('#search-results').hidden = true; }

  async function submitSearch() {
    const input = $('#stock-search');
    const query = input.value.trim();
    if (!query) return;
    const normalized = query.toUpperCase();
    if (validSymbol(normalized) && query === normalized) {
      addSymbol(normalized); input.value = ''; closeSearchResults(); return;
    }
    const results = await searchStocks(query);
    if (results.length) addSymbol(results[0].symbol, results[0].shortname || results[0].longname);
    else if (validSymbol(normalized)) addSymbol(normalized);
    input.value = ''; closeSearchResults();
  }


  function loadPortfolioHoldings() {
    try {
      const saved = JSON.parse(localStorage.getItem('stocktelligence-portfolio-holdings') || '[]');
      if (!Array.isArray(saved)) return [];
      return saved.filter(function (item) {
        return item && validSymbol(item.symbol) && Number(item.quantity) > 0 && Number(item.purchasePrice) >= 0;
      }).map(function (item) {
        return { symbol: String(item.symbol).toUpperCase(), name: String(item.name || item.symbol),
          quantity: Number(item.quantity), purchasePrice: Number(item.purchasePrice),
          purchaseAt: typeof item.purchaseAt === 'string' ? item.purchaseAt : '' };
      });
    } catch (error) { return []; }
  }

  function loadPortfolioAccount() {
    try { return JSON.parse(localStorage.getItem('stocktelligence-portfolio-account') || 'null') || null; }
    catch (error) { return null; }
  }
  function savePortfolioAccount() {
    try { localStorage.setItem('stocktelligence-portfolio-account', JSON.stringify(state.portfolioAccount)); }
    catch (error) { showToast('Could not save account summary in this browser.'); }
  }
  function loadPortfolioAccountAtPurchase() {
    try { return Number(localStorage.getItem('stocktelligence-portfolio-account-at-purchase')) || 0; }
    catch (error) { return 0; }
  }
  function savePortfolioAccountAtPurchase(value) {
    state.portfolioAccountAtPurchase = value;
    try { localStorage.setItem('stocktelligence-portfolio-account-at-purchase', String(value)); }
    catch (error) { showToast('Could not save the purchase-time account value.'); }
  }

  function parsePortfolioAccountSummary(source) {
    const htmlSource = extractMhtmlHtml(source);
    const parsed = new DOMParser().parseFromString(htmlSource, 'text/html');
    const result = { accountValue: null, buyingPower: null, cash: null, capturedAt: Date.now() };
    const aliases = {
      accountValue: ['accountvalue', 'totalaccountvalue', 'portfoliovalue', 'totalportfolio', 'netliquidation'],
      buyingPower: ['buyingpower', 'availablebuyingpower', 'fundsavailabletotrade'],
      cash: ['cash', 'cashbalance', 'availablecash', 'cashavailable']
    };
    Array.from(parsed.querySelectorAll('tr')).forEach(function (row) {
      const cells = Array.from(row.querySelectorAll('th,td')).map(function (cell) { return cell.textContent.trim(); });
      if (cells.length < 2) return;
      const label = normalizePortfolioHeader(cells[0]);
      const value = parseMoney(cells.slice(1).join(' '));
      if (!Number.isFinite(value)) return;
      Object.keys(aliases).forEach(function (key) {
        if (aliases[key].includes(label) && result[key] == null) result[key] = value;
      });
    });
    const plain = parsed.body ? parsed.body.textContent : source;
    Object.keys(aliases).forEach(function (key) {
      if (result[key] != null) return;
      for (const alias of aliases[key]) {
        const readable = alias.replace(/([a-z])([A-Z])/g, '$1 $2');
        const pattern = new RegExp(readable.split('').join('\\s*') + '\\s*[:\\-]?\\s*\\$?\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)', 'i');
        const match = pattern.exec(plain);
        if (match) { const value = parseMoney(match[1]); if (Number.isFinite(value)) result[key] = value; }
      }
    });
    return result;
  }

  function savePortfolioHoldings() {
    try {
      localStorage.setItem('stocktelligence-portfolio-holdings', JSON.stringify(state.portfolioHoldings));
    } catch (error) { showToast('Could not save portfolio in this browser.'); }
  }

  function parseMoney(value) {
    const cleaned = String(value == null ? '' : value).replace(/[$,\s]/g, '').replace(/[()]/g, function (part) { return part === '(' ? '-' : ''; });
    const number = Number(cleaned);
    return Number.isFinite(number) ? number : NaN;
  }

  function decodeQuotedPrintable(value) {
    return value.replace(/=(?:\r?\n)/g, '').replace(/=([0-9a-f]{2})/gi, function (_, hex) {
      return String.fromCharCode(parseInt(hex, 16));
    });
  }

  function extractMhtmlHtml(source) {
    const htmlPart = /Content-Type:\s*text\/html\b/i.exec(source);
    if (!htmlPart) return source;

    const headerBreak = /\r?\n\r?\n/g;
    headerBreak.lastIndex = htmlPart.index;
    const separator = headerBreak.exec(source);
    if (!separator) return source;

    const headers = source.slice(htmlPart.index, separator.index);
    const bodyStart = separator.index + separator[0].length;
    const boundaryHeader = /boundary="?([^";\r\n]+)"?/i.exec(source.slice(0, htmlPart.index));
    let bodyEnd = -1;

    if (boundaryHeader) {
      const boundary = '--' + boundaryHeader[1].trim();
      bodyEnd = source.indexOf(boundary, bodyStart);
    }
    if (bodyEnd < 0) {
      const nextPart = /\r?\n--[^\r\n]+/.exec(source.slice(bodyStart));
      if (nextPart) bodyEnd = bodyStart + nextPart.index;
    }

    let body = source.slice(bodyStart, bodyEnd < 0 ? undefined : bodyEnd).replace(/\r?\n$/, '');
    if (/Content-Transfer-Encoding:\s*quoted-printable/i.test(headers)) {
      body = decodeQuotedPrintable(body);
    } else if (/Content-Transfer-Encoding:\s*base64/i.test(headers)) {
      try {
        const binary = atob(body.replace(/\s/g, ''));
        const bytes = Uint8Array.from(binary, function (character) { return character.charCodeAt(0); });
        body = new TextDecoder('utf-8').decode(bytes);
      } catch (error) {
        throw new Error('The MHTML HTML section could not be decoded. Try saving the portfolio as HTML or CSV.');
      }
    }
    return body;
  }

  function normalizePortfolioHeader(value) {
    return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function parsePortfolioHtml(source) {
    const parsed = new DOMParser().parseFromString(extractMhtmlHtml(source), 'text/html');
    const tables = Array.from(parsed.querySelectorAll('table'));
    const aliases = {
      symbol: ['symbol', 'ticker', 'stock', 'tickersymbol'],
      purchasePrice: ['purchaseprice', 'buyprice', 'averagecost', 'costbasis', 'pricepaid'],
      quantity: ['qty', 'quantity', 'shares', 'sharequantity']
    };
    let holdingsTable = null;
    let headerCells = [];
    let headerRow = null;

    for (const table of tables) {
      const rows = Array.from(table.querySelectorAll('tr'));
      for (const row of rows.slice(0, 6)) {
        const cells = Array.from(row.querySelectorAll('th,td'));
        const headers = cells.map(function (cell) { return normalizePortfolioHeader(cell.textContent); });
        if (aliases.symbol.some(function (name) { return headers.includes(name); }) &&
            aliases.purchasePrice.some(function (name) { return headers.includes(name); }) &&
            aliases.quantity.some(function (name) { return headers.includes(name); })) {
          holdingsTable = table;
          headerCells = headers;
          headerRow = row;
          break;
        }
      }
      if (holdingsTable) break;
    }

    if (!holdingsTable) {
      throw new Error('Could not identify the holdings columns. Use an Investopedia HTML/MHTML snapshot or a CSV with Symbol, Purchase Price, and QTY columns.');
    }

    function findColumn(names) {
      return headerCells.findIndex(function (header) { return names.includes(header); });
    }
    const symbolIndex = findColumn(aliases.symbol);
    const purchaseIndex = findColumn(aliases.purchasePrice);
    const quantityIndex = findColumn(aliases.quantity);
    const nameIndex = findColumn(['description', 'company', 'companyname', 'name']);

    return Array.from(holdingsTable.querySelectorAll('tr')).filter(function (row) {
      return row !== headerRow;
    }).map(function (row) {
      const cells = Array.from(row.querySelectorAll('td,th'));
      const symbolCell = row.querySelector('[data-cy="symbol"]') || cells[symbolIndex];
      const nameCell = row.querySelector('[data-cy="description"]') || cells[nameIndex];
      const purchaseCell = row.querySelector('[data-cy="purchase-price"]') || cells[purchaseIndex];
      const quantityCell = row.querySelector('[data-cy="quantity"]') || cells[quantityIndex];
      const symbol = (symbolCell ? symbolCell.textContent : '').trim().toUpperCase();
      const purchasePrice = parseMoney(purchaseCell && purchaseCell.textContent);
      const quantity = parseMoney(quantityCell && quantityCell.textContent);
      if (!validSymbol(symbol) || !(purchasePrice >= 0) || !(quantity > 0)) return null;
      return {
        symbol: symbol,
        name: (nameCell && nameCell.textContent.trim()) || symbol,
        purchasePrice: purchasePrice,
        quantity: quantity
      };
    }).filter(Boolean);
  }

  function parsePortfolioCsv(source) {
    const text = source.replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let current = '';
    let quoted = false;

    for (let i = 0; i < text.length; i += 1) {
      const character = text[i];
      if (character === '"' && text[i + 1] === '"' && quoted) {
        current += '"';
        i += 1;
      } else if (character === '"') {
        quoted = !quoted;
      } else if (character === ',' && !quoted) {
        row.push(current);
        current = '';
      } else if ((character === '\n' || character === '\r') && !quoted) {
        if (character === '\r' && text[i + 1] === '\n') i += 1;
        row.push(current);
        if (row.some(function (cell) { return cell.trim(); })) rows.push(row);
        row = [];
        current = '';
      } else {
        current += character;
      }
    }
    row.push(current);
    if (row.some(function (cell) { return cell.trim(); })) rows.push(row);

    if (rows.length < 2) throw new Error('The CSV file does not contain any holding rows.');
    const headers = rows[0].map(normalizePortfolioHeader);
    function column(names) { return headers.findIndex(function (header) { return names.includes(header); }); }
    const symbolIndex = column(['symbol', 'ticker', 'stock', 'tickersymbol']);
    const quantityIndex = column(['qty', 'quantity', 'shares', 'sharequantity']);
    const priceIndex = column(['purchaseprice', 'buyprice', 'averagecost', 'costbasis', 'pricepaid']);
    const nameIndex = column(['description', 'company', 'companyname', 'name']);

    if (symbolIndex < 0 || quantityIndex < 0 || priceIndex < 0) {
      throw new Error('CSV needs columns for ticker/symbol, quantity/shares, and purchase price/average cost.');
    }

    return rows.slice(1).map(function (cells) {
      const symbol = String(cells[symbolIndex] || '').trim().toUpperCase();
      const quantity = parseMoney(cells[quantityIndex]);
      const purchasePrice = parseMoney(cells[priceIndex]);
      if (!validSymbol(symbol) || !(quantity > 0) || !(purchasePrice >= 0)) return null;
      return {
        symbol: symbol,
        name: String(nameIndex >= 0 ? cells[nameIndex] || symbol : symbol).trim() || symbol,
        quantity: quantity,
        purchasePrice: purchasePrice
      };
    }).filter(Boolean);
  }

  function portfolioDateTimeValue(value) {
    if (!value) return '';
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '';
    const pad = function (number) { return String(number).padStart(2, '0'); };
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) +
      'T' + pad(date.getHours()) + ':' + pad(date.getMinutes());
  }

  function renderPortfolioAccount() {
    const account = state.portfolioAccount;
    const value = account && account.accountValue != null && Number.isFinite(Number(account.accountValue)) ? Number(account.accountValue) : null;
    const buying = account && account.buyingPower != null && Number.isFinite(Number(account.buyingPower)) ? Number(account.buyingPower) : null;
    const cash = account && account.cash != null && Number.isFinite(Number(account.cash)) ? Number(account.cash) : null;
    const previous = account && Number.isFinite(Number(account.previousAccountValue)) ? Number(account.previousAccountValue) : null;
    const purchase = Number(state.portfolioAccountAtPurchase) > 0 ? Number(state.portfolioAccountAtPurchase) : null;
    $('#portfolio-account-at-purchase').value = purchase == null ? '' : String(purchase);
    $('#portfolio-account-value').textContent = value == null ? 'Not found in file' : currency(value);
    $('#portfolio-buying-power').textContent = buying == null ? 'Not found in file' : currency(buying);
    $('#portfolio-cash').textContent = cash == null ? 'Not found in file' : currency(cash);
    const change = value != null && previous != null ? value - previous : null;
    $('#portfolio-upload-change').textContent = change == null ? 'Upload another snapshot to compare' : (change >= 0 ? '+' : '−') + currency(Math.abs(change)) + ' since previous upload';
    $('#portfolio-upload-change').className = change == null ? '' : (change >= 0 ? 'change-up' : 'change-down');
    const sincePurchase = value != null && purchase != null ? value - purchase : null;
    $('#portfolio-purchase-change').textContent = sincePurchase == null ? 'Enter account value from purchase date' : (sincePurchase >= 0 ? '+' : '−') + currency(Math.abs(sincePurchase)) + ' since purchase';
    $('#portfolio-purchase-change').className = sincePurchase == null ? '' : (sincePurchase >= 0 ? 'change-up' : 'change-down');
    $('#portfolio-account-captured').textContent = account && account.capturedAt ? 'Snapshot captured ' + new Date(account.capturedAt).toLocaleString() : 'Account details are read from the uploaded file';
  }

  function renderPortfolio() {
    const holdings = state.portfolioHoldings;
    renderPortfolioAccount();
    const body = $('#portfolio-holdings');
    if (!body) return;
    if (!holdings.length) {
      body.innerHTML = '<tr><td colspan="9" class="table-empty">Upload an Investopedia portfolio snapshot or CSV to see your holdings.</td></tr>';
      $('#portfolio-cost').textContent = '—';
      $('#portfolio-value').textContent = '—';
      $('#portfolio-profit').textContent = '—';
      $('#portfolio-return').textContent = 'Import holdings to begin';
      $('#portfolio-status').textContent = 'No portfolio imported';
      return;
    }
    let totalCost = 0; let totalValue = 0; let pricedCount = 0;
    body.innerHTML = holdings.map(function (holding) {
      const cost = holding.purchasePrice * holding.quantity;
      const quote = state.quotes[holding.symbol];
      const brokerPrice = null;
      const currentPrice = Number.isFinite(brokerPrice) ? brokerPrice : quote && Number.isFinite(quote.price) ? quote.price : NaN;
      const currentValue = currentPrice * holding.quantity;
      const profit = currentValue - cost;
      totalCost += cost;
      if (Number.isFinite(currentPrice)) { totalValue += currentValue; pricedCount += 1; }
      const profitClass = Number.isFinite(profit) ? (profit >= 0 ? 'change-up' : 'change-down') : '';
      const symbol = escapeHtml(holding.symbol);
      return '<tr data-portfolio-symbol="' + symbol + '">' +
        '<td><strong>' + symbol + '</strong><small class="portfolio-company-name">' + escapeHtml(holding.name) + '</small></td>' +
        '<td><input class="portfolio-edit-input" aria-label="' + symbol + ' quantity" data-field="quantity" type="number" min="0.000001" step="any" value="' + Number(holding.quantity) + '"></td>' +
        '<td><input class="portfolio-edit-input" aria-label="' + symbol + ' purchase price" data-field="purchasePrice" type="number" min="0" step="0.0001" value="' + Number(holding.purchasePrice) + '"></td>' +
        '<td><input class="portfolio-edit-input portfolio-date-input" aria-label="' + symbol + ' purchase date and time" data-field="purchaseAt" type="datetime-local" value="' + portfolioDateTimeValue(holding.purchaseAt) + '"></td>' +
        '<td>' + (Number.isFinite(currentPrice) ? currency(currentPrice) : 'Loading…') + '</td>' +
        '<td>' + currency(cost) + '</td><td>' + (Number.isFinite(currentValue) ? currency(currentValue) : '—') + '</td>' +
        '<td class="' + profitClass + '">' + (Number.isFinite(profit) ? (profit >= 0 ? '+' : '−') + currency(Math.abs(profit)) : '—') + '</td>' +
        '<td class="portfolio-edit-actions"><button type="button" class="portfolio-save-button" data-portfolio-save>Save</button><button type="button" class="portfolio-history-button" data-portfolio-history>Use price at time</button></td></tr>';
    }).join('');
    const totalProfit = totalValue - totalCost;
    $('#portfolio-cost').textContent = currency(totalCost);
    $('#portfolio-value').textContent = pricedCount === holdings.length ? currency(totalValue) : 'Partial quotes';
    $('#portfolio-profit').textContent = pricedCount === holdings.length ? (totalProfit >= 0 ? '+' : '−') + currency(Math.abs(totalProfit)) : '—';
    $('#portfolio-profit').className = pricedCount === holdings.length ? (totalProfit >= 0 ? 'change-up' : 'change-down') : '';
    $('#portfolio-return').textContent = pricedCount === holdings.length && totalCost > 0
      ? (totalProfit / totalCost * 100).toFixed(2) + '% overall return' : pricedCount + ' of ' + holdings.length + ' holdings priced';
    $('#portfolio-status').textContent = (state.portfolioImportName || 'Portfolio') + ' · ' + holdings.length + ' holdings';
  }

  function savePortfolioRow(row) {
    const symbol = row && row.dataset.portfolioSymbol;
    const holding = state.portfolioHoldings.find(function (item) { return item.symbol === symbol; });
    if (!holding) return;
    const quantity = Number(row.querySelector('[data-field="quantity"]').value);
    const purchasePrice = Number(row.querySelector('[data-field="purchasePrice"]').value);
    const purchaseAtInput = row.querySelector('[data-field="purchaseAt"]').value;
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(purchasePrice) || purchasePrice < 0) {
      showToast('Enter a quantity greater than zero and a valid purchase price.');
      return;
    }
    holding.quantity = quantity;
    holding.purchasePrice = purchasePrice;
    holding.purchaseAt = purchaseAtInput ? new Date(purchaseAtInput).toISOString() : '';
    savePortfolioHoldings();
    renderPortfolio();
    showToast(symbol + ' holding updated and totals recalculated.');
  }

  async function useHistoricalPortfolioPrice(row) {
    const symbol = row && row.dataset.portfolioSymbol;
    const holding = state.portfolioHoldings.find(function (item) { return item.symbol === symbol; });
    const input = row && row.querySelector('[data-field="purchaseAt"]');
    if (!holding || !input || !input.value) {
      showToast('Choose the purchase date and time first.');
      return;
    }
    const targetMs = new Date(input.value).getTime();
    if (!Number.isFinite(targetMs) || targetMs > Date.now()) {
      showToast('Choose a valid purchase time in the past.');
      return;
    }
    const ageDays = (Date.now() - targetMs) / 86400000;
    const interval = ageDays <= 7 ? '1m' : ageDays <= 60 ? '5m' : '1d';
    const lookupWindow = interval === '1d' ? 18 * 3600000 : 45 * 60000;
    const period1 = Math.floor((targetMs - lookupWindow) / 1000);
    const period2 = Math.floor((targetMs + lookupWindow) / 1000);
    const url = API_ROOT + '/v8/finance/chart/' + encodeURIComponent(symbol) +
      '?period1=' + period1 + '&period2=' + period2 + '&interval=' + interval + '&includePrePost=false';
    const button = row.querySelector('[data-portfolio-history]');
    button.disabled = true;
    button.textContent = 'Looking up…';
    try {
      const payload = await fetchJson(url);
      const result = payload && payload.chart && payload.chart.result && payload.chart.result[0];
      const timestamps = result && result.timestamp || [];
      const closes = result && result.indicators && result.indicators.quote && result.indicators.quote[0] && result.indicators.quote[0].close || [];
      let nearest = null;
      timestamps.forEach(function (stamp, index) {
        const price = Number(closes[index]);
        if (!Number.isFinite(price)) return;
        const distance = Math.abs(Number(stamp) * 1000 - targetMs);
        if (!nearest || distance < nearest.distance) nearest = { price: price, distance: distance };
      });
      const maxDistance = interval === '1d' ? 36 * 3600000 : 20 * 60000;
      if (!nearest || nearest.distance > maxDistance) throw new Error('No trading price was available near that time. Check the date or enter the buy price manually.');
      holding.purchaseAt = new Date(targetMs).toISOString();
      holding.purchasePrice = nearest.price;
      savePortfolioHoldings();
      renderPortfolio();
      showToast(symbol + ' buy price set to ' + currency(nearest.price) + (interval === '1d' ? ' (nearest daily close).' : ' at the selected time.'));
    } catch (error) {
      showToast(error.message || 'Could not retrieve the historical price.');
      button.disabled = false;
      button.textContent = 'Use price at time';
    }
  }


  async function refreshPortfolioPrices() {
    if (state.portfolioRefreshInFlight || !state.portfolioHoldings.length) return;
    state.portfolioRefreshInFlight = true;
    $('#portfolio-status').textContent = 'Refreshing prices…';
    const symbols = Array.from(new Set(state.portfolioHoldings.map(function (item) { return item.symbol; })));
    await Promise.all(symbols.map(async function (symbol) {
      try {
        const payload = await getChart(symbol, '1d', '1m');
        state.quotes[symbol] = normalizeQuote(symbol, payload);
      } catch (error) {
        state.quoteErrors[symbol] = error.message || 'Quote unavailable';
      }
    }));
    state.portfolioRefreshInFlight = false;
    renderPortfolio();
  }

  async function importPortfolioFile(file) {
    if (!file) return;
    const status = $('#portfolio-status');
    status.textContent = 'Reading file…';
    try {
      const source = await file.text();
      const isCsv = /\.csv$/i.test(file.name) || /^\s*(symbol|ticker|stock)\s*,/i.test(source);
      const accountSummary = parsePortfolioAccountSummary(source);
      const holdings = isCsv ? parsePortfolioCsv(source) : parsePortfolioHtml(source);
      if (!holdings.length) throw new Error('No valid stock holdings were found in this file.');
      const merged = Object.create(null);
      holdings.forEach(function (holding) {
        if (!merged[holding.symbol]) merged[holding.symbol] = Object.assign({}, holding);
        else {
          const previous = merged[holding.symbol];
          const totalQuantity = previous.quantity + holding.quantity;
          previous.purchasePrice = (previous.purchasePrice * previous.quantity + holding.purchasePrice * holding.quantity) / totalQuantity;
          previous.quantity = totalQuantity;
        }
      });
      state.portfolioHoldings = Object.keys(merged).map(function (symbol) { return merged[symbol]; });
      state.portfolioImportName = file.name;
      const previousAccountValue = state.portfolioAccount && Number(state.portfolioAccount.accountValue);
      if (accountSummary.accountValue != null) {
        state.portfolioAccount = Object.assign({}, accountSummary, {
          previousAccountValue: Number.isFinite(previousAccountValue) ? previousAccountValue : null,
          previousCapturedAt: state.portfolioAccount && state.portfolioAccount.capturedAt || null
        });
        savePortfolioAccount();
      }
      savePortfolioHoldings();
      renderPortfolio();
      await refreshPortfolioPrices();
      showToast('Imported ' + state.portfolioHoldings.length + ' portfolio holdings.');
    } catch (error) {
      status.textContent = 'Import failed: ' + (error.message || 'Could not read this portfolio file.');
      showToast(error.message || 'Could not read this portfolio file.');
    }
  }

  function setupSidebarResize() {
    const sidebar = $('.sidebar');
    const handle = $('#sidebar-resize-handle');
    if (!sidebar || !handle) return;

    const root = document.documentElement;
    const minWidth = 190;
    const maxWidth = 380;
    const storageKey = 'stocktelligence-sidebar-width';
    let currentWidth = 238;
    let dragStartX = 0;
    let dragStartWidth = currentWidth;
    let dragging = false;

    try {
      const savedWidth = Number(localStorage.getItem(storageKey));
      if (Number.isFinite(savedWidth) && savedWidth >= minWidth && savedWidth <= maxWidth) {
        currentWidth = savedWidth;
      }
    } catch (error) {
      // Keep the default width when browser storage is unavailable.
    }

    function applyWidth(width, persist) {
      currentWidth = Math.max(minWidth, Math.min(maxWidth, Math.round(width)));
      root.style.setProperty('--sidebar-width', currentWidth + 'px');
      handle.setAttribute('aria-valuenow', String(currentWidth));
      if (persist) {
        try {
          localStorage.setItem(storageKey, String(currentWidth));
        } catch (error) {
          // Resizing still works for this page view without persistent storage.
        }
      }
    }

    function stopDragging() {
      if (!dragging) return;
      dragging = false;
      handle.classList.remove('is-dragging');
      document.body.classList.remove('sidebar-resizing');
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', stopDragging);
      window.removeEventListener('pointercancel', stopDragging);
      applyWidth(currentWidth, true);
    }

    function onPointerMove(event) {
      if (!dragging) return;
      applyWidth(dragStartWidth + event.clientX - dragStartX, false);
    }

    handle.addEventListener('pointerdown', function (event) {
      if (event.button !== 0 || window.innerWidth <= 980) return;
      dragging = true;
      dragStartX = event.clientX;
      dragStartWidth = currentWidth;
      handle.classList.add('is-dragging');
      document.body.classList.add('sidebar-resizing');
      event.preventDefault();
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', stopDragging);
      window.addEventListener('pointercancel', stopDragging);
    });

    handle.addEventListener('keydown', function (event) {
      let nextWidth = currentWidth;
      if (event.key === 'ArrowLeft') nextWidth -= event.shiftKey ? 25 : 10;
      else if (event.key === 'ArrowRight') nextWidth += event.shiftKey ? 25 : 10;
      else if (event.key === 'Home') nextWidth = minWidth;
      else if (event.key === 'End') nextWidth = maxWidth;
      else return;
      event.preventDefault();
      applyWidth(nextWidth, true);
    });

    applyWidth(currentWidth, false);
  }

  function setupIntradayResizePersistence() {
    const panel = $('#spike-panel');
    if (!panel) return;

    const storageKey = 'stocktelligence-intraday-section-sizes';
    const selector = '.spike-panel > *, .spike-panel > .plummet-time-card > *';
    let savedSizes = {};

    function sectionKey(element) {
      const classes = Array.from(element.classList).sort().join('.');
      const siblings = Array.from(element.parentElement.children).filter(function (sibling) {
        return sibling.classList && Array.from(sibling.classList).sort().join('.') === classes;
      });
      return (element.parentElement.classList.contains('plummet-time-card') ? 'plummet.' : 'panel.') +
        (classes || element.tagName.toLowerCase()) + '.' + siblings.indexOf(element);
    }

    try {
      savedSizes = JSON.parse(localStorage.getItem(storageKey) || '{}') || {};
    } catch (error) {
      savedSizes = {};
    }

    const sections = Array.from(panel.querySelectorAll(selector));
    sections.forEach(function (element) {
      const saved = savedSizes[sectionKey(element)];
      if (!saved) return;
      if (Number.isFinite(saved.width) && saved.width > 0) {
        element.style.width = saved.width + 'px';
      }
      if (Number.isFinite(saved.height) && saved.height > 0) {
        element.style.height = saved.height + 'px';
      }
    });

    let activeResize = null;
    panel.addEventListener('pointerdown', function (event) {
      const element = event.target.closest(selector);
      if (!element || !panel.contains(element)) return;
      const rect = element.getBoundingClientRect();
      activeResize = {
        element: element,
        key: sectionKey(element),
        width: Math.round(rect.width),
        height: Math.round(rect.height)
      };
    }, true);

    document.addEventListener('pointerup', function () {
      if (!activeResize) return;
      const pending = activeResize;
      activeResize = null;
      window.setTimeout(function () {
        const rect = pending.element.getBoundingClientRect();
        const width = Math.round(rect.width);
        const height = Math.round(rect.height);
        if (Math.abs(width - pending.width) < 2 && Math.abs(height - pending.height) < 2) return;

        savedSizes[pending.key] = { width: width, height: height };
        try {
          localStorage.setItem(storageKey, JSON.stringify(savedSizes));
        } catch (error) {
          // The current layout remains usable if browser storage is unavailable.
        }
      }, 0);
    });
    document.addEventListener('pointercancel', function () {
      activeResize = null;
    });
  }

  function bindEvents() {
    setupSidebarResize();
    setupIntradayResizePersistence();
    syncChartControls(); syncZoomControls();
    $('#chart-zoom-in').addEventListener('click', function () { setChartZoom((state.chartZoom || 1) * 1.5); });
    $('#chart-zoom-out').addEventListener('click', function () { setChartZoom((state.chartZoom || 1) / 1.5); });
    $('#chart-zoom-reset').addEventListener('click', function () { setChartZoom(1); });
    // Delegate chart-style clicks from the document so the control remains wired
    // even if the chart toolbar is re-rendered by a future layout update.
    document.addEventListener('click', function (event) {
      const button = event.target.closest('[data-chart-type]');
      if (!button) return;
      event.preventDefault();
      state.chartType = button.dataset.chartType === 'candles' ? 'candles' : 'line';
      saveChartPreferences();
      syncChartControls();
      drawChart();
    });
    document.querySelectorAll('[data-chart-line]').forEach(function (input) {
      input.addEventListener('change', function () {
        state.chartLines[input.dataset.chartLine] = input.checked;
        saveChartPreferences(); drawChart();
      });
    });
    renderPortfolio();
    const portfolioFileInput = $('#portfolio-file');
    $('#portfolio-choose-file').addEventListener('click', function () { portfolioFileInput.click(); });
    portfolioFileInput.addEventListener('change', function (event) {
      const file = event.target.files && event.target.files[0];
      if (file) importPortfolioFile(file);
      // Clearing the input allows the same file to be selected again after a failed import.
      event.target.value = '';
    });
    $('#portfolio-refresh').addEventListener('click', refreshPortfolioPrices);
    $('#portfolio-account-at-purchase').addEventListener('change', function (event) {
      const value = parseMoney(event.target.value);
      if (!Number.isFinite(value) || value < 0) { showToast('Enter a valid account value.'); return; }
      savePortfolioAccountAtPurchase(value);
      renderPortfolioAccount();
    });
    $('#portfolio-holdings').addEventListener('click', function (event) {
      const row = event.target.closest('tr[data-portfolio-symbol]');
      if (!row) return;
      if (event.target.closest('[data-portfolio-save]')) savePortfolioRow(row);
      if (event.target.closest('[data-portfolio-history]')) useHistoricalPortfolioPrice(row);
    });
    $('#search-form').addEventListener('submit', function (event) {
      event.preventDefault(); submitSearch();
    });
    $('#stock-search').addEventListener('input', function (event) {
      const query = event.target.value.trim();
      clearTimeout(state.searchTimer);
      if (!query) { closeSearchResults(); return; }
      state.searchTimer = setTimeout(function () { searchStocks(query); }, 250);
    });
    $('#search-results').addEventListener('click', function (event) {
      const button = event.target.closest('[data-search-symbol]');
      if (!button) return;
      addSymbol(button.dataset.searchSymbol, button.dataset.searchName);
      $('#stock-search').value = ''; closeSearchResults();
    });
    document.addEventListener('click', function (event) {
      if (!event.target.closest('.search-wrap')) closeSearchResults();
      const selectButton = event.target.closest('[data-select-symbol]');
      if (selectButton) { setSelected(selectButton.dataset.selectSymbol); return; }
      const removeButton = event.target.closest('[data-remove-symbol]');
      if (removeButton) removeSymbol(removeButton.dataset.removeSymbol);
    });
    document.querySelectorAll('.range-button').forEach(function (button) {
      button.addEventListener('click', function () {
        if (state.range === button.dataset.range) return;
        state.range = button.dataset.range;
        document.querySelectorAll('.range-button').forEach(function (item) {
          item.classList.toggle('active', item === button);
        });
        loadChart();
      });
    });
    $('#company-news-refresh').addEventListener('click', function () { loadCompanyNews(true); });
    $('#fluctuation-refresh').addEventListener('click', function () { loadMarketFluctuationLeaders(true); });
    $('#low-opportunity-refresh').addEventListener('click', function () { loadLowOpportunities(true); });
    $('#market-news-refresh').addEventListener('click', function () { loadMarketCatalysts(true); });
    $('#ticker-pulse-add').addEventListener('click', function () { const input = $('#ticker-pulse-input'); addTickerPulseSymbol(input.value); input.value = ''; });
    $('#ticker-pulse-input').addEventListener('keydown', function (event) { if (event.key === 'Enter') { event.preventDefault(); $('#ticker-pulse-add').click(); } });
    $('#ticker-pulse-symbols').addEventListener('click', function (event) { const button = event.target.closest('[data-remove-ticker-pulse]'); if (button) removeTickerPulseSymbol(button.dataset.removeTickerPulse); });
    $('#market-pulse-add').addEventListener('click', function () { const input = $('#market-pulse-input'); addMarketPulseSymbol(input.value); input.value = ''; });
    $('#market-pulse-input').addEventListener('keydown', function (event) { if (event.key === 'Enter') { event.preventDefault(); $('#market-pulse-add').click(); } });
    $('#market-pulse-symbols').addEventListener('click', function (event) { const button = event.target.closest('[data-remove-pulse-symbol]'); if (button) removeMarketPulseSymbol(button.dataset.removePulseSymbol); });
    $('#refresh-button').addEventListener('click', async function () {
      const button = $('#refresh-button');
      button.disabled = true; button.textContent = 'Refreshing…';
      await refreshQuotes();
      button.disabled = false;
      button.innerHTML = '<span class="refresh-symbol">↻</span> Refresh quotes';
      showToast('Watchlist quotes refreshed.');
    });
    const canvas = $('#price-chart');
    let chartPanning = false;
    let panStartX = 0;
    let panStartValue = 0;
    canvas.addEventListener('contextmenu', function (event) {
      event.preventDefault();
    });
    canvas.addEventListener('pointerdown', function (event) {
      if (event.button !== 2 || state.chartBars.length < 2) return;
      event.preventDefault();
      chartPanning = true;
      panStartX = event.clientX;
      panStartValue = state.chartPan == null ? 0.5 : state.chartPan;
      state.hoverIndex = null;
      $('#chart-tooltip').hidden = true;
      canvas.style.cursor = 'grabbing';
    });
    window.addEventListener('pointermove', function (event) {
      if (!chartPanning) return;
      const rect = canvas.getBoundingClientRect();
      const plotWidth = Math.max(1, rect.width - 72);
      const zoom = state.chartZoom || 1;
      const delta = (event.clientX - panStartX) / (plotWidth * zoom);
      state.chartPan = Math.max(0.5 / zoom, Math.min(1 - 0.5 / zoom, panStartValue - delta));
      scheduleChartDraw();
    });
    function stopChartPanning() {
      if (!chartPanning) return;
      chartPanning = false;
      canvas.style.cursor = 'crosshair';
      saveChartZoom();
      syncZoomControls();
    }
    window.addEventListener('pointerup', stopChartPanning);
    window.addEventListener('pointercancel', stopChartPanning);
    canvas.addEventListener('mousemove', function (event) {
      if (chartPanning) return;
      if (state.chartBars.length < 2) return;
      const rect = canvas.getBoundingClientRect();
      const leftPad = 57; const rightPad = 15;
      const chartWidth = rect.width - leftPad - rightPad;
      const localX = event.clientX - rect.left - leftPad;
      const zoom = state.chartZoom || 1;
      const normalized = ((localX / chartWidth - 0.5) / zoom) + (state.chartPan == null ? 0.5 : state.chartPan);
      const index = Math.max(0, Math.min(state.chartBars.length - 1,
        Math.round(normalized * (state.chartBars.length - 1))));
      if (state.hoverIndex === index) return;
      state.hoverIndex = index;
      if (state.chartHoverQueued) return;
      state.chartHoverQueued = true;
      requestAnimationFrame(function () {
        state.chartHoverQueued = false;
        if (state.hoverIndex != null) { showChartTooltip(state.hoverIndex); scheduleChartDraw(); }
      });
    });
    canvas.addEventListener('wheel', function (event) {
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const width = rect.width - 72;
      const anchor = Math.max(0, Math.min(1, (event.clientX - rect.left - 57) / width));
      const oldZoom = state.chartZoom || 1;
      const nextZoom = Math.max(1, Math.min(12, oldZoom * (event.deltaY < 0 ? 1.2 : 1 / 1.2)));
      const dataAtPointer = state.chartPan + (anchor - 0.5) / oldZoom;
      state.chartZoom = nextZoom;
      state.chartPan = nextZoom === 1 ? 0.5 : Math.max(0.5 / nextZoom, Math.min(1 - 0.5 / nextZoom, dataAtPointer - (anchor - 0.5) / nextZoom));
      saveChartZoom(); syncZoomControls(); drawChart();
    }, { passive: false });
    canvas.addEventListener('mouseleave', function () {
      state.hoverIndex = null; $('#chart-tooltip').hidden = true; scheduleChartDraw();
    });
    document.querySelectorAll("[data-nav]").forEach(function (link) {
      link.addEventListener("click", function (event) {
        if (link.dataset.nav === "portfolio") {
          event.preventDefault();
          setActiveView("portfolio");
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        setActiveView("market");
      });
    });
    if (location.hash === "#portfolio-page") setActiveView("portfolio");
    else setActiveView("market");
    window.addEventListener('resize', drawChart);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) {
        refreshQuotes();
        loadChart();
        refreshSpikePatterns();
        refreshLongTermHistory(false);
        loadCompanyNews(false);
        loadMarketFluctuationLeaders(false);
        loadLowOpportunities(false);
        refreshPortfolioPrices();
      }
    });
  }

  function startClock() {
    let lastOutlookMinute = -1;
    function tick() {
      updateMarketClock(null);
      const currentMinute = Math.floor(Date.now() / 60000);
      if (currentMinute !== lastOutlookMinute) {
        lastOutlookMinute = currentMinute;
        renderTimingOutlook();
      }
    }
    tick();
    setInterval(tick, 1000);
  }

  function runBackgroundTask(label, task) {
    Promise.resolve().then(task).catch(function (error) {
      console.warn('Stocktelligence ' + label + ' failed:', error);
    });
  }

  function startRefreshTimers() {
    if (state.refreshTimer) return;

    state.refreshTimer = setInterval(function () {
      runBackgroundTask('quote refresh', refreshQuotes);
    }, 30000);
    state.chartRefreshTimer = setInterval(function () {
      if (!document.hidden) runBackgroundTask('chart refresh', loadChart);
    }, 60000);
    state.spikeRefreshTimer = setInterval(function () {
      if (!document.hidden) runBackgroundTask('intraday refresh', refreshSpikePatterns);
    }, 10 * 60 * 1000);
    state.longTermRefreshTimer = setInterval(function () {
      if (!document.hidden) runBackgroundTask('long-term refresh', function () {
        return refreshLongTermHistory(true);
      });
    }, 24 * 60 * 60 * 1000);
    state.newsRefreshTimer = setInterval(function () {
      if (!document.hidden) runBackgroundTask('company news refresh', function () {
        return loadCompanyNews(true);
      });
    }, 10 * 60 * 1000);
    state.marketScanTimer = setInterval(function () {
      if (!document.hidden) runBackgroundTask('market scan refresh', function () {
        return loadMarketFluctuationLeaders(true);
      });
    }, 10 * 60 * 1000);
    state.lowOpportunityTimer = setInterval(function () {
      if (!document.hidden) runBackgroundTask('daily low opportunity scan', function () {
        return loadLowOpportunities(true);
      });
    }, 15 * 60 * 1000);
    state.marketCatalystTimer = setInterval(function () {
      if (!document.hidden) runBackgroundTask('market news refresh', function () {
        return loadMarketCatalysts(true);
      });
    }, 10 * 60 * 1000);
  }

  async function init() {
    bindEvents();
    startClock();
    renderWatchlist();
    renderTickerStrip();

    // Keep recurring updates alive even if one provider or analysis request fails at startup.
    startRefreshTimers();

    const startupTasks = await Promise.allSettled([
      loadSelectedInstrument(),
      refreshQuotes(),
      refreshSpikePatterns(),
      loadMarketFluctuationLeaders(true)
    ]);
    startupTasks.forEach(function (result, index) {
      if (result.status === 'rejected') {
        console.warn('Stocktelligence startup task ' + (index + 1) + ' failed:', result.reason);
      }
    });

    runBackgroundTask('initial market news load', function () {
      return loadMarketCatalysts(false);
    });
    runBackgroundTask('initial long-term history load', function () {
      return refreshLongTermHistory(false);
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();