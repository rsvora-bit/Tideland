# CP02 Windows Player Experience Preparation

## Stav prostředí

- Repository `rsvora-bit/Tideland`
- Lokální větev `dev/v0.19.0-player-experience`
- Výchozí remote HEAD při kontrole `4ac3d3e9258bc63373d729db03256e593f1248e9`
- Oddělený worktree `C:\Users\rcz97\.codex\worktrees\v019-cp02-player-experience\Tideland`
- Windows 11, Node.js `v24.24.0`, npm CLI `10.9.4`, pnpm `11.25.0`
- GPU ověřené v browserovém kontextu jako NVIDIA GeForce RTX 5060 přes ANGLE Direct3D 11

Worktree vychází z CP00 a obsahuje CP01-A diagnostiku. Implementace CP01-B zatím není v tomto checkoutu. Práce zůstala lokální a nebyla pushnuta.

## Audit a implementace

Řadič již měl exponenciální akceleraci a deceleraci, vzdušné řízení, vyhlazení výšky kamery, omezený head-bob a jemnou odezvu kamery. Rapier měl zapnutý autostep, snap-to-ground a limity sklonu. Tyto mechanismy zůstaly zachované.

Potvrzené mezery byly pevná výška kolizní kapsle při přikrčení, chybějící kontrola narovnání pod překážkou, chybějící jump buffer a coyote time a nemožnost oddělit směr pohledu od směru pohybu.

Implementované změny:

- Kolizní kapsle přechází z výšky `1.78 m` na `1.28 m` při přikrčení. Její spodní bod zůstává na stejné pozici, takže přikrčení neposune hráče do země.
- Narovnání kontroluje prostor pro stojící kapsli. Vlastní hráčův collider je z dotazu vyloučen. Nově přidané stavební collidery se kontrolují ještě před aktualizací Rapier broadphase, aby narovnání neprošlo v prvním snímku po jejich umístění.
- Coyote time je `80 ms` a jump buffer `100 ms`. Oba časovače se ruší při teleportu a respawnu.
- Po vyčerpání sprintu pod `3` bodů výdrže se sprint znovu povolí až od `8` bodů. Rychlosti sprintu a chůze ani stávající hodnoty úbytku a regenerace výdrže se nezměnily.
- Plán chování free-looku neupřesňoval. Majitel potvrdil podržení levého Alt. To oddělí yaw kamery od směru pohybu a po puštění se kamera exponenciálně vrací k yaw hráče. Uložený yaw zůstává směrem pohybu a save schema ani výchozí keybindy se nemění.
- Levý Alt při aktivním pointer locku potlačuje výchozí akci prohlížeče.

## Ověření

| Kontrola | Výsledek |
| --- | --- |
| Cílené testy řadiče a Rapier kapsle | 13/13 prošlo |
| Kompletní Vitest sada | 97 souborů prošlo, 816 testů prošlo, 1 přeskočen, 0 selhalo |
| TypeScript `tsc --noEmit` | prošlo |
| Produkční `vite build` | prošlo |
| Browser smoke test | 8/8 kontrol prošlo, 0 chyb konzole |
| WebGL renderer | `ANGLE (NVIDIA, NVIDIA GeForce RTX 5060, Direct3D11)` |
| Pointer Lock | získán v izolovaném Playwright profilu |
| Ukládání a save schema | žádná změna schématu ani klíčů, plný test suite obsahuje save testy |
| Hardware FPS benchmark | neproveden |

Browser QA běželo v Chrome Headless `158.0.0.0` při `1280×720` s explicitním `--use-angle=d3d11`. Renderer string potvrzuje skutečnou RTX 5060, ne SwiftShader ani WARP. Ověřeno bylo spuštění nového izolovaného světa, pointer lock, pohyb vpřed, nezávislý free-look, návrat kamery, skok, přikrčení a návrat do stoje ve volném prostoru.

Závislosti byly instalovány přes `pnpm dlx npm@10.9.4 ci` se systémovými certifikáty. Audit při instalaci našel `0 vulnerabilities`. `package-lock.json` zůstal nezměněný.

Build vypisuje upozornění na hlavní JS bundle o velikosti přibližně `3.88 MB`, který překračuje výchozí limit `500 kB`. Nebylo provedeno srovnání proti baseline, takže změnu nelze připsat tomuto CP02.

## Omezení a rizika

- CP02 plán závisí na čistém frame-pacing baseline z CP01. Tento lokální základ obsahuje CP01-A, ale neimplementaci CP01-B. Po dokončení CP01-B je nutné CP02 přenést na společný stav a zopakovat kompletní unit a browser QA.
- Fyzikální test kapsle používá rovný terrain fixture a nízký stavební strop. Ještě je třeba ověřit ruční hraní pod schody, šikmými střechami a na nerovných svazích.
- Recovery threshold sprintu `8` je malé ergonomické ladění. Doporučuje se potvrdit jeho pocit v delším hraní bez měření nebo změny ostatních hodnot stamina.
- Browser QA testovalo aktuální hardware renderer, nešlo však o výkonové měření. Nejsou doloženy FPS, frametimes ani GPU time.
- Starší save soubory nebyly importovány. Změny nezasahují do jejich formátu a plná testovací sada prošla, ale samostatná migrace reálného savu nebyla provedena.

## Upravené soubory

- `src/config/balance.ts`
- `src/input/Input.ts`
- `src/physics/PhysicsWorld.ts`
- `src/player/PlayerController.ts`
- `tests/player-controller.test.ts`
- `tests/player-physics-posture.test.ts`

## Integrační postup

Po dokončení CP01-B načíst jeho commit do tohoto lokálního vývoje, přenést CP02 změny bez pushnutí této pracovní větve a vyřešit případné konflikty. Poté zopakovat TypeScript kontrolu, celý test suite, build a browser QA na sloučeném základu. Zvláštní pozornost věnovat případným změnám `GameApp.ts`, vstupnímu cyklu a callbackům `PlayerController`.

### Integrační QA na CP01-B

CP02 commit 95937fb byl bezpečně cherry-picknut na remote 6814f1a v lokálním integračním worktree. Výsledný integrační commit je 5cab018. Typecheck, kompletní sada (102 souborů, 828 prošlo, 1 přeskočen) a produkční build prošly. Přeskočený test je 	ests/qa-server.test.ts:136, který se přes skipIf(process.platform === 'win32') nevykonává na Windows.

Doplněny Rapier testy pro schodiště a šikmý střešní panel. Ověřují odmítnutí narovnání pod kolizí a povolení po odstranění kolizní konstrukce. Cílené fyzikální testy prošly 3/3. Kompletní sada po přidání těchto dvou testů, browser gameplay QA CP01-B a FPS/frametime A/B benchmark zatím nejsou provedené.

### QA continuation at 9b3f173

Complete Vitest suite after stair and roof fixtures: 102 files, 830 passed, 1 skipped (831 total).

	est:browser (scripts/polish-qa.mjs) ran on Chrome Headless 158 with TIDELAND_QA_ANGLE=d3d11. It passed new game, legacy fixture load, W movement, jump, crouch entry, gathering, inventory/crafting, construction placement, persistence, and door collision checks. It then timed out at line 108 while waiting for the Settings button after preset/reload flow. The timeout was 180 seconds. This run did not complete CP01-B map/settings coverage. Earlier output showed a Low preset sample around 164.8 FPS with 390 draw calls and 428,981 triangles. This isolated sample has no matching CP01 baseline run and is not an A/B performance result.

The renderer and all requested QA paths were not fully verified in this continuation. No controlled baseline/candidate FPS or frametime comparison was completed. Sprint exhaustion/regeneration behavior, Alt free-look during live movement, and browser clearance under placed stairs/roof remain unverified. Unit tests cover coyote/buffer, sprint recovery and Rapier stair/pitched-roof clearance fixtures. No push was made.

### Final requested QA follow-up

At integration HEAD 15453d6, the complete suite passes 102 files, 830 passed, 1 intentionally skipped. polish-qa.mjs again passed new world, legacy fixture load, W movement, jump, crouch entry, gathering, inventory/crafting, construction, reload persistence, and door collision checks. It then timed out after 180 s at getByRole('button', {name:/SETTINGS/}).filter({visible:true}).click() in the post-reload graphics-preset loop. The run did not capture the DOM screen state at timeout. This has not been reproduced on baseline 6814f1a, so script-vs-application cause is unresolved.

The run used Chrome Headless with TIDELAND_QA_ANGLE=d3d11, but did not log the unmasked renderer string. No claim of RTX renderer is made for this run. Sprint exhaustion/regeneration, live Alt free-look, map opening, stair/roof in-browser clearance, and CP01-B map/settings browser behavior remain unverified. Unit tests cover the crouch clearance geometry and sprint recovery policy.

No controlled FPS/frametime A/B measurement was performed. The Low preset sample from the previous QA run (~164.8 FPS) is not paired with baseline, has no retained raw frame intervals, and is omitted as a comparative performance result.
