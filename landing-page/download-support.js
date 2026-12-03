(() => {
  const downloads = new Map([
    ['Glance-macOS-1.0.2.zip', 'mac'],
    ['Glance-Windows.zip', 'windows']
  ]);
  document.addEventListener('click', event => {
    const link = event.target.closest('a[download]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const fileUrl = new URL(link.href, location.href);
    const file = downloads.get(fileUrl.pathname.split('/').pop());
    if (!file) return;
    if (typeof window.glanceTrack === 'function') {
      window.glanceTrack(file === 'windows' ? 'click_download_win' : 'click_download_mac');
    }
    // A cross-origin file cannot be started later without a click. Let this
    // click download it. Same-origin files still pass through the support page.
    if (fileUrl.origin !== location.origin) return;
    event.preventDefault();
    location.assign(`ung-ho.html?file=${file}`);
  });
})();
