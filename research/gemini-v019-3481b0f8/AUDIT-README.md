
# Tideland v0.19.0 — Research & Independent Audit Package

- **Auditovaná revize (SHA):** `3481b0f8f6fcfe4eb53bad8657c7072266dbecf7`
- **Zdrojová větev:** `transfer/claude-v019-final-integration`
- **Repozitář:** https://github.com/rsvora-bit/Tideland
- **Datum auditu:** 2026-12-23
- **Testovací hardware (Windows QA):** Intel Core i5-11400F, NVIDIA RTX 5060 (ANGLE D3D11), 2560×1440, High preset, VSync OFF.

## Obsah balíčku

| Soubor / Složka | Popis |
| --- | --- |
| `README.md` | Přehled balíčku, SHA a návod pro Gemini Deep Research |
| `GAME-OVERVIEW.md` | Celkový popis hry, herní smyčky, progresu, technologií a identity |
| `GAMEPLAY-SYSTEMS.md` | Úplný seznam mechanik s označením stavu ověření |
| `TECHNICAL-AUDIT.md` | Nezávislý audit architektury, renderování, fyziky, assetů, UI, testů a CI |
| `IMPROVEMENT-PROPOSALS.md` | Nezávislé návrhy Antigravity (včetně srovnání s Rustem a prioritizace) |
| `KNOWN-ISSUES.md` | Potvrzené chyby, podezření a známé limity s důkazy |
| `ROADMAP-REVIEW.md` | Zhodnocení roadmapy v0.19–v0.24 oproti reálnému stavu kódu |
| `SOURCE-INDEX.md` | Inventář zdrojových souborů (`source/`) a binárních aktiv (`BINARY-ASSETS-INVENTORY.csv`) |
| `BINARY-ASSETS-INVENTORY.csv` | Seznam 1 792 binárních aktiv (`.glb`, `.webp`, `.ktx2`, `.bin`, `.png`, `.jpg`, `.woff*`, `.wasm`) s GitHub URL |
| `SCREENSHOT-INDEX.csv` | Strukturovaný index všech screenshotů s přesnými metadaty |
| `SCREENSHOT-GALLERY.html` | Čitelná HTML galerie s náhledy a odkazy na `screenshots/` |
| `screenshots/` | Skutečné screenshoty z produkčního a QA buildu (2560×1440, High) |
| `source/` | Kompletní zdrojový kód, testy, konfigurace a dokumentace přesně z revize `3481b0f8` (1 112 souborů, bez `.git`, `node_modules`, buildů a binárek) |

## Co má Gemini k dispozici lokálně vs. na GitHubu
- **Lokálně v tomto balíčku:** kompletní TypeScript zdrojový kód (`src/`), unit testy (`tests/`), QA skripty (`scripts/`, `tools/`), dokumentace (`docs/`), `package.json`, `vite.config.ts`, `tsconfig.json`, všechny screenshoty a tento audit.
- **Pouze na GitHubu (odkazy v `BINARY-ASSETS-INVENTORY.csv`):** velká binární aktiva (140× `.glb`, 1 203× `.webp`, 262× `.ktx2`, 16× `.bin`, atd. — celkem ~698 MB v `public/` a `assets-qa/`).
