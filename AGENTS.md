# STB Generator

Zero-build, offline-first modular HTML/CSS/JavaScript (**Alpine.js 3.17.6** + Tailwind CSS + ES Modules) web app for creating, archiving, and printing official **Surat Terima Barang (STB)** forms matching `Referensi STB Template Kosong.png` and `referensi pengisian.png`.

## Commands & Setup

Zero external npm dependencies (`package.json` only sets `"type": "module"` and scripts; Alpine.js 3.17.6 ESM is vendored locally at `js/vendor/alpine.esm.min.js`).

- Serve locally (required for ES Modules and origin-scoped `localStorage`): `npm run serve` (or `python -m http.server 8000`) -> open `http://localhost:8000/index.html`
- Run automated unit & integration tests (Node native test runner): `npm test` (runs `node --test tests/*.test.js`)
- Targeted test run: `node --test tests/alpineComponents.test.js`
- Manual verification after UI/print edits: check desktop split-view, mobile `Edit Form` / `Preview STB` toggle (including resize back to desktop), `localStorage` persistence across reload, and browser Print Preview in both `A4 Portrait` (default) and `A4 Landscape`

## Architecture (SOLID + Alpine.js, Inward Dependency Flow)

- Entry point: `index.html` (declarative Alpine.js directives `x-data`, `x-show`, `x-cloak`, `x-model`, keyed `x-for`, `$store`; zero inline JS logic)
- Styles: `css/app.css` (`[x-cloak]` + `.hidden` offline fallback + drafting desk), `css/stb-document.css` (pure CSS A4 preview & `@media print`)
- `js/vendor/alpine.esm.min.js`: vendored official Alpine.js 3.17.6 ES Module (55 KB, offline-ready)
- `js/config/`: `constants.js`, `defaultLogo.js` (lossless Agrinas base64 URI), `tailwindConfig.js`
- `js/domain/` (inner layer — zero Alpine/DOM/storage imports): `formatters.js`, `stbDocument.js`, `validation.js` (OCP rule list), `bulkPasteParser.js`
- `js/infrastructure/` (adapters & ISP repositories): `storageAdapter.js` (LSP `LocalStorageAdapter` & `InMemoryStorageAdapter` + `StorageWriteError`), `repositories.js`, `backupService.js`, `printService.js`
- `js/application/`: `stbWorkflowService.js`, `backupCoordinator.js` (atomic import with rollback)
- `js/alpine/`:
  - `stores/`: `uiStore.js` (`$store.ui`: tabs, mobile view, toasts, modals), `appStore.js` (`$store.app`: reactive settings, skus, suppliers, history, currentSTB, validation, previewHTML)
  - `components/`: `editorComponent.js` (`stbEditor`), `previewComponent.js` (`stbPreview`), `historyComponent.js` (`stbHistory`), `masterDataComponent.js` (`masterData`), `settingsComponent.js` (`stbSettings`)
  - `renderers/`: `stbDocumentRenderer.js` (pure HTML renderer for live `x-html` preview & print)
- `js/main.js`: Composition Root wiring adapters, repositories, services, `Alpine.store()`, `Alpine.data()`, and `Alpine.start()`

## Gotchas

- Registering `Alpine.store('ui', ...)` after passing raw `uiStore` to `appStore` breaks toast/modal reactivity -> always register `Alpine.store('ui', ...)` first in `js/main.js`, then pass `Alpine.store('ui')` (the reactive proxy) to downstream consumers.
- Dropping `_uid` keys on `currentSTB.items` causes Alpine `x-for` to recreate inputs and steal focus during SKU autofill -> preserve `item._uid` on in-place edits (`sanitizeSTBRecord` automatically strips `_uid` before saving to `localStorage`/backup JSON).
- Opening `index.html` directly over `file://` fails with browser ESM CORS errors -> always serve over HTTP (`npm run serve`).
- Editing `#preview-paper-wrapper` CSS in `css/app.css` does not change printed output -> `DocumentPrinter` injects `renderSTBDocumentHTML()` into `#print-container` and `@media print` hides `body > :not(#print-container)`; put print-facing changes in `js/alpine/renderers/stbDocumentRenderer.js` and `css/stb-document.css`.
- Adding Tailwind classes inside `.stb-document` breaks offline A4 print fidelity -> keep `.stb-document` and `.stb-*` rules in plain CSS in `css/stb-document.css` (`Arial, Helvetica, sans-serif`, `#000000` borders, `print-color-adjust: exact`).
- Adding static CSS inside `<style id="dynamic-page-style">` causes it to be wiped -> `PrintOrientationManager.apply()` overwrites its `textContent`; place static CSS in `css/app.css` or `css/stb-document.css`.
- Adding raw `x-html` bindings opens XSS bugs -> use `x-text` everywhere in `index.html`; reserve `x-html` strictly for `$store.app.previewHTML` (escaped via `escapeHTML()` and validated via `sanitizeImageDataUri()`).
- Renaming `STORAGE_KEYS` (`stb_app_*_v1`) or removing JSON backup fields breaks existing user data -> IMPORTANT: preserve `STORAGE_KEYS` and `{ exportedAt, settings, skus, suppliers, history }`; persist-first in repositories so storage quota failures throw `StorageWriteError` without desyncing memory.
- Removing `antiRekapSkuRule` (`/\bsku\b/i`) in `js/domain/validation.js` breaks the "Anti-Ditolak" rule -> official STB forms are rejected if items are summarized (e.g. `"14 SKU"`).

## Conventions

- Keep dependencies pointing inward (`alpine`/`infrastructure` -> `application` -> `domain`); never import Alpine, DOM, or `localStorage` inside `js/domain/`.
- Co-locate component-local state in `js/alpine/components/*` (`Alpine.data`) and keep only truly shared state in `js/alpine/stores/*` (`Alpine.store`).
- App shell UI uses warm `stone-*` neutrals + Agrinas `brand-*` green (`js/config/tailwindConfig.js`), direct-on-white split panes with hairline `stone-950/10` dividers, one primary filled CTA per view, native `<select>` controls, Heroicons SVGs (no emoji icons), and Tailwind v3-compatible classes.
- Keep all UI copy, validation messages, toasts, and date labels (`MONTHS_ID`) in Indonesian; normalize `pengirim`, `penerima`, item `nama`, and item `satuan` to `UPPERCASE`.
- Default paper orientation is `A4 Portrait` (`DEFAULT_SETTINGS.orientation = 'portrait'`).

## Reference Files

- Official blank form target layout: `Referensi STB Template Kosong.png`
- Official filled vs rejected form examples: `referensi pengisian.png`
- Default header logo source (embedded losslessly in `js/config/defaultLogo.js`): `logo-agrinas.png`
