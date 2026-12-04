(() => {
  const VERSION = '1.0.3';
  const FILES = {
    mac: `/assets/product/Glance-macOS-${VERSION}.zip`,
    windows: '/assets/product/Glance-Windows.zip'
  };
  const LINUX_URL = 'https://github.com/daichunghy/Glance/tree/main/linux';

  const DOWNLOAD_FILENAME_MAP = new Map([
    [`Glance-macOS-${VERSION}.zip`, 'mac'],
    ['Glance-macOS-1.0.2.zip', 'mac'],
    ['Glance-Windows.zip', 'windows']
  ]);

  function detectPlatform(env = {}) {
    const uaDataPlatform = String(env.userAgentDataPlatform || '');
    const platform = String(uaDataPlatform || env.platform || '');
    const ua = String(env.userAgent || '');
    const touchPoints = Number(env.maxTouchPoints || 0);

    const isIPadDesktopUA = platform === 'MacIntel' && touchPoints > 1;
    const isIOS = isIPadDesktopUA || /iPhone|iPad|iPod/i.test(ua);
    if (isIOS) {
      return {
        os: 'mobile',
        mobileType: 'ios',
        label: 'iPhone / iPad',
        osDetail: 'iOS / iPadOS',
        archLabel: null
      };
    }

    if (/Android/i.test(ua)) {
      return {
        os: 'mobile',
        mobileType: 'android',
        label: 'Android',
        osDetail: 'Android',
        archLabel: null
      };
    }

    if (/win/i.test(platform) || /Windows/i.test(ua)) {
      const is64 = /WOW64|Win64|x64|AMD64|ARM64/i.test(ua);
      const isArm = /ARM64/i.test(ua);
      return {
        os: 'windows',
        label: 'Windows',
        osDetail: 'Windows 10/11',
        archLabel: isArm ? 'ARM64' : (is64 ? '64-bit' : null)
      };
    }

    if (/Mac/i.test(platform) || /Macintosh/i.test(ua)) {
      return {
        os: 'mac',
        label: 'Mac',
        osDetail: 'macOS',
        archLabel: null
      };
    }

    if (/Linux|X11|CrOS/i.test(platform) || /Linux|CrOS/i.test(ua)) {
      return {
        os: 'linux',
        label: 'Linux',
        osDetail: 'Linux',
        archLabel: null
      };
    }

    return {
      os: 'unknown',
      label: null,
      osDetail: null,
      archLabel: null
    };
  }

  function detectMacGpuArch() {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) return null;
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = debugInfo
        ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '')
        : String(gl.getParameter(gl.RENDERER) || '');
      if (/Apple\s*(M\d|GPU)/i.test(renderer)) return 'Apple Silicon';
      if (/Intel/i.test(renderer)) return 'Intel';
    } catch {
      // Ignore WebGL restrictions.
    }
    return null;
  }

  async function refinePlatformAsync(base) {
    const refined = { ...base };
    try {
      const uaData = navigator.userAgentData;
      if (uaData && typeof uaData.getHighEntropyValues === 'function') {
        const hints = await uaData.getHighEntropyValues(['architecture', 'bitness', 'platformVersion']);
        if (refined.os === 'mac') {
          if (hints.architecture === 'arm') refined.archLabel = 'Apple Silicon';
          else if (hints.architecture === 'x86') refined.archLabel = 'Intel';
        } else if (refined.os === 'windows') {
          const major = parseInt(String(hints.platformVersion || '').split('.')[0], 10);
          if (Number.isFinite(major) && major >= 13) refined.osDetail = 'Windows 11';
          else if (Number.isFinite(major) && major > 0) refined.osDetail = 'Windows 10';
          if (hints.bitness === '64') {
            refined.archLabel = hints.architecture === 'arm' ? 'ARM64' : '64-bit';
          } else if (hints.bitness === '32') {
            refined.archLabel = '32-bit';
          }
        }
      }
    } catch {
      // High-entropy hints are optional.
    }

    if (refined.os === 'mac' && !refined.archLabel) {
      refined.archLabel = detectMacGpuArch();
    }
    return refined;
  }

  function buildDownloadMeta(info) {
    if (info.os === 'mac') {
      const chip = info.archLabel ? ` (${info.archLabel})` : '';
      return {
        smartHref: FILES.mac,
        smartDownload: true,
        smartShortLabel: 'Tải cho Mac',
        smartFullLabel: info.archLabel ? `Tải cho Mac (${info.archLabel})` : 'Tải cho Mac (Apple Silicon & Intel)',
        requirements: `Đã tự động nhận diện: máy Mac${chip} · Bản Universal v${VERSION} (macOS 13+)`,
        preferred: 'mac'
      };
    }

    if (info.os === 'windows') {
      const arch = info.archLabel ? ` ${info.archLabel}` : '';
      const bitNote = info.archLabel === '32-bit'
        ? ' · Lưu ý: Glance.exe yêu cầu Windows 64-bit.'
        : ' · Kèm Glance.exe, không cần Python';
      return {
        smartHref: FILES.windows,
        smartDownload: true,
        smartShortLabel: 'Tải cho Windows',
        smartFullLabel: 'Tải cho Windows (Glance.exe)',
        requirements: `Đã tự động nhận diện: ${info.osDetail}${arch} · Bản v${VERSION}${bitNote}`,
        preferred: 'windows'
      };
    }

    if (info.os === 'linux') {
      return {
        smartHref: LINUX_URL,
        smartDownload: false,
        smartExternal: true,
        smartShortLabel: 'Tải cho Linux',
        smartFullLabel: 'Xem bản Glance cho Linux',
        requirements: `Đã tự động nhận diện: Linux · Bản Glance Linux (Python/PyQt6) có sẵn trên GitHub.`,
        preferred: 'linux'
      };
    }

    if (info.os === 'mobile') {
      return {
        smartHref: null,
        smartDownload: false,
        smartShortLabel: 'Tải về',
        smartFullLabel: 'Xem bản Mac & Windows',
        requirements: `Bạn đang mở trên ${info.label} — Glance chạy trên máy tính Mac, Windows & Linux. Chọn đúng hệ điều hành máy tính của bạn bên trên.`,
        preferred: null
      };
    }

    return {
      smartHref: null,
      smartDownload: false,
      smartShortLabel: 'Tải về',
      smartFullLabel: 'Tải miễn phí',
      requirements: `Phiên bản v${VERSION} · Chọn bản cài đặt phù hợp với máy tính của bạn (macOS 13+ hoặc Windows 10/11).`,
      preferred: null
    };
  }

  function applySmartDownloads(info) {
    const meta = buildDownloadMeta(info);
    document.documentElement.dataset.detectedOs = info.os;

    document.querySelectorAll('[data-smart-download]').forEach(link => {
      if (meta.smartHref) {
        link.href = meta.smartHref;
        if (meta.smartDownload) {
          link.setAttribute('download', '');
          link.removeAttribute('target');
          link.removeAttribute('rel');
        } else {
          link.removeAttribute('download');
          if (meta.smartExternal) {
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
          }
        }
      } else {
        link.removeAttribute('download');
      }
      link.textContent = link.classList.contains('small') ? meta.smartShortLabel : meta.smartFullLabel;
    });

    const macButtons = [...document.querySelectorAll('.download-mac')];
    const winButtons = [...document.querySelectorAll('.download-windows')];
    const linuxButtons = [...document.querySelectorAll('.download-linux')];
    macButtons.forEach(btn => btn.classList.toggle('preferred-download', meta.preferred === 'mac'));
    winButtons.forEach(btn => btn.classList.toggle('preferred-download', meta.preferred === 'windows'));
    linuxButtons.forEach(btn => btn.classList.toggle('preferred-download', meta.preferred === 'linux'));

    const requirements = document.getElementById('download-requirements');
    if (requirements) {
      requirements.textContent = meta.requirements;
    }

    const macGuide = document.querySelector('.install-guides .install-card:not(.windows-install-card)');
    const winGuide = document.querySelector('.install-guides .windows-install-card');
    if (macGuide && winGuide) {
      if (info.os === 'mac') {
        macGuide.open = true;
        winGuide.open = false;
      } else if (info.os === 'windows') {
        winGuide.open = true;
        macGuide.open = false;
      }
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { VERSION, FILES, LINUX_URL, detectPlatform, buildDownloadMeta };
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const initialDevice = detectPlatform({
    userAgentDataPlatform: navigator.userAgentData?.platform,
    platform: navigator.platform,
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints
  });

  window.glanceVersion = VERSION;
  window.glanceFiles = FILES;
  window.glanceDevice = initialDevice;
  window.glanceDetectDevice = () => window.glanceDevice || initialDevice;

  applySmartDownloads(initialDevice);
  refinePlatformAsync(initialDevice).then(refined => {
    window.glanceDevice = refined;
    applySmartDownloads(refined);
  });

  document.addEventListener('click', event => {
    const link = event.target.closest('a[download]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.id === 'manual-download') return;

    const fileUrl = new URL(link.href, location.href);
    const file = DOWNLOAD_FILENAME_MAP.get(fileUrl.pathname.split('/').pop());
    if (!file) return;

    if (typeof window.glanceTrack === 'function') {
      window.glanceTrack(file === 'windows' ? 'click_download_win' : 'click_download_mac', {
        detected_os: window.glanceDevice?.os || 'unknown',
        version: VERSION
      });
    }

    if (fileUrl.origin !== location.origin) return;
    event.preventDefault();
    location.assign(`ung-ho.html?file=${file}`);
  });
})();
