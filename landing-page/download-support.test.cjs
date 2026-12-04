'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { VERSION, FILES, LINUX_URL, detectPlatform, buildDownloadMeta } = require('./download-support.js');

test('detects macOS and prioritizes Mac universal package', () => {
  const info = detectPlatform({
    platform: 'MacIntel',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    maxTouchPoints: 0
  });
  assert.equal(info.os, 'mac');
  const meta = buildDownloadMeta({ ...info, archLabel: 'Apple Silicon' });
  assert.equal(meta.smartHref, FILES.mac);
  assert.equal(meta.smartDownload, true);
  assert.equal(meta.preferred, 'mac');
  assert.match(meta.smartFullLabel, /Apple Silicon/);
  assert.match(meta.requirements, new RegExp(`v${VERSION}`));
});

test('detects Windows 64-bit and prioritizes Glance-Windows.zip', () => {
  const info = detectPlatform({
    userAgentDataPlatform: 'Windows',
    platform: 'Win32',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    maxTouchPoints: 0
  });
  assert.equal(info.os, 'windows');
  assert.equal(info.archLabel, '64-bit');
  const meta = buildDownloadMeta({ ...info, osDetail: 'Windows 11' });
  assert.equal(meta.smartHref, FILES.windows);
  assert.equal(meta.smartDownload, true);
  assert.equal(meta.preferred, 'windows');
  assert.match(meta.requirements, /Windows 11 64-bit/);
});

test('warns politely when 32-bit Windows is detected', () => {
  const meta = buildDownloadMeta({
    os: 'windows',
    label: 'Windows',
    osDetail: 'Windows 10',
    archLabel: '32-bit'
  });
  assert.match(meta.requirements, /yêu cầu Windows 64-bit/i);
});

test('detects Linux and routes to Linux installation guide', () => {
  const info = detectPlatform({
    platform: 'Linux x86_64',
    userAgent: 'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0',
    maxTouchPoints: 0
  });
  assert.equal(info.os, 'linux');
  const meta = buildDownloadMeta(info);
  assert.equal(meta.smartHref, LINUX_URL);
  assert.equal(meta.smartDownload, false);
  assert.equal(meta.preferred, 'linux');
});

test('detects iPadOS desktop UA and Android as mobile without forcing desktop zip download', () => {
  const ipad = detectPlatform({
    platform: 'MacIntel',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
    maxTouchPoints: 5
  });
  assert.equal(ipad.os, 'mobile');
  assert.equal(ipad.mobileType, 'ios');
  assert.equal(buildDownloadMeta(ipad).smartDownload, false);

  const android = detectPlatform({
    platform: 'Linux armv81',
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36',
    maxTouchPoints: 5
  });
  assert.equal(android.os, 'mobile');
  assert.equal(android.mobileType, 'android');
  assert.equal(buildDownloadMeta(android).smartDownload, false);
});
