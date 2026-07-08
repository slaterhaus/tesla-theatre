'use strict';

const STORAGE_KEY = 'tesla-theatre-config';

const PRESETS = [
  { id: 'prime-video', name: 'Prime Video', url: 'https://www.primevideo.com', color: '#00A8E1' },
  { id: 'hbo-max', name: 'HBO Max', url: 'https://play.hbomax.com', color: '#7B2BF9' },
  { id: 'crunchyroll', name: 'Crunchyroll', url: 'https://www.crunchyroll.com', color: '#F47521' },
  { id: 'marquee-tv', name: 'Marquee TV', url: 'https://www.marquee.tv', color: '#008C95' },
  { id: 'apple-tv', name: 'Apple TV', url: 'https://tv.apple.com', color: '#1D1D1F' },
  { id: 'libby', name: 'Libby', url: 'https://libbyapp.com', color: '#B5338A' },
  { id: 'peacock', name: 'Peacock', url: 'https://www.peacocktv.com', color: '#05122B' },
];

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

function visibleServices(presets, config) {
  return presets
    .filter((p) => !config.hiddenPresetIds.includes(p.id))
    .concat(config.customServices);
}

function initApp() {
  const grid = document.getElementById('grid');

  function readStorage() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      return null;
    }
  }

  const config = loadConfig(readStorage());

  function makeTile(svc) {
    const el = document.createElement('a');
    el.href = buildRedirectUrl(svc.url);
    el.className = 'tile';
    el.style.background = svc.color;
    const label = document.createElement('span');
    label.className = 'tile-label';
    label.textContent = svc.name;
    el.appendChild(label);
    return el;
  }

  function render() {
    grid.innerHTML = '';
    visibleServices(PRESETS, config).forEach((svc) => {
      grid.appendChild(makeTile(svc));
    });
  }

  render();
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', initApp);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    buildRedirectUrl,
    normalizeUrl,
    loadConfig,
    visibleServices,
    STORAGE_KEY,
    PRESETS,
  };
}
