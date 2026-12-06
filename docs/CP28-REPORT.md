# CP28 — GitHub Integration and CI Report

**Datum kontroly:** 2026-12-06
**Větev:** `dev/v0.16.0-interface`
**Výchozí kandidát:** `720e1d322ec3b16990cea5d2f98e9674169ba116`
**Remote před push:** `5b6de90707c85cd0309538f16ebcb3dd2e807a03`

## Předběžná kontrola

- Aktuální větev a HEAD odpovídají zadání: `dev/v0.16.0-interface` / `720e1d322ec3b16990cea5d2f98e9674169ba116`.
- Po `git fetch origin` je remote předkem lokálního HEAD. `git rev-list --left-right --count origin/dev/v0.16.0-interface...HEAD` vrací `0 6`: žádný remote-only commit, šest lokálních commitů.
- Kontrolní strom obsahoval pouze dvě dokumentační položky: úpravu CP25 reportu kvůli odstranění absolutní cesty profilu Windows a nový tento CP28 report. Nebyl nalezen zdrojový ani hráčský save soubor.
- Kontrola byla provedena proti novému remote SHA, nikoli proti původnímu zastaralému remote-tracking stavu CP28.

## Šest commitů zkontrolovaných před push

| SHA | Předmět | Rozsah |
|---|---|---|
| `4d48056c80cf90e97b4cc80bd5898ccee9fc6f59` | `feat: add cinematic benchmark routes and overlay` | Herní benchmarkové trasy a UI |
| `e05b91e8263bd0ab701ae25178354b828d0a9885` | `fix: validate benchmark metrics and safe history` | Validace metrik a historie benchmarku |
| `bec5f3c2c0d3aaf92e58f31af4a57b43bfe61929` | `feat: add performance charts and future version site support` | Webové grafy, budoucí verze a QA skripty |
| `3cd7343809383399ea0931d5f84b18b7c2aa7bb3` | `docs: report checkpoint 25 validation` | CP25 dokumentace a QA artefakty |
| `f8c33733fa02ed6dd4cb9eecaabc0b447b2995cb` | `docs: clean checkpoint 25 report formatting` | Formátování CP25 reportu |
| `720e1d322ec3b16990cea5d2f98e9674169ba116` | `docs: consolidate CP25 release readiness evidence` | CP27, roadmap a release draft |

Souhrn diffu proti remote: 40 cest, 1 355 přidaných a 132 odstraněných řádků. Změny kódu se týkají benchmarkového systému, jeho QA a webové prezentace. Nebyla nalezena změna save schema, generování světa ani gameplay balance. `package.json` pouze doplňuje QA skripty; `package-lock.json` se nemění a verze závislostí nejsou aktualizovány.

## Bezpečnostní a obsahová kontrola

- Cílené hledání GitHub tokenů, AWS klíčů, privátních klíčů, Slack tokenů a absolutních cest `C:\Users\...` v textovém diffu: bez nálezů.
- Podezřelé cesty či lokální konfigurace (`.env`, `.npmrc`, `.vercel`, `.vscode`, `.idea`, cache, node_modules, save soubory): bez nálezů.
- V diffu nejsou originální hráčské savy. Jejich inventáře a měřicí údaje jsou popsány v dokumentaci, ale soubor `tideland-saves.json` není commitnut.
- Release metadata zůstávají na veřejné verzi v0.15.0. Je přítomen pouze označený draft v0.16.0; žádný tag ani veřejné vydání se nevytváří.
- Screenshoty a benchmark QA manifesty v `docs/screenshots/` jsou záměrně přiložené důkazy CP25, nikoli build/cache soubory. Jejich přítomnost je zaznamenána jako dokumentační výjimka oproti obecnému pravidlu AGENTS.md pro screenshoty.
- `git diff --check origin/dev/v0.16.0-interface..HEAD` prošel bez chyb.
- CP25 report uváděl absolutní lokální cestu k exportu savů. Byla nahrazena obecnou cestou `Downloads/tideland-saves.json`; SHA a tvrzení o integritě kopie zůstaly beze změny.

**Výsledek předběžné kontroly:** nebyl zjištěn závažný bezpečnostní problém ani důvod blokovat běžný push.

## CI plán a omezení workflow

Po pushi bude zaznamenán automatický běh GitHub Actions pro výsledný SHA. Duplicitní CI běh se nebude spouštět.

Aktuální workflow `tideland-ci.yml` zahrnuje Validate (včetně unit tests a build), Browser Save QA (world/save matice), Interface Browser QA a Archive Build QA. Archive QA obsahuje současnou větev `dev/v0.16.0-interface` a ověřuje archivní verze.

Workflow v aktuálním diffu nemá samostatný Tech Tree QA job. Proto bude jeho stav po pushi uveden jako **nenakonfigurováno / neběželo**, nikoli jako úspěch či selhání. Bezpečnostní audit je součástí validačního jobu; zaznamená se jeho výstup. Pages workflow cílí na `main` a vydané semver tagy, nikoli na tuto vývojovou větev.

## Push a výsledek CI

- Běžný push na `origin/dev/v0.16.0-interface` proběhl úspěšně.
- CI ověřovalo přesný pushnutý SHA `c4900c93964702ab6b31bc3e22e29b2adb2de583`.
- Automatický běh **Tideland CI #185** dokončil se závěrem **success**: [GitHub Actions #185](https://github.com/rsvora-bit/Tideland/actions/runs/47660083430).
- Žádný další CI běh nebyl vyvolán.

| Job | Výsledek | Důkaz |
|---|---|---|
| `validate` | Úspěch | npm ci, archive verifier, release metadata, historický tag inventory, dependency audit artifact, unit tests a produkční build prošly. |
| `browser-save-qa (world)` | Úspěch | Browser QA nad produkčním bundelem a nahrání screenshotů prošlo. |
| `browser-save-qa (save)` | Úspěch | Browser QA pro save flow nad produkčním bundelem a screenshoty prošly. |
| `interface-browser-qa` | Úspěch | Interface QA v obou desktopových rozlišeních a upload screenshotů prošly. |
| `archive-build-qa` | Úspěch | Sestavení/ověření archivu, browser kontrola všech archivovaných světů a kopií legacy savů i kontrola nezměněných historických refů prošly. |

Tech Tree QA není samostatným jobem workflow #185, a proto nebylo součástí tohoto běhu. Již doložený výsledek 49/49 se vztahuje ke stejnému hernímu kódu jako kandidát ověřený v CI #185; specializovaný test nebyl znovu spuštěn. Bezpečnostní audit byl zaznamenán v jobu `validate`; jeho report je dostupný mezi artefakty CI. Audit krok prošel, ale tento status sám o sobě neznamená nulový počet advisories.

Artefakty tohoto běhu (screenshots, save QA, archive results, inventory tagů a dependency audit) jsou dostupné v sekci Artifacts na stránce [CI #185](https://github.com/rsvora-bit/Tideland/actions/runs/47660083430). Archivní výsledky a kontrola tagů byly nahrány po úspěšném dokončení Archive QA.

## Doporučení k vydání

CI #185 a technická revize jsou schválené; existující Tech Tree QA 49/49 pokrývá stejný herní kód. Kandidát je **READY WITH WARNINGS** pro konečné schválení. Výkonnostní pokles −8,5 % zůstává neprůkazný a nesmí být prezentován jako prokázaná regrese ani publikován jako benchmark.

## CP29 superseding disposition (2026-12-06)

The conclusions above are historical to their respective checkpoints. The exact v0.16.0 candidate `238a3fd805c5b4589a8c6efb0a7a985016e33d41` subsequently passed GitHub Actions CI #186 (5/5 jobs). A fresh CP29 Tech Tree run passed 49/49 on headed Chrome with ANGLE / NVIDIA RTX 5060 / Direct3D 11. The controlled five-run-per-version comparison measured 242.12 FPS (v0.15.0) versus 242.41 FPS (candidate, +0.12%), with 19.28 ms average p95 interval for both. Order effect limits the comparison; this does not prove a gain or rule out gameplay-specific regression. Current disposition: **READY WITH WARNINGS**. See [CP29 report](CP29-REPORT.md), which supersedes earlier release-readiness statements while retaining their historical outcomes.
