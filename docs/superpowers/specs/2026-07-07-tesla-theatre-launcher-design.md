# Tesla Theatre Launcher — Design

**Date:** 2026-07-07
**Status:** Approved

## Problem

Tesla's theatre mode ships with a fixed handful of streaming services and no way to
add more. The Tesla browser, however, opens any site in fullscreen theatre mode when
navigated through YouTube's redirect endpoint
(`https://www.youtube.com/redirect?q=<url>`). This project is a static launcher page,
hosted on GitHub Pages, with big tap-friendly shortcuts to additional services, plus
the ability to add/hide services with changes persisted in the browser.

## Approach

A single static `index.html` with vanilla JS and CSS — no build step, no dependencies.
GitHub Pages serves it as-is.

Alternatives considered and rejected:
- Vite + framework (React/Svelte): a build pipeline and dependencies for one screen.
- Separate launcher and settings pages: splits trivial logic across page loads.

## Mechanism

Each service tile is a plain `<a>` whose `href` is
`https://www.youtube.com/redirect?q=` + `encodeURIComponent(targetUrl)`.
Tapping it in the Tesla browser routes through YouTube's redirect and the target site
opens fullscreen. YouTube may show its "leaving YouTube" interstitial, which costs one
extra tap; that is inherent to the hack and accepted.

## Layout & Visual Design

- Dark background (suits the car interior and OLED-style screens).
- Responsive grid of large touch targets sized for the Tesla's landscape screen.
- Branded text tiles: each tile uses the service's brand color as background with the
  service name in large type. No logo images (avoids trademark/hotlinking issues and
  broken images in the car).

## Preset Services

Baked into the JS as an array of `{ id, name, url, background, textColor }`:

| Service     | URL                              |
|-------------|----------------------------------|
| Prime Video | https://www.primevideo.com       |
| HBO Max     | https://play.hbomax.com          |
| Crunchyroll | https://www.crunchyroll.com      |
| Marquee TV  | https://www.marquee.tv           |
| Apple TV    | https://tv.apple.com             |
| Libby       | https://libbyapp.com             |
| Peacock     | https://www.peacocktv.com        |

## Persistence

`localStorage` key `tesla-theatre-config`:

```json
{
  "hiddenPresetIds": ["peacock"],
  "customServices": [
    { "id": "c-1720000000000", "name": "Dropout", "url": "https://www.dropout.tv", "color": "#f0c020" }
  ]
}
```

- Reads and writes are wrapped in try/catch; if localStorage is unavailable or the
  stored JSON is corrupt, the page falls back to presets only and continues working.
- IndexedDB was considered (original request) but localStorage was chosen with the
  user's agreement: same persistence characteristics in the Tesla's Chromium browser,
  far simpler for a small list.

## Edit Mode

An "Edit" toggle button in a corner of the page.

While ON:
- Every visible tile shows an ✕ badge. Tapping it hides a preset (adds to
  `hiddenPresetIds`) or deletes a custom service.
- Hidden presets render greyed-out with a restore (+) affordance.
- An add-service form appears: name field, URL field, and a color picker of ~8
  predefined swatches. Submitting appends to `customServices` and re-renders.
- URL validation: non-empty, `https://` auto-prepended when scheme is missing,
  reject strings that don't parse as a URL.

While OFF (default): tiles launch their service; no edit affordances visible.

## Deployment

- New public GitHub repo `tesla-theatre` under the user's account, created and pushed
  via the `gh` CLI.
- GitHub Pages enabled, serving from the `main` branch root.
- Deliverable: the live Pages URL to bookmark in the Tesla browser.

## Testing / Verification

- Local: open the page in a desktop browser and verify tiles render, redirect hrefs
  are correctly encoded, add/hide/restore/delete works, and state persists across
  reload.
- Live: confirm the GitHub Pages URL serves the page.
- Final validation happens in the car (only environment where the fullscreen behavior
  is observable); everything else is verifiable locally.
