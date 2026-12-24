/* ============================================================
   Dial — live internet radio
   script.js
   API: https://www.radio-browser.info/
   ============================================================ */

(() => {
  'use strict';

  /* ------------------------------------------------------------
     Constants
     ------------------------------------------------------------ */

  const API_MIRRORS = [
    'https://de1.api.radio-browser.info',
    'https://de2.api.radio-browser.info',
    'https://at1.api.radio-browser.info',
    'https://fi1.api.radio-browser.info',
    'https://all.api.radio-browser.info',
  ];
  const HLS_CDN = 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js';
  const PAGE_SIZE = 24;
  const MAX_HISTORY = 12;

  const STORAGE = {
    favorites: 'hullam.favorites.v1',
    history: 'hullam.history.v1',
    country: 'hullam.country.v1',
    volume: 'hullam.volume.v1',
    muted: 'hullam.muted.v1',
  };

  const GENRES = [
    { id: 'all', label: 'All', tag: null, dot: '#f2ead8' },
    { id: 'pop', label: 'Pop', tag: 'pop', dot: '#ffb15e' },
    { id: 'rock', label: 'Rock', tag: 'rock', dot: '#ff6b6b' },
    { id: 'jazz', label: 'Jazz', tag: 'jazz', dot: '#c79bff' },
    { id: 'classical', label: 'Classical', tag: 'classical', dot: '#8fc7ff' },
    { id: 'electronic', label: 'Electronic', tag: 'electronic', dot: '#4fd8c8' },
    { id: 'chill', label: 'Chill', tag: 'chill', dot: '#8fe0a8' },
    { id: 'news', label: 'News', tag: 'news', dot: '#ffd166' },
    { id: 'oldies', label: 'Oldies', tag: 'oldies', dot: '#ff9f7e' },
    { id: 'dance', label: 'Dance', tag: 'dance', dot: '#ff82c4' },
    { id: 'folk', label: 'Folk', tag: 'folk', dot: '#b8d96b' },
    { id: 'metal', label: 'Metal', tag: 'metal', dot: '#b0a4c9' },
  ];
  const SIDE_GENRE_IDS = ['pop', 'rock', 'jazz', 'classical', 'electronic', 'chill', 'news', 'oldies', 'dance', 'folk'];

  const SORT_LABELS = {
    clickcount: 'Most popular',
    votes: 'Most voted',
    name: 'Name A–Z',
    bitrate: 'Best quality',
  };

  const SORT_TITLES = {
    clickcount: 'Popular right now',
    votes: 'Most voted by listeners',
    name: 'Stations A to Z',
    bitrate: 'Best sounding streams',
  };

  const VIEW_META = {
    discover: { crumb: 'Discover', title: 'Dial — Live radio from around the world' },
    favorites: { crumb: 'Favorites', title: 'Favorites — Dial' },
    history: { crumb: 'Recently played', title: 'Recently played — Dial' },
  };

  /* Used only when the country list cannot be fetched. */
  const FALLBACK_COUNTRY_CODES = [
    'AR', 'AU', 'AT', 'BE', 'BR', 'CA', 'CL', 'CN', 'CO', 'HR', 'CZ', 'DK', 'EG', 'FI', 'FR',
    'DE', 'GR', 'HU', 'IN', 'ID', 'IE', 'IL', 'IT', 'JP', 'KE', 'KR', 'MX', 'NL', 'NZ', 'NG',
    'NO', 'PL', 'PT', 'RO', 'RU', 'SA', 'RS', 'SG', 'SK', 'SI', 'ZA', 'ES', 'SE', 'CH', 'TR',
    'UA', 'AE', 'GB', 'US',
  ];

  /* Well-known English-language music stations for the daily pick. */
  const FEATURED_STATIONS = [
    { name: 'Capital FM', country: 'GB' },
    { name: 'Heart', country: 'GB' },
    { name: 'Smooth Radio', country: 'GB' },
    { name: 'Absolute Radio', country: 'GB' },
    { name: 'Virgin Radio', country: 'GB' },
    { name: 'KEXP', country: 'US' },
    { name: 'Radio Paradise', country: 'US' },
  ];

  const PATTERNS = ['orbit', 'sun', 'wave', 'arch', 'dots', 'split', 'bloom', 'bars'];
  const TONE_COUNT = 10;

  /* ------------------------------------------------------------
     Helpers
     ------------------------------------------------------------ */

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function hashString(value) {
    let hash = 2166136261;
    const text = String(value);
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[char]));
  }

  const NAMED_ENTITIES = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
    eacute: '\u00e9', egrave: '\u00e8', aacute: '\u00e1', agrave: '\u00e0', acirc: '\u00e2',
    oacute: '\u00f3', ograve: '\u00f2', ouml: '\u00f6', odblac: '\u0151', ocirc: '\u00f4', oslash: '\u00f8',
    uacute: '\u00fa', uuml: '\u00fc', udblac: '\u0171', ucirc: '\u00fb',
    iacute: '\u00ed', iuml: '\u00ef', icirc: '\u00ee',
    euml: '\u00eb', ecirc: '\u00ea', auml: '\u00e4', ccedil: '\u00e7', ntilde: '\u00f1',
    szlig: '\u00df', aring: '\u00e5', aelig: '\u00e6', oelig: '\u0153',
    copy: '\u00a9', reg: '\u00ae', trade: '\u2122', hellip: '\u2026', ndash: '\u2013', mdash: '\u2014',
    lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d', laquo: '\u00ab', raquo: '\u00bb', deg: '\u00b0',
  };

  function decodeEntities(text) {
    return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code) => {
      const lower = code.toLowerCase();
      if (lower[0] === '#') {
        const number = lower[1] === 'x' ? parseInt(lower.slice(2), 16) : parseInt(lower.slice(1), 10);
        if (Number.isFinite(number) && number > 0 && number <= 0x10ffff) {
          try { return String.fromCodePoint(number); } catch { return match; }
        }
        return match;
      }
      return NAMED_ENTITIES[lower] || match;
    });
  }

  function cleanText(value) {
    if (typeof value !== 'string') return '';
    return decodeEntities(value).replace(/\s+/g, ' ').trim();
  }

  function readStore(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function writeStore(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Private mode or a full storage must never block playback. */
    }
  }

  function prefersReducedMotion() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function formatNumber(value) {
    try { return new Intl.NumberFormat('en-US').format(value); } catch { return String(value); }
  }

  function plural(count, singular, pluralForm = `${singular}s`) {
    return count === 1 ? singular : pluralForm;
  }

  let regionNames = null;
  try {
    if (typeof Intl !== 'undefined' && Intl.DisplayNames) {
      regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
    }
  } catch {
    regionNames = null;
  }

  const regionCache = new Map();

  function regionName(code) {
    const key = String(code || '').toUpperCase();
    if (!key) return '';
    if (regionCache.has(key)) return regionCache.get(key);
    let name = '';
    if (regionNames) {
      try {
        const resolved = regionNames.of(key);
        if (resolved && resolved !== key) name = resolved;
      } catch { /* not a region code */ }
    }
    if (name) regionCache.set(key, name);
    return name;
  }

  /* ------------------------------------------------------------
     Station normalisation
     ------------------------------------------------------------ */

  function parseTags(value) {
    const list = Array.isArray(value) ? value : String(value || '').split(',');
    const seen = new Set();
    const tags = [];
    for (const item of list) {
      const tag = cleanText(String(item)).toLowerCase();
      if (!tag || seen.has(tag)) continue;
      seen.add(tag);
      tags.push(tag);
      if (tags.length >= 12) break;
    }
    return tags;
  }

  function normalizeStation(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const name = cleanText(raw.name) || 'Untitled station';
    const resolved = typeof raw.url_resolved === 'string' ? raw.url_resolved.trim() : '';
    const rawUrl = typeof raw.url === 'string' ? raw.url.trim() : '';
    let url = resolved || rawUrl;
    if (!url) return null;
    if (url.startsWith('//')) url = `https:${url}`;
    const alt = rawUrl && rawUrl !== url ? (rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl) : '';
    const id = String(raw.stationuuid || raw.id || `${name}|${url}`);

    return {
      id,
      name,
      url,
      urlAlt: alt,
      homepage: cleanText(raw.homepage || ''),
      favicon: typeof raw.favicon === 'string' ? raw.favicon.trim() : '',
      tags: parseTags(raw.tags),
      country: cleanText(raw.country || ''),
      countrycode: String(raw.countrycode || '').toUpperCase().slice(0, 2),
      state: cleanText(raw.state || ''),
      language: cleanText(raw.language || ''),
      votes: Number(raw.votes) || 0,
      clickcount: Number(raw.clickcount) || 0,
      codec: cleanText(raw.codec || '').toUpperCase(),
      bitrate: Number(raw.bitrate) || 0,
      hls: raw.hls === 1 || raw.hls === true,
    };
  }

  function reviveStation(raw) {
    if (!raw || typeof raw !== 'object') return null;
    return normalizeStation({
      ...raw,
      stationuuid: raw.id || raw.stationuuid,
      url_resolved: raw.url || raw.url_resolved,
      url: raw.urlAlt || raw.url,
    });
  }

  const countryCache = new Map();

  function countryLabel(station) {
    if (!station) return 'Unknown location';
    const code = station.countrycode;
    if (code) {
      if (countryCache.has(code)) return countryCache.get(code);
      const name = regionName(code);
      if (name) {
        countryCache.set(code, name);
        return name;
      }
    }
    return station.country || 'Unknown location';
  }

  function formatQuality(station) {
    const parts = [];
    if (station.codec) parts.push(station.codec);
    if (station.bitrate > 0) parts.push(`${station.bitrate} kbps`);
    return parts.join(' ') || 'Live stream';
  }

  function stationKey(station) {
    let urlKey = station.url.toLowerCase();
    try {
      const parsed = new URL(station.url);
      urlKey = `${parsed.host}${parsed.pathname}`.toLowerCase().replace(/\/+$/, '');
    } catch { /* keep the simple key */ }
    return `${station.name.toLowerCase()}|${urlKey}`;
  }

  function dedupeStations(list) {
    const ids = new Set();
    const keys = new Set();
    const result = [];
    for (const station of list) {
      if (!station || !station.id || !station.url) continue;
      const key = stationKey(station);
      if (ids.has(station.id) || keys.has(key)) continue;
      ids.add(station.id);
      keys.add(key);
      result.push(station);
    }
    return result;
  }

  function visibleTags(station, limit = 3) {
    return station.tags.filter((tag) => tag.length > 0 && tag.length <= 24).slice(0, limit);
  }

  /* ------------------------------------------------------------
     Generated sleeve art
     ------------------------------------------------------------ */

  function initialsFor(name) {
    const words = String(name)
      .replace(/[\[\](){}"'“”‘’·•|/\\]/g, ' ')
      .split(/\s+/)
      .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
      .filter(Boolean);

    if (!words.length) return 'FM';
    const first = words[0];
    const second = words[1] || '';
    const a = first[0] || 'F';
    const b = second ? (second[0] || '') : (first[1] || '');
    return `${a}${b}`.toUpperCase();
  }

  function coverHTML(station, extraClass = '') {
    const seed = hashString(`${station.id}|${station.name}`);
    const tone = seed % TONE_COUNT;
    const pattern = PATTERNS[Math.floor(seed / TONE_COUNT) % PATTERNS.length];
    const mark = escapeHTML(initialsFor(station.name));
    return `<div class="cover tone-${tone} pattern-${pattern} ${extraClass}" aria-hidden="true"><span class="cover-mark">${mark}</span><span class="cover-grain"></span>${logoHTML(station)}</div>`;
  }

  /* The station's own image, laid over the generated art once it has loaded. */
  function logoHTML(station) {
    const src = String(station.favicon || '').replace(/^http:\/\//i, 'https://');
    if (!/^https:\/\//i.test(src)) return '';
    return `<img class="cover-logo" src="${escapeHTML(src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
  }

  /* load and error do not bubble, so listen in the capture phase. */
  document.addEventListener('load', (event) => {
    if (event.target.classList?.contains('cover-logo')) event.target.classList.add('is-loaded');
  }, true);
  document.addEventListener('error', (event) => {
    if (event.target.classList?.contains('cover-logo')) event.target.remove();
  }, true);

  /* ------------------------------------------------------------
     Radio Browser API
     ------------------------------------------------------------ */

  let activeApiBase = null;
  let hlsScriptPromise = null;

  async function attemptRequest(base, path, timeout) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(`${base}${path}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      activeApiBase = base;
      return data;
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function requestJSON(path, timeout = 9000) {
    let lastError = null;

    if (!activeApiBase) {
      try {
        return await Promise.any([
          attemptRequest(API_MIRRORS[0], path, timeout),
          attemptRequest(API_MIRRORS[1], path, timeout),
        ]);
      } catch (error) {
        lastError = error && error.errors ? error.errors[0] : error;
      }
    }

    const ordered = activeApiBase
      ? [activeApiBase, ...API_MIRRORS.filter((base) => base !== activeApiBase)]
      : API_MIRRORS;

    for (const base of ordered) {
      try {
        return await attemptRequest(base, path, timeout);
      } catch (error) {
        lastError = error;
        if (activeApiBase === base) activeApiBase = null;
      }
    }

    throw lastError || new Error('The station directory is unreachable.');
  }

  function loadHlsLibrary() {
    if (window.Hls) return Promise.resolve(window.Hls);
    if (hlsScriptPromise) return hlsScriptPromise;

    hlsScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = HLS_CDN;
      script.async = true;
      script.onload = () => {
        if (window.Hls) resolve(window.Hls);
        else { hlsScriptPromise = null; reject(new Error('HLS playback could not be loaded.')); }
      };
      script.onerror = () => {
        hlsScriptPromise = null;
        reject(new Error('HLS playback could not be loaded.'));
      };
      document.head.appendChild(script);
    });

    return hlsScriptPromise;
  }

  function buildSearchPath({ query, tag, country, sort, offset, limit = PAGE_SIZE }) {
    const params = new URLSearchParams();
    params.set('hidebroken', 'true');
    params.set('limit', String(limit));
    params.set('offset', String(offset));
    if (country) params.set('countrycode', country);
    if (query) params.set('name', query);
    else if (tag) params.set('tag', tag);
    if (sort === 'name') {
      params.set('order', 'name');
      params.set('reverse', 'false');
    } else {
      params.set('order', sort);
      params.set('reverse', 'true');
    }
    return `/json/stations/search?${params.toString()}`;
  }

  /* ------------------------------------------------------------
     State
     ------------------------------------------------------------ */

  function loadStoredStations(key) {
    const raw = readStore(key, []);
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const list = [];
    for (const item of raw) {
      const station = reviveStation(item);
      if (!station || seen.has(station.id)) continue;
      seen.add(station.id);
      list.push(station);
    }
    return list.slice(0, key === STORAGE.history ? MAX_HISTORY : 500);
  }

  function storedVolume() {
    const value = Number(readStore(STORAGE.volume, 0.8));
    return Number.isFinite(value) ? clamp(value, 0, 1) : 0.8;
  }

  function storedCountry() {
    const raw = readStore(STORAGE.country, '');
    return typeof raw === 'string' && /^[A-Za-z]{2}$/.test(raw) ? raw.toUpperCase() : '';
  }

  const state = {
    view: 'discover',
    country: storedCountry(),
    tag: null,
    query: '',
    sort: 'clickcount',
    stations: [],
    page: 1,
    hasMore: false,
    loading: false,
    loadingMore: false,
    error: null,
    initialLoadStarted: false,
    requestSeq: 0,
    favorites: loadStoredStations(STORAGE.favorites),
    history: loadStoredStations(STORAGE.history),
    featured: null,
    featuredPool: [],
    current: null,
    playback: 'idle',
    playbackError: '',
    queue: [],
    queueIndex: -1,
    historyRecorded: false,
    clickPinged: false,
    playSeq: 0,
    attempt: 0,
    candidateIndex: 0,
    candidates: [],
    connectTimer: null,
    hls: null,
    usingHls: false,
    rouletteBusy: false,
    sleep: { minutes: 0, endsAt: 0, timeoutId: null, intervalId: null },
    volume: storedVolume(),
    muted: readStore(STORAGE.muted, false) === true,
    emptyAction: null,
  };

  const countryNames = new Map();

  function countryName(code) {
    if (!code) return 'All countries';
    return countryNames.get(code) || regionName(code) || code;
  }

  /* ------------------------------------------------------------
     DOM references
     ------------------------------------------------------------ */

  const els = {
    sidebar: $('#sidebar'),
    sidebarScrim: $('#sidebarScrim'),
    menuBtn: $('#menuBtn'),
    sidebarClose: $('#sidebarClose'),
    brandBtn: $('#brandBtn'),
    sideLinks: $$('.side-link'),
    sideGenres: $('#sideGenres'),
    favCount: $('#favCount'),
    sideRouletteBtn: $('#sideRouletteBtn'),
    todayLabel: $('#todayLabel'),
    statsBadge: $('#statsBadge'),
    statsText: $('#statsText'),
    pageCrumb: $('#pageCrumb'),
    main: $('#main'),
    heroSection: $('.hero'),
    heroStage: $('#heroStage'),
    heroCover: $('#heroCover'),
    heroName: $('#heroName'),
    heroMeta: $('#heroMeta'),
    heroFavBtn: $('#heroFavBtn'),
    heroCardPlay: $('#heroCardPlay'),
    heroPlayBtn: $('#heroPlayBtn'),
    heroPlayLabel: $('#heroPlayLabel'),
    heroRouletteBtn: $('#heroRouletteBtn'),
    discoverSection: $('#discoverSection'),
    toolbar: $('.toolbar'),
    filterRow: $('.filter-row'),
    searchForm: $('#searchForm'),
    searchInput: $('#searchInput'),
    searchClear: $('#searchClear'),
    countrySelect: $('#countrySelect'),
    genreChips: $('#genreChips'),
    sortSelect: $('#sortSelect'),
    resultsTitle: $('#resultsTitle'),
    resultsMeta: $('#resultsMeta'),
    grid: $('#stationGrid'),
    emptyState: $('#emptyState'),
    emptyIconUse: $('#emptyState use'),
    emptyTitle: $('#emptyTitle'),
    emptyText: $('#emptyText'),
    emptyResetBtn: $('#emptyResetBtn'),
    loadMoreWrap: $('#loadMoreWrap'),
    loadMoreBtn: $('#loadMoreBtn'),
    player: $('#player'),
    playerArt: $('#playerArt'),
    playerTitle: $('#playerTitle'),
    playerHomeBtn: $('#playerHomeBtn'),
    playerSub: $('#playerSub'),
    prevBtn: $('#prevBtn'),
    playToggleBtn: $('#playToggleBtn'),
    nextBtn: $('#nextBtn'),
    playerFavBtn: $('#playerFavBtn'),
    sleepBtn: $('#sleepBtn'),
    sleepLabel: $('#sleepLabel'),
    muteBtn: $('#muteBtn'),
    volumeSlider: $('#volumeSlider'),
    volumeControl: $('.volume-control'),
    audio: $('#audio'),
    toastRegion: $('#toastRegion'),
  };

  /* ------------------------------------------------------------
     Cards and view rendering
     ------------------------------------------------------------ */

  function truncate(value, max = 44) {
    const text = String(value || '');
    return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
  }

  function cardActionLabel(isCurrent, name) {
    let action = 'Play';
    if (isCurrent) {
      if (state.playback === 'playing') action = 'Pause';
      else if (state.playback === 'loading') action = 'Cancel';
      else if (state.playback === 'paused') action = 'Resume';
      else if (state.playback === 'error') action = 'Try again';
    }
    return name ? `${action}: ${name}` : action;
  }

  function stationCardHTML(station, index = 0) {
    const fav = isFavorite(station.id);
    const current = !!state.current && state.current.id === station.id;
    const tags = visibleTags(station).join(', ');
    const country = countryLabel(station);
    const quality = formatQuality(station);
    const label = escapeHTML(station.name);
    const favLabel = fav ? 'Remove from favorites' : 'Add to favorites';
    const actionLabel = current ? cardActionLabel(true, '') : 'Play';

    return `<article class="station-card${current ? ' is-current' : ''}" data-id="${escapeHTML(station.id)}" style="--i:${Math.min(index, 11)}">
      <button class="card-art" type="button" data-action="play" aria-label="${escapeHTML(cardActionLabel(current, station.name))}" title="${actionLabel}">
        ${coverHTML(station)}
        <span class="card-play" aria-hidden="true">
          <svg class="icon-play"><use href="#i-play"></use></svg>
          <svg class="icon-pause"><use href="#i-pause"></use></svg>
          <span class="btn-spinner"></span>
        </span>
        <span class="now-badge" aria-hidden="true"><span class="mini-eq"><i></i><i></i><i></i></span><span class="now-badge-text">On air</span></span>
      </button>
      <button class="card-fav${fav ? ' is-fav' : ''}" type="button" data-action="fav" aria-label="${favLabel}: ${label}" aria-pressed="${fav}" title="${favLabel}">
        <svg><use href="#i-heart"></use></svg>
      </button>
      <div class="card-body">
        <h3 class="card-title"><button class="card-title-btn" type="button" data-action="play" title="${label}">${label}</button></h3>
        <p class="card-meta" title="${escapeHTML(`${country}, ${quality}`)}"><span class="card-country">${escapeHTML(country)}</span><span class="card-quality">${escapeHTML(quality)}</span></p>
        <p class="card-tags" title="${escapeHTML(tags)}">${escapeHTML(tags)}</p>
      </div>
    </article>`;
  }

  function skeletonCardsHTML(count = 12) {
    return Array.from({ length: count }, () => `<div class="station-card skeleton-card" aria-hidden="true">
      <div class="skeleton skeleton-art"></div>
      <div class="skeleton skeleton-line w-70"></div>
      <div class="skeleton skeleton-line w-50"></div>
      <div class="skeleton skeleton-line w-60"></div>
    </div>`).join('');
  }

  function getViewStations() {
    if (state.view === 'favorites') return state.favorites;
    if (state.view === 'history') return state.history;
    return state.stations;
  }

  function findStationById(id) {
    if (!id) return null;
    if (state.current && state.current.id === id) return state.current;
    const lists = [state.stations, state.favorites, state.history, state.featuredPool, state.queue];
    for (const list of lists) {
      const found = list.find((station) => station.id === id);
      if (found) return found;
    }
    return state.featured && state.featured.id === id ? state.featured : null;
  }

  function hideEmptyState() {
    els.emptyState.hidden = true;
    els.grid.hidden = false;
    state.emptyAction = null;
  }

  function showEmptyState({ icon = 'radio', title, text, buttonLabel, action }) {
    els.grid.innerHTML = '';
    els.grid.hidden = true;
    els.grid.setAttribute('aria-busy', 'false');
    els.loadMoreWrap.hidden = true;
    els.emptyIconUse.setAttribute('href', `#i-${icon}`);
    els.emptyTitle.textContent = title;
    els.emptyText.textContent = text;
    els.emptyResetBtn.textContent = buttonLabel || 'Reset filters';
    els.emptyResetBtn.hidden = !buttonLabel;
    state.emptyAction = action || null;
    els.emptyState.hidden = false;
  }

  function showSkeletons() {
    els.emptyState.hidden = true;
    els.grid.hidden = false;
    els.grid.setAttribute('aria-busy', 'true');
    els.grid.innerHTML = skeletonCardsHTML(12);
    els.loadMoreWrap.hidden = true;
  }

  function syncCardPlayback() {
    const cards = els.grid.querySelectorAll('.station-card');
    cards.forEach((card) => {
      const isCurrent = !!state.current && card.dataset.id === state.current.id;
      card.classList.toggle('is-current', isCurrent);
      card.classList.toggle('is-playing', isCurrent && state.playback === 'playing');
      card.classList.toggle('is-loading', isCurrent && state.playback === 'loading');

      const art = card.querySelector('.card-art');
      const titleBtn = card.querySelector('.card-title-btn');
      const name = titleBtn ? titleBtn.textContent : '';
      const label = cardActionLabel(isCurrent, name);
      let action = 'Play';
      if (isCurrent) {
        if (state.playback === 'playing') action = 'Pause';
        else if (state.playback === 'loading') action = 'Cancel';
        else if (state.playback === 'paused') action = 'Resume';
        else if (state.playback === 'error') action = 'Try again';
      }
      if (art) {
        art.setAttribute('aria-label', label);
        art.title = action;
      }
      if (!isCurrent) return;

      const badgeText = card.querySelector('.now-badge-text');
      if (!badgeText) return;
      if (state.playback === 'loading') badgeText.textContent = 'Tuning in';
      else if (state.playback === 'paused') badgeText.textContent = 'Paused';
      else if (state.playback === 'error') badgeText.textContent = 'Unavailable';
      else badgeText.textContent = 'On air';
    });
  }

  function updateLoadMore() {
    const show = state.view === 'discover'
      && !state.loading
      && !state.error
      && state.stations.length > 0
      && (state.hasMore || state.loadingMore);

    els.loadMoreWrap.hidden = !show;
    if (!show) return;

    els.loadMoreBtn.disabled = state.loadingMore;
    els.loadMoreBtn.classList.toggle('is-loading', state.loadingMore);
    els.loadMoreBtn.innerHTML = state.loadingMore
      ? 'Loading… <svg><use href="#i-refresh"></use></svg>'
      : 'Load more stations <svg><use href="#i-arrow-right"></use></svg>';
  }

  function updateDiscoverHeader() {
    if (state.view !== 'discover') return;

    const genre = currentGenre();
    let title = SORT_TITLES[state.sort] || 'Popular right now';

    if (state.query) {
      title = `“${truncate(state.query, 42)}”`;
    } else if (genre.tag) {
      title = genre.label;
    }

    els.resultsTitle.textContent = title;

    let meta = '';
    if (state.loading) {
      meta = 'Loading stations…';
    } else if (state.error) {
      meta = 'Unavailable';
    } else if (state.stations.length) {
      const count = state.stations.length;
      const suffix = state.hasMore ? '+' : '';
      meta = `${formatNumber(count)}${suffix} ${plural(count, 'station')} · ${SORT_LABELS[state.sort]}`;
    }
    els.resultsMeta.textContent = meta;
  }

  function renderDiscoverView() {
    if (state.view !== 'discover') return;
    updateDiscoverHeader();

    if (state.loading) {
      showSkeletons();
      updateLoadMore();
      return;
    }

    if (state.error) {
      showEmptyState({
        icon: 'alert',
        title: 'Couldn’t load stations',
        text: 'The Radio Browser directory didn’t respond. Check your connection and try again.',
        buttonLabel: 'Try again',
        action: () => {
          loadCountries();
          loadStats();
          loadStations();
        },
      });
      return;
    }

    if (!state.stations.length) {
      if (state.query) {
        showEmptyState({
          icon: 'search',
          title: `No matches for “${truncate(state.query, 36)}”`,
          text: 'Try a shorter or more general keyword, or widen the country filter.',
          buttonLabel: 'Clear search',
          action: () => clearSearch(),
        });
      } else if (state.tag) {
        const genre = currentGenre();
        if (state.country) {
          showEmptyState({
            icon: 'globe',
            title: `${genre.label}: no stations found`,
            text: `${countryName(state.country)} has no stations in this genre right now. Try all countries.`,
            buttonLabel: 'Show all countries',
            action: () => setCountry(''),
          });
        } else {
          showEmptyState({
            icon: 'radio',
            title: `${genre.label}: no stations found`,
            text: 'There are no stations in this genre right now. Try another style.',
            buttonLabel: 'All genres',
            action: () => selectGenre(null),
          });
        }
      } else {
        showEmptyState({
          icon: 'radio',
          title: 'No stations available right now',
          text: 'Try again in a moment, or pick a different country.',
          buttonLabel: 'Try again',
          action: () => loadStations(),
        });
      }
      return;
    }

    hideEmptyState();
    els.grid.hidden = false;
    els.grid.setAttribute('aria-busy', 'false');
    els.grid.innerHTML = state.stations.map((station, index) => stationCardHTML(station, index)).join('');
    syncCardPlayback();
    updateLoadMore();
  }

  function renderCollectionView() {
    const isFav = state.view === 'favorites';
    const list = isFav ? state.favorites : state.history;

    els.resultsTitle.textContent = isFav ? 'Favorites' : 'Recently played';
    els.resultsMeta.textContent = list.length
      ? `${formatNumber(list.length)} ${plural(list.length, 'station')}`
      : '';
    els.loadMoreWrap.hidden = true;

    if (!list.length) {
      if (isFav) {
        showEmptyState({
          icon: 'heart',
          title: 'No favorites yet',
          text: 'Tap the heart on any station to keep it here. Favorites stay in this browser.',
          buttonLabel: 'Discover stations',
          action: () => setView('discover'),
        });
      } else {
        showEmptyState({
          icon: 'clock',
          title: 'Nothing played yet',
          text: 'Start your first station and everything you listen to will show up here.',
          buttonLabel: 'Discover stations',
          action: () => setView('discover'),
        });
      }
      return;
    }

    hideEmptyState();
    els.grid.hidden = false;
    els.grid.setAttribute('aria-busy', 'false');
    els.grid.innerHTML = list.map((station, index) => stationCardHTML(station, index)).join('');
    syncCardPlayback();
  }

  function currentGenre() {
    return GENRES.find((genre) => genre.tag === state.tag) || GENRES[0];
  }

  function renderGenreButtons() {
    const inDiscover = state.view === 'discover';

    els.genreChips.innerHTML = GENRES.map((genre) => {
      const active = inDiscover && state.tag === genre.tag;
      return `<button class="genre-chip${active ? ' is-active' : ''}" type="button" data-tag="${genre.tag || ''}" aria-pressed="${active}" style="--dot:${genre.dot}"><span class="genre-chip-dot"></span>${escapeHTML(genre.label)}</button>`;
    }).join('');

    els.sideGenres.innerHTML = GENRES
      .filter((genre) => SIDE_GENRE_IDS.includes(genre.id))
      .map((genre) => {
        const active = inDiscover && state.tag === genre.tag;
        return `<button class="side-genre${active ? ' is-active' : ''}" type="button" data-tag="${genre.tag}" aria-pressed="${active}" style="--dot:${genre.dot}"><span class="side-genre-dot"></span>${escapeHTML(genre.label)}</button>`;
      }).join('');
  }

  function updateSortUI() {
    els.sortSelect.value = state.sort;
  }

  function applyViewChrome(view) {
    const isDiscover = view === 'discover';
    els.heroSection.hidden = !isDiscover;
    els.toolbar.hidden = !isDiscover;
    els.filterRow.hidden = !isDiscover;
    els.pageCrumb.textContent = VIEW_META[view].crumb;
    els.sideLinks.forEach((btn) => btn.classList.toggle('is-active', btn.dataset.view === view));
    if (isDiscover) renderGenreButtons();
    updateDocumentTitle();
  }

  function setView(view, { scroll = true } = {}) {
    if (!VIEW_META[view]) return;
    state.view = view;
    closeSidebar();
    applyViewChrome(view);

    if (view === 'discover') {
      if (!state.initialLoadStarted) loadStations();
      else renderDiscoverView();
    } else {
      renderCollectionView();
    }

    if (scroll) scrollToTop();
  }

  function updateDocumentTitle() {
    if (state.current && (state.playback === 'playing' || state.playback === 'loading')) {
      const prefix = state.playback === 'loading' ? 'Tuning in' : 'On air';
      document.title = `${prefix}: ${state.current.name} — Dial`;
      return;
    }
    document.title = VIEW_META[state.view].title;
  }

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }

  function scrollToDiscover() {
    const top = els.discoverSection.getBoundingClientRect().top + window.scrollY - 82;
    window.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }

  /* ------------------------------------------------------------
     Favorites and history
     ------------------------------------------------------------ */

  function isFavorite(id) {
    return state.favorites.some((station) => station.id === id);
  }

  function updateFavCount() {
    els.favCount.textContent = String(state.favorites.length);
  }

  function favoriteLabel(fav) {
    return fav ? 'Remove from favorites' : 'Add to favorites';
  }

  function updateFavoriteUI(station) {
    const fav = isFavorite(station.id);
    const detail = fav ? `Remove from favorites: ${station.name}` : `Add to favorites: ${station.name}`;
    const titleText = favoriteLabel(fav);

    updateFavCount();

    els.grid.querySelectorAll('.station-card').forEach((card) => {
      if (card.dataset.id !== station.id) return;
      const btn = card.querySelector('.card-fav');
      if (!btn) return;
      btn.classList.toggle('is-fav', fav);
      btn.setAttribute('aria-pressed', String(fav));
      btn.setAttribute('aria-label', detail);
      btn.title = titleText;
    });

    if (state.featured && state.featured.id === station.id) updateFeaturedUI();

    if (state.current && state.current.id === station.id) {
      els.playerFavBtn.classList.toggle('is-active', fav);
      els.playerFavBtn.setAttribute('aria-label', detail);
      els.playerFavBtn.title = titleText;
    }
  }

  function toggleFavorite(station) {
    if (!station) return;
    const index = state.favorites.findIndex((item) => item.id === station.id);
    const adding = index === -1;

    if (adding) state.favorites = [station, ...state.favorites];
    else state.favorites = state.favorites.filter((item) => item.id !== station.id);

    writeStore(STORAGE.favorites, state.favorites);
    updateFavoriteUI(station);

    if (state.view === 'favorites') renderCollectionView();

    showToast(adding ? `Saved to favorites: ${station.name}` : `Removed from favorites: ${station.name}`, adding ? 'success' : 'default', 'heart');
  }

  function addToHistory(station) {
    if (!station) return;
    state.history = [station, ...state.history.filter((item) => item.id !== station.id)].slice(0, MAX_HISTORY);
    writeStore(STORAGE.history, state.history);
    if (state.view === 'history') {
      renderCollectionView();
    }
  }

  /* ------------------------------------------------------------
     Loading and filtering stations
     ------------------------------------------------------------ */

  async function loadStations({ append = false } = {}) {
    if (append && (state.loading || state.loadingMore || !state.hasMore)) return;
    if (state.view !== 'discover') return;

    state.initialLoadStarted = true;
    const seq = ++state.requestSeq;
    const page = append ? state.page + 1 : 1;

    if (append) {
      state.loadingMore = true;
      updateLoadMore();
    } else {
      state.loading = true;
      state.loadingMore = false;
      state.error = null;
      state.page = 1;
      state.hasMore = false;
      state.stations = [];
      showSkeletons();
      updateDiscoverHeader();
      updateLoadMore();
    }

    try {
      const offset = (page - 1) * PAGE_SIZE;
      const data = await requestJSON(buildSearchPath({
        query: state.query,
        tag: state.tag,
        country: state.country,
        sort: state.sort,
        offset,
        limit: PAGE_SIZE,
      }));

      if (seq !== state.requestSeq) return;

      const fresh = dedupeStations((Array.isArray(data) ? data : []).map(normalizeStation).filter(Boolean));
      state.hasMore = fresh.length >= PAGE_SIZE;

      if (append) {
        const existingIds = new Set(state.stations.map((station) => station.id));
        const existingKeys = new Set(state.stations.map(stationKey));
        const extra = fresh.filter((station) => !existingIds.has(station.id) && !existingKeys.has(stationKey(station)));

        state.stations = [...state.stations, ...extra];
        state.page = page;
        state.loadingMore = false;

        if (extra.length) {
          const startIndex = state.stations.length - extra.length;
          els.grid.insertAdjacentHTML('beforeend', extra.map((station, index) => stationCardHTML(station, (startIndex + index) % 12)).join(''));
          syncCardPlayback();
        }

        updateDiscoverHeader();
        updateLoadMore();
      } else {
        state.stations = fresh;
        state.loading = false;

        renderDiscoverView();
      }
    } catch (error) {
      if (seq !== state.requestSeq) return;

      state.loading = false;
      state.loadingMore = false;

      if (append) {
        updateLoadMore();
        showToast('Couldn’t load more stations. Please try again.', 'error', 'alert');
      } else {
        state.error = error || new Error('Unknown error');
        state.stations = [];
        renderDiscoverView();
      }
    }
  }

  function setCountry(code) {
    const next = /^[A-Za-z]{2}$/.test(String(code || '')) ? String(code).toUpperCase() : '';
    if (next === state.country) {
      els.countrySelect.value = next;
      return;
    }

    state.country = next;
    writeStore(STORAGE.country, next);
    els.countrySelect.value = next;

    if (state.view !== 'discover') {
      state.view = 'discover';
      closeSidebar();
      applyViewChrome('discover');
    }

    loadStations();
  }

  function selectGenre(tag, { scroll = false, toggle = false } = {}) {
    window.clearTimeout(searchTimer);
    let nextTag = tag || null;

    if (toggle && state.view === 'discover' && state.tag === nextTag && !state.query) {
      nextTag = null;
    }

    state.tag = nextTag;
    state.query = '';
    els.searchInput.value = '';
    syncSearchClear();

    closeSidebar();

    if (state.view !== 'discover') {
      state.view = 'discover';
      applyViewChrome('discover');
    } else {
      renderGenreButtons();
    }

    loadStations();

    if (scroll) {
      window.setTimeout(scrollToDiscover, 80);
    }
  }

  function syncSearchClear() {
    els.searchClear.hidden = els.searchInput.value.length === 0;
  }

  function applySearch(rawValue, { fromTyping = false, force = false } = {}) {
    window.clearTimeout(searchTimer);
    const query = String(rawValue || '').replace(/\s+/g, ' ').trim().slice(0, 80);

    if (!fromTyping) {
      els.searchInput.value = query;
      syncSearchClear();
    }

    if (!force && query === state.query && state.view === 'discover') return;

    state.query = query;
    if (query) state.tag = null;

    closeSidebar();

    if (state.view !== 'discover') {
      state.view = 'discover';
      applyViewChrome('discover');
    } else {
      renderGenreButtons();
    }

    loadStations();
  }

  function clearSearch({ focus = true } = {}) {
    window.clearTimeout(searchTimer);
    state.query = '';
    els.searchInput.value = '';
    syncSearchClear();
    renderGenreButtons();
    loadStations();
    if (focus) els.searchInput.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------
     Country list, daily pick, stats, date
     ------------------------------------------------------------ */

  function populateCountrySelect(list) {
    const fragment = document.createDocumentFragment();
    const all = document.createElement('option');
    all.value = '';
    all.textContent = 'All countries';
    fragment.appendChild(all);

    let found = !state.country;
    for (const item of list) {
      const option = document.createElement('option');
      option.value = item.code;
      option.textContent = item.name;
      fragment.appendChild(option);
      if (item.code === state.country) found = true;
    }

    els.countrySelect.replaceChildren(fragment);

    if (!found) {
      /* The stored country is not in the directory any more. */
      state.country = '';
      writeStore(STORAGE.country, '');
    }
    els.countrySelect.value = state.country;
  }

  async function loadCountries() {
    let list = [];

    try {
      const data = await requestJSON('/json/countries');
      if (Array.isArray(data)) {
        const seen = new Set();
        for (const row of data) {
          const code = String((row && row.iso_3166_1) || '').toUpperCase();
          if (!/^[A-Z]{2}$/.test(code) || seen.has(code)) continue;
          if (Number(row.stationcount) <= 0) continue;
          seen.add(code);
          const name = regionName(code) || cleanText(row.name || '') || code;
          list.push({ code, name });
        }
      }
    } catch {
      list = [];
    }

    if (!list.length) {
      list = FALLBACK_COUNTRY_CODES
        .map((code) => ({ code, name: regionName(code) || code }))
        .filter((item) => item.name);
    }

    list.sort((a, b) => a.name.localeCompare(b.name, 'en'));
    countryNames.clear();
    for (const item of list) countryNames.set(item.code, item.name);

    populateCountrySelect(list);

    if (state.view === 'discover') updateDiscoverHeader();
  }

  async function findFeaturedStation({ name, country }) {
    const params = new URLSearchParams({
      name,
      countrycode: country,
      hidebroken: 'true',
      is_https: 'true',
      order: 'clickcount',
      reverse: 'true',
      limit: '20',
    });
    const data = await requestJSON(`/json/stations/search?${params.toString()}`);
    const wanted = name.toLowerCase();
    return (Array.isArray(data) ? data : [])
      .map(normalizeStation)
      .find((station) => {
        if (!station || !/^https:/i.test(station.url)) return false;
        const found = station.name.toLowerCase();
        return found === wanted || found.startsWith(`${wanted} `);
      }) || null;
  }

  async function loadFeatured() {
    const start = hashString(new Date().toLocaleDateString('en-US')) % FEATURED_STATIONS.length;

    /* If today's station is missing from the directory, try the next one. */
    for (let step = 0; step < FEATURED_STATIONS.length; step += 1) {
      try {
        const station = await findFeaturedStation(FEATURED_STATIONS[(start + step) % FEATURED_STATIONS.length]);
        if (!station) continue;
        state.featured = station;
        state.featuredPool = [station];
        renderFeatured();
        return;
      } catch {
        break;
      }
    }

    els.heroName.textContent = 'Unavailable right now';
    els.heroMeta.textContent = 'Couldn’t load today’s pick';
    els.heroName.title = '';
    els.heroCover.innerHTML = '<div class="cover tone-0 pattern-orbit" aria-hidden="true"><span class="cover-mark">D</span><span class="cover-grain"></span></div>';
  }

  function renderFeatured() {
    const station = state.featured;
    if (!station) return;

    els.heroCover.innerHTML = coverHTML(station);
    els.heroCover.dataset.station = station.id;
    els.heroName.textContent = station.name;
    els.heroName.title = station.name;
    const tags = visibleTags(station, 2).join(', ');
    els.heroMeta.textContent = [countryLabel(station), formatQuality(station), tags].filter(Boolean).join(', ');
    els.heroMeta.title = els.heroMeta.textContent;
    updateFeaturedUI();
  }

  function updateFeaturedUI() {
    const station = state.featured;

    if (!station) {
      els.heroPlayBtn.disabled = true;
      els.heroCardPlay.disabled = true;
      els.heroFavBtn.disabled = true;
      return;
    }

    els.heroPlayBtn.disabled = false;
    els.heroCardPlay.disabled = false;
    els.heroFavBtn.disabled = false;

    const isCurrent = !!state.current && state.current.id === station.id;
    const status = isCurrent ? state.playback : 'idle';

    els.heroCardPlay.classList.toggle('is-playing', status === 'playing');
    els.heroCardPlay.classList.toggle('is-loading', status === 'loading');
    els.heroStage.classList.toggle('is-playing', status === 'playing');

    let cardLabel = `Play: ${station.name}`;
    if (status === 'playing') cardLabel = `Pause: ${station.name}`;
    else if (status === 'loading') cardLabel = `Cancel: ${station.name}`;
    else if (status === 'paused') cardLabel = `Resume: ${station.name}`;
    else if (status === 'error') cardLabel = `Try again: ${station.name}`;
    els.heroCardPlay.setAttribute('aria-label', cardLabel);
    els.heroCardPlay.title = status === 'playing' ? 'Pause' : status === 'loading' ? 'Cancel' : status === 'paused' ? 'Resume' : status === 'error' ? 'Try again' : 'Play';

    let label = 'Listen now';
    let icon = '#i-play';
    if (status === 'playing') { label = 'Pause'; icon = '#i-pause'; }
    else if (status === 'loading') { label = 'Tuning in…'; icon = '#i-pause'; }
    else if (status === 'paused') { label = 'Resume'; icon = '#i-play'; }
    else if (status === 'error') { label = 'Try again'; icon = '#i-refresh'; }

    els.heroPlayLabel.textContent = label;
    els.heroPlayBtn.querySelector('use').setAttribute('href', icon);

    const fav = isFavorite(station.id);
    const favLabel = favoriteLabel(fav);
    els.heroFavBtn.classList.toggle('is-fav', fav);
    els.heroFavBtn.setAttribute('aria-pressed', String(fav));
    els.heroFavBtn.setAttribute('aria-label', favLabel);
    els.heroFavBtn.title = favLabel;
  }

  function handleFeaturedPlay() {
    const station = state.featured;
    if (!station) return;

    if (state.current && state.current.id === station.id) {
      togglePlayback();
      return;
    }

    playStation(station);
  }

  async function loadStats() {
    try {
      const stats = await requestJSON('/json/stats');
      if (!stats || !Number.isFinite(Number(stats.stations))) return;
      const total = Number(stats.stations);
      els.statsText.textContent = `${formatNumber(total)} stations`;
      els.statsBadge.title = `${formatNumber(total)} live stations in the Radio Browser directory`;
    } catch {
      /* The count is decorative; keep the default label on failure. */
    }
  }

  function updateTodayLabel() {
    try {
      els.todayLabel.textContent = new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'long',
      }).format(new Date());
    } catch {
      els.todayLabel.textContent = '';
    }
  }

  /* ------------------------------------------------------------
     Radio roulette
     ------------------------------------------------------------ */

  function setRouletteBusy(busy) {
    [els.heroRouletteBtn, els.sideRouletteBtn].forEach((button) => {
      button.disabled = busy;
      button.setAttribute('aria-busy', String(busy));
    });
  }

  async function startRoulette() {
    if (state.rouletteBusy) return;
    state.rouletteBusy = true;
    setRouletteBusy(true);
    closeSidebar();

    try {
      const params = new URLSearchParams({
        hidebroken: 'true',
        limit: '40',
        order: 'random',
        reverse: 'false',
      });
      if (state.country) params.set('countrycode', state.country);

      let data = null;
      try {
        data = await requestJSON(`/json/stations/search?${params.toString()}`);
      } catch {
        data = null;
      }

      let pool = dedupeStations((Array.isArray(data) ? data : []).map(normalizeStation).filter(Boolean));

      if (!pool.length) {
        pool = dedupeStations([...getViewStations(), ...state.stations, ...state.featuredPool]);
      }

      if (state.current) {
        const withoutCurrent = pool.filter((station) => station.id !== state.current.id);
        if (withoutCurrent.length) pool = withoutCurrent;
      }

      if (!pool.length) throw new Error('No station available.');

      const pick = pool[Math.floor(Math.random() * pool.length)];
      const visible = getViewStations().filter(Boolean);
      const queue = visible.some((station) => station.id === pick.id)
        ? visible.slice()
        : dedupeStations([pick, ...visible]);

      playStation(pick, { queue });
      showToast(`Random pick: ${pick.name}`, 'default', 'shuffle');
    } catch {
      showToast('Couldn’t pick a station right now. Please try again.', 'error', 'alert');
    } finally {
      state.rouletteBusy = false;
      setRouletteBusy(false);
    }
  }

  /* ------------------------------------------------------------
     Sidebar and toasts
     ------------------------------------------------------------ */

  function openSidebar() {
    document.body.classList.add('sidebar-open', 'is-locked');
    els.menuBtn.setAttribute('aria-expanded', 'true');
    els.sidebarClose.focus({ preventScroll: true });
  }

  function closeSidebar({ returnFocus = false } = {}) {
    if (!document.body.classList.contains('sidebar-open')) return;
    document.body.classList.remove('sidebar-open', 'is-locked');
    els.menuBtn.setAttribute('aria-expanded', 'false');
    if (returnFocus) els.menuBtn.focus({ preventScroll: true });
  }

  function showToast(message, type = 'default', icon = 'radio') {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.dataset.type = type;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    const iconId = icon === 'play' ? 'i-play' : `i-${icon}`;
    toast.innerHTML = `<span class="toast-icon" aria-hidden="true"><svg><use href="#${iconId}"></use></svg></span><span>${escapeHTML(message)}</span>`;
    els.toastRegion.appendChild(toast);

    while (els.toastRegion.children.length > 3) {
      els.toastRegion.firstElementChild.remove();
    }

    window.setTimeout(() => {
      if (!toast.isConnected) return;
      toast.classList.add('is-leaving');
      window.setTimeout(() => toast.remove(), 280);
    }, type === 'error' ? 4800 : 3400);
  }

  /* ------------------------------------------------------------
     Playback engine
     ------------------------------------------------------------ */

  function isHlsUrl(url) {
    return /\.m3u8(\?|#|$)/i.test(String(url || ''));
  }

  function streamCandidates(station) {
    const raw = [station.url, station.urlAlt].filter(Boolean);
    const all = [];
    const add = (value) => {
      if (value && !all.includes(value)) all.push(value);
    };

    raw.forEach((url) => {
      if (/^http:\/\//i.test(url)) add(`https://${url.slice(7)}`);
    });
    raw.forEach(add);

    const securePage = window.location.protocol === 'https:';
    const candidates = securePage ? all.filter((url) => !/^http:\/\//i.test(url)) : all;
    return { candidates, hadBlocked: candidates.length === 0 && all.length > 0 };
  }

  function destroyHls() {
    if (state.hls) {
      try { state.hls.destroy(); } catch { /* instance already closed */ }
      state.hls = null;
    }
    state.usingHls = false;
  }

  function cleanupAudioSource() {
    window.clearTimeout(state.connectTimer);
    state.connectTimer = null;
    state.activeSrc = '';
    state.connectToken = '';
    destroyHls();
    try { els.audio.pause(); } catch { /* nothing to stop */ }
    try {
      els.audio.removeAttribute('src');
      els.audio.load();
    } catch { /* some browsers throw here */ }
  }

  /* Filter out late error events that belong to a previous source. */
  function markActiveSrc(url) {
    state.activeSrc = url || '';
    state.connectToken = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function resolveQueue(station) {
    const visible = getViewStations().filter(Boolean);
    const base = visible.length ? visible : state.stations;
    if (base.some((item) => item.id === station.id)) return dedupeStations(base);
    return dedupeStations([station, ...base]);
  }

  function playStation(station, { queue = null } = {}) {
    if (!station) return;

    if (state.current && state.current.id === station.id) {
      if (state.playback === 'playing' || state.playback === 'loading') return;
      if (state.playback === 'paused') {
        resumePlayback();
        return;
      }
      restartPlayback();
      return;
    }

    const nextQueue = Array.isArray(queue) && queue.length
      ? dedupeStations(queue)
      : resolveQueue(station);

    state.queue = nextQueue.some((item) => item.id === station.id)
      ? nextQueue
      : [station, ...nextQueue];
    state.queueIndex = state.queue.findIndex((item) => item.id === station.id);
    state.current = station;
    state.historyRecorded = false;
    state.clickPinged = false;
    state.playbackError = '';

    updateMediaSessionMetadata(station);
    restartPlayback();
  }

  function restartPlayback() {
    const station = state.current;
    if (!station) return;

    const seq = ++state.playSeq;
    state.attempt += 1;
    state.playback = 'loading';
    state.playbackError = '';

    cleanupAudioSource();

    const { candidates, hadBlocked } = streamCandidates(station);
    state.candidates = candidates;
    state.candidateIndex = 0;

    if (!candidates.length) {
      const message = hadBlocked
        ? 'This station only streams over unencrypted HTTP, so it cannot play on an HTTPS page.'
        : 'This station has no playable stream address.';
      state.playback = 'error';
      state.playbackError = message;
      updatePlayerUI();
      updateMediaSessionState();
      showToast(`${station.name}: ${message}`, 'error', 'alert');
      return;
    }

    updatePlayerUI();
    updateMediaSessionState();
    attemptCandidate(seq);
  }

  async function attemptCandidate(seq) {
    if (seq !== state.playSeq || !state.current) return;

    if (state.candidateIndex >= state.candidates.length) {
      failPlayback(seq);
      return;
    }

    const station = state.current;
    const url = state.candidates[state.candidateIndex];
    const attempt = ++state.attempt;

    state.playback = 'loading';
    state.playbackError = '';
    cleanupAudioSource();

    if (seq !== state.playSeq || attempt !== state.attempt) return;

    updatePlayerUI();
    updateMediaSessionState();

    window.clearTimeout(state.connectTimer);
    state.connectTimer = window.setTimeout(() => {
      failAttempt(seq, attempt, 'timeout');
    }, 14000);

    try {
      if (isHlsUrl(url) || station.hls) {
        let HlsLib = null;
        try {
          HlsLib = await loadHlsLibrary();
        } catch {
          HlsLib = null;
        }

        if (seq !== state.playSeq || attempt !== state.attempt) return;

        if (HlsLib && HlsLib.isSupported()) {
          const hls = new HlsLib({
            enableWorker: true,
            lowLatencyMode: false,
            backBufferLength: 30,
            manifestLoadingTimeOut: 10000,
            manifestLoadingMaxRetry: 1,
            levelLoadingTimeOut: 10000,
            fragLoadingTimeOut: 15000,
          });

          state.hls = hls;
          state.usingHls = true;

          hls.on(HlsLib.Events.MEDIA_ATTACHED, () => {
            if (seq !== state.playSeq || attempt !== state.attempt) return;
            hls.loadSource(url);
          });

          hls.on(HlsLib.Events.MANIFEST_PARSED, () => {
            safeAudioPlay(seq, attempt);
          });

          hls.on(HlsLib.Events.ERROR, (_event, data) => {
            if (seq !== state.playSeq || attempt !== state.attempt) return;
            if (data && data.fatal) failAttempt(seq, attempt, data.type || 'hls');
          });

          hls.attachMedia(els.audio);
          return;
        }

        if (els.audio.canPlayType('application/vnd.apple.mpegurl')) {
          state.usingHls = false;
          markActiveSrc(url);
          els.audio.src = url;
          els.audio.load();
          safeAudioPlay(seq, attempt);
          return;
        }

        failAttempt(seq, attempt, 'hls-unsupported');
        return;
      }

      state.usingHls = false;
      markActiveSrc(url);
      els.audio.src = url;
      els.audio.load();
      safeAudioPlay(seq, attempt);
    } catch (error) {
      failAttempt(seq, attempt, error && error.message);
    }
  }

  function safeAudioPlay(seq, attempt) {
    if (seq !== state.playSeq || attempt !== state.attempt || !state.current) return;

    let promise;
    try {
      promise = els.audio.play();
    } catch (error) {
      failAttempt(seq, attempt, error && error.message);
      return;
    }

    if (!promise || typeof promise.catch !== 'function') return;

    promise.catch((error) => {
      if (seq !== state.playSeq || attempt !== state.attempt) return;
      if (error && error.name === 'AbortError') return;

      if (error && error.name === 'NotAllowedError') {
        window.clearTimeout(state.connectTimer);
        state.connectTimer = null;
        if (state.playback === 'loading') {
          state.playback = 'paused';
          updatePlayerUI();
          updateMediaSessionState();
          showToast('Your browser needs a click before it can play audio. Press play to start.', 'default', 'play');
        }
        return;
      }

      failAttempt(seq, attempt, error && error.message);
    });
  }

  function failAttempt(seq, attempt, reason) {
    if (seq !== state.playSeq || attempt !== state.attempt || !state.current) return;

    state.attempt += 1;
    window.clearTimeout(state.connectTimer);
    state.connectTimer = null;

    state.candidateIndex += 1;
    if (state.candidateIndex < state.candidates.length) {
      attemptCandidate(seq);
    } else {
      failPlayback(seq, reason);
    }
  }

  function failPlayback(seq, reason) {
    if (seq !== state.playSeq || !state.current) return;

    state.attempt += 1;
    window.clearTimeout(state.connectTimer);
    state.connectTimer = null;
    cleanupAudioSource();

    state.playback = 'error';
    state.playbackError = reason === 'timeout'
      ? 'Connection timed out. Try another station.'
      : 'This station is unavailable right now. Try another one.';

    updatePlayerUI();
    updateMediaSessionState();
    showToast(`${state.current.name}: ${state.playbackError}`, 'error', 'alert');
  }

  function pausePlayback() {
    if (!state.current) return;

    if (state.playback === 'playing') {
      window.clearTimeout(state.connectTimer);
      state.connectTimer = null;
      try { els.audio.pause(); } catch { /* nothing to stop */ }
      state.playback = 'paused';
      updatePlayerUI();
      updateMediaSessionState();
      return;
    }

    if (state.playback === 'loading') {
      state.playSeq += 1;
      state.attempt += 1;
      cleanupAudioSource();
      state.playback = 'paused';
      updatePlayerUI();
      updateMediaSessionState();
    }
  }

  function resumePlayback() {
    if (!state.current) return;

    const hasSource = !!els.audio.getAttribute('src') || !!state.hls;
    if (!hasSource) {
      restartPlayback();
      return;
    }

    const seq = state.playSeq;
    const attempt = state.attempt;
    state.playback = 'loading';
    state.playbackError = '';
    updatePlayerUI();
    updateMediaSessionState();

    window.clearTimeout(state.connectTimer);
    state.connectTimer = window.setTimeout(() => {
      failAttempt(seq, attempt, 'timeout');
    }, 12000);

    safeAudioPlay(seq, attempt);
  }

  function togglePlayback() {
    if (!state.current) return;

    if (state.playback === 'playing' || state.playback === 'loading') {
      pausePlayback();
      return;
    }
    if (state.playback === 'paused') {
      resumePlayback();
      return;
    }
    if (state.playback === 'error') {
      restartPlayback();
    }
  }

  function stepStation(direction) {
    if (!state.current || state.queue.length < 2) return;

    let index = state.queueIndex;
    if (index < 0) index = 0;
    const nextIndex = (index + direction + state.queue.length) % state.queue.length;
    const nextStation = state.queue[nextIndex];
    if (nextStation) playStation(nextStation, { queue: state.queue });
  }

  function onAudioPlaying() {
    if (!state.current) return;
    if (state.playback !== 'loading' && state.playback !== 'playing') return;

    window.clearTimeout(state.connectTimer);
    state.connectTimer = null;

    const changed = state.playback !== 'playing';
    state.playback = 'playing';
    state.playbackError = '';

    if (changed) updatePlayerUI();
    updateMediaSessionState();

    if (!state.historyRecorded) {
      state.historyRecorded = true;
      addToHistory(state.current);
    }

    if (!state.clickPinged) {
      state.clickPinged = true;
      pingStationClick(state.current);
    }
  }

  /* A live stream that stops delivering data must not stay "On air" forever. */
  function onAudioStall() {
    if (!state.current || state.playback !== 'playing' || state.connectTimer) return;
    const seq = state.playSeq;
    const attempt = state.attempt;
    state.connectTimer = window.setTimeout(() => failAttempt(seq, attempt, 'timeout'), 14000);
  }

  function onAudioPause() {
    if (!state.current || state.playback !== 'playing' || els.audio.ended) return;
    window.clearTimeout(state.connectTimer);
    state.connectTimer = null;
    state.playback = 'paused';
    updatePlayerUI();
    updateMediaSessionState();
  }

  function onAudioError() {
    if (!state.current || state.usingHls) return;
    if (state.playback !== 'loading' && state.playback !== 'playing') return;
    const target = els.audio.currentSrc || els.audio.src || '';
    if (!state.activeSrc || !target || target !== state.activeSrc) return;
    failAttempt(state.playSeq, state.attempt, 'audio');
  }

  function pingStationClick(station) {
    if (!station || !station.id) return;
    const base = activeApiBase || API_MIRRORS[0];
    const url = `${base}/json/url/${encodeURIComponent(station.id)}`;
    try {
      fetch(url, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
    } catch {
      /* counting is skipped; playback is not affected */
    }
  }

  /* ------------------------------------------------------------
     Media session (OS media controls)
     ------------------------------------------------------------ */

  function updateMediaSessionMetadata(station) {
    if (!('mediaSession' in navigator) || typeof window.MediaMetadata !== 'function' || !station) return;
    try {
      const artwork = [];
      if (station.favicon && /^https:\/\//i.test(station.favicon)) {
        artwork.push({ src: station.favicon, sizes: '256x256', type: 'image/png' });
      }
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: station.name,
        artist: 'Dial — live radio',
        album: [countryLabel(station), formatQuality(station)].join(', '),
        artwork,
      });
    } catch {
      /* media session is optional */
    }
  }

  function updateMediaSessionState() {
    if (!('mediaSession' in navigator)) return;
    try {
      let playbackState = 'none';
      if (state.playback === 'playing' || state.playback === 'loading') playbackState = 'playing';
      else if (state.playback === 'paused') playbackState = 'paused';
      navigator.mediaSession.playbackState = playbackState;
    } catch {
      /* media session is optional */
    }
  }

  function setupMediaSession() {
    if (!('mediaSession' in navigator)) return;
    try {
      const ms = navigator.mediaSession;
      ms.setActionHandler('play', () => {
        if (!state.current) return;
        if (state.playback === 'paused') resumePlayback();
        else if (state.playback === 'error') restartPlayback();
      });
      ms.setActionHandler('pause', () => pausePlayback());
      ms.setActionHandler('stop', () => pausePlayback());
      ms.setActionHandler('previoustrack', () => stepStation(-1));
      ms.setActionHandler('nexttrack', () => stepStation(1));
    } catch {
      /* not every browser supports every action */
    }
  }

  /* ------------------------------------------------------------
     Player UI
     ------------------------------------------------------------ */

  function updatePlayerUI() {
    const { current, playback } = state;

    els.player.classList.toggle('is-empty', !current);
    els.player.classList.toggle('is-playing', playback === 'playing');
    els.player.classList.toggle('is-loading', playback === 'loading');
    els.player.classList.toggle('is-paused', playback === 'paused');
    els.player.classList.toggle('is-error', playback === 'error');

    if (!current) {
      els.playerArt.innerHTML = '<svg><use href="#i-headphones"></use></svg>';
      delete els.playerArt.dataset.stationId;
      els.playerTitle.textContent = 'Nothing playing';
      els.playerTitle.title = '';
      els.playerSub.textContent = 'Pick a station to start listening';
      els.playerSub.title = '';
      els.playerHomeBtn.hidden = true;
      els.playToggleBtn.disabled = true;
      els.playToggleBtn.classList.remove('is-playing', 'is-loading');
      els.playToggleBtn.setAttribute('aria-label', 'Play');
      els.playToggleBtn.title = 'Play';
      els.prevBtn.disabled = true;
      els.nextBtn.disabled = true;
      els.playerFavBtn.disabled = true;
      els.playerFavBtn.classList.remove('is-active');
      updateSleepUI();
      updateFeaturedUI();
      syncCardPlayback();
      updateDocumentTitle();
      return;
    }

    if (els.playerArt.dataset.stationId !== current.id) {
      els.playerArt.dataset.stationId = current.id;
      els.playerArt.innerHTML = coverHTML(current);
    }

    els.playerTitle.textContent = current.name;
    els.playerTitle.title = current.name;

    const meta = `${countryLabel(current)}, ${formatQuality(current)}`;
    let sub = meta;
    if (playback === 'loading') sub = `Tuning in — ${meta}`;
    else if (playback === 'playing') sub = `On air — ${meta}`;
    else if (playback === 'paused') sub = `Paused — ${meta}`;
    else if (playback === 'error') sub = state.playbackError || 'This station is unavailable right now.';
    els.playerSub.textContent = sub;
    els.playerSub.title = sub;

    const homepage = current.homepage;
    els.playerHomeBtn.hidden = !homepage || !/^https?:\/\//i.test(homepage);
    els.playerHomeBtn.title = els.playerHomeBtn.hidden ? '' : 'Open station website';

    const fav = isFavorite(current.id);
    const favLabel = favoriteLabel(fav);
    els.playerFavBtn.disabled = false;
    els.playerFavBtn.classList.toggle('is-active', fav);
    els.playerFavBtn.setAttribute('aria-label', favLabel);
    els.playerFavBtn.title = favLabel;

    const multiple = state.queue.length > 1;
    els.prevBtn.disabled = !multiple;
    els.nextBtn.disabled = !multiple;

    els.playToggleBtn.disabled = false;
    els.playToggleBtn.classList.toggle('is-playing', playback === 'playing');
    els.playToggleBtn.classList.toggle('is-loading', playback === 'loading');

    const actionLabel = playback === 'playing'
      ? 'Pause'
      : playback === 'loading'
        ? 'Cancel connecting'
        : playback === 'error'
          ? 'Try again'
          : 'Play';
    els.playToggleBtn.setAttribute('aria-label', actionLabel);
    els.playToggleBtn.title = actionLabel;

    updateSleepUI();
    updateFeaturedUI();
    syncCardPlayback();
    updateDocumentTitle();
  }

  /* ------------------------------------------------------------
     Volume
     ------------------------------------------------------------ */

  function applyVolume() {
    const volume = clamp(state.volume, 0, 1);
    els.audio.volume = state.muted ? 0 : volume;
    els.audio.muted = state.muted;

    const percent = Math.round(volume * 100);
    els.volumeSlider.value = String(percent);
    els.volumeSlider.style.setProperty('--vol', `${percent}%`);
    els.volumeSlider.setAttribute('aria-valuetext', `${percent} percent`);

    const silent = state.muted || volume === 0;
    els.volumeControl.classList.toggle('is-muted', silent);
    const label = silent ? 'Unmute' : 'Mute';
    els.muteBtn.setAttribute('aria-label', label);
    els.muteBtn.title = label;
  }

  function setVolumeFromSlider(value) {
    state.volume = clamp(Number(value) / 100, 0, 1);
    if (state.volume > 0 && state.muted) state.muted = false;
    writeStore(STORAGE.volume, state.volume);
    writeStore(STORAGE.muted, state.muted);
    applyVolume();
  }

  function toggleMute() {
    if (state.muted) {
      state.muted = false;
      if (state.volume === 0) state.volume = 0.5;
    } else if (state.volume === 0) {
      state.volume = 0.5;
      state.muted = false;
    } else {
      state.muted = true;
    }
    writeStore(STORAGE.volume, state.volume);
    writeStore(STORAGE.muted, state.muted);
    applyVolume();
  }

  /* ------------------------------------------------------------
     Sleep timer
     ------------------------------------------------------------ */

  function stopSleepTimers() {
    window.clearTimeout(state.sleep.timeoutId);
    window.clearInterval(state.sleep.intervalId);
  }

  function setSleepTimer(minutes) {
    stopSleepTimers();
    state.sleep = { minutes: 0, endsAt: 0, timeoutId: null, intervalId: null };

    if (minutes > 0) {
      const duration = minutes * 60000;
      state.sleep.minutes = minutes;
      state.sleep.endsAt = Date.now() + duration;
      state.sleep.timeoutId = window.setTimeout(() => {
        if (state.playback === 'playing' || state.playback === 'loading') pausePlayback();
        stopSleepTimers();
        state.sleep = { minutes: 0, endsAt: 0, timeoutId: null, intervalId: null };
        updateSleepUI();
        showToast('Sleep timer ended. Playback paused.', 'default', 'moon');
      }, duration);
      state.sleep.intervalId = window.setInterval(updateSleepUI, 1000);
    }

    updateSleepUI();
  }

  function cycleSleepTimer() {
    const options = [0, 15, 30, 60];
    const index = options.indexOf(state.sleep.minutes || 0);
    const next = options[(index + 1) % options.length];
    setSleepTimer(next);
    if (next === 0) showToast('Sleep timer off.', 'default', 'moon');
    else showToast(`Sleep timer set for ${next} minutes.`, 'default', 'moon');
  }

  function updateSleepUI() {
    const active = state.sleep.endsAt > 0;
    els.sleepBtn.classList.toggle('is-active', active);

    if (!active) {
      els.sleepLabel.textContent = 'Sleep';
      els.sleepBtn.title = 'Sleep timer: off';
      els.sleepBtn.setAttribute('aria-label', 'Start sleep timer');
      return;
    }

    const remaining = Math.max(0, state.sleep.endsAt - Date.now());
    const totalSeconds = Math.ceil(remaining / 1000);
    const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    els.sleepLabel.textContent = `${minutes}:${seconds}`;
    els.sleepBtn.title = `Sleep timer: ${state.sleep.minutes} minutes, click to change`;
    els.sleepBtn.setAttribute('aria-label', `Sleep timer active, ${minutes} minutes ${seconds} seconds left`);
  }

  /* ------------------------------------------------------------
     Events
     ------------------------------------------------------------ */

  let searchTimer = null;

  function bindEvents() {
    // Sidebar
    els.menuBtn.addEventListener('click', openSidebar);
    els.sidebarClose.addEventListener('click', () => closeSidebar({ returnFocus: true }));
    els.sidebarScrim.addEventListener('click', () => closeSidebar({ returnFocus: true }));

    els.brandBtn.addEventListener('click', () => {
      closeSidebar();
      if (state.view === 'discover') scrollToTop();
      else setView('discover');
    });

    els.sideLinks.forEach((button) => {
      button.addEventListener('click', () => {
        const view = button.dataset.view;
        closeSidebar();
        if (view === state.view) {
          scrollToTop();
          return;
        }
        setView(view);
      });
    });

    els.sideGenres.addEventListener('click', (event) => {
      const button = event.target.closest('[data-tag]');
      if (!button) return;
      selectGenre(button.dataset.tag, { scroll: true, toggle: true });
    });

    els.sideRouletteBtn.addEventListener('click', startRoulette);

    // Hero
    els.heroPlayBtn.addEventListener('click', handleFeaturedPlay);
    els.heroCardPlay.addEventListener('click', handleFeaturedPlay);
    els.heroFavBtn.addEventListener('click', () => {
      if (state.featured) toggleFavorite(state.featured);
    });
    els.heroRouletteBtn.addEventListener('click', startRoulette);

    // Search and filters
    els.searchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      applySearch(els.searchInput.value, { force: true });
    });

    els.searchInput.addEventListener('input', () => {
      syncSearchClear();
      window.clearTimeout(searchTimer);
      const value = els.searchInput.value;
      searchTimer = window.setTimeout(() => applySearch(value, { fromTyping: true }), 480);
    });

    els.searchClear.addEventListener('click', () => {
      window.clearTimeout(searchTimer);
      els.searchInput.value = '';
      syncSearchClear();
      applySearch('', { force: true });
      els.searchInput.focus({ preventScroll: true });
    });

    els.countrySelect.addEventListener('change', () => setCountry(els.countrySelect.value));

    els.genreChips.addEventListener('click', (event) => {
      const button = event.target.closest('.genre-chip');
      if (!button) return;
      selectGenre(button.dataset.tag || null, { toggle: true });
    });

    els.sortSelect.addEventListener('change', () => {
      const nextSort = els.sortSelect.value;
      if (!Object.prototype.hasOwnProperty.call(SORT_LABELS, nextSort) || nextSort === state.sort) return;
      state.sort = nextSort;
      loadStations();
    });

    els.loadMoreBtn.addEventListener('click', () => loadStations({ append: true }));

    els.emptyResetBtn.addEventListener('click', () => {
      if (typeof state.emptyAction === 'function') state.emptyAction();
    });

    // Cards (event delegation)
    els.grid.addEventListener('click', (event) => {
      const trigger = event.target.closest('[data-action]');
      if (!trigger) return;
      const card = trigger.closest('.station-card');
      if (!card) return;
      const station = findStationById(card.dataset.id);
      if (!station) return;

      if (trigger.dataset.action === 'play') {
        if (state.current && state.current.id === station.id) togglePlayback();
        else playStation(station);
      } else if (trigger.dataset.action === 'fav') {
        toggleFavorite(station);
      }
    });

    // Player
    els.playToggleBtn.addEventListener('click', togglePlayback);
    els.prevBtn.addEventListener('click', () => stepStation(-1));
    els.nextBtn.addEventListener('click', () => stepStation(1));
    els.playerFavBtn.addEventListener('click', () => {
      if (state.current) toggleFavorite(state.current);
    });
    els.playerHomeBtn.addEventListener('click', () => {
      const homepage = state.current && state.current.homepage;
      if (homepage && /^https?:\/\//i.test(homepage)) {
        window.open(homepage, '_blank', 'noopener,noreferrer');
      }
    });
    els.sleepBtn.addEventListener('click', cycleSleepTimer);
    els.muteBtn.addEventListener('click', toggleMute);
    els.volumeSlider.addEventListener('input', () => setVolumeFromSlider(els.volumeSlider.value));

    // Audio element
    els.audio.addEventListener('playing', onAudioPlaying);
    els.audio.addEventListener('pause', onAudioPause);
    els.audio.addEventListener('error', onAudioError);
    els.audio.addEventListener('waiting', onAudioStall);
    els.audio.addEventListener('ended', onAudioStall);

    // Keyboard
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && document.body.classList.contains('sidebar-open')) {
        closeSidebar({ returnFocus: true });
        return;
      }

      const target = event.target;
      const typing = target instanceof HTMLElement && (target.matches('input, textarea, select') || target.isContentEditable);
      if (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey && !event.altKey && state.view === 'discover') {
        event.preventDefault();
        closeSidebar();
        els.searchInput.focus({ preventScroll: true });
      }
    });

    // Close the drawer when the layout switches to desktop
    const desktopQuery = window.matchMedia('(min-width: 1081px)');
    const handleDesktopChange = (event) => {
      if (event.matches) closeSidebar();
    };
    if (typeof desktopQuery.addEventListener === 'function') desktopQuery.addEventListener('change', handleDesktopChange);
    else if (typeof desktopQuery.addListener === 'function') desktopQuery.addListener(handleDesktopChange);
  }

  /* ------------------------------------------------------------
     Boot
     ------------------------------------------------------------ */

  function init() {
    state.view = 'discover';
    updateTodayLabel();
    updateSortUI();
    updateFavCount();
    applyVolume();
    setupMediaSession();
    updatePlayerUI();
    applyViewChrome('discover');
    bindEvents();

    setView('discover', { scroll: false });
    loadCountries();
    loadFeatured();
    loadStats();
  }

  init();

  /* Install button. Chromium hands us a prompt; elsewhere we explain the manual steps. */
  const installBtn = $('#installBtn');
  let installPrompt = null;
  installBtn.hidden = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    installBtn.hidden = false;
  });
  window.addEventListener('appinstalled', () => { installBtn.hidden = true; });

  installBtn.addEventListener('click', async () => {
    if (installPrompt) {
      const prompt = installPrompt;
      installPrompt = null;
      prompt.prompt();
      return;
    }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    closeSidebar();
    showToast(ios
      ? 'In Safari, tap Share, then “Add to Home Screen”.'
      : 'Open your browser menu and choose “Install” or “Add to Home screen”.');
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* the app still works without it */ });
  }
})();
