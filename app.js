'use strict';

const STORAGE_KEY = 'tesla-theatre-config';

function buildRedirectUrl(url) {
  return 'https://www.youtube.com/redirect?q=' + encodeURIComponent(url);
}

function normalizeUrl(input) {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : 'https://' + trimmed;
  try {
    const parsed = new URL(withScheme);
    if (!parsed.hostname.includes('.')) return null;
    return parsed.href;
  } catch (e) {
    return null;
  }
}

function loadConfig(raw) {
  let parsed = null;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    parsed = null;
  }
  if (!parsed || typeof parsed !== 'object') parsed = {};
  return {
    hiddenPresetIds: Array.isArray(parsed.hiddenPresetIds) ? parsed.hiddenPresetIds : [],
    customServices: Array.isArray(parsed.customServices) ? parsed.customServices : [],
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { buildRedirectUrl, normalizeUrl, loadConfig, STORAGE_KEY };
}
