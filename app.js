'use strict';

const STORAGE_KEY = 'tesla-theatre-config';

const PRESETS = [
  {id: 'prime-video', name: 'Prime Video', url: 'https://www.primevideo.com', color: '#00A8E1'},
  {id: 'hbo-max', name: 'HBO Max', url: 'https://play.hbomax.com', color: '#7B2BF9'},
  {id: 'crunchyroll', name: 'Crunchyroll', url: 'https://www.crunchyroll.com', color: '#F47521'},
  {id: 'marquee-tv', name: 'Marquee TV', url: 'https://www.marquee.tv', color: '#008C95'},
  {id: 'apple-tv', name: 'Apple TV', url: 'https://tv.apple.com', color: '#1D1D1F'},
  {id: 'libby', name: 'Libby', url: 'https://libbyapp.com', color: '#B5338A'},
  {id: 'peacock', name: 'Peacock', url: 'https://www.peacocktv.com', color: '#05122B'},
  {id: 'PBS Kids', name: 'PBS Kids', url: 'https://www.pbs.org/kids', color: '#00A8E1'},
  {id: "Kanopy", name: "Kanopy", url: "https://www.kanopy.com", color: "#B5338A"}
];

const SWATCHES = ['#E50914', '#F47521', '#FFB400', '#2BA640', '#00A8E1', '#7B2BF9', '#B5338A', '#4A5568'];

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

function addCustomService(config, name, urlInput, color) {
  const trimmedName = (name || '').trim();
  const url = normalizeUrl(urlInput);
  if (!trimmedName || !url) return null;
  const service = {id: 'c-' + Date.now(), name: trimmedName, url: url, color: color};
  return {
    hiddenPresetIds: config.hiddenPresetIds,
    customServices: config.customServices.concat([service]),
  };
}

function initApp() {
  const grid = document.getElementById('grid');
  const editToggle = document.getElementById('edit-toggle');
  const addForm = document.getElementById('add-form');
  const nameInput = document.getElementById('service-name');
  const urlInput = document.getElementById('service-url');
  const swatchRow = document.getElementById('swatch-row');
  const addButton = document.getElementById('add-button');
  const formError = document.getElementById('form-error');

  function readStorage() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      return null;
    }
  }

  let config = loadConfig(readStorage());
  let editMode = false;
  let selectedColor = SWATCHES[0];

  function saveConfig() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch (e) {
      /* storage unavailable: page keeps working for this session */
    }
  }

  function makeTile(svc) {
    let el;
    if (editMode) {
      el = document.createElement('div');
    } else {
      el = document.createElement('a');
      el.href = buildRedirectUrl(svc.url);
    }
    el.className = 'tile';
    el.style.background = svc.color;
    const label = document.createElement('span');
    label.className = 'tile-label';
    label.textContent = svc.name;
    el.appendChild(label);

    if (editMode) {
      const remove = document.createElement('button');
      remove.className = 'tile-remove';
      remove.type = 'button';
      remove.textContent = '✕';
      remove.addEventListener('click', () => {
        if (svc.id.indexOf('c-') === 0) {
          config.customServices = config.customServices.filter((c) => c.id !== svc.id);
        } else {
          config.hiddenPresetIds = config.hiddenPresetIds.concat([svc.id]);
        }
        saveConfig();
        render();
      });
      el.appendChild(remove);
    }
    return el;
  }

  function makeHiddenTile(preset) {
    const el = document.createElement('div');
    el.className = 'tile hidden-tile';
    el.style.background = preset.color;
    const label = document.createElement('span');
    label.className = 'tile-label';
    label.textContent = preset.name;
    el.appendChild(label);
    const restore = document.createElement('button');
    restore.className = 'tile-restore';
    restore.type = 'button';
    restore.textContent = '+';
    restore.addEventListener('click', () => {
      config.hiddenPresetIds = config.hiddenPresetIds.filter((id) => id !== preset.id);
      saveConfig();
      render();
    });
    el.appendChild(restore);
    return el;
  }

  function renderSwatches() {
    swatchRow.innerHTML = '';
    SWATCHES.forEach((color) => {
      const btn = document.createElement('button');
      btn.className = 'swatch' + (color === selectedColor ? ' selected' : '');
      btn.type = 'button';
      btn.style.background = color;
      btn.addEventListener('click', () => {
        selectedColor = color;
        renderSwatches();
      });
      swatchRow.appendChild(btn);
    });
  }

  function render() {
    grid.innerHTML = '';
    visibleServices(PRESETS, config).forEach((svc) => {
      grid.appendChild(makeTile(svc));
    });
    if (editMode) {
      PRESETS.filter((p) => config.hiddenPresetIds.includes(p.id)).forEach((p) => {
        grid.appendChild(makeHiddenTile(p));
      });
    }
    addForm.hidden = !editMode;
    editToggle.textContent = editMode ? 'Done' : 'Edit';
  }

  editToggle.addEventListener('click', () => {
    editMode = !editMode;
    formError.hidden = true;
    render();
  });

  addButton.addEventListener('click', () => {
    const updated = addCustomService(config, nameInput.value, urlInput.value, selectedColor);
    if (!updated) {
      formError.hidden = false;
      return;
    }
    formError.hidden = true;
    config = updated;
    saveConfig();
    nameInput.value = '';
    urlInput.value = '';
    render();
  });

  renderSwatches();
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
    addCustomService,
    STORAGE_KEY,
    PRESETS,
    SWATCHES,
  };
}
