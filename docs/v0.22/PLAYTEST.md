# v0.22 · Měření a playtest na Windows

## Výchozí stav před v0.22

Commit `d1ef11ef`, 2026-12-30. RTX 5060, Windows 11, Chrome 159 **bez okna (headless)**, ANGLE Direct3D 11, VSync vypnutý ve hře i v prohlížeči, seed 731942, High, 1280×720, 3 s na místo, jinak nevytížený počítač. Časovač grafické karty byl dostupný a platný.

*Snímek* je čas mezi dvěma animačními snímky, ne čas grafické karty. Obě hodnoty se nesmí zaměňovat.

| Místo | FPS | Snímek p95 | 1% low | GPU p50 / p95 | Volání | Trojúhelníky |
| --- | --- | --- | --- | --- | --- | --- |
| Výchozí pláž | 111,7 | 11,5 ms | 61,8 | 3,01 / 3,97 ms | 423 | 2,39 M |
| Nejhustší les | 114,3 | 11,4 ms | 81,1 | 3,11 / 4,00 ms | 408 | 2,07 M |
| Large Oil Rig | 129,6 | 10,0 ms | 83,7 | 2,88 / 3,22 ms | 253 | 0,64 M |
| Metro, 6 vypínačů | 93–103 | 12,2–13,0 ms | 70–78 | 3,59–4,11 / 3,89–4,71 ms | 453–622 | 1,19–2,16 M |

Závěr: na této sestavě brzdí procesor, grafická karta má velkou rezervu.

Zopakování: `scripts/qa/rendering/scene-cost-qa.mjs`, podmínky jsou v jeho záhlaví.

## Kontroly na D3D11 (výchozí commit)

| Oblast | Skript | Výsledek |
| --- | --- | --- |
| Rošty Large Oil Rigu, průhlednost a chůze | `large-rig-qa.mjs` | 4 z 4 |
| 33 vypínačů včetně metra a plošin | `switches-qa.mjs` | 2 z 2 |
| Zhasnutí vlaku se stanicí | `dark-station-qa.mjs` | 2 z 2 |
