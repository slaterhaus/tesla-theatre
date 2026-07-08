# Tesla Theatre Launcher Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static GitHub Pages site of large tap-friendly tiles that launch streaming services fullscreen in the Tesla browser via `https://www.youtube.com/redirect?q=<url>`, with user-added/hidden services persisted in localStorage.

**Architecture:** One page: `index.html` (markup) + `styles.css` (dark grid of branded tiles) + `app.js` (presets, pure logic functions, DOM rendering, edit mode). Pure logic is unit-tested with Node's built-in test runner; DOM behavior is verified manually in a browser. Deployed by pushing to a new public GitHub repo with Pages enabled.

**Tech Stack:** Vanilla HTML/CSS/JS, no build step, no dependencies. Node's built-in `node:test` for unit tests. `gh` CLI for repo + Pages setup.

## Global Constraints

- No build step, no package.json, no dependencies of any kind.
- Target Chromium 79 (oldest Tesla browser): do NOT use optional chaining (`?.`), nullish coalescing (`??`), `replaceChildren`, or the CSS `aspect-ratio` property. Object/array spread, `const`/`let`, arrow functions, template literals, and `Array.prototype.includes` are all fine.
- localStorage key is exactly `tesla-theatre-config`.
- Redirect prefix is exactly `https://www.youtube.com/redirect?q=` + `encodeURIComponent(targetUrl)`.
- `app.js` must be loadable both as a browser script and via Node `require()`: all DOM access lives inside `initApp()`, which only runs when `document` exists; exports are guarded by `typeof module !== 'undefined'`.
- Run tests with: `node --test test/` from the repo root.
- Spec: `docs/superpowers/specs/2026-07-07-tesla-theatre-launcher-design.md`.

---

### Task 1: Core logic — redirect URL, URL normalization, config loading

**Files:**
- Create: `app.js`
- Test: `test/app.test.js`

**Interfaces:**
- Consumes: nothing (first task).
- Produces:
  - `buildRedirectUrl(url: string): string` — returns the YouTube redirect wrapper URL.
  - `normalizeUrl(input: string): string | null` — trims, prepends `https://` when scheme missing, returns the parsed `URL.href` (note: bare domains gain a trailing `/`), or `null` when invalid. Hostnames without a dot are invalid.
  - `loadConfig(raw: string | null): { hiddenPresetIds: string[], customServices: object[] }` — parses stored JSON, falling back to empty defaults per-field on any error or shape mismatch. Never throws.
  - Constant `STORAGE_KEY = 'tesla-theatre-config'`.

- [ ] **Step 1: Write the failing tests**

Create `test/app.test.js`:

```js
'use strict';

const test = require('node:test');
const assert = require('node:assert');

const {
  buildRedirectUrl,
  normalizeUrl,
  loadConfig,
  STORAGE_KEY,
} = require('../app.js');

test('STORAGE_KEY is the spec value', () => {
  assert.strictEqual(STORAGE_KEY, 'tesla-theatre-config');
});

test('buildRedirectUrl wraps and encodes the target URL', () => {
  assert.strictEqual(
    buildRedirectUrl('https://www.primevideo.com'),
    'https://www.youtube.com/redirect?q=https%3A%2F%2Fwww.primevideo.com'
  );
});

test('buildRedirectUrl encodes query strings in the target', () => {
  assert.strictEqual(
    buildRedirectUrl('https://example.com/watch?a=1&b=2'),
    'https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com%2Fwatch%3Fa%3D1%26b%3D2'
  );
});

test('normalizeUrl prepends https:// when scheme is missing', () => {
  assert.strictEqual(normalizeUrl('dropout.tv'), 'https://dropout.tv/');
});

test('normalizeUrl keeps an explicit http scheme', () => {
  assert.strictEqual(normalizeUrl('http://example.com/path'), 'http://example.com/path');
});

test('normalizeUrl trims whitespace', () => {
  assert.strictEqual(normalizeUrl('  https://example.com  '), 'https://example.com/');
});

test('normalizeUrl rejects empty and whitespace-only input', () => {
  assert.strictEqual(normalizeUrl(''), null);
  assert.strictEqual(normalizeUrl('   '), null);
});

test('normalizeUrl rejects unparseable input', () => {
  assert.strictEqual(normalizeUrl('not a url'), null);
});

test('normalizeUrl rejects hostnames without a dot', () => {
  assert.strictEqual(normalizeUrl('localhost'), null);
});

test('loadConfig returns defaults for null input', () => {
  assert.deepStrictEqual(loadConfig(null), { hiddenPresetIds: [], customServices: [] });
});

test('loadConfig returns defaults for corrupt JSON', () => {
  assert.deepStrictEqual(loadConfig('{oops'), { hiddenPresetIds: [], customServices: [] });
});

test('loadConfig returns defaults for non-object JSON', () => {
  assert.deepStrictEqual(loadConfig('"hello"'), { hiddenPresetIds: [], customServices: [] });
});

test('loadConfig passes through a valid config', () => {
  const stored = JSON.stringify({
    hiddenPresetIds: ['peacock'],
    customServices: [{ id: 'c-1', name: 'Dropout', url: 'https://dropout.tv/', color: '#FFB400' }],
  });
  assert.deepStrictEqual(loadConfig(stored), {
    hiddenPresetIds: ['peacock'],
    customServices: [{ id: 'c-1', name: 'Dropout', url: 'https://dropout.tv/', color: '#FFB400' }],
  });
});

test('loadConfig repairs wrong-typed fields individually', () => {
  const stored = JSON.stringify({ hiddenPresetIds: 'nope', customServices: [{ id: 'c-1' }] });
  assert.deepStrictEqual(loadConfig(stored), {
    hiddenPresetIds: [],
    customServices: [{ id: 'c-1' }],
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/` (from `/Users/thomasslater/projects/tesla-theatre`)
Expected: FAIL — `Cannot find module '../app.js'`.

- [ ] **Step 3: Write the implementation**

Create `app.js`:

```js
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/`
Expected: PASS — 14 tests, 0 failures.

- [ ] **Step 5: Commit**

```bash
git add app.js test/app.test.js
git commit -m "feat: core logic for redirect URLs, URL normalization, config loading"
```

---

### Task 2: Page shell and launch-mode tile grid

**Files:**
- Create: `index.html`
- Create: `styles.css`
- Modify: `app.js` (add `PRESETS`, `visibleServices`, `initApp` with launch-mode rendering; extend exports)
- Test: `test/app.test.js` (append tests)

**Interfaces:**
- Consumes: `buildRedirectUrl`, `loadConfig`, `STORAGE_KEY` from Task 1.
- Produces:
  - `PRESETS: Array<{id, name, url, color}>` — 7 services, ids: `prime-video`, `hbo-max`, `crunchyroll`, `marquee-tv`, `apple-tv`, `libby`, `peacock`.
  - `visibleServices(presets, config): Array<service>` — presets minus hidden ones, then custom services appended in order.
  - `initApp()` — reads config, renders the grid; runs on `DOMContentLoaded` in browsers.
  - DOM contract used by Task 3: elements with ids `grid`, `edit-toggle`, `add-form`, `service-name`, `service-url`, `swatch-row`, `add-button`, `form-error`; tile CSS class `tile`.

- [ ] **Step 1: Write the failing tests**

Append to `test/app.test.js`:

```js
const { PRESETS, visibleServices } = require('../app.js');

test('PRESETS contains the 7 spec services in order', () => {
  assert.deepStrictEqual(
    PRESETS.map((p) => p.id),
    ['prime-video', 'hbo-max', 'crunchyroll', 'marquee-tv', 'apple-tv', 'libby', 'peacock']
  );
  PRESETS.forEach((p) => {
    assert.ok(p.name, p.id + ' has a name');
    assert.match(p.url, /^https:\/\//, p.id + ' has an https url');
    assert.match(p.color, /^#[0-9A-Fa-f]{6}$/, p.id + ' has a hex color');
  });
});

test('visibleServices filters hidden presets and appends customs', () => {
  const custom = { id: 'c-1', name: 'Dropout', url: 'https://dropout.tv/', color: '#FFB400' };
  const config = { hiddenPresetIds: ['peacock', 'libby'], customServices: [custom] };
  const result = visibleServices(PRESETS, config);
  assert.deepStrictEqual(
    result.map((s) => s.id),
    ['prime-video', 'hbo-max', 'crunchyroll', 'marquee-tv', 'apple-tv', 'c-1']
  );
});

test('visibleServices with default config returns all presets', () => {
  const config = { hiddenPresetIds: [], customServices: [] };
  assert.deepStrictEqual(visibleServices(PRESETS, config), PRESETS);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/`
Expected: FAIL — the 3 new tests fail (`PRESETS` / `visibleServices` are `undefined`); the 14 Task 1 tests still pass.

- [ ] **Step 3: Implement PRESETS and visibleServices**

In `app.js`, insert after the `STORAGE_KEY` line:

```js
const PRESETS = [
  { id: 'prime-video', name: 'Prime Video', url: 'https://www.primevideo.com', color: '#00A8E1' },
  { id: 'hbo-max', name: 'HBO Max', url: 'https://play.hbomax.com', color: '#7B2BF9' },
  { id: 'crunchyroll', name: 'Crunchyroll', url: 'https://www.crunchyroll.com', color: '#F47521' },
  { id: 'marquee-tv', name: 'Marquee TV', url: 'https://www.marquee.tv', color: '#008C95' },
  { id: 'apple-tv', name: 'Apple TV', url: 'https://tv.apple.com', color: '#1D1D1F' },
  { id: 'libby', name: 'Libby', url: 'https://libbyapp.com', color: '#B5338A' },
  { id: 'peacock', name: 'Peacock', url: 'https://www.peacocktv.com', color: '#05122B' },
];
```

(Brand colors are approximations; they are cosmetic.)

Insert after `loadConfig`:

```js
function visibleServices(presets, config) {
  return presets
    .filter((p) => !config.hiddenPresetIds.includes(p.id))
    .concat(config.customServices);
}
```

Replace the exports block at the bottom of `app.js` with:

```js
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/`
Expected: PASS — 17 tests, 0 failures.

- [ ] **Step 5: Add initApp with launch-mode rendering**

In `app.js`, insert between `visibleServices` and the exports block:

```js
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
```

- [ ] **Step 6: Create index.html**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Tesla Theatre</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <header>
    <h1>Theatre</h1>
    <button id="edit-toggle" type="button">Edit</button>
  </header>
  <main id="grid"></main>
  <section id="add-form" hidden>
    <h2>Add a service</h2>
    <div class="form-row">
      <input id="service-name" type="text" placeholder="Name" autocomplete="off">
      <input id="service-url" type="text" placeholder="URL (e.g. dropout.tv)" autocomplete="off">
    </div>
    <div id="swatch-row"></div>
    <button id="add-button" type="button">Add</button>
    <p id="form-error" hidden>Enter a name and a valid URL.</p>
  </section>
  <script src="app.js"></script>
</body>
</html>
```

(`edit-toggle` and the `add-form` section are inert until Task 3 wires them up.)

- [ ] **Step 7: Create styles.css**

```css
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  background: #0b0e14;
  color: #e8eaf0;
  font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  min-height: 100vh;
  padding: 24px 32px 48px;
}

header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
}

h1 {
  font-size: 1.6rem;
  font-weight: 600;
  letter-spacing: 0.04em;
}

#edit-toggle {
  background: #232838;
  color: #e8eaf0;
  border: 1px solid #3a4157;
  border-radius: 10px;
  font-size: 1.1rem;
  padding: 10px 24px;
  cursor: pointer;
}

#grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 20px;
}

.tile {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 140px;
  border-radius: 16px;
  text-decoration: none;
  color: #ffffff;
}

.tile-label {
  font-size: 1.7rem;
  font-weight: 700;
  text-align: center;
  padding: 0 12px;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
}

.tile.hidden-tile {
  opacity: 0.35;
}

.tile-remove,
.tile-restore {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 44px;
  height: 44px;
  border-radius: 22px;
  border: none;
  background: rgba(0, 0, 0, 0.55);
  color: #ffffff;
  font-size: 1.3rem;
  cursor: pointer;
}

#add-form {
  margin-top: 36px;
  max-width: 640px;
}

#add-form h2 {
  font-size: 1.2rem;
  font-weight: 600;
  margin-bottom: 14px;
}

.form-row {
  display: flex;
  gap: 12px;
  margin-bottom: 14px;
}

.form-row input {
  flex: 1;
  background: #161b26;
  color: #e8eaf0;
  border: 1px solid #3a4157;
  border-radius: 10px;
  font-size: 1.1rem;
  padding: 12px 14px;
}

#swatch-row {
  display: flex;
  gap: 10px;
  margin-bottom: 16px;
}

.swatch {
  width: 44px;
  height: 44px;
  border-radius: 22px;
  border: 3px solid transparent;
  cursor: pointer;
}

.swatch.selected {
  border-color: #ffffff;
}

#add-button {
  background: #2f6fed;
  color: #ffffff;
  border: none;
  border-radius: 10px;
  font-size: 1.1rem;
  padding: 12px 32px;
  cursor: pointer;
}

#form-error {
  color: #ff7676;
  margin-top: 12px;
}
```

- [ ] **Step 8: Verify in a browser**

Run: `open index.html` (or serve with `python3 -m http.server 8123` and open `http://localhost:8123`).

Verify:
1. Dark page with header "Theatre", an Edit button, and 7 colored tiles: Prime Video, HBO Max, Crunchyroll, Marquee TV, Apple TV, Libby, Peacock.
2. Hovering/inspecting a tile shows an href of the form `https://www.youtube.com/redirect?q=https%3A%2F%2F...`.
3. The add form is not visible.
4. No console errors.

- [ ] **Step 9: Run full test suite**

Run: `node --test test/`
Expected: PASS — 17 tests, 0 failures.

- [ ] **Step 10: Commit**

```bash
git add index.html styles.css app.js test/app.test.js
git commit -m "feat: launcher page with preset tiles and redirect links"
```

---

### Task 3: Edit mode — hide/restore presets, add/delete custom services, persistence

**Files:**
- Modify: `app.js` (add `SWATCHES`, `addCustomService`; extend `initApp` with edit mode; extend exports)
- Test: `test/app.test.js` (append tests)

**Interfaces:**
- Consumes: everything from Tasks 1–2, including the DOM ids listed in Task 2 (`grid`, `edit-toggle`, `add-form`, `service-name`, `service-url`, `swatch-row`, `add-button`, `form-error`).
- Produces:
  - `SWATCHES: string[]` — 8 hex colors for custom tiles.
  - `addCustomService(config, name, urlInput, color): config | null` — returns a NEW config with the service appended (id `'c-' + Date.now()`, url normalized via `normalizeUrl`), or `null` when name or URL is invalid. Does not mutate the input config.
  - Custom service ids always start with `'c-'`; no preset id does. The remove handler relies on this to distinguish delete-custom from hide-preset.

- [ ] **Step 1: Write the failing tests**

Append to `test/app.test.js`:

```js
const { SWATCHES, addCustomService } = require('../app.js');

test('SWATCHES has 8 hex colors', () => {
  assert.strictEqual(SWATCHES.length, 8);
  SWATCHES.forEach((c) => assert.match(c, /^#[0-9A-Fa-f]{6}$/));
});

test('addCustomService appends a normalized custom service', () => {
  const config = { hiddenPresetIds: ['peacock'], customServices: [] };
  const result = addCustomService(config, '  Dropout ', 'dropout.tv', '#FFB400');
  assert.strictEqual(result.customServices.length, 1);
  const svc = result.customServices[0];
  assert.strictEqual(svc.name, 'Dropout');
  assert.strictEqual(svc.url, 'https://dropout.tv/');
  assert.strictEqual(svc.color, '#FFB400');
  assert.match(svc.id, /^c-\d+$/);
  assert.deepStrictEqual(result.hiddenPresetIds, ['peacock']);
});

test('addCustomService rejects an empty name', () => {
  const config = { hiddenPresetIds: [], customServices: [] };
  assert.strictEqual(addCustomService(config, '   ', 'dropout.tv', '#FFB400'), null);
});

test('addCustomService rejects an invalid URL', () => {
  const config = { hiddenPresetIds: [], customServices: [] };
  assert.strictEqual(addCustomService(config, 'Dropout', 'not a url', '#FFB400'), null);
});

test('addCustomService does not mutate the input config', () => {
  const config = { hiddenPresetIds: [], customServices: [] };
  addCustomService(config, 'Dropout', 'dropout.tv', '#FFB400');
  assert.strictEqual(config.customServices.length, 0);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/`
Expected: FAIL — the 5 new tests fail (`SWATCHES` / `addCustomService` are `undefined`); the 17 earlier tests still pass.

- [ ] **Step 3: Implement SWATCHES and addCustomService**

In `app.js`, insert after the `PRESETS` array:

```js
const SWATCHES = ['#E50914', '#F47521', '#FFB400', '#2BA640', '#00A8E1', '#7B2BF9', '#B5338A', '#4A5568'];
```

Insert after `visibleServices`:

```js
function addCustomService(config, name, urlInput, color) {
  const trimmedName = (name || '').trim();
  const url = normalizeUrl(urlInput);
  if (!trimmedName || !url) return null;
  const service = { id: 'c-' + Date.now(), name: trimmedName, url: url, color: color };
  return {
    hiddenPresetIds: config.hiddenPresetIds,
    customServices: config.customServices.concat([service]),
  };
}
```

Replace the exports block at the bottom with:

```js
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/`
Expected: PASS — 22 tests, 0 failures.

- [ ] **Step 5: Wire edit mode into initApp**

Replace the entire `initApp` function in `app.js` with:

```js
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
```

- [ ] **Step 6: Run full test suite**

Run: `node --test test/`
Expected: PASS — 22 tests, 0 failures (confirms the `initApp` rewrite didn't break Node loading).

- [ ] **Step 7: Verify in a browser**

Run: `open index.html` (or the http.server from Task 2).

Verify:
1. Tap **Edit** → button reads "Done", every tile shows an ✕, the add form with 8 swatches appears.
2. ✕ on Peacock → tile greys out at the end of the grid with a + button. Reload → Peacock still hidden (persistence).
3. In edit mode, + on greyed Peacock → restored to normal position. Reload → still restored.
4. Add "Dropout" / "dropout.tv" with a swatch color → new tile appears. Tap **Done** → its href is `https://www.youtube.com/redirect?q=https%3A%2F%2Fdropout.tv%2F`. Reload → still there.
5. Re-enter Edit, ✕ on Dropout → deleted (not greyed). Reload → still gone.
6. Add with empty name or URL "not a url" → error message shows, nothing added.
7. In edit mode, tapping a tile body does not navigate.
8. No console errors.

- [ ] **Step 8: Commit**

```bash
git add app.js test/app.test.js
git commit -m "feat: edit mode with hide/restore, custom services, localStorage persistence"
```

---

### Task 4: Deploy to GitHub Pages

**Files:**
- No file changes; repo/infra only.

**Interfaces:**
- Consumes: the complete working tree from Tasks 1–3.
- Produces: public repo `tesla-theatre` on the user's GitHub account; live site at `https://<username>.github.io/tesla-theatre/`.

- [ ] **Step 1: Confirm gh auth and get username**

Run: `gh auth status && gh api user -q .login`
Expected: logged-in status and the GitHub username (call it `<USER>` below). If not authenticated, stop and ask the user to run `! gh auth login`.

- [ ] **Step 2: Create the public repo and push**

Run (from `/Users/thomasslater/projects/tesla-theatre`):

```bash
gh repo create tesla-theatre --public --source=. --remote=origin --push \
  --description "Launcher page for Tesla theatre mode via the YouTube redirect trick"
```

Expected: repo created at `github.com/<USER>/tesla-theatre`, `main` pushed.

- [ ] **Step 3: Enable GitHub Pages from main branch root**

```bash
gh api repos/{owner}/{repo}/pages -X POST -f "source[branch]=main" -f "source[path]=/"
```

Expected: JSON response containing `"status": "building"` (or similar). If it returns 409 (already exists), that's fine — continue.

- [ ] **Step 4: Wait for the site to go live**

```bash
for i in $(seq 1 20); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "https://<USER>.github.io/tesla-theatre/")
  echo "attempt $i: $code"
  [ "$code" = "200" ] && break
  sleep 15
done
```

Expected: eventually `200` (first Pages build can take a couple of minutes).

- [ ] **Step 5: Verify the live page serves the app**

Run: `curl -s https://<USER>.github.io/tesla-theatre/ | grep -c 'app.js'`
Expected: `1` (the deployed HTML references the script).

- [ ] **Step 6: Report the URL**

Tell the user the live URL to bookmark in the Tesla browser:
`https://<USER>.github.io/tesla-theatre/`

---

## Verification checklist (whole project)

- `node --test test/` → 22 passing tests.
- Local browser: 7 preset tiles, redirect hrefs, full edit-mode flow persists across reloads.
- Live Pages URL returns 200 and serves the app.
- Final in-car check (user): open the Pages URL in the Tesla browser, tap a tile, confirm the service opens fullscreen via the YouTube redirect.
