(() => {
  'use strict';

  const ENDPOINT_BASE = 'https://biz-pulse.kingkong-commerce.workers.dev';
  const BATCH_INTERVAL_MS = 5000;
  const MAX_BATCH_SIZE = 15;
  const VISITOR_KEY = 'bp_vid_v1';
  const VISIT_COUNT_KEY = 'bp_vcount_v1';
  const SESSION_KEY = 'bp_sid_v1';
  const INTERNAL_KEY = 'bp_internal_v1';
  const FEEDBACK_DONE_KEY = 'bp_fb_done_v1';

  function detectSiteFromHost(host) {
    const h = String(host || '').toLowerCase();
    if (h.includes('chuoilab')) return 'chuoilab';
    if (h.includes('nhacap4')) return 'nhacap4';
    if (h.includes('kingkong')) return 'kingkong';
    if (h.includes('poko')) return 'poko';
    if (h.includes('glance')) return 'glance';
    return '';
  }

  function inferProductId(siteId, pathname, search, hash) {
    const p = String(pathname || '/').toLowerCase();
    const s = String(search || '');
    const h = String(hash || '').toLowerCase();
    const params = new URLSearchParams(s.startsWith('?') ? s.slice(1) : s);

    if (siteId === 'poko') {
      const m = p.match(/\/san-pham\/poko-([a-z0-9-]+)/);
      if (m) return m[1];
      const chon = params.get('chon');
      if (chon && chon.includes(',')) return 'combo_3';
      if (chon) return chon.toLowerCase().slice(0, 40);
      if (p.startsWith('/bai-viet/')) return 'seo_article';
      return '';
    }

    if (siteId === 'chuoilab') {
      if (p.startsWith('/fill-form')) return 'fillform';
      if (p.includes('/spss')) return 'spss';
      if (p.includes('/cong-cu-mien-phi')) return 'cong-cu-mien-phi';
      if (p.includes('/kien-thuc')) return 'kien-thuc';
      if (p.includes('/cong-cu')) return 'kit';
      return '';
    }

    if (siteId === 'nhacap4') {
      const goi = params.get('goi');
      if (goi && /^(lite|pro|resident)$/i.test(goi)) return goi.toLowerCase();
      if (/\/lite(\/|$)/.test(p)) return 'lite';
      if (/\/pro(\/|$)/.test(p)) return 'pro';
      if (/\/resident(\/|$)/.test(p)) return 'resident';
      if (/\/(trai-nghiem|dung-thu)(\/|$)/.test(p)) return 'demo';
      return '';
    }

    if (siteId === 'kingkong') {
      const m1 = p.match(/\/(?:ung-dung|cai-dat)\/([a-z0-9_-]+)/);
      if (m1) return m1[1];
      const m2 = h.match(/#\/(?:buy|app|product)\/([a-z0-9_-]+)/);
      if (m2) return m2[1];
      return '';
    }

    if (siteId === 'glance') {
      if (p.includes('macbook')) return 'glance_mac';
      if (p.includes('windows')) return 'glance_win';
      if (p.includes('ung-ho')) {
        const f = params.get('file');
        if (f === 'mac') return 'glance_mac';
        if (f === 'windows') return 'glance_win';
        return 'donation';
      }
      return '';
    }

    return '';
  }

  function detectClientEnv(nav, win) {
    const ua = String(nav?.userAgent || '');
    const plat = String(nav?.userAgentData?.platform || nav?.platform || '');
    const touch = Number(nav?.maxTouchPoints || 0);
    const w = Number(win?.innerWidth || 0);
    const h = Number(win?.innerHeight || 0);

    const isIPad = plat === 'MacIntel' && touch > 1;
    let os = 'other';
    if (isIPad || /iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
    else if (/Android/i.test(ua)) os = 'Android';
    else if (/Win/i.test(plat) || /Windows/i.test(ua)) os = 'Windows';
    else if (/Mac/i.test(plat) || /Macintosh/i.test(ua)) os = 'macOS';
    else if (/Linux|X11|CrOS/i.test(plat) || /Linux/i.test(ua)) os = 'Linux';

    let device = 'desktop';
    if (os === 'iOS' && !isIPad && !/iPad/i.test(ua)) device = 'mobile';
    else if (os === 'Android' && /Mobile/i.test(ua)) device = 'mobile';
    else if (isIPad || /iPad|Tablet/i.test(ua) || (w >= 640 && w < 1024 && touch > 0)) device = 'tablet';
    else if (w > 0 && w < 640) device = 'mobile';

    let browser = 'other';
    if (/Edg\//i.test(ua)) browser = 'Edge';
    else if (/OPR\//i.test(ua)) browser = 'Opera';
    else if (/CocCoc/i.test(ua)) browser = 'CocCoc';
    else if (/Zalo/i.test(ua)) browser = 'Zalo';
    else if (/FBAN|FBAV/i.test(ua)) browser = 'Facebook';
    else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
    else if (/Firefox\//i.test(ua)) browser = 'Firefox';
    else if (/Safari\//i.test(ua)) browser = 'Safari';

    return { device_type: device, os_name: os, browser_name: browser, viewport_w: w, viewport_h: h };
  }

  function classifySection(el) {
    if (!el || typeof el.closest !== 'function') return '';
    const sec = el.closest('[data-bp-section], section[id], section[class], main > div[id], footer, header');
    if (!sec) return '';
    const explicit = sec.getAttribute('data-bp-section');
    if (explicit) return explicit.toLowerCase().slice(0, 40);
    const id = (sec.id || '').toLowerCase();
    const cls = typeof sec.className === 'string' ? sec.className.toLowerCase() : '';
    const hint = `${id} ${cls}`;
    if (sec.tagName === 'HEADER' || /\b(header|nav|topbar)\b/.test(hint)) return 'header';
    if (sec.tagName === 'FOOTER' || /\bfooter\b/.test(hint)) return 'footer';
    if (/hero|banner|intro/.test(hint)) return 'hero';
    if (/price|pricing|bang-gia|goi-|plan|offer|combo/.test(hint)) return 'pricing';
    if (/checkout|thanh-toan|dat-hang|ung-ho|payos|donate/.test(hint)) return 'checkout';
    if (/demo|video|sandbox|preview|trai-nghiem/.test(hint)) return 'demo';
    if (/faq|cau-hoi|install|huong-dan/.test(hint)) return 'faq';
    if (/review|feedback|phan-hoi|testimonial|story/.test(hint)) return 'reviews';
    if (/product|san-pham|catalog|template|app|tinh-nang|feature/.test(hint)) return 'products';
    if (id) return id.replace(/[^a-z0-9_-]/g, '').slice(0, 40);
    return '';
  }

  function safeLabel(el) {
    if (!el) return '';
    const text = (
      el.getAttribute?.('data-bp-label') ||
      el.getAttribute?.('aria-label') ||
      el.textContent ||
      el.getAttribute?.('alt') ||
      el.getAttribute?.('title') ||
      ''
    );
    return String(text).replace(/\s+/g, ' ').trim().slice(0, 90);
  }

  function elementKey(el) {
    if (!el) return '';
    const tag = (el.tagName || '').toLowerCase();
    const id = el.id ? `#${el.id.slice(0, 32)}` : '';
    const attr = el.getAttribute?.('data-track') || el.getAttribute?.('data-select-product') || el.getAttribute?.('name') || '';
    if (attr) return `${tag}[${attr.slice(0, 40)}]`;
    if (id) return `${tag}${id}`;
    const cls = typeof el.className === 'string'
      ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.')
      : '';
    return cls ? `${tag}.${cls.slice(0, 48)}` : tag;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      ENDPOINT_BASE,
      detectSiteFromHost,
      inferProductId,
      detectClientEnv,
      classifySection,
    };
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__bizPulseInitialized) return;
  window.__bizPulseInitialized = true;

  const scriptEl = document.currentScript || document.querySelector('script[data-site]');
  const siteId = (scriptEl?.getAttribute('data-site') || detectSiteFromHost(location.hostname) || '').toLowerCase();
  if (!siteId) return;

  const defaultProduct = (scriptEl?.getAttribute('data-product') || '').toLowerCase();
  const endpoint = (scriptEl?.getAttribute('data-endpoint') || ENDPOINT_BASE).replace(/\/$/, '');
  const enableFeedback = scriptEl?.getAttribute('data-feedback') !== 'off';

  function randId(prefix) {
    try {
      const bytes = new Uint8Array(10);
      crypto.getRandomValues(bytes);
      return prefix + Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    } catch {
      return prefix + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
    }
  }

  function storageGet(store, key) {
    try { return store.getItem(key) || ''; } catch { return ''; }
  }
  function storageSet(store, key, val) {
    try { store.setItem(key, val); } catch {}
  }

  // Handle internal flag via ?bp_internal=1 or ?bp_internal=0
  const initialParams = new URLSearchParams(location.search);
  if (initialParams.get('bp_internal') === '1') storageSet(localStorage, INTERNAL_KEY, '1');
  if (initialParams.get('bp_internal') === '0') storageSet(localStorage, INTERNAL_KEY, '0');

  const isInternal = (
    storageGet(localStorage, INTERNAL_KEY) === '1' ||
    initialParams.get('bp_internal') === '1' ||
    initialParams.get('nc4_measurement') === 'test' ||
    navigator.webdriver === true ||
    /^(localhost|127\.0\.0\.1)$/i.test(location.hostname)
  );

  let visitorId = storageGet(localStorage, VISITOR_KEY);
  let visitNumber = Number(storageGet(localStorage, VISIT_COUNT_KEY) || 0);
  if (!visitorId) {
    visitorId = randId('v_');
    storageSet(localStorage, VISITOR_KEY, visitorId);
  }

  let sessionId = storageGet(sessionStorage, SESSION_KEY);
  if (!sessionId) {
    sessionId = randId('s_');
    storageSet(sessionStorage, SESSION_KEY, sessionId);
    visitNumber = Math.max(1, visitNumber + 1);
    storageSet(localStorage, VISIT_COUNT_KEY, String(visitNumber));
  } else if (visitNumber < 1) {
    visitNumber = 1;
    storageSet(localStorage, VISIT_COUNT_KEY, '1');
  }

  let refHost = '';
  try {
    if (document.referrer) {
      const r = new URL(document.referrer);
      if (r.hostname && r.hostname !== location.hostname) refHost = r.hostname.toLowerCase();
    }
  } catch {}

  const envInfo = detectClientEnv(navigator, window);
  const sessionContext = {
    landing_path: location.pathname || '/',
    utm_source: (initialParams.get('utm_source') || '').slice(0, 64),
    utm_medium: (initialParams.get('utm_medium') || '').slice(0, 64),
    utm_campaign: (initialParams.get('utm_campaign') || '').slice(0, 80),
    utm_content: (initialParams.get('utm_content') || '').slice(0, 80),
    referrer_host: refHost,
    visit_number: visitNumber,
    ...envInfo,
  };

  let queue = [];
  let flushTimer = null;
  let currentPath = location.pathname || '/';
  let currentProduct = defaultProduct || inferProductId(siteId, location.pathname, location.search, location.hash);
  let maxScrollPct = 0;
  let scrollSent = new Set();
  let activeMs = 0;
  let activeStart = document.visibilityState === 'visible' ? Date.now() : 0;
  let lastSection = '';
  let sectionDwell = new Map();
  let activeForm = null;
  let formSubmitted = false;
  let pricingSeen = false;

  function activeSecondsNow() {
    const extra = activeStart ? (Date.now() - activeStart) : 0;
    return Math.max(0, Math.round((activeMs + extra) / 1000));
  }

  function enqueue(eventName, opts = {}) {
    if (!eventName) return;
    const item = {
      event_name: eventName,
      ts: new Date().toISOString(),
      page_path: opts.page_path || location.pathname || '/',
      product_id: (opts.product_id || currentProduct || inferProductId(siteId, location.pathname, location.search, location.hash) || '').toLowerCase(),
      section_id: (opts.section_id || lastSection || '').toLowerCase(),
      element_key: opts.element_key || '',
      element_label: opts.element_label || '',
      value_num: typeof opts.value_num === 'number' && Number.isFinite(opts.value_num) ? opts.value_num : 0,
      meta: opts.meta && typeof opts.meta === 'object' ? opts.meta : {},
    };
    queue.push(item);
    if (queue.length >= MAX_BATCH_SIZE) {
      flush(false);
    } else if (!flushTimer) {
      flushTimer = setTimeout(() => flush(false), BATCH_INTERVAL_MS);
    }
  }

  function flush(useBeacon) {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    if (queue.length === 0) return;
    const events = queue.splice(0, 30);
    const body = JSON.stringify({
      site_id: siteId,
      session_id: sessionId,
      visitor_id: visitorId,
      is_internal: isInternal,
      context: sessionContext,
      events,
    });
    const url = `${endpoint}/v1/e`;

    if (useBeacon && typeof navigator.sendBeacon === 'function') {
      try {
        const ok = navigator.sendBeacon(url, new Blob([body], { type: 'text/plain;charset=UTF-8' }));
        if (ok) return;
      } catch {}
    }

    try {
      fetch(url, {
        method: 'POST',
        mode: 'cors',
        keepalive: Boolean(useBeacon),
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body,
      }).catch(() => {});
    } catch {}
  }

  function emitPageEngagement(pathForExit) {
    const secs = activeSecondsNow();
    if (secs > 0 || maxScrollPct > 0) {
      enqueue('page_engagement', {
        page_path: pathForExit,
        value_num: secs,
        section_id: lastSection,
        meta: { max_scroll_pct: maxScrollPct },
      });
    }
    // Emit top section dwell times
    for (const [sec, ms] of sectionDwell.entries()) {
      const secRounded = Math.round(ms / 1000);
      if (secRounded >= 2) {
        enqueue('section_view', {
          page_path: pathForExit,
          section_id: sec,
          value_num: secRounded,
        });
      }
    }
    sectionDwell.clear();

    if (activeForm && !formSubmitted) {
      enqueue('form_abandon', {
        page_path: pathForExit,
        element_key: activeForm.formKey,
        element_label: activeForm.lastField,
        value_num: secs,
      });
      activeForm = null;
    }
  }

  function trackPageView(isRouteChange) {
    const nextPath = location.pathname || '/';
    if (isRouteChange && nextPath === currentPath && !location.hash) return;
    if (isRouteChange) {
      emitPageEngagement(currentPath);
      flush(false);
      activeMs = 0;
      activeStart = document.visibilityState === 'visible' ? Date.now() : 0;
      maxScrollPct = 0;
      scrollSent = new Set();
      pricingSeen = false;
      formSubmitted = false;
    }
    currentPath = nextPath;
    currentProduct = defaultProduct || inferProductId(siteId, location.pathname, location.search, location.hash);

    enqueue('page_view', {
      page_path: currentPath,
      product_id: currentProduct,
      meta: { hash: (location.hash || '').slice(0, 60) },
    });

    if (currentProduct && !['seo_article', 'kien-thuc'].includes(currentProduct)) {
      enqueue('product_view', {
        page_path: currentPath,
        product_id: currentProduct,
      });
    }

    if (/bang-gia|pricing|thanh-toan|dat-hang|ung-ho/.test(currentPath)) {
      pricingSeen = true;
      enqueue('pricing_view', { page_path: currentPath, product_id: currentProduct });
    }
    if (/thanh-toan|dat-hang|ung-ho/.test(currentPath) || /#\/buy\//.test(location.hash || '')) {
      enqueue('checkout_start', { page_path: currentPath, product_id: currentProduct });
    }
  }

  // Visibility / dwell clock
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (activeStart) {
        activeMs += Date.now() - activeStart;
        activeStart = 0;
      }
      emitPageEngagement(currentPath);
      flush(true);
    } else {
      activeStart = Date.now();
    }
  });

  window.addEventListener('pagehide', () => {
    if (activeStart) {
      activeMs += Date.now() - activeStart;
      activeStart = 0;
    }
    emitPageEngagement(currentPath);
    flush(true);
  });

  // Scroll depth tracker
  let scrollTick = false;
  window.addEventListener('scroll', () => {
    if (scrollTick) return;
    scrollTick = true;
    requestAnimationFrame(() => {
      scrollTick = false;
      const doc = document.documentElement;
      const total = Math.max(1, (doc.scrollHeight || document.body.scrollHeight) - window.innerHeight);
      const pct = Math.min(100, Math.max(0, Math.round((window.scrollY / total) * 100)));
      if (pct > maxScrollPct) maxScrollPct = pct;
      for (const m of [25, 50, 75, 90]) {
        if (pct >= m && !scrollSent.has(m)) {
          scrollSent.add(m);
          enqueue('scroll_milestone', { value_num: m });
        }
      }
      if (pct >= 35) maybeRevealFeedbackChip();
    });
  }, { passive: true });

  // Section attention observer
  const visibleSections = new Map();
  function setupSectionObserver() {
    if (typeof IntersectionObserver !== 'function') return;
    const targets = document.querySelectorAll('section[id], [data-bp-section], #goi-poko, #pricing, #download, #faq');
    if (!targets.length) return;
    const io = new IntersectionObserver(entries => {
      const now = Date.now();
      for (const entry of entries) {
        const secName = classifySection(entry.target);
        if (!secName) continue;
        if (entry.isIntersecting) {
          lastSection = secName;
          visibleSections.set(secName, now);
          if (secName === 'pricing' && !pricingSeen) {
            pricingSeen = true;
            enqueue('pricing_view', { section_id: secName });
          }
        } else if (visibleSections.has(secName)) {
          const elapsed = now - visibleSections.get(secName);
          visibleSections.delete(secName);
          if (elapsed >= 800 && elapsed < 600_000) {
            sectionDwell.set(secName, (sectionDwell.get(secName) || 0) + elapsed);
          }
        }
      }
    }, { threshold: 0.25 });
    targets.forEach(t => io.observe(t));
  }

  // Click tracking: CTA, outbound, download, demo, rage click, dead click
  let recentClicks = [];
  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target || target.closest('.bp-voc-root')) return;

    const now = Date.now();
    // 1. Rage click detection (>=3 clicks within 900ms & 40px)
    recentClicks = recentClicks.filter(c => now - c.t < 900);
    recentClicks.push({ t: now, x: event.clientX, y: event.clientY, el: target });
    const clustered = recentClicks.filter(c => Math.hypot(c.x - event.clientX, c.y - event.clientY) <= 40);
    if (clustered.length === 3) {
      enqueue('ux_friction', {
        element_key: 'rage_click',
        element_label: `${elementKey(target)} | ${safeLabel(target)}`.slice(0, 110),
        section_id: classifySection(target),
        value_num: clustered.length,
      });
    }

    const interactive = target.closest('a, button, summary, input, select, textarea, label, [role="button"], [tabindex]');
    if (!interactive) {
      // 2. Dead click detection on clickable-looking visual elements (img, h2, h3, .card, .badge)
      const visual = target.closest('img, figure, h2, h3, [class*="card"], [class*="badge"], [class*="pill"]');
      if (visual) {
        const beforeUrl = location.href;
        setTimeout(() => {
          if (location.href === beforeUrl) {
            enqueue('ux_friction', {
              element_key: 'dead_click',
              element_label: `${elementKey(visual)} | ${safeLabel(visual)}`.slice(0, 110),
              section_id: classifySection(visual),
            });
          }
        }, 120);
      }
      return;
    }

    const sec = classifySection(interactive);
    const label = safeLabel(interactive);
    const key = elementKey(interactive);
    const prodAttr = (
      interactive.getAttribute('data-product') ||
      interactive.getAttribute('data-select-product') ||
      interactive.getAttribute('data-track-product') ||
      interactive.getAttribute('data-sandbox-start') ||
      interactive.getAttribute('data-cart-add') ||
      ''
    ).toLowerCase();

    if (interactive.tagName === 'A') {
      const href = interactive.getAttribute('href') || '';
      if (href) {
        try {
          const u = new URL(href, location.origin);
          if (['tel:', 'mailto:'].includes(u.protocol) || /(zalo\.me|facebook\.com|m\.me|github\.com|youtube\.com|tiktok\.com)/i.test(u.hostname)) {
            enqueue('outbound_click', {
              section_id: sec,
              product_id: prodAttr || currentProduct,
              element_key: u.protocol === 'http:' || u.protocol === 'https:' ? u.hostname : u.protocol,
              element_label: label,
            });
          }
          if (interactive.hasAttribute('download') || /\.(zip|dmg|exe|xlsx|pdf)$/i.test(u.pathname)) {
            const dlProd = /mac/i.test(u.pathname) ? 'glance_mac' : (/win/i.test(u.pathname) ? 'glance_win' : (prodAttr || currentProduct));
            enqueue('download_start', {
              section_id: sec,
              product_id: dlProd,
              element_key: u.pathname.split('/').pop() || key,
              element_label: label,
            });
            flush(true);
            return;
          }
        } catch {}
      }
    }

    if (prodAttr) {
      enqueue('product_select', {
        section_id: sec,
        product_id: prodAttr,
        element_key: key,
        element_label: label,
      });
    }

    if (/sandbox|demo|trai-nghiem|dung-thu|xem-truoc|preview/i.test(`${key} ${label} ${interactive.getAttribute('href') || ''}`)) {
      enqueue('demo_interact', {
        section_id: sec,
        product_id: prodAttr || currentProduct,
        element_key: key,
        element_label: label,
      });
    }

    if (interactive.tagName === 'A' || interactive.tagName === 'BUTTON' || interactive.getAttribute('role') === 'button') {
      enqueue('cta_click', {
        section_id: sec,
        product_id: prodAttr || currentProduct,
        element_key: key,
        element_label: label,
      });
    }
  }, { capture: true, passive: true });

  // FAQ & install guide <details> toggle tracking
  document.addEventListener('toggle', (event) => {
    const det = event.target;
    if (!(det instanceof HTMLDetailsElement) || !det.open) return;
    const summary = det.querySelector('summary');
    enqueue('faq_open', {
      section_id: classifySection(det) || 'faq',
      element_key: elementKey(det),
      element_label: safeLabel(summary || det),
    });
  }, true);

  // Video demo watch tracking (play + 25/50/75/100%)
  function bindVideos() {
    document.querySelectorAll('video').forEach((video, idx) => {
      if (video.__bpBound) return;
      video.__bpBound = true;
      const seen = new Set();
      const vKey = video.id || video.getAttribute('data-product') || `video_${idx + 1}`;
      video.addEventListener('play', () => {
        if (seen.has('play')) return;
        seen.add('play');
        enqueue('demo_interact', {
          section_id: classifySection(video) || 'demo',
          element_key: `video_play:${vKey}`,
          element_label: video.getAttribute('aria-label') || vKey,
        });
      });
      video.addEventListener('timeupdate', () => {
        if (!video.duration || !Number.isFinite(video.duration)) return;
        const pct = Math.round((video.currentTime / video.duration) * 100);
        for (const m of [25, 50, 75, 100]) {
          if (pct >= m && !seen.has(m)) {
            seen.add(m);
            enqueue('demo_interact', {
              section_id: classifySection(video) || 'demo',
              element_key: `video_${m}:${vKey}`,
              element_label: vKey,
              value_num: m,
            });
          }
        }
      });
    });
  }

  // Form start, abandon, and submit (field names only — zero PII values)
  document.addEventListener('focusin', (event) => {
    const field = event.target instanceof Element ? event.target.closest('input, select, textarea') : null;
    if (!field || field.closest('.bp-voc-root')) return;
    const form = field.closest('form');
    const formKey = form ? elementKey(form) : 'standalone_form';
    const fieldName = field.getAttribute('name') || field.id || field.getAttribute('type') || 'field';
    if (!activeForm) {
      enqueue('form_start', {
        section_id: classifySection(field),
        element_key: formKey,
        element_label: fieldName,
      });
    }
    activeForm = { formKey, lastField: fieldName };
  }, true);

  document.addEventListener('submit', (event) => {
    const form = event.target instanceof HTMLFormElement ? event.target : null;
    if (!form || form.closest('.bp-voc-root')) return;
    formSubmitted = true;
    activeForm = null;
    const key = elementKey(form);
    const isCheckout = /checkout|payos|order|thanh-toan|dat-hang|donate|ung-ho/i.test(`${key} ${location.pathname}`);
    enqueue(isCheckout ? 'checkout_submit' : 'cta_click', {
      section_id: classifySection(form),
      element_key: key,
      element_label: 'form_submit',
    });
    flush(true);
  }, true);

  // Runtime JS error capture
  window.addEventListener('error', (event) => {
    const msg = String(event.message || 'script_error').slice(0, 100);
    enqueue('ux_friction', {
      element_key: 'js_error',
      element_label: msg,
    });
  });
  window.addEventListener('unhandledrejection', (event) => {
    const msg = String(event.reason?.message || event.reason || 'promise_rejection').slice(0, 100);
    enqueue('ux_friction', {
      element_key: 'js_error',
      element_label: msg,
    });
  });

  // SPA navigation detection (Next.js App Router, KingKong SPA)
  const origPushState = history.pushState;
  const origReplaceState = history.replaceState;
  history.pushState = function (...args) {
    const out = origPushState.apply(this, args);
    setTimeout(() => { trackPageView(true); bindVideos(); setupSectionObserver(); }, 0);
    return out;
  };
  history.replaceState = function (...args) {
    const out = origReplaceState.apply(this, args);
    setTimeout(() => { trackPageView(true); }, 0);
    return out;
  };
  window.addEventListener('popstate', () => { trackPageView(true); bindVideos(); setupSectionObserver(); });
  window.addEventListener('hashchange', () => {
    const nextProd = inferProductId(siteId, location.pathname, location.search, location.hash);
    if (nextProd && nextProd !== currentProduct) {
      currentProduct = nextProd;
      enqueue('product_view', { product_id: nextProd });
    }
    if (/#\/buy\//.test(location.hash || '')) {
      enqueue('checkout_start', { product_id: currentProduct });
    }
  });

  // Voice-of-Customer unobtrusive 1-click feedback chip
  let vocRoot = null;
  let vocRevealed = false;
  function maybeRevealFeedbackChip() {
    if (!enableFeedback || vocRevealed || storageGet(sessionStorage, FEEDBACK_DONE_KEY) === '1') return;
    if (/^\/(admin|quan-tri|nguoi-thue|tenant|app)(\/|$)/.test(location.pathname)) return;
    vocRevealed = true;
    buildFeedbackWidget();
  }

  function buildFeedbackWidget() {
    if (vocRoot || !document.body) return;
    const root = document.createElement('div');
    root.className = 'bp-voc-root';
    root.setAttribute('data-bp-site', siteId);

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'bp-voc-chip';
    trigger.textContent = 'Góp ý';
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', 'Gửi góp ý nhanh về trang này');

    const panel = document.createElement('div');
    panel.className = 'bp-voc-panel';
    panel.hidden = true;

    const head = document.createElement('div');
    head.className = 'bp-voc-head';
    const title = document.createElement('strong');
    title.textContent = 'Trải nghiệm trang này thế nào?';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'bp-voc-close';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', 'Đóng');
    head.append(title, closeBtn);

    const sentiments = document.createElement('div');
    sentiments.className = 'bp-voc-row';
    let selectedSentiment = '';
    let selectedReason = '';

    const sentOpts = [
      { code: 'good', label: 'Rõ, hữu ích' },
      { code: 'not_buying', label: 'Còn phân vân' },
      { code: 'bug', label: 'Gặp lỗi' },
    ];
    const sentBtns = sentOpts.map(opt => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bp-voc-opt';
      b.textContent = opt.label;
      b.addEventListener('click', () => {
        selectedSentiment = opt.code;
        sentBtns.forEach(x => x.classList.toggle('is-active', x === b));
      });
      sentiments.append(b);
      return b;
    });

    const reasons = document.createElement('div');
    reasons.className = 'bp-voc-reasons';
    const reasonOpts = [
      { code: 'price_high', label: 'Giá chưa hợp' },
      { code: 'unclear_value', label: 'Chưa rõ cách dùng' },
      { code: 'need_trial', label: 'Muốn dùng thử thêm' },
      { code: 'missing_feature', label: 'Chưa đúng nhu cầu' },
      { code: 'bug_or_ux', label: 'Khó thao tác' },
    ];
    const reasonBtns = reasonOpts.map(opt => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bp-voc-tag';
      b.textContent = opt.label;
      b.addEventListener('click', () => {
        selectedReason = selectedReason === opt.code ? '' : opt.code;
        reasonBtns.forEach(x => x.classList.toggle('is-active', x === b && selectedReason === opt.code));
      });
      reasons.append(b);
      return b;
    });

    const input = document.createElement('textarea');
    input.className = 'bp-voc-input';
    input.rows = 2;
    input.maxLength = 280;
    input.placeholder = 'Ghi ngắn gọn nếu bạn muốn góp ý thêm (không cần điền thông tin cá nhân)';

    const submit = document.createElement('button');
    submit.type = 'button';
    submit.className = 'bp-voc-submit';
    submit.textContent = 'Gửi góp ý';

    const status = document.createElement('p');
    status.className = 'bp-voc-status';
    status.hidden = true;

    submit.addEventListener('click', async () => {
      if (!selectedSentiment && !selectedReason && !input.value.trim()) {
        status.textContent = 'Chọn nhanh 1 mục trước khi gửi.';
        status.hidden = false;
        return;
      }
      submit.disabled = true;
      try {
        await fetch(`${endpoint}/v1/fb`, {
          method: 'POST',
          mode: 'cors',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify({
            site_id: siteId,
            session_id: sessionId,
            visitor_id: visitorId,
            page_path: location.pathname || '/',
            product_id: currentProduct || '',
            trigger_type: 'manual_chip',
            sentiment: selectedSentiment || (selectedReason ? 'not_buying' : 'neutral'),
            reason_code: selectedReason,
            comment_text: input.value.trim(),
            active_seconds_before: activeSecondsNow(),
            is_internal: isInternal,
          }),
        });
        storageSet(sessionStorage, FEEDBACK_DONE_KEY, '1');
        status.textContent = 'Cảm ơn bạn đã góp ý.';
        status.hidden = false;
        setTimeout(() => { root.remove(); }, 1500);
      } catch {
        status.textContent = 'Chưa gửi được, bạn thử lại nhé.';
        status.hidden = false;
        submit.disabled = false;
      }
    });

    trigger.addEventListener('click', () => {
      const opening = panel.hidden;
      panel.hidden = !opening;
      trigger.setAttribute('aria-expanded', String(opening));
    });
    closeBtn.addEventListener('click', () => {
      panel.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
    });

    panel.append(head, sentiments, reasons, input, submit, status);
    root.append(panel, trigger);
    document.body.append(root);
    vocRoot = root;
  }

  // Public API for site-specific event bridges
  window.bizPulse = {
    siteId,
    sessionId,
    isInternal,
    track(eventName, opts = {}) {
      const normalizedMap = {
        hero_cta: 'cta_click',
        sandbox_open: 'demo_interact',
        pricing_view: 'pricing_view',
        cart_add: 'product_select',
        checkout_open: 'checkout_start',
        template_select: 'product_select',
        combo_click: 'product_select',
        zalo_fab_click: 'outbound_click',
        click_download_mac: 'download_start',
        click_download_win: 'download_start',
        plan_selected: 'product_select',
        checkout_view: 'checkout_start',
        demo_view: 'demo_interact',
        lead_started: 'form_start',
        lead_submitted: 'conversion',
        contact_click: 'outbound_click',
      };
      const canonical = normalizedMap[eventName] || eventName;
      enqueue(canonical, {
        product_id: opts.product_id || opts.productId || opts.product || opts.plan || '',
        section_id: opts.section_id || opts.section || '',
        element_key: opts.element_key || eventName,
        element_label: opts.element_label || opts.label || opts.source || '',
        value_num: Number(opts.value_num ?? opts.total ?? opts.amount ?? 0) || 0,
        meta: opts,
      });
      if (['download_start', 'checkout_submit', 'conversion'].includes(canonical)) {
        flush(true);
      }
    },
    identifyProduct(productId) {
      if (typeof productId === 'string' && productId.trim()) {
        currentProduct = productId.trim().toLowerCase();
      }
    },
    flush() { flush(false); },
  };

  function boot() {
    trackPageView(false);
    setupSectionObserver();
    bindVideos();
    setTimeout(maybeRevealFeedbackChip, 12000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
