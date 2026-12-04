(() => {
  window.va = window.va || function () {
    (window.vaq = window.vaq || []).push(arguments);
  };

  window.glanceTrack = function glanceTrack(name, data) {
    if (!name) return;
    try {
      window.va('event', data && typeof data === 'object' ? { name, data } : { name });
      if (window.bizPulse && typeof window.bizPulse.track === 'function') {
        window.bizPulse.track(name, data && typeof data === 'object' ? data : {});
      }
    } catch {
      // Never block user interactions on analytics failures.
    }
  };

  const isLocal =
    location.protocol === 'file:' ||
    /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/i.test(location.hostname);

  if (!isLocal) {
    const script = document.createElement('script');
    script.defer = true;
    script.src = '/_vercel/insights/script.js';
    script.onerror = () => {};
    document.head.appendChild(script);
  }
})();
