/* ============================================================================
   Capstan theme script — Studio, Now Playing, dock, queue, lyrics, gestures
   v5.0.0 · 2026-12-10 · runs inside LastWave's plugin host
   ========================================================================== */
function capstanTheme(LastWave, pluginId) {
  'use strict';

  const doc = document;
  const store = LastWave.storage(pluginId);
  const NS = 'capstan';
  const STUDIO_ROUTE = '/app/studio';

  const state = {
    side: store.get('side', 'A') === 'B' ? 'B' : 'A',
    chamber: store.get('chamber', 'celadon') === 'nocturne' ? 'nocturne' : 'celadon',
    filter: store.get('filter', 'all') === 'liked' ? 'liked' : 'all',
    preview: null,
    lyrics: { trackId: null, status: 'idle', synced: false, lines: [], idx: -1 },
    lastPosition: 0,
    draggingSeek: false,
    dragRatio: 0,
    scratch: null,
    volumeDrag: null,
  };

  const studios = new Set();
  let studioSeq = 0;
  const cleanups = [];
  let rafId = 0;
  let lastTick = 0;
  let lastIndicatorTick = 0;
  let barObserver = null;
  let settingsObserver = null;
  let disposed = false;

  const $ = (sel, root = doc) => root.querySelector(sel);
  const $$ = (sel, root = doc) => Array.from(root.querySelectorAll(sel));

  function el(tag, cls, html) {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (html != null) node.innerHTML = html;
    return node;
  }

  function clamp(n, lo, hi) {
    return Math.max(lo, Math.min(hi, n));
  }

  function fmt(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    return `${m}:${String(s % 60).padStart(2, '0')}`;
  }

  function niceError(err) {

    console.warn('[capstan]', err);
  }

  function safe(fn, fallback) {
    try {
      return fn();
    } catch (err) {
      niceError(err);
      return fallback;
    }
  }

  function trackId(track) {
    return track ? String(track.id || track.videoId || '') : '';
  }

  function trackAccent(track) {
    const raw = track && track.accentColor;
    return raw && /^#[0-9a-f]{3,8}$/i.test(raw) ? raw : '#f97316';
  }

  function inkOn(hex) {
    const match = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(String(hex || ''));
    if (!match) return '#ffffff';
    let raw = match[1];
    if (raw.length === 3) raw = raw.split('').map((c) => c + c).join('');
    const channel = (i) => {
      const v = parseInt(raw.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    const lum = 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
    return lum > 0.55 ? '#0b1316' : '#ffffff';
  }

  function queue() {
    return safe(() => LastWave.player.getQueue(), []) || [];
  }

  function currentTrack() {
    return safe(() => LastWave.player.getCurrentTrack(), null);
  }

  function currentIndex() {
    const t = currentTrack();
    if (!t) return -1;
    return queue().findIndex((q) => trackId(q) === trackId(t));
  }

  function isPlaying() {
    return Boolean(safe(() => LastWave.player.isPlaying(), false));
  }

  function duration() {
    return Math.max(0, safe(() => LastWave.player.getDuration(), 0) || 0);
  }

  function position() {
    return Math.max(0, safe(() => LastWave.player.getPosition(), 0) || 0);
  }

  function isLiked(track) {
    if (!track) return false;
    return Boolean(safe(() => LastWave.library.isLiked(trackId(track)), false));
  }

  function icons() {
    return {
      disc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none"/><path d="M12 3.8a8.2 8.2 0 0 1 8.2 8.2" stroke-linecap="round"/></svg>',
      vinyl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><path d="M12 3.6v3.2M12 17.2v3.2M3.6 12h3.2M17.2 12h3.2"/></svg>',
      heart: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20.1 4.6 13a4.8 4.8 0 0 1 6.8-6.8l.6.6.6-.6A4.8 4.8 0 0 1 19.4 13Z"/></svg>',
      mini: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="4.6" width="18" height="14.8" rx="2.6"/><rect x="12.4" y="12.4" width="7.2" height="5.6" rx="1.2" fill="currentColor" stroke="none"/></svg>',
      play: '<svg class="cst-ico-play" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5Z"/></svg>',
      pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="5" width="3.4" height="14" rx="1"/><rect x="13.6" y="5" width="3.4" height="14" rx="1"/></svg>',
      prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2.2v14H6zM19 6.2v11.6L9.2 12Z"/></svg>',
      next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.8 5H18v14h-2.2zM5 6.2v11.6L14.8 12Z"/></svg>',
      shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3.5 20 7l-4 3.5M16 13.5 20 17l-4 3.5M4 7h4.2c4.4 0 5.2 10 9.3 10H20M4 17h4.2c1.6 0 2.7-1.3 3.7-2.8"/></svg>',
      repeat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2.8 20 6l-3 3.2M20 6H7.5A3.5 3.5 0 0 0 4 9.5M7 21.2 4 18l3-3.2M4 18h12.5A3.5 3.5 0 0 0 20 14.5"/></svg>',
      queue: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 6h11M4 12h11M4 18h7M18 14v6M15 17h6"/></svg>',
      eq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M5 20V9M12 20V4M19 20v-7"/><circle cx="5" cy="6.5" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="16" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="10" r="1.6" fill="currentColor" stroke="none"/></svg>',
      flip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5Z"/><path d="M4 8.5 12 13l8-4.5M12 13v7"/></svg>',
      sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4 17 7M7 17l-1.6 1.6"/></svg>',
      plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
      lyrics: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h10M4 12h8M4 17h6"/><path d="M17 6v9.2"/><circle cx="15.2" cy="17.4" r="2.4"/></svg>',
      crate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M3 8.5 5 4h14l2 4.5V20H3Z"/><path d="M3 8.5h18M9 8.5V20M15 8.5V20"/></svg>',
      arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    };
  }

  const I = icons();

  function syncTitleBar() {
    const bar = $('[data-lw="title-bar"] .title-bar');
    if (!bar) return;
    if (!bar.querySelector('[data-cst-brand]')) {
      const brand = el('div', 'cst-brand');
      brand.setAttribute('data-cst-brand', '');
      brand.innerHTML = `<button class="cst-brand-btn" type="button" title="Capstan · Studio" aria-label="Open the Capstan studio">${I.disc}</button><span class="cst-brand-word" aria-hidden="true">Capstan</span>`;
      brand.querySelector('button').addEventListener('click', () => LastWave.nav.navigate(STUDIO_ROUTE));
      bar.insertBefore(brand, bar.firstElementChild);
    }
    if (!bar.querySelector('[data-cst-telemetry]')) {
      const tele = el('div', 'cst-telemetry');
      tele.setAttribute('data-cst-telemetry', '');
      tele.innerHTML =
        '<span class="cst-telemetry-dot"></span>' +
        '<span class="cst-telemetry-rpm">0.0 RPM</span>' +
        '<span class="cst-telemetry-sep">/</span>' +
        '<span class="cst-telemetry-mode">DD</span>';
      const searchWrap = bar.children[2] || null;
      bar.insertBefore(tele, searchWrap);
    }
    updateTelemetry();
  }

  function updateTelemetry(playing = isPlaying()) {
    const tele = $('[data-cst-telemetry]');
    if (!tele) return;
    tele.setAttribute('data-live', String(playing));
    const rpm = $('.cst-telemetry-rpm', tele);
    if (rpm) rpm.textContent = playing ? '33.3 RPM' : '0.0 RPM';
    const t = currentTrack();
    tele.title = t
      ? [t.codec || '', t.bitDepth ? `${t.bitDepth}-bit` : '', t.sampleRateHz ? `${Math.round(t.sampleRateHz / 1000)} kHz` : '']
          .filter(Boolean)
          .join(' · ')
      : 'Direct drive';
  }

  function buildPlatter(uid) {
    return `
      <div class="cst-platter" data-platter>
        <div class="cst-glow"></div>
        <svg class="cst-progress" viewBox="0 0 100 100" aria-hidden="true">
          <circle class="cst-progress-track" cx="50" cy="50" r="48.6"/>
          <circle class="cst-progress-arc" data-progress-arc cx="50" cy="50" r="48.6"/>
          <g class="cst-progress-head" data-progress-head><circle cx="98.6" cy="50" r="1.15"/></g>
        </svg>
        <div class="cst-plinth"></div>
        <div class="cst-vinyl" data-vinyl role="button" tabindex="0" aria-label="Play or pause" title="Drag to scratch · click to play">
          <div class="cst-grooves"></div>
          <div class="cst-sheen"></div>
          <div class="cst-label">
            <img alt="" data-label-img>
            <span class="cst-label-fallback" data-label-fallback>${I.vinyl}</span>
            <svg class="cst-label-type" viewBox="0 0 100 100" aria-hidden="true">
              <defs><path id="cst-label-arc-${uid}" d="M18 50a32 32 0 0 1 64 0"/></defs>
              <text><textPath href="#cst-label-arc-${uid}" startOffset="50%" text-anchor="middle" data-label-type>CAPSTAN · SIDE ${state.side} · 33⅓</textPath></text>
            </svg>
          </div>
          <div class="cst-spindle"></div>
        </div>
        <svg class="cst-tonearm" viewBox="0 0 430 430" aria-hidden="true">
          <defs>
            <linearGradient id="cst-arm-${uid}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#f4f8f6"/>
              <stop offset="0.45" stop-color="#bcc8c6"/>
              <stop offset="1" stop-color="#7b8a8a"/>
            </linearGradient>
            <radialGradient id="cst-base-${uid}" cx="35%" cy="28%" r="80%">
              <stop offset="0" stop-color="#425a61"/>
              <stop offset="0.62" stop-color="#1b2a2f"/>
              <stop offset="1" stop-color="#0a1215"/>
            </radialGradient>
          </defs>
          <circle cx="386" cy="42" r="31" fill="none" stroke="rgba(20,184,166,.20)" stroke-width="1"/>
          <circle cx="386" cy="42" r="24" fill="url(#cst-base-${uid})" stroke="#3c525a" stroke-width="1.2"/>
          <rect x="372" y="2" width="28" height="10" rx="4" fill="#22343a" stroke="#3c525a" stroke-width="1"/>
          <circle cx="386" cy="42" r="11" fill="#cbd5d3" stroke="#879795" stroke-width="1"/>
          <circle cx="386" cy="42" r="4.4" fill="#101b1f"/>
          <path d="M386 42 322 74 190 112 108 140" fill="none" stroke="url(#cst-arm-${uid})" stroke-width="7.5" stroke-linecap="round"/>
          <path d="M386 42 322 74 190 112 108 140" fill="none" stroke="rgba(0,0,0,.30)" stroke-width="2.2" stroke-linecap="round" transform="translate(2 3.5)"/>
          <g transform="rotate(-22 100 146)">
            <rect x="78" y="132" width="44" height="22" rx="4.5" fill="#1d2b30" stroke="#55686d" stroke-width="1.2"/>
            <rect x="84" y="154" width="28" height="12" rx="2" fill="#d9b18a"/>
            <circle cx="98" cy="160" r="1.6" fill="#5c3a24"/>
            <path d="M92 166v5" stroke="#e6c9a8" stroke-width="1.4" stroke-linecap="round"/>
          </g>
          <circle cx="190" cy="112" r="3.2" fill="#14b8a6" opacity=".85"/>
          <circle cx="190" cy="112" r="7.5" fill="none" stroke="rgba(20,184,166,.35)" stroke-width="1"/>
        </svg>
      </div>`;
  }

  function buildStudio(mode) {
    const uid = `s${++studioSeq}`;
    const root = el('div', 'cst-studio');
    root.setAttribute('data-cst-studio', '');
    root.setAttribute('data-mode', mode);
    root.setAttribute('data-side', state.side);
    root.setAttribute('data-playing', 'false');
    root.setAttribute('data-empty', 'false');
    root.setAttribute('data-chamber', state.chamber);

    const head =
      mode === 'np'
        ? `<div class="cst-np-head">
             <div class="cst-np-art"><img alt="" data-np-art></div>
             <div class="cst-np-copy">
               <div class="cst-np-overline" data-np-overline>Now pressing · Side ${state.side}</div>
               <h2 class="cst-np-title" data-np-title>Nothing on the platter</h2>
               <p class="cst-np-sub" data-np-sub>Capstan is idling</p>
             </div>
           </div>`
        : `<div class="cst-tabs">
             <div class="cst-tabgroup" role="tablist" aria-label="Queue filter">
               <button type="button" class="cst-tab" data-tab="all" data-on="true" role="tab" aria-selected="true">All Songs <span class="cst-count"></span></button>
               <button type="button" class="cst-tab" data-tab="liked" role="tab" aria-selected="false">Top Picks <span class="cst-count"></span></button>
             </div>
             <button type="button" class="cst-tab" data-act="random">Random Spin</button>
           </div>
           <div class="cst-vault">
             <div class="cst-vault-badge">${I.vinyl}</div>
             <div class="cst-vault-copy">
               <h1 class="cst-vault-title">The Listening Vault</h1>
               <p class="cst-vault-sub">Direct drive · 33⅓ RPM · Side ${state.side}</p>
             </div>
             <span class="cst-chip" data-vault-chip>Queue 00</span>
           </div>`;

    const mobileBar = `
      <div class="cst-mobile">
        <div class="cst-mobile-sleeve">
          <img alt="" data-mobile-art>
          <span class="cst-mobile-sleeve-ring"></span>
        </div>
        <div class="cst-mobile-copy">
          <div class="cst-mobile-kicker"><span class="cst-dot"></span><span data-mobile-kicker>Now spinning</span><span data-mobile-index></span></div>
          <h2 class="cst-mobile-title" data-mobile-title>Nothing on the platter</h2>
          <p class="cst-mobile-sub" data-mobile-sub>Capstan is idling</p>
          <div class="cst-mobile-line"><i data-mobile-progress></i></div>
          <div class="cst-mobile-times"><span data-mobile-cur>0:00</span><span data-mobile-dur>0:00</span></div>
        </div>
        <button type="button" class="cst-mobile-play" data-act="needle" aria-label="Play or pause">${I.play}</button>
        <button type="button" class="cst-mobile-find" data-act="find">Find music</button>
      </div>
      <div class="cst-mobile-actions">
        <button type="button" class="cst-mobile-btn" data-act="like" data-like data-liked="false" aria-label="Like track">${I.heart}<span data-mobile-like>Like</span></button>
        <button type="button" class="cst-mobile-btn" data-act="side" title="Flip side" aria-label="Flip side">${I.flip}<span>Side ${state.side}</span></button>
        <button type="button" class="cst-mobile-btn" data-act="queue" title="Queue" aria-label="Open queue">${I.queue}<span>Queue</span></button>
      </div>`;

    root.innerHTML = `
      <section class="cst-deck" aria-label="${mode === 'np' ? 'Now playing lyrics' : 'Listening vault'}">
        <div class="cst-deck-top">${mobileBar}${head}</div>
        <div class="cst-lyrics">
          <div class="cst-lyrics-head">
            <span class="cst-dot"></span>
            <b>Synced lyrics</b>
            <span class="cst-lyrics-track" data-lyrics-track></span>
            <div class="cst-lyrics-tools">
              <button type="button" class="cst-mini-btn" data-act="side">${I.flip}<span>Side ${state.side}</span></button>
              <button type="button" class="cst-mini-btn" data-act="${mode === 'np' ? 'queue' : 'np'}">${mode === 'np' ? I.queue : I.lyrics}<span>${mode === 'np' ? 'Queue' : 'Now Playing'}</span></button>
            </div>
          </div>
          <div class="cst-lyrics-body" data-lyrics-body></div>
        </div>
        <div class="cst-side-mark" data-side-mark>${state.side} side</div>
        <div class="cst-mobile-queue" data-mobile-queue aria-label="Queue"></div>
      </section>

      <section class="cst-chamber" aria-label="Song vortex">
        <div class="cst-grain"></div>
        <div class="cst-vortex" data-vortex tabindex="0" aria-label="Queue vortex">
          <div class="cst-core"></div>
          <div class="cst-vortex-stage" data-vortex-stage></div>
          <div class="cst-chamber-tools">
            <button type="button" class="cst-polarity" data-act="polarity" title="Chamber polarity (Alt+S)" aria-label="Toggle chamber polarity">${I.sun}</button>
          </div>
          <div class="cst-crate-empty">
            ${I.crate}
            <h3>The crate is empty</h3>
            <p>Load a record from your library, a folder, or YouTube Music and the spiral will fill itself.</p>
            <div class="cst-crate-actions">
              <button type="button" class="cst-btn-copper" data-act="find">${I.plus}<span>Find music</span></button>
              <button type="button" class="cst-btn-light" data-act="library">Open library</button>
            </div>
          </div>
          <div class="cst-filter-empty">
            <span class="cst-filter-empty-mark">${I.heart}</span>
            <h3>No top picks yet</h3>
            <p>Tap the heart on a record and it will be filed here for quick lifting.</p>
            <button type="button" class="cst-btn-dark" data-act="filter-all">Show all songs</button>
          </div>
        </div>
        <div class="cst-editorial">
          <div class="cst-editorial-copy">
            <div class="cst-eyebrow"><span class="cst-dot"></span><span data-kicker>On the platter</span><span data-index></span></div>
            <div class="cst-title-row">
              <h2 class="cst-track-title" data-title>Nothing on the platter</h2>
              <button type="button" class="cst-like" data-like data-act="like" data-liked="false" title="Like" aria-label="Like track">${I.heart}</button>
            </div>
            <p class="cst-track-meta" data-meta>Capstan is idling</p>
            <p class="cst-liner" data-liner></p>
            <div class="cst-actions cst-actions-live">
              <button type="button" class="cst-btn-dark" data-act="needle">${I.play}<span>Drop needle</span></button>
              <button type="button" class="cst-btn-light" data-act="next-cover"><span>Next song cover</span>${I.arrow}</button>
            </div>
            <div class="cst-actions cst-actions-empty">
              <button type="button" class="cst-btn-copper" data-act="find">${I.plus}<span>Find music</span></button>
              <button type="button" class="cst-btn-light" data-act="library">Open library</button>
            </div>
          </div>
          <div class="cst-ruler-wrap">
            <span class="cst-ruler-label">Song index</span>
            <div class="cst-ruler" data-ruler role="slider" aria-label="Song index" tabindex="0"></div>
          </div>
        </div>
      </section>

      <svg class="cst-seam" viewBox="0 0 30 100" preserveAspectRatio="none" aria-hidden="true"><line x1="30" y1="0" x2="0" y2="100"/></svg>

      <div class="cst-platter-dock">${buildPlatter(uid)}</div>`;

    const api = {
      root,
      mode,
      updateAll: () => updateStudio(api),
      syncProgress: (pos, dur) => syncStudioProgress(api, pos, dur),
      destroy: () => destroyStudio(api),
    };

    wireStudio(api);
    studios.add(api);
    renderLyrics();
    updateStudio(api);
    return api;
  }

  function wireStudio(studio) {
    const root = studio.root;

    root.addEventListener('click', (event) => {
      const act = event.target.closest('[data-act]');
      if (act && root.contains(act)) {
        const action = act.getAttribute('data-act');
        if (action === 'polarity') toggleChamber();
        else if (action === 'side') flipSide();
        else if (action === 'np') LastWave.nav.navigate('/now-playing');
        else if (action === 'queue') LastWave.window.toggleRightPanel('queue');
        else if (action === 'random') randomSpin();
        else if (action === 'filter-all') {
          state.filter = 'all';
          state.preview = null;
          store.set('filter', 'all');
          studios.forEach((entry) => entry.updateAll());
        }
        else if (action === 'find') LastWave.nav.navigate('/search');
        else if (action === 'library') LastWave.nav.navigate('/library');
        else if (action === 'needle') dropNeedle(studio);
        else if (action === 'next-cover') stepPreview(studio, 1);
        else if (action === 'like') toggleLike(studio);
        event.preventDefault();
        return;
      }

      const mobileIndex = event.target.closest('[data-mobile-index]');
      if (mobileIndex) {
        const index = Number(mobileIndex.getAttribute('data-mobile-index'));
        if (Number.isFinite(index) && index >= 0) {
          state.preview = index;
          LastWave.player.playAt(index);
          studio.updateAll();
        }
        event.preventDefault();
        return;
      }

      const tab = event.target.closest('[data-tab]');
      if (tab) {
        state.filter = tab.getAttribute('data-tab');
        const list = filteredQueue();
        state.preview = list.some((entry) => entry.index === currentIndex())
          ? null
          : list.length
            ? list[0].index
            : null;
        store.set('filter', state.filter);
        studio.updateAll();
        event.preventDefault();
        return;
      }

      const lyric = event.target.closest('.cst-lyric');
      if (lyric && root.contains(lyric)) {
        const ms = Number(lyric.getAttribute('data-ms')) || 0;
        LastWave.player.seek(ms / 1000);
        if (!isPlaying()) LastWave.player.play();
        event.preventDefault();
        return;
      }

      const card = event.target.closest('.cst-card');
      if (card && root.contains(card)) {
        const index = Number(card.getAttribute('data-queue-index'));
        if (Number.isFinite(index) && index >= 0) {
          state.preview = index;
          LastWave.player.playAt(index);
          studio.updateAll();
        }
        event.preventDefault();
        return;
      }

      const tick = event.target.closest('.cst-tick');
      if (tick) {
        const index = Number(tick.getAttribute('data-queue-index'));
        if (Number.isFinite(index) && index >= 0) {
          state.preview = index;
          LastWave.player.playAt(index);
          studio.updateAll();
        }
        event.preventDefault();
      }
    });


    const vinyl = $('[data-vinyl]', root);
    if (vinyl) {
      let drag = null;
      vinyl.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        const t = currentTrack();
        drag = {
          x: event.clientX,
          startPos: position(),
          moved: false,
          pointerId: event.pointerId,
          width: Math.max(120, vinyl.getBoundingClientRect().width),
        };
        if (t) {
          vinyl.setPointerCapture?.(event.pointerId);
          root.setAttribute('data-scratch', 'true');
        }
      });
      vinyl.addEventListener('pointermove', (event) => {
        if (!drag) return;
        const dx = event.clientX - drag.x;
        if (Math.abs(dx) > 3) drag.moved = true;
        if (!currentTrack()) return;
        const offset = (dx / drag.width) * 45;
        const next = clamp(drag.startPos + offset, 0, duration());
        state.lastPosition = next;
        vinyl.style.transform = `rotate(${(dx / drag.width) * 420}deg)`;
        LastWave.player.seek(next);
        syncProgressVisual();
      });
      const end = (event) => {
        if (!drag) return;
        const moved = drag.moved;
        try {
          vinyl.releasePointerCapture?.(drag.pointerId);
        } catch (_) {}
        drag = null;
        vinyl.style.transform = '';
        root.setAttribute('data-scratch', 'false');
        if (!moved && event.type === 'pointerup') {
          if (currentTrack()) {
            if (isPlaying()) LastWave.player.pause();
            else LastWave.player.play();
          } else {
            LastWave.nav.navigate('/search');
          }
        }
      };
      vinyl.addEventListener('pointerup', end);
      vinyl.addEventListener('pointercancel', end);
      vinyl.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        if (!currentTrack()) {
          LastWave.nav.navigate('/search');
          return;
        }
        if (isPlaying()) LastWave.player.pause();
        else LastWave.player.play();
      });
    }

    const vortex = $('[data-vortex]', root);
    if (vortex) {
      let wheelLock = 0;
      vortex.addEventListener(
        'wheel',
        (event) => {
          if (root.getAttribute('data-empty') === 'true') return;
          event.preventDefault();
          const now = Date.now();
          if (now - wheelLock < 90) return;
          wheelLock = now;
          stepPreview(studio, event.deltaY > 0 ? 1 : -1);
        },
        { passive: false }
      );

      let drag = null;
      vortex.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 || event.target.closest('[data-act]')) return;
        drag = { y: event.clientY, moved: false };
      });
      vortex.addEventListener('pointermove', (event) => {
        if (!drag) return;
        const dy = event.clientY - drag.y;
        if (Math.abs(dy) < 8) return;
        drag.moved = true;
        const step = Math.trunc(dy / 56);
        if (step !== 0) {
          const list = filteredQueue();
          if (!list.length) return;
          const active = state.preview == null ? currentIndex() : state.preview;
          const pos = viewPos(active);
          const next = list[clamp(pos + step, 0, list.length - 1)];
          if (next) {
            state.preview = next.index;
            studio.updateAll();
          }
          drag.y += step * 56;
        }
      });
      const cancel = () => {
        drag = null;
      };
      vortex.addEventListener('pointerup', cancel);
      vortex.addEventListener('pointercancel', cancel);
      vortex.addEventListener('pointerleave', cancel);

      vortex.addEventListener('keydown', (event) => {
        if (root.getAttribute('data-empty') === 'true') return;
        const focusedCard = event.target.closest('.cst-card');
        if (focusedCard && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          const index = Number(focusedCard.getAttribute('data-queue-index'));
          if (Number.isFinite(index) && index >= 0) {
            state.preview = index;
            LastWave.player.playAt(index);
            studio.updateAll();
          }
          return;
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
          event.preventDefault();
          stepPreview(studio, 1);
        } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
          event.preventDefault();
          stepPreview(studio, -1);
        } else if (event.key === 'Enter') {
          event.preventDefault();
          dropNeedle(studio);
        }
      });
    }

    const ruler = $('[data-ruler]', root);
    if (ruler) {
      ruler.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          stepPreview(studio, 1);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          stepPreview(studio, -1);
        } else if (event.key === 'Enter') {
          event.preventDefault();
          dropNeedle(studio);
        }
      });
    }

    const tablist = $('.cst-tabgroup', root);
    if (tablist) {
      tablist.addEventListener('keydown', (event) => {
        if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
        const tabs = $$('[role="tab"]', tablist);
        if (!tabs.length) return;
        event.preventDefault();
        const now = tabs.indexOf(document.activeElement);
        let next = now < 0 ? 0 : now;
        if (event.key === 'ArrowRight') next = (next + 1) % tabs.length;
        if (event.key === 'ArrowLeft') next = (next - 1 + tabs.length) % tabs.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = tabs.length - 1;
        tabs[next].focus();
        tabs[next].click();
      });
    }
  }

  function destroyStudio(studio) {
    studios.delete(studio);
    studio.root.remove();
  }

  function filteredQueue() {
    const q = queue();
    if (state.filter !== 'liked') return q.map((track, index) => ({ track, index }));
    return q
      .map((track, index) => ({ track, index }))
      .filter(({ track }) => isLiked(track));
  }

  function setPreviewIndex(raw) {
    const q = queue();
    if (!q.length) {
      state.preview = null;
      return;
    }
    state.preview = clamp(Math.round(raw), 0, q.length - 1);
  }

  function viewPos(activeAbs) {
    const list = filteredQueue();
    if (!list.length) return -1;
    const pos = list.findIndex((entry) => entry.index === activeAbs);
    return pos < 0 ? 0 : pos;
  }

  function stepPreview(studio, delta) {
    const list = filteredQueue();
    if (!list.length) return;
    const active = state.preview == null ? currentIndex() : state.preview;
    const pos = viewPos(active);
    const next = list[clamp(pos + delta, 0, list.length - 1)];
    if (!next) return;
    state.preview = next.index;
    studio.updateAll();
  }

  function dropNeedle(studio) {
    const q = queue();
    if (!q.length) {
      LastWave.nav.navigate('/search');
      return;
    }
    const index = state.preview == null ? currentIndex() : state.preview;
    if (index < 0) return;
    if (index === currentIndex()) {
      if (isPlaying()) LastWave.player.pause();
      else LastWave.player.play();
    } else {
      LastWave.player.playAt(index);
    }
    studio.updateAll();
  }

  function randomSpin() {
    const q = queue();
    if (!q.length) {
      LastWave.nav.navigate('/search');
      return;
    }
    state.filter = 'all';
    store.set('filter', 'all');
    let index = Math.floor(Math.random() * q.length);
    if (q.length > 1 && index === currentIndex()) index = (index + 1) % q.length;
    state.preview = index;
    LastWave.player.playAt(index);
    studios.forEach((s) => s.updateAll());
  }

  function applySide() {
    const label = `Side ${state.side}`;
    doc.documentElement.setAttribute('data-cst-side', state.side);
    studios.forEach((s) => {
      s.root.setAttribute('data-side', state.side);
      $$('[data-side-mark]', s.root).forEach((mark) => {
        mark.textContent = `${state.side} side`;
      });
      $$('[data-act="side"] span', s.root).forEach((node) => {
        node.textContent = label;
      });
      $$('[data-label-type]', s.root).forEach((node) => {
        node.textContent = `CAPSTAN · SIDE ${state.side} · 33⅓`;
      });
      const overline = $('[data-np-overline]', s.root);
      if (overline) overline.textContent = `Now pressing · ${label}`;
    });
    $$('[data-lw="player-bar"] .cst-dock-flip span').forEach((node) => {
      node.textContent = label;
    });
    updateStudioAll();
  }

  function flipSide() {
    state.side = state.side === 'A' ? 'B' : 'A';
    store.set('side', state.side);
    applySide();
    safe(() =>
      LastWave.ui.showToast(
        `Side ${state.side}`,
        state.side === 'A' ? 'First half of the pressing' : 'Flipped to the other half',
        'info'
      )
    );
  }

  function toggleChamber() {
    state.chamber = state.chamber === 'celadon' ? 'nocturne' : 'celadon';
    store.set('chamber', state.chamber);
    doc.documentElement.setAttribute('data-cst-chamber', state.chamber);
    studios.forEach((s) => s.root.setAttribute('data-chamber', state.chamber));
  }

  function applyLikeState(root) {
    if (!root) return false;
    const shown = displayTrack();
    const liked = shown ? isLiked(shown) : false;
    $$('[data-like]', root).forEach((btn) => {
      btn.setAttribute('data-liked', String(liked));
      btn.setAttribute('aria-pressed', String(liked));
      btn.setAttribute('title', liked ? 'Remove from Top Picks' : 'Like track');
      btn.setAttribute('aria-label', liked ? 'Remove from Top Picks' : 'Like track');
    });
    const label = $('[data-mobile-like]', root);
    if (label) label.textContent = liked ? 'Liked' : 'Like';
    return liked;
  }

  function paintDockLike(root) {
    const like = $('[data-act="like"]', root);
    if (!like) return;
    const liked = isLiked(currentTrack());
    like.setAttribute('data-on', String(liked));
    like.setAttribute('aria-pressed', String(liked));
    like.setAttribute('aria-label', liked ? 'Remove from Top Picks' : 'Like track');
  }

  function syncLikeStates() {
    studios.forEach((studio) => applyLikeState(studio.root));
    const dock = $('[data-lw="player-bar"] .cst-dock');
    if (dock) paintDockLike(dock);
  }

  function toggleLike(studio) {
    const track = displayTrack();
    if (!track) return;
    safe(() => LastWave.library.toggleLike(track));
    applyLikeState(studio.root);
    setTimeout(() => {
      studios.forEach((s) => applyLikeState(s.root));
      const dock = $('[data-lw="player-bar"] .cst-dock');
      if (dock) paintDockLike(dock);
    }, 180);
  }

  function displayTrack() {
    const q = queue();
    if (!q.length) return null;
    const index = state.preview == null ? currentIndex() : state.preview;
    if (index >= 0 && index < q.length) return q[index];
    return currentTrack() || q[0];
  }

  function updateStudio(studio) {
    if (disposed) return;
    const root = studio.root;
    const q = queue();
    /* A cleared queue must not leave the previous record painted on the deck. */
    const wasEmpty = root.getAttribute('data-empty') === 'true';
    const track = q.length ? currentTrack() : null;
    if (!q.length && !wasEmpty) updateDockAll();
    if (!q.length && (state.lyrics.trackId || state.lyrics.status !== 'idle')) {
      state.lyrics = { trackId: null, status: 'idle', synced: false, lines: [], idx: -1 };
      renderLyrics();
    }
    const view = filteredQueue();
    if (state.filter !== 'all' && !view.some((entry) => entry.index === currentIndex())) {
      if (state.preview == null || !view.some((entry) => entry.index === state.preview)) {
        state.preview = view.length ? view[0].index : null;
      }
    } else if (state.preview != null && !view.some((entry) => entry.index === state.preview)) {
      state.preview = view.length ? view[0].index : null;
    }
    const shown = displayTrack();
    const playing = isPlaying();
    const accent = trackAccent(track || shown);

    root.style.setProperty('--cst-accent', accent);
    root.style.setProperty('--cst-label-ink', inkOn(accent));
    root.setAttribute('data-playing', String(playing));
    root.setAttribute('data-empty', String(!q.length));
    root.setAttribute('data-view-empty', String(Boolean(q.length) && !view.length));
    root.setAttribute('data-side', state.side);
    root.setAttribute('data-chamber', state.chamber);

    $$('.cst-tab', root).forEach((tab) => {
      tab.setAttribute('data-on', String(tab.getAttribute('data-tab') === state.filter));
      tab.setAttribute('aria-selected', String(tab.getAttribute('data-tab') === state.filter));
    });
    const allCount = $('[data-tab="all"] .cst-count', root);
    if (allCount) allCount.textContent = `(${String(q.length).padStart(2, '0')})`;
    const likedCount = $('[data-tab="liked"] .cst-count', root);
    if (likedCount) likedCount.textContent = `(${String(q.filter(isLiked).length).padStart(2, '0')})`;
    const chip = $('[data-vault-chip]', root);
    if (chip) chip.textContent = `Queue ${String(q.length).padStart(2, '0')}`;
    const vaultSub = $('.cst-vault-sub', root);
    if (vaultSub) {
      vaultSub.textContent = track
        ? `${track.artist} · ${track.album || 'Single'} · Side ${state.side}`
        : 'Direct drive · awaiting a record';
    }

    if (studio.mode === 'np') {
      const img = $('[data-np-art]', root);
      if (img) {
        if (track && track.artworkUrl) {
          img.src = track.artworkUrl;
          img.style.display = '';
        } else {
          img.removeAttribute('src');
          img.style.display = 'none';
        }
      }
      const title = $('[data-np-title]', root);
      if (title) title.textContent = track ? track.title : 'Nothing on the platter';
      const sub = $('[data-np-sub]', root);
      if (sub) sub.textContent = track ? `${track.artist} · ${track.album || 'Single'}` : 'Capstan is idling';
      const over = $('[data-np-overline]', root);
      if (over) over.textContent = `Now pressing · Side ${state.side}`;
    }

    const labelImg = $('[data-label-img]', root);
    const fallback = $('[data-label-fallback]', root);
    const art = track && track.artworkUrl;
    if (labelImg && fallback) {
      if (art) {
        labelImg.src = art;
        labelImg.style.display = '';
        fallback.style.display = 'none';
      } else {
        labelImg.removeAttribute('src');
        labelImg.style.display = 'none';
        fallback.style.display = '';
      }
    }

    const lyricTrack = $('[data-lyrics-track]', root);
    if (lyricTrack) lyricTrack.textContent = track ? `· ${track.title}` : '';

    const kicker = $('[data-kicker]', root);
    const idxLabel = $('[data-index]', root);
    const titleEl = $('[data-title]', root);
    const metaEl = $('[data-meta]', root);
    const linerEl = $('[data-liner]', root);
    const qIndex = shown ? q.findIndex((x) => trackId(x) === trackId(shown)) : -1;

    if (shown) {
      const isCurrent = qIndex === currentIndex();
      if (kicker) kicker.textContent = isCurrent ? 'On the platter' : 'Crate preview';
      if (idxLabel) {
        idxLabel.textContent = `${String(qIndex + 1).padStart(2, '0')} / ${String(q.length).padStart(2, '0')}`;
      }
      if (titleEl) titleEl.textContent = shown.title;
      if (metaEl) {
        metaEl.textContent = [
          shown.artist,
          shown.album || 'Single',
          `Side ${state.side}`,
        ]
          .filter(Boolean)
          .join(' · ');
      }
      if (linerEl) {
        linerEl.textContent =
          shown.artist && shown.album
            ? `${shown.album} by ${shown.artist}. Pressed at 33⅓ — ${fmt(shown.durationSec)} of copper-warm signal.`
            : '';
      }
    } else {
      if (kicker) kicker.textContent = 'On the platter';
      if (idxLabel) idxLabel.textContent = '00 / 00';
      if (titleEl) titleEl.textContent = 'Nothing on the platter';
      if (metaEl) metaEl.textContent = 'Capstan is idling — load a record to begin';
      if (linerEl) linerEl.textContent = 'Your queue becomes the spiral; your queue also becomes the sleeve.';
    }

    const liveActions = root.querySelector('.cst-actions-live');
    if (liveActions) liveActions.style.display = shown ? 'flex' : 'none';
    paintNeedleButtons(root, track, shown, playing);
    const emptyActions = root.querySelector('.cst-actions-empty');
    if (emptyActions) emptyActions.style.display = shown ? 'none' : 'flex';

    const mobileArt = $('[data-mobile-art]', root);
    if (mobileArt) {
      const mobileShown = shown;
      if (mobileShown && mobileShown.artworkUrl) {
        mobileArt.src = mobileShown.artworkUrl;
        mobileArt.style.display = '';
      } else {
        mobileArt.removeAttribute('src');
        mobileArt.style.display = 'none';
      }
    }
    const mobileTitle = $('[data-mobile-title]', root);
    if (mobileTitle) mobileTitle.textContent = shown ? shown.title : 'Nothing on the platter';
    const mobileSub = $('[data-mobile-sub]', root);
    if (mobileSub) {
      mobileSub.textContent = shown
        ? [shown.artist, shown.album || 'Single', `Side ${state.side}`].filter(Boolean).join(' · ')
        : 'Capstan is idling';
    }
    const mobileKicker = $('[data-mobile-kicker]', root);
    if (mobileKicker) {
      mobileKicker.textContent = shown
        ? qIndex === currentIndex()
          ? 'Now spinning'
          : 'Crate preview'
        : 'No record loaded';
    }
    const mobileIndex = $('[data-mobile-index]', root);
    if (mobileIndex) {
      mobileIndex.textContent = shown
        ? `${String(qIndex + 1).padStart(2, '0')} / ${String(q.length).padStart(2, '0')}`
        : '';
    }

    applyLikeState(root);
    renderVortex(studio);
    renderRuler(studio);
    syncProgressVisual();
  }

  function updateStudioAll() {
    studios.forEach((s) => updateStudio(s));
  }

  function paintNeedleButtons(root, track, shown, playing) {
    const isCurrent = Boolean(track) && shown && trackId(shown) === trackId(track);
    $$('[data-act="needle"]', root).forEach((needleBtn) => {
      const label = needleBtn.querySelector('span');
      if (label) label.textContent = isCurrent && playing ? 'Lift needle' : 'Drop needle';
      const icon = isCurrent && playing ? I.pause : I.play;
      const first = needleBtn.firstElementChild;
      if (first && first.tagName.toLowerCase() === 'svg') first.outerHTML = icon;
      needleBtn.setAttribute('aria-label', isCurrent && playing ? 'Pause' : 'Play');
    });
  }

  function renderVortex(studio) {
    const root = studio.root;
    const stage = $('[data-vortex-stage]', root);
    if (!stage) return;
    const list = filteredQueue();
    if (!list.length) {
      stage.innerHTML = '';
      renderMobileQueue(studio);
      return;
    }

    const activeAbs = state.preview == null ? currentIndex() : state.preview;
    const activePos = viewPos(activeAbs);
    const max = Math.min(4, list.length - 1);
    const seen = new Set();
    const items = [];
    for (let offset = -max; offset <= max; offset += 1) {
      const pos = ((activePos + offset) % list.length + list.length) % list.length;
      if (seen.has(pos)) continue;
      seen.add(pos);
      items.push({ track: list[pos].track, index: list[pos].index, offset, active: offset === 0 });
    }

    /* Keep the fan inside the chamber at every width instead of relying on fixed px offsets. */
    const stageW = stage.clientWidth || root.clientWidth || 900;
    const stageH = stage.clientHeight || 600;
    const baseX = Math.min(152, stageW * 0.178);
    const stepX = Math.min(94, stageW * 0.106);
    const baseY = Math.min(50, stageH * 0.065);
    const stepY = Math.min(70, stageH * 0.085);
    const hadFocus = stage.contains(document.activeElement);

    stage.innerHTML = items
      .map(({ track, index, offset, active }) => {
        const abs = Math.abs(offset);
        const x = baseX - abs * stepX;
        const y = -baseY + abs * stepY;
        const z = -abs * 150;
        const ry = abs * 9;
        const rz = -2 + abs * 1.1;
        const scale = 1.2 - abs * 0.13;
        const dim = Math.max(0.4, 1 - abs * 0.15);
        const art = track.artworkUrl || '';
        return `<article class="cst-card" data-active="${active}" data-queue-index="${index}" tabindex="0" role="button"
            aria-label="Play ${escapeAttr(track.title)} by ${escapeAttr(track.artist || 'unknown artist')}"
            style="--x:${x.toFixed(1)}px;--y:${y.toFixed(1)}px;--z:${z}px;--ry:${ry.toFixed(1)}deg;--rz:${rz.toFixed(
          1
        )}deg;--s:${scale.toFixed(3)};--dim:${dim.toFixed(2)};z-index:${40 - abs * 5}"
            title="${escapeAttr(track.title)} — click to play">
            <div class="cst-card-art" style="background-image:url('${cssUrl(art)}')"></div>
            <div class="cst-card-shade"></div>
            <div class="cst-card-top">
              <span class="cst-card-index">${String(index + 1).padStart(2, '0')}</span>
              <span class="cst-card-dur">${track.durationSec > 0 ? fmt(track.durationSec) : '—'}</span>
            </div>
            <div class="cst-card-text">
              <h3 class="cst-card-title">${escapeHtml(track.title)}</h3>
              <p class="cst-card-sub">${escapeHtml(track.artist || '')}</p>
            </div>
            <span class="cst-card-badge">${I.play}<span>Play</span></span>
          </article>`;
      })
      .join('');
    if (hadFocus) {
      const next = $('.cst-card[data-active="true"]', stage);
      if (next) next.focus({ preventScroll: true });
    }
    renderMobileQueue(studio);
  }

  function renderMobileQueue(studio) {
    const host = $('[data-mobile-queue]', studio.root);
    if (!host) return;
    const list = filteredQueue();
    if (!list.length) {
      host.innerHTML = '';
      host.setAttribute('data-empty', 'true');
      return;
    }
    const activeAbs = state.preview == null ? currentIndex() : state.preview;
    const hadFocus = host.contains(document.activeElement);
    host.setAttribute('data-empty', 'false');
    host.innerHTML = list
      .map(
        ({ track, index }) => `<button type="button" class="cst-mq" data-mobile-index="${index}" data-on="${
          index === activeAbs
        }" aria-label="Play ${escapeAttr(track.title)}">
            ${
              track.artworkUrl
                ? `<img src="${escapeAttr(track.artworkUrl)}" alt="" loading="lazy">`
                : '<span class="cst-mq-fallback"></span>'
            }
            <span class="cst-mq-index">${String(index + 1).padStart(2, '0')}</span>
          </button>`
      )
      .join('');
    if (hadFocus) {
      const next = $('.cst-mq[data-on="true"]', host) || $('.cst-mq', host);
      if (next) next.focus({ preventScroll: true });
    }
  }

  function renderRuler(studio) {
    const root = studio.root;
    const ruler = $('[data-ruler]', root);
    if (!ruler) return;
    const list = filteredQueue();
    if (!list.length) {
      ruler.innerHTML = '';
      return;
    }
    const activeAbs = state.preview == null ? currentIndex() : state.preview;
    const activePos = viewPos(activeAbs);
    const count = Math.min(list.length, 26);
    const start = Math.max(0, Math.min(list.length - count, activePos - Math.floor(count / 2)));
    let html = '';
    for (let i = 0; i < count; i += 1) {
      const entry = list[start + i];
      if (!entry) break;
      const height = 8 + ((entry.index * 7919 + 13) % 15);
      const near = Math.abs(start + i - activePos) === 1;
      html += `<span class="cst-tick" data-on="${start + i === activePos}" data-near="${near}" data-queue-index="${
        entry.index
      }" style="--h:${height}px" title="Play ${escapeAttr(entry.track.title)}"></span>`;
    }
    ruler.innerHTML = html;
    ruler.setAttribute('aria-valuemin', '1');
    ruler.setAttribute('aria-valuemax', String(list.length));
    ruler.setAttribute('aria-valuenow', String(clamp(activePos + 1, 1, list.length)));
    ruler.setAttribute('aria-valuetext', `Song ${activePos + 1} of ${list.length}: ${list[clamp(activePos, 0, list.length - 1)].track.title}`);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/'/g, '&#39;');
  }

  function cssUrl(url) {
    return String(url || '').replace(/["'\\\n\r]/g, '');
  }

  /* -------------------------------------------------------------- progress -- */

  function syncStudioProgress(studio, pos, dur) {
    const root = studio.root;
    const bar = $('.cst-wave', root);
    const ratio = dur > 0 ? clamp(pos / dur, 0, 1) : 0;
    if (bar) {
      if (!state.draggingSeek) bar.style.setProperty('--p', `${(ratio * 100).toFixed(2)}%`);
      bar.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
      bar.setAttribute('aria-valuetext', `${fmt(pos)} of ${fmt(dur)}`);
    }
    const cur = $('[data-t="cur"]', root);
    if (cur) cur.textContent = fmt(state.draggingSeek ? state.dragRatio * dur : pos);
    const total = $('[data-t="dur"]', root);
    if (total) total.textContent = fmt(dur);
    const arc = $('[data-progress-arc]', root);
    if (arc) arc.style.strokeDashoffset = String((305.36 * (1 - ratio)).toFixed(2));
    const head = $('[data-progress-head]', root);
    if (head) head.setAttribute('transform', `rotate(${(ratio * 360).toFixed(2)} 50 50)`);
    const mobileBar = $('[data-mobile-progress]', root);
    if (mobileBar) mobileBar.style.width = `${(ratio * 100).toFixed(2)}%`;
    const mobileCur = $('[data-mobile-cur]', root);
    if (mobileCur) mobileCur.textContent = fmt(state.draggingSeek ? state.dragRatio * dur : pos);
    const mobileDur = $('[data-mobile-dur]', root);
    if (mobileDur) mobileDur.textContent = fmt(dur);
  }

  function syncProgressVisual() {
    const pos = state.draggingSeek ? state.dragRatio * duration() : position();
    studios.forEach((s) => syncStudioProgress(s, pos, duration()));
  }

  /* ----------------------------------------------------------------- lyrics -- */

  function lyricsPayload(track) {
    const internals = window.__TAURI_INTERNALS__;
    if (!internals || typeof internals.invoke !== 'function' || !track) return Promise.resolve(null);
    const dur = Math.max(0, Math.round(track.durationSec || 0));
    return Promise.resolve(
      internals
        .invoke('lyrics_fetch', {
          title: track.title || '',
          artist: track.artist || '',
          album: track.album || '',
          durationSeconds: dur > 0 ? dur : null,
          forceRefresh: false,
          wordByWord: false,
          videoId: track.videoId || null,
          preferredProviderId: 'auto',
          excludeProviderIds: [],
          trackId: track.id,
          requestId: `capstan-${track.id}-${Date.now()}`,
        })
        .catch(() => null)
    );
  }

  function parseLyrics(track, res) {
    const id = trackId(track);
    if (!res) return { trackId: id, status: 'empty', synced: false, lines: [] };
    if (res.isInstrumental) return { trackId: id, status: 'instrumental', synced: false, lines: [] };
    const raw = Array.isArray(res.lines) ? res.lines : [];
    let lines = raw
      .map((line) => ({ startMs: Math.max(0, Number(line.timeMs) || 0), text: String(line.text || '').trim() }))
      .filter((line) => line.text);
    const synced = Boolean(res.isSynced && lines.length > 0);
    if (!lines.length && res.plainLyrics && String(res.plainLyrics).trim()) {
      lines = String(res.plainLyrics)
        .split(/\r?\n/)
        .map((text) => ({ startMs: 0, text: text.trim() }))
        .filter((line) => line.text);
    }
    return { trackId: id, status: lines.length ? 'ready' : 'empty', synced, lines };
  }

  function loadLyricsFor(track, force) {
    if (!track) {
      state.lyrics = { trackId: null, status: 'empty', synced: false, lines: [], idx: -1 };
      renderLyrics();
      return;
    }
    const id = trackId(track);
    if (!force && state.lyrics.trackId === id) return;
    state.lyrics = { trackId: id, status: 'loading', synced: false, lines: [], idx: -1 };
    renderLyrics();
    lyricsPayload(track).then((res) => {
      if (disposed) return;
      const current = currentTrack();
      if (!current || trackId(current) !== id) return;
      state.lyrics = parseLyrics(track, res);
      state.lyrics.idx = -1;
      renderLyrics();
      syncLyrics(position(), true);
    });
  }

  function renderLyrics() {
    const data = state.lyrics;
    studios.forEach((studio) => {
      const body = $('[data-lyrics-body]', studio.root);
      if (!body) return;
      if (!data.trackId) {
        body.classList.add('is-empty');
        body.innerHTML = `<div class="cst-lyrics-empty">${I.lyrics}<span>No record on the platter</span><small>Load a record from your library and the words will line up here, one bar at a time.</small></div>`;
        return;
      }
      if (data.status === 'loading') {
        body.classList.add('is-empty');
        body.innerHTML = `<div class="cst-lyrics-empty">${I.lyrics}<span>Reading the sleeve notes…</span></div>`;
        return;
      }
      if (data.status === 'empty' || data.status === 'instrumental') {
        const instrumental = data.status === 'instrumental';
        const copy = instrumental
          ? 'An instrumental pressing. Let the groove speak.'
          : 'Lyrics are not pressed into this record yet.';
        const note = instrumental
          ? 'No vocal channel on this side — just the room, the tape and the band.'
          : 'Capstan keeps the platter turning; the words may arrive on a later pass.';
        body.classList.add('is-empty');
        body.innerHTML = `<div class="cst-lyrics-empty">${I.lyrics}<span>${copy}</span><small>${note}</small></div>`;
        return;
      }
      body.classList.remove('is-empty');
      body.innerHTML = data.lines
        .map(
          (line, index) =>
            `<button type="button" class="cst-lyric" data-i="${index}" data-ms="${line.startMs}" data-state="upcoming">` +
            `<span>${escapeHtml(line.text)}</span>` +
            (data.synced ? `<span class="cst-lyric-time">${fmt(line.startMs / 1000)}</span>` : '') +
            `</button>`
        )
        .join('');
      syncLyrics(position(), true);
    });
  }

  function syncLyrics(posSec, forceScroll = false) {
    const data = state.lyrics;
    if (!data.lines.length) return;
    const posMs = Math.max(0, posSec * 1000);
    let index = -1;
    if (data.synced) {
      for (let i = 0; i < data.lines.length; i += 1) {
        if (data.lines[i].startMs <= posMs) index = i;
        else break;
      }
    }
    const changed = index !== data.idx;
    if (!changed && !forceScroll) return;
    data.idx = index;

    studios.forEach((studio) => {
      const body = $('[data-lyrics-body]', studio.root);
      if (!body) return;
      const rows = $$('.cst-lyric', body);
      rows.forEach((row, i) => {
        row.setAttribute('data-state', i === index ? 'active' : i < index ? 'past' : 'upcoming');
      });
      if (index >= 0 && rows[index]) {
        const row = rows[index];
        const top = row.offsetTop - body.clientHeight / 2 + row.offsetHeight / 2;
        const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
        body.scrollTo({ top: Math.max(0, top), behavior });
      }
    });
  }

  /* ------------------------------------------------------------------- dock -- */

  function waveformBars(seed, count) {
    let h = 2166136261;
    const str = String(seed || 'capstan');
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    let out = '';
    for (let i = 0; i < count; i += 1) {
      h ^= h << 13;
      h ^= h >>> 17;
      h ^= h << 5;
      const rand = Math.abs(h % 1000) / 1000;
      const envelope = 0.55 + 0.45 * Math.abs(Math.sin((i / count) * Math.PI * 2.2 + 0.6));
      const height = clamp(12 + rand * 62 * envelope, 8, 96);
      out += `<i style="--h:${height.toFixed(0)}%"></i>`;
    }
    return out;
  }

  function buildDock() {
    const root = el('div', 'cst-dock');
    root.innerHTML = `
      <button type="button" class="cst-dock-flip" data-act="flip" title="Flip side (cosmetic)">
        ${I.flip}<span>Side ${state.side}</span>
      </button>
      <div class="cst-dock-transport">
        <button type="button" class="cst-icon-btn" data-act="shuffle" title="Shuffle">${I.shuffle}</button>
        <button type="button" class="cst-icon-btn" data-act="repeat" title="Repeat">${I.repeat}</button>
        <button type="button" class="cst-dock-stop" data-act="stop" title="Stop"><i></i></button>
        <button type="button" class="cst-nav-btn cst-dock-skip" data-act="prev" title="Previous">${I.prev}</button>
        <button type="button" class="cst-dock-play" data-act="play" title="Play / pause">${I.play}</button>
        <button type="button" class="cst-nav-btn cst-dock-skip" data-act="next" title="Next">${I.next}</button>
        <span class="cst-time" data-t="cur">0:00</span>
        <div class="cst-wave" data-wave role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <div class="cst-wave-bars" data-wave-bars>${waveformBars('idle', 68)}</div>
          <div class="cst-wave-play" data-wave-play><div class="cst-wave-bars">${waveformBars('idle', 68)}</div></div>
          <div class="cst-wave-tip" data-wave-tip>0:00</div>
        </div>
        <span class="cst-time is-total" data-t="dur">0:00</span>
      </div>
      <div class="cst-dock-bridge">
        <span class="cst-rpm-pill" data-rpm>33⅓</span>
        <div class="cst-dock-meta">
          <p class="cst-dock-title" data-dock-title>Nothing on the platter</p>
          <p class="cst-dock-sub" data-dock-sub>Capstan is idling</p>
        </div>
        <div class="cst-dock-tools">
          <button type="button" class="cst-icon-btn" data-act="like" title="Like">${I.heart}</button>
          <button type="button" class="cst-icon-btn" data-act="queue" title="Queue">${I.queue}</button>
          <button type="button" class="cst-icon-btn" data-act="dsp" title="DSP / equalizer">${I.eq}</button>
          <button type="button" class="cst-icon-btn" data-act="mini" title="Mini player">${I.mini}</button>
        </div>
        <button type="button" class="cst-nav-btn" data-act="prev" title="Previous">${I.prev}</button>
        <button type="button" class="cst-nav-btn" data-act="next" title="Next">${I.next}</button>
      </div>
      <div class="cst-dock-encoder">
        <div class="cst-knob" data-knob role="slider" tabindex="0" aria-label="Volume" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" title="Volume — drag to turn, click for DSP">
          <svg viewBox="0 0 50 50" aria-hidden="true"><circle class="cst-knob-track" cx="25" cy="25" r="21.4" fill="none" stroke="rgba(153,246,228,.14)" stroke-width="2.4"/><circle class="cst-knob-arc" data-knob-arc cx="25" cy="25" r="21.4" stroke-dasharray="134.5" stroke-dashoffset="37"/></svg>
          <span class="cst-knob-led"></span>
          <span class="cst-knob-label">Vol</span>
        </div>
      </div>`;

    const api = { root, update: () => updateDock(api), destroy: () => root.remove() };

    root.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.getAttribute('data-act');
      if (act === 'flip') {
        flipSide();
        const label = $('[data-act="flip"] span', root);
        if (label) label.textContent = `Side ${state.side}`;
      } else if (act === 'play') {
        if (!currentTrack()) LastWave.nav.navigate('/search');
        else LastWave.player.togglePlay();
      } else if (act === 'stop') {
        LastWave.player.pause();
        LastWave.player.seek(0);
      } else if (act === 'prev') LastWave.player.previous();
      else if (act === 'next') LastWave.player.next();
      else if (act === 'shuffle') {
        LastWave.player.toggleShuffle();
        updateDock(api);
      } else if (act === 'repeat') {
        LastWave.player.cycleRepeat();
        updateDock(api);
      } else if (act === 'like') {
        const t = currentTrack();
        if (t) LastWave.library.toggleLike(t);
        setTimeout(() => updateDock(api), 60);
      } else if (act === 'queue') LastWave.window.toggleRightPanel('queue');
      else if (act === 'dsp') LastWave.window.toggleRightPanel('eq');
      else if (act === 'mini') LastWave.window.toggleMiniPlayer();
      event.preventDefault();
    });

    /* Seek */
    const wave = $('[data-wave]', root);
    if (wave) {
      let drag = false;
      const ratioFrom = (clientX) => {
        const rect = wave.getBoundingClientRect();
        return rect.width ? clamp((clientX - rect.left) / rect.width, 0, 1) : 0;
      };
      const paint = (ratio) => {
        const dur = duration();
        wave.style.setProperty('--p', `${(ratio * 100).toFixed(2)}%`);
        const tip = $('[data-wave-tip]', root);
        if (tip) {
          tip.textContent = fmt(ratio * dur);
          tip.style.left = `${(ratio * 100).toFixed(1)}%`;
        }
        const cur = $('[data-t="cur"]', root);
        if (cur) cur.textContent = fmt(ratio * dur);
      };
      wave.addEventListener('pointermove', (event) => {
        const ratio = ratioFrom(event.clientX);
        const tip = $('[data-wave-tip]', root);
        if (tip) {
          tip.textContent = fmt(ratio * duration());
          tip.style.left = `${(ratio * 100).toFixed(1)}%`;
        }
        if (drag) {
          state.dragRatio = ratio;
          paint(ratio);
        }
      });
      wave.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 || !currentTrack() || duration() <= 0) return;
        drag = true;
        state.draggingSeek = true;
        state.dragRatio = ratioFrom(event.clientX);
        wave.setPointerCapture?.(event.pointerId);
        paint(state.dragRatio);
      });
      const finish = (commit) => {
        if (!drag) return;
        drag = false;
        const ratio = state.dragRatio;
        const dur = duration();
        state.draggingSeek = false;
        if (commit && dur > 0) LastWave.player.seek(clamp(ratio * dur, 0, dur));
        syncProgressVisual();
      };
      wave.addEventListener('pointerup', () => finish(true));
      wave.addEventListener('pointercancel', () => finish(false));
      wave.addEventListener('keydown', (event) => {
        const dur = duration();
        if (!dur) return;
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          LastWave.player.seek(clamp(position() + 5, 0, dur));
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          LastWave.player.seek(clamp(position() - 5, 0, dur));
        }
      });
    }

    /* Volume knob */
    const knob = $('[data-knob]', root);
    if (knob) {
      let drag = null;
      knob.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        drag = { y: event.clientY, value: LastWave.player.getVolume(), moved: false };
        knob.setPointerCapture?.(event.pointerId);
      });
      knob.addEventListener('pointermove', (event) => {
        if (!drag) return;
        const dy = drag.y - event.clientY;
        if (Math.abs(dy) > 2) drag.moved = true;
        const next = clamp(drag.value + dy / 130, 0, 1);
        LastWave.player.setVolume(next);
        paintKnob(root, next);
      });
      const end = () => {
        if (!drag) return;
        const moved = drag.moved;
        drag = null;
        if (!moved) LastWave.window.toggleRightPanel('eq');
      };
      knob.addEventListener('pointerup', end);
      knob.addEventListener('pointercancel', () => (drag = null));
      knob.addEventListener(
        'wheel',
        (event) => {
          event.preventDefault();
          const next = clamp(LastWave.player.getVolume() - Math.sign(event.deltaY) * 0.04, 0, 1);
          LastWave.player.setVolume(next);
          paintKnob(root, next);
        },
        { passive: false }
      );
      knob.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
          event.preventDefault();
          const next = clamp(LastWave.player.getVolume() + 0.05, 0, 1);
          LastWave.player.setVolume(next);
          paintKnob(root, next);
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
          event.preventDefault();
          const next = clamp(LastWave.player.getVolume() - 0.05, 0, 1);
          LastWave.player.setVolume(next);
          paintKnob(root, next);
        } else if (event.key === 'Enter') {
          LastWave.window.toggleRightPanel('eq');
        }
      });
    }

    updateDock(api);
    return api;
  }

  function paintKnob(root, volume) {
    const knob = $('[data-knob]', root);
    if (!knob) return;
    const arc = $('[data-knob-arc]', knob);
    const C = 134.5;
    if (arc) arc.setAttribute('stroke-dashoffset', String(C * (1 - clamp(volume, 0, 1))));
    knob.setAttribute('aria-valuenow', String(Math.round(volume * 100)));
    knob.setAttribute('aria-valuetext', `${Math.round(volume * 100)} percent volume`);
    knob.setAttribute('data-muted', String(volume <= 0.001));
  }

  function paintTransportState(root) {
    const shuffle = $('[data-act="shuffle"]', root);
    const shuffleOn = Boolean(safe(() => LastWave.player.getShuffle(), false));
    if (shuffle) {
      shuffle.setAttribute('data-on', String(shuffleOn));
      shuffle.setAttribute('aria-pressed', String(shuffleOn));
      shuffle.setAttribute('title', shuffleOn ? 'Shuffle on' : 'Shuffle off');
    }
    const repeat = $('[data-act="repeat"]', root);
    const mode = safe(() => LastWave.player.getRepeat(), 'off');
    if (repeat) {
      repeat.setAttribute('data-on', String(mode !== 'off'));
      repeat.setAttribute('data-repeat', mode);
      repeat.setAttribute('title', mode === 'one' ? 'Repeat one' : mode === 'all' ? 'Repeat all' : 'Repeat off');
      repeat.setAttribute('aria-label', `Repeat: ${mode}`);
    }
  }

  function updateDock(dock) {
    if (disposed) return;
    const root = dock.root;
    const list = queue();
    const track = list.length ? currentTrack() : null;
    root.setAttribute('data-empty', String(!list.length));
    const playing = Boolean(track) && isPlaying();
    const pump = $('[data-act="play"]', root);
    if (pump) {
      pump.innerHTML = playing ? I.pause : I.play;
      pump.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      pump.setAttribute('aria-pressed', String(playing));
      pump.setAttribute('data-playing', String(playing));
    }
    const title = $('[data-dock-title]', root);
    if (title) title.textContent = track ? track.title : 'Nothing on the platter';
    const sub = $('[data-dock-sub]', root);
    if (sub) {
      sub.textContent = track
        ? [track.artist, track.album, track.codec || '', track.bitDepth ? `${track.bitDepth}-bit` : ''].filter(Boolean).join(' · ')
        : 'Capstan is idling';
    }
    const rpm = $('[data-rpm]', root);
    if (rpm) rpm.textContent = playing ? '33⅓' : '0.0';
    paintTransportState(root);
    paintDockLike(root);
    const bars = waveformBars(track ? track.id || track.title : 'idle', 68);
    const base = $('[data-wave-bars]', root);
    const over = $('[data-wave-play] .cst-wave-bars', root);
    if (base) base.innerHTML = bars;
    if (over) over.innerHTML = bars;
    paintKnob(root, safe(() => LastWave.player.getVolume(), 0.8));
    syncStudioProgress({ root }, track ? position() : 0, track ? duration() : 0);
  }

  /* ---------------------------------------------------------------- mounting -- */

  function mountStudio(host) {
    host.classList.add('cst-studio-host');
    let studio = null;
    let fitObserver = null;
    let fitFrame = 0;
    const fitTimers = [];

    /*
     * Custom-app routes can mount before their parent stage has finished its
     * first layout. Give the host a real height immediately, then keep it in
     * sync with the stage instead of relying on a single early measurement.
     */
    const fit = () => {
      const stage = $('[data-lw="main-stage"]');
      const view = host.closest('[data-lw="custom-app-view"]');
      const stageHeight = stage ? Math.round(stage.getBoundingClientRect().height) : 0;
      const viewHeight = view ? Math.round(view.getBoundingClientRect().height) : 0;
      const parentHeight = host.parentElement
        ? Math.round(host.parentElement.getBoundingClientRect().height)
        : 0;
      const titleBar = $('[data-lw="title-bar"]');
      const playerBar = $('[data-lw="player-bar"]');
      const topHeight = titleBar ? titleBar.getBoundingClientRect().height : 56;
      const bottomHeight = playerBar ? playerBar.getBoundingClientRect().height : 88;
      const viewportHeight = Math.round(window.innerHeight - topHeight - bottomHeight);
      const h = Math.max(240, stageHeight, viewHeight, parentHeight, viewportHeight);

      host.style.setProperty('--cst-host-h', `${h}px`);
      host.style.setProperty('position', 'relative', 'important');
      host.style.setProperty('display', 'block', 'important');
      host.style.setProperty('width', '100%', 'important');
      host.style.setProperty('height', `${h}px`, 'important');
      host.style.setProperty('min-height', `${h}px`, 'important');
      host.style.setProperty('flex', '1 1 auto', 'important');
      host.style.setProperty('overflow', 'hidden', 'important');

      if (studio) {
        const body = $('[data-lyrics-body]', studio.root);
        if (body && body.clientHeight) {
          const pad = Math.max(48, Math.round(body.clientHeight * 0.46));
          if (body.style.paddingTop !== `${pad}px`) {
            body.style.paddingTop = `${pad}px`;
            body.style.paddingBottom = `${pad}px`;
            syncLyrics(position(), true);
          }
        }
      }
    };

    const scheduleFit = () => {
      if (fitFrame) cancelAnimationFrame(fitFrame);
      fitFrame = requestAnimationFrame(() => {
        fitFrame = 0;
        fit();
      });
    };

    fit();
    window.addEventListener('resize', scheduleFit);
    fitTimers.push(setTimeout(scheduleFit, 80));
    fitTimers.push(setTimeout(scheduleFit, 280));
    fitTimers.push(setTimeout(scheduleFit, 650));

    if (typeof ResizeObserver !== 'undefined') {
      fitObserver = new ResizeObserver(scheduleFit);
      const stage = $('[data-lw="main-stage"]');
      const view = host.closest('[data-lw="custom-app-view"]');
      if (stage) fitObserver.observe(stage);
      if (view && view !== host) fitObserver.observe(view);
      if (host.parentElement) fitObserver.observe(host.parentElement);
    }

    try {
      studio = buildStudio('studio');
      studio.owner = 'studio';
      host.appendChild(studio.root);
      updateStudio(studio);
      scheduleFit();
    } catch (err) {
      console.error('[capstan] Studio failed to mount', err);
      const msg = el('div', '');
      msg.style.cssText = 'padding:32px;color:#dce4dd;font:13px/1.5 monospace;white-space:pre-wrap';
      msg.textContent = 'Capstan Studio failed to load:\n' + (err && err.stack ? err.stack : err);
      host.appendChild(msg);
      scheduleFit();
    }

    return () => {
      fitTimers.forEach(clearTimeout);
      if (fitFrame) cancelAnimationFrame(fitFrame);
      if (fitObserver) fitObserver.disconnect();
      window.removeEventListener('resize', scheduleFit);
      if (studio) {
        studios.delete(studio);
        studio.root.remove();
      }
      host.style.removeProperty('--cst-host-h');
      host.style.removeProperty('position');
      host.style.removeProperty('display');
      host.style.removeProperty('width');
      host.style.removeProperty('height');
      host.style.removeProperty('min-height');
      host.style.removeProperty('flex');
      host.style.removeProperty('overflow');
      host.classList.remove('cst-studio-host');
    };
  }

  function mountNowPlaying(host) {
    const studio = buildStudio('np');
    studio.owner = 'np';
    host.appendChild(studio.root);
    loadLyricsFor(currentTrack());
    return () => {
      studios.delete(studio);
      studio.root.remove();
    };
  }

  function mountPlayerBar(host) {
    const dock = buildDock();
    host.appendChild(dock.root);
    return () => {
      dock.destroy();
    };
  }

  /* ------------------------------------------------------------------- tick -- */

  function tick(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);
    if (now - lastTick < 100) return;
    lastTick = now;
    if (doc.hidden) return;

    if (now - (state.lastRouteAt || 0) > 600) {
      state.lastRouteAt = now;
      const path = String(LastWave.nav?.getPath?.() || '/home').replace(/^\/+|\/+$/g, '') || 'home';
      const route = path === 'now-playing' ? 'now-playing' : path === 'app/studio' ? 'studio' : path.split('/')[0];
      if (doc.documentElement.getAttribute('data-cst-route') !== route) {
        doc.documentElement.setAttribute('data-cst-route', route);
      }
    }

    const hasQueue = queue().length > 0;
    const pos = hasQueue ? position() : 0;
    state.lastPosition = pos;
    const dur = hasQueue ? duration() : 0;
    studios.forEach((s) => syncStudioProgress(s, pos, dur));
    syncLyrics(pos);
    updateTelemetry();

    const dockRoot = $('[data-lw="player-bar"] .cst-dock');
    if (dockRoot) {
      const playing = hasQueue && isPlaying();
      const pump = $('[data-act="play"]', dockRoot);
      if (pump && (pump.getAttribute('data-playing') || '') !== String(playing)) {
        pump.setAttribute('data-playing', String(playing));
        pump.innerHTML = playing ? I.pause : I.play;
      }
      syncStudioProgress({ root: dockRoot }, pos, dur);
      const rpmEl = $('[data-rpm]', dockRoot);
      if (rpmEl) rpmEl.textContent = playing ? '33⅓' : '0.0';
    }

    if (now - lastIndicatorTick > 500) {
      lastIndicatorTick = now;
      if (dockRoot) paintTransportState(dockRoot);
      syncLikeStates();
      syncPerformanceAttribute();
    }
  }

  /* ---------------------------------------------------------------- events -- */

  function onTrackChange() {
    state.preview = null;
    studios.forEach((s) => {
      s.root.setAttribute('data-playing', String(isPlaying()));
      updateStudio(s);
    });
    loadLyricsFor(currentTrack());
    updateDockAll();
    updateTelemetry();
  }

  function onPlayState() {
    const playing = isPlaying();
    const track = currentTrack();
    const shown = displayTrack();
    studios.forEach((s) => {
      s.root.setAttribute('data-playing', String(playing));
      paintNeedleButtons(s.root, track, shown, playing);
    });
    updateTelemetry(playing);
    updateDockAll();
  }

  function onQueueUpdate() {
    state.preview = null;
    studios.forEach((s) => updateStudio(s));
    loadLyricsFor(currentTrack());
    updateDockAll();
  }

  function onProgress(payload) {
    if (!payload || state.draggingSeek) return;
    const pos = Number(payload.positionSec) || 0;
    const dur = Number(payload.durationSec) || duration();
    studios.forEach((s) => syncStudioProgress(s, pos, dur));
    const dock = $('[data-lw="player-bar"] .cst-dock');
    if (dock) syncStudioProgress({ root: dock }, pos, dur);
  }

  function updateDockAll() {
    const dock = $('[data-lw="player-bar"] .cst-dock');
    if (dock) updateDock({ root: dock });
  }

  /* --------------------------------------------------------------- settings -- */

  function settingsRoot() {
    return $('[data-lw="settings-page"]');
  }

  function clearPerfTab() {
    const page = settingsRoot();
    if (page) page.removeAttribute('data-cst-perf');
    const tile = $('[data-cst-perf-tile]');
    if (tile) {
      tile.classList.remove('active');
      tile.removeAttribute('aria-current');
    }
  }

  function activatePerfTab(page, tile) {
    page.setAttribute('data-cst-perf', 'on');
    const nav = $('nav', page);
    if (!nav) return;
    $$('.settings-tile', nav).forEach((t) => {
      const active = t === tile;
      if (active) {
        if (!t.classList.contains('active')) t.classList.add('active');
        if (t.getAttribute('aria-current') !== 'page') t.setAttribute('aria-current', 'page');
      } else {
        if (t.classList.contains('active')) t.classList.remove('active');
        if (t.hasAttribute('aria-current')) t.removeAttribute('aria-current');
      }
    });
  }

  function syncPerformanceAttribute() {
    const input = $('[id="settings-group-general.performance"] input[type="checkbox"]');
    if (!input) {
      doc.documentElement.removeAttribute('data-performance');
      return;
    }
    doc.documentElement.setAttribute('data-performance', String(Boolean(input.checked)));
  }

  function ensurePerfTile() {
    const page = settingsRoot();
    if (!page) return;
    const nav = $('nav', page);
    if (!nav) return;
    if ($('[data-cst-perf-tile]', nav)) return;
    const general = nav.querySelector('.settings-tile');
    if (!general) return;

    const tile = el('button', 'settings-tile');
    tile.type = 'button';
    tile.setAttribute('data-cst-perf-tile', '');
    const bar = el('span', 'settings-tile-bar');
    bar.setAttribute('aria-hidden', 'true');
    tile.appendChild(bar);
    const iconSource =
      page.querySelector('[id="settings-group-general.performance"] .lw-glyph') ||
      general.querySelector('.lw-glyph');
    if (iconSource) tile.appendChild(iconSource.cloneNode(true));
    tile.appendChild(el('span', 'truncate', 'Performance'));

    tile.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const p = settingsRoot();
      if (!p) return;
      const generalTile = nav.querySelector('.settings-tile');
      const onGeneral = generalTile && generalTile.getAttribute('aria-current') === 'page';
      if (!onGeneral && generalTile) generalTile.click();
      let tries = 0;
      const apply = () => {
        if (disposed) return;
        const groups = $$('.lw-settings-group', p);
        const generalOnly = groups.length > 0 && groups.every((g) => g.id.indexOf('settings-group-general.') === 0);
        if (!generalOnly && tries < 20) {
          tries += 1;
          requestAnimationFrame(apply);
          return;
        }
        activatePerfTab(p, tile);
        syncPerformanceAttribute();
      };
      requestAnimationFrame(apply);
    });

    if (general.nextSibling) nav.insertBefore(tile, general.nextSibling);
    else nav.appendChild(tile);

    nav.addEventListener(
      'click',
      (event) => {
        const hit = event.target.closest('.settings-tile');
        if (!hit || hit.hasAttribute('data-cst-perf-tile')) return;
        clearPerfTab();
      },
      true
    );
    page.addEventListener('change', syncPerformanceAttribute, true);
  }

  function syncSettingsSurface() {
    if (disposed) return;
    const page = settingsRoot();
    if (!page) {
      doc.documentElement.removeAttribute('data-performance');
      return;
    }
    ensurePerfTile();
    const tile = $('[data-cst-perf-tile]', page);
    if (page.getAttribute('data-cst-perf') === 'on' && tile) {
      const groups = $$('.lw-settings-group', page);
      const generalOnly = groups.length > 0 && groups.every((g) => g.id.indexOf('settings-group-general.') === 0);
      if (!generalOnly) clearPerfTab();
      else activatePerfTab(page, tile);
    }
    syncPerformanceAttribute();
  }

  function watchSettings() {
    const stage = $('[data-lw="main-stage"]') || doc.body;
    let scheduled = 0;
    settingsObserver = new MutationObserver(() => {
      if (disposed || scheduled) return;
      scheduled = requestAnimationFrame(() => {
        scheduled = 0;
        syncSettingsSurface();
      });
    });
    settingsObserver.observe(stage, { childList: true, subtree: true });
    syncSettingsSurface();
  }

  /* ------------------------------------------------------------------- boot -- */

  function boot() {
    doc.documentElement.setAttribute('data-cst-chamber', state.chamber);
    if (LastWave.theme && typeof LastWave.theme.getVariant === 'function') {
      const variant = safe(() => LastWave.theme.getVariant(), null);
      if (variant === 'nocturne' && state.chamber !== 'nocturne') {
        state.chamber = 'nocturne';
        doc.documentElement.setAttribute('data-cst-chamber', 'nocturne');
      }
      cleanups.push(
        LastWave.theme.onVariantChange((next) => {
          if (next === 'nocturne' || next === 'celadon') {
            state.chamber = next;
            store.set('chamber', next);
            doc.documentElement.setAttribute('data-cst-chamber', next);
            studios.forEach((s) => s.root.setAttribute('data-chamber', next));
          }
        })
      );
    }

    cleanups.push(LastWave.events.on('trackChange', onTrackChange));
    cleanups.push(LastWave.events.on('playState', onPlayState));
    cleanups.push(LastWave.events.on('queueUpdate', onQueueUpdate));
    cleanups.push(LastWave.events.on('progress', onProgress));

    cleanups.push(
      LastWave.ui.registerNowPlayingView(
        {
          id: `${NS}-now-playing`,
          mount: mountNowPlaying,
        },
        pluginId
      )
    );
    cleanups.push(
      LastWave.ui.registerPlayerBar(
        {
          id: `${NS}-player-bar`,
          mount: mountPlayerBar,
        },
        pluginId
      )
    );
    cleanups.push(
      LastWave.ui.registerCustomApp(
        {
          id: `${NS}-studio-page`,
          route: STUDIO_ROUTE,
          title: 'Studio',
          mount: mountStudio,
        },
        pluginId
      )
    );
    cleanups.push(
      LastWave.ui.registerSidebarItem(
        {
          id: `${NS}-studio-nav`,
          label: 'Studio',
          route: STUDIO_ROUTE,
          icon: 'album',
        },
        pluginId
      )
    );

    /* Title bar injection survives route renders */
    const waitBar = () => {
      if (disposed) return;
      if ($('[data-lw="title-bar"] .title-bar')) {
        syncTitleBar();
      } else {
        setTimeout(waitBar, 400);
      }
    };
    waitBar();
    let barTimer = 0;
    barObserver = new MutationObserver(() => {
      if (disposed || barTimer || $('[data-cst-brand]')) return;
      barTimer = setTimeout(() => {
        barTimer = 0;
        if (!disposed && !$('[data-cst-brand]')) syncTitleBar();
      }, 250);
    });
    const shell = $('[data-lw="app-shell"]') || doc.body;
    barObserver.observe(shell, { childList: true, subtree: true });

    watchSettings();
    loadLyricsFor(currentTrack());
    rafId = requestAnimationFrame(tick);

    cleanups.push(() => {
      if (settingsObserver) settingsObserver.disconnect();
      if (barObserver) barObserver.disconnect();
      cancelAnimationFrame(rafId);
      $$('[data-cst-brand], [data-cst-telemetry]').forEach((node) => node.remove());
      doc.documentElement.removeAttribute('data-cst-chamber');
      doc.documentElement.removeAttribute('data-cst-route');
      doc.documentElement.removeAttribute('data-cst-side');
      studios.forEach((s) => s.root.remove());
      studios.clear();
    });

    /* Global shortcuts: Alt+S polarity, Alt+D DSP */
    const onKey = (event) => {
      if (!event.altKey || event.ctrlKey || event.metaKey) return;
      const key = String(event.key || '').toLowerCase();
      if (key === 's') {
        event.preventDefault();
        toggleChamber();
      } else if (key === 'd') {
        event.preventDefault();
        LastWave.window.toggleRightPanel('eq');
      }
    };
    window.addEventListener('keydown', onKey);
    cleanups.push(() => window.removeEventListener('keydown', onKey));
  }

  boot();

  return function cleanup() {
    disposed = true;
    cleanups.forEach((fn) => {
      try {
        if (typeof fn === 'function') fn();
      } catch (err) {
        niceError(err);
      }
    });
  };
}

return capstanTheme(LastWave, pluginId);
