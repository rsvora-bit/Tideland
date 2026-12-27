# Style guide for items, stations and pieces

Tideland is a cold northern island after its people left. Things are mended, not new: timber, worn steel, canvas, rope. **Original design only.** Rust and other games may be studied for how a system works; no model, texture, picture, logo, name or recognisable silhouette is taken from them or from a real brand.

## Every item

1. **One object everywhere.** Inventory icon, hand, ground and placed form come from the same model.
2. **A silhouette of its own.** At 48 px in grey scale it is told apart from its neighbours in the catalogue.
3. **Real size.** Metres, within 5 % of the brief. Compare with the hatchet (about 0.5 m) and the workbench (1.8 m).
4. **Built, not decorated.** Parts are joined by something visible: rivet, cord, clamp, wedge. Edges have a small bevel. No floating parts, no holes.
5. **Wear has a reason:** at grips, edges, feet and under rain, never evenly over everything.
6. **Colour from the material.** Paint is muted: blue `(.25 .36 .44)`, green `(.24 .36 .28)`, red `(.52 .15 .10)`, ochre `(.62 .42 .10)`. One accent per item. Meaning never rests on colour alone.
7. **No readable text** in a model. Marks are pictograms: wave, arrow, stripes.

## Surfaces

Only the shared slots of `PROP_SLOT` in `src/rendering/envArt/worldArtCatalog.ts`:

`wood` `planks` `bark` `steel` `paint` `sheet` `rust` `canvas` `leather` `concrete` `stone` `oreiron` `oresulfur` `orehq` `fur` `plastic` `hide` `poly`, and `enamel`, which is made from `paint`.

UVs are in metres. Tint goes into the vertex colour. No textures of its own per item: this keeps draw calls and download low. **`glass` does not exist yet.** Name the slot `glass`; Claude adds the material before the first item that uses it is integrated (work package W04).

## Forms

| Form | Rule |
| --- | --- |
| Ground | rests on its flattest side, lowest point at Y 0, pivot in the middle of the footprint |
| Hand | one hand on the real grip, muzzle or blade forward; must not cover the crosshair at 50° view model field of view |
| Placed | front is glTF +Z, floor contact at Y 0, collision boxes from the visible shape, free place in front for the player |
| Icon | see below |

Levels of detail: items 100 / 35 / 10 % at 0, 6 and 14 m; stations 100 / 25 / 6 %. The outline stays the same.

**Fallback:** when a file is missing, the game shows the older model or a plain shape and never stops. The icon falls back to `public/assets/items/`.

## Icons

- One camera, one light rig for all: `tools/world-art/render_icons_v4.py`. Orthographic, three suns (warm key 4.2, cold rim 2.2, white fill 1.2), 512 px, transparent, then 256 px WebP.
- The item fills 80 to 88 % of the longer side. Long items lie on the diagonal, tip up right.
- No background, frame, shadow or text in the picture; the slot of the interface draws those.
- Clothing is laid out so that its kind is read from the outline, not folded.
- Check on the contact sheet at 48, 64 and 128 px, on the slot colour, beside the ten nearest items.

## Names and descriptions

Czech and English, both written, not translated word by word. The name is what a person would say. The description is one sentence on what the item is good for, without numbers that balance may change.

## IDs and saves

An ItemId never changes and is never reused. A new look keeps the ID. A new item is added to the end of its group; old saves stay valid because they do not hold it.
