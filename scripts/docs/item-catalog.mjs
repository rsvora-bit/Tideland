// Builds the v0.20 item catalogue from the running code plus the planned items, and checks it.
//   node scripts/docs/item-catalog.mjs          writes docs/v0.20/ITEM-CATALOGUE.md, VISUAL-ASSETS.md and data/*.generated.json
//   node scripts/docs/item-catalog.mjs --check  only checks; exit code 1 on a problem or an outdated file
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {createServer} from 'vite';

const root = process.env.CATALOG_ROOT ? resolve(process.env.CATALOG_ROOT) : process.cwd(), out = resolve(process.env.CATALOG_DOCS ?? 'docs/v0.20'), check = process.argv.includes('--check');
const read = p => readFileSync(join(root, p), 'utf8'), data = n => JSON.parse(readFileSync(join(out, 'data', n), 'utf8'));
const problems = [], bad = text => problems.push(text);
const vite = await createServer({root, configFile: false, logLevel: 'error', appType: 'custom', optimizeDeps: {noDiscovery: true}, server: {middlewareMode: true, hmr: false, ws: false, watch: null}});
const load = p => vite.ssrLoadModule('/' + p);
const {ITEMS} = await load('src/items/definitions.ts'), loc = await load('src/items/localization.ts'), {RECIPES} = await load('src/crafting/recipes.ts'), {TECH_NODES} = await load('src/crafting/techTree.ts');
const {CONTAINERS, RARE} = await load('src/survival/containers.ts'), {COOK_RECIPES} = await load('src/survival/cooking.ts'), {SALVAGE_LOOT, RECYCLE_RECIPES} = await load('src/survival/economy.ts'), {STATIONS, PROCESSING} = await load('src/survival/stations.ts'), {PROCESS_LAYOUTS} = await load('src/survival/processing.ts');
const batches = Object.entries(PROCESS_LAYOUTS).flatMap(([station, l]) => [...l.recipes.map(r => ({station, output: r.output, inputs: r.inputs.map(([i]) => i), fuels: r.fuels.map(([i]) => i)})), ...(l.residue ? [{station, output: l.residue.output, inputs: [l.residue.fuel], fuels: []}] : [])]);
const {GATHERING, CONSUMABLES, POWER_TOOLS, LASTING} = await load('src/config/gameplay.ts'), {EQUIPMENT} = await load('src/combat/equipment.ts'), {MELEE_WEAPONS} = await load('src/combat/melee.ts'), {maxDurability} = await load('src/combat/durability.ts');
const {HELD_SETS, BARE_ITEMS} = await load('src/rendering/envArt/heldItemsV4.ts');
await vite.close();
const names = pack => { const b = readFileSync(join(root, 'public/assets/world-art', pack)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); const m = {}; for (const node of j.nodes) { if (node.mesh === undefined) continue; const mesh = j.meshes[node.mesh], [id, lod = ''] = (mesh.name ?? node.name ?? '').split('__'); if (!id) continue; const e = m[id] ??= {pack, lods: new Set(), triangles: 0}; if (/^lod\d$/.test(lod)) e.lods.add(lod); if (!/^lod[1-9]$/.test(lod)) for (const p of mesh.primitives) if (p.indices !== undefined) e.triangles += j.accessors[p.indices].count / 3; } return m; };
const merge = packs => Object.assign({}, ...packs.map(names));
const ground = merge(['models-v4/items.glb', 'models-v5/kits.glb', 'models-v6/items_v6.glb', 'models-v7/items_v7.glb', 'models-v11/items_v11.glb', 'models-v14/items_v14.glb', 'models-v16/items_v16.glb', 'models-v21/items_v21.glb', 'models-v21/weapons_v21.glb', 'models-v22/items_v22.glb']), held = merge(['models-v4/held_v4.glb', 'models-v6/held_v6.glb', 'models-v7/held_v7.glb', 'models-v11/held_v11.glb', 'models-v16/held_v16.glb', 'models-v21/held_v21.glb', 'models-v21/held_weapons_v21.glb']), tools = merge(['models-v4/held_tools_v4.glb', 'models-v16/held_tools_v16.glb']), placed = merge(['models-v4/stations.glb', 'models-v6/stations_v6.glb', 'models-v7/stations_v7.glb', 'models-v11/stations_v11.glb', 'models-v21/stations_v21.glb', 'models-v21/stations_defence_v21.glb', 'models-v22/garden_v22.glb']);
const tests = (function walk(d) { return readdirSync(join(root, d), {withFileTypes: true}).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : /\.(ts|mjs)$/.test(e.name) ? [`${d}/${e.name}`] : []); }('tests')).map(f => [f, read(f)]);
const qa = (function walk(d) { return readdirSync(join(root, d), {withFileTypes: true}).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : e.name.endsWith('.mjs') ? [`${d}/${e.name}`] : []); }('scripts/qa')).map(f => [f, read(f)]);
const economySource = read('src/survival/economy.ts'), appSource = read('src/app/GameApp.ts'), simulationSource = read('src/simulation/GameSimulation.ts'), carcass = appSource.split('\n').find(l => l.includes('A hunting knife in the hand gets more')) ?? '', wildlifeSource = read('src/combat/wildlife.ts'), firearms = read('src/combat/firearms.ts');
const doorSource = readFileSync(join(root, 'src/app/RigWorld.ts'), 'utf8') + readFileSync(join(root, 'src/app/SeaWorld.ts'), 'utf8');
const rigSource = readFileSync(join(root, 'src/world/rigPlan.ts'), 'utf8'); const largeRigSource = readFileSync(join(root, 'src/world/largeRigPlan.ts'), 'utf8');

const grades = data('existing-items.json'), briefs = data('planned-items.json'), planned = briefs.filter(i => !ITEMS[i.id]), added = briefs.filter(i => ITEMS[i.id]), brief = Object.fromEntries(added.map(i => [i.id, i])), later = data('later-items.json');
const existing = Object.values(ITEMS).map(item => {
  const id = item.id, model = id, word = new RegExp(`['"\`]${id}['"\`]|\\b${id}:`), has = list => list.filter(([, text]) => word.test(text)).length, g = grades[id] ?? (brief[id] && {grade: 'N', stage: brief[id].stage, priority: brief[id].priority, work: '', visual: '', needs: []});
  if (!g) bad(`${id}: no grade in existing-items.json`);
  const recipes = Object.values(RECIPES).filter(r => r.resultItemId === id), sources = [];
  for (const [kind, rule] of Object.entries(GATHERING)) if (rule.itemId === id) sources.push(`gather:${kind}`);
  for (const r of recipes) sources.push(`craft:${r.id}`);
  for (const r of COOK_RECIPES) if (r.output === id) sources.push(`cook:${r.id}`);
  for (const [k, p] of Object.entries(PROCESSING)) if (p.output === id) sources.push(`process:${k}`);
  for (const s of new Set(batches.filter(b => b.output === id).map(b => b.station))) sources.push(`process:${s}`);
  if (new RegExp(`one\\('${id}'`).test(rigSource)) sources.push('world:labs and rig');
  if (id === 'seaWater' && appSource.includes("fillPouch(slot,'seaWater')")) sources.push('gather:sea');
  if (Object.values(RECYCLE_RECIPES).length && (id === 'scrap' || id === 'metal')) sources.push('recycle');
  const loot = Object.entries(CONTAINERS).filter(([k, c]) => c.loot.some(l => l.item === id) || RARE[k]?.some(l => l.item === id)).map(([k]) => k);
  for (const tier of Object.keys(SALVAGE_LOOT)) if (SALVAGE_LOOT[tier].some(l => l.item === id)) loot.push(`cache-${tier}`);
  if (new RegExp(`\\['${id}',`).test(economySource.slice(economySource.indexOf('fillPoiLoot')))) loot.push('landmark-cache');
  if (new RegExp(`\\b${id}:\\d`).test(wildlifeSource) || new RegExp(`'${id}'`).test(carcass)) sources.push('animal');
  if (new RegExp(`\\['${id}',\\d`).test(appSource.split('\n').find(l => l.includes('guard?[[')) ?? '')) sources.push('scavenger');
  const uses = []; if (POWER_TOOLS[id]) uses.push('powered tool');
  if (CONSUMABLES[id]) uses.push('consumed'); if (EQUIPMENT[id]) uses.push(`worn:${EQUIPMENT[id].slot}`); if (MELEE_WEAPONS[id]) uses.push('melee'); if (/^(salvageRevolver|fieldShotgun|pistolAmmo|shotgunShells|crossbow|pipeShotgun|pumpShotgun|semiAutoPistol|fieldSmg|semiAutoRifle|huntingRifle|assaultRifle|rifleAmmo)$/.test(id) && firearms.includes(`'${id}'`)) uses.push('firearm or ammunition'); if (item.placeable) uses.push('placed');
  const inRecipes = Object.values(RECIPES).filter(r => r.ingredients[id]).length, inMeals = COOK_RECIPES.filter(r => r.inputs.some(([i]) => i === id)).length; if (inRecipes) uses.push(`${inRecipes} recipe${inRecipes > 1 ? 's' : ''}`); if (inMeals) uses.push(`${inMeals} meal${inMeals > 1 ? 's' : ''}`); if (batches.some(b => b.inputs.includes(id)) || Object.values(PROCESSING).some(p => p.input === id)) uses.push('processed'); if (batches.some(b => b.fuels.includes(id))) uses.push('fuel'); if ((/^(oilLantern|binoculars)$/.test(id) && appSource.includes(`${id}:'`) || /^(fishingRod|foldingKayak|bicycle)$/.test(id) && appSource.includes(`==='${id}'`))) uses.push('used in the hand'); if (id === 'paddle' && readFileSync(join(root, 'src/app/CraftService.ts'), 'utf8').includes(`count('paddle')`)) uses.push('drives a kayak'); if (id === 'pryBar' && appSource.includes(`==='${id}'`)) uses.push('opens nailed crates'); if (simulationSource.includes(`stack.itemId === '${id}'`) && !uses.includes('consumed')) uses.push('consumed'); if (doorSource.includes(`'${id}'`) || (rigSource + largeRigSource).includes(`card:'${id}'`)) uses.push('opens a locked room'); if (RECYCLE_RECIPES[id]) uses.push('recycled'); uses.push(...(g?.uses ?? [])); sources.push(...(g?.sources ?? []));
  const handBare = BARE_ITEMS.includes(id), hand = tools[id] ?? held[model];
  const icon = ['icons-v22', 'icons-v21', 'icons-v16', 'icons-v7', 'icons-v4'].some(d => existsSync(join(root, `public/assets/world-art/${d}/${id}.webp`))), row = {
    id, en: item.displayName, cs: loc.itemName(id, 'cs'), descriptionCs: !!loc.itemDescription(id, 'cs', ''), category: item.category, stack: item.maxStack, durability: maxDurability(id),
    recipes: recipes.map(r => ({id: r.id, count: r.resultCount, seconds: r.craftTime, ingredients: r.ingredients, workbench: r.requiredWorkbenchLevel ?? 0, research: r.requiredTech ?? null, researchCost: r.requiredTech ? TECH_NODES[r.requiredTech].scrapCost : 0})),
    sources, loot, uses, icon, fallbackIcon: existsSync(join(root, item.icon)) || existsSync(join(root, 'public', item.icon)),
    hand: handBare ? 'its ground model' : hand ? `${hand.pack} (${hand.triangles} tris)` : HELD_SETS[id] ? 'missing' : 'missing', ground: ground[model] || (item.placeable && placed[id]) ? {pack: (ground[model] ?? placed[id]).pack, triangles: (ground[model] ?? placed[id]).triangles, lods: (ground[model] ?? placed[id]).lods.size} : null, placed: item.placeable ? placed[id] ? {pack: placed[id].pack, triangles: placed[id].triangles} : null : undefined,
    unitTests: has(tests), browserTests: has(qa), grade: g?.grade, visual: g?.visual ?? '', work: g?.work ?? '', progress: g?.state ?? '', stage: g?.stage ?? null, priority: g?.priority ?? null, needs: g?.needs ?? []};
  if (!row.icon) bad(`${id}: no icon`); if (!row.ground) bad(`${id}: no model on the ground`); if (item.placeable && !row.placed) bad(`${id}: no placed model`);
  row.state = !(sources.length || loot.length) ? 'missing source' : !uses.length ? 'missing use' : 'implemented'; if (row.state !== 'implemented') bad(`${id}: ${row.state}`);
  return row;
});
for (const id of Object.keys(grades)) if (!ITEMS[id]) bad(`${id}: graded, but not in the game`);

// ---- planned items ----
const known = new Set(existing.map(i => i.id)), all = [...planned, ...later];
for (const item of all) { if (known.has(item.id)) bad(`${item.id}: used twice`); known.add(item.id); if (!/^[a-z][A-Za-z]+$/.test(item.id)) bad(`${item.id}: not a valid ItemId`); if (!item.en || !item.cs) bad(`${item.id}: a name is missing`); }
for (const [label, key] of [['English', 'en'], ['Czech', 'cs']]) { const seen = new Map(); for (const item of [...existing, ...all]) { const n = item[key].toLowerCase(); if (seen.has(n)) bad(`${label} name "${item[key]}" belongs to ${seen.get(n)} and ${item.id}`); seen.set(n, item.id); } }
const plannedIds = new Set(planned.map(i => i.id)), usable = new Set([...existing.map(i => i.id), ...plannedIds]);
for (const item of planned) {
  for (const key of ['stage', 'priority', 'use', 'design', 'size', 'parts', 'materials', 'triangles', 'forms']) if (item[key] === undefined || item[key] === '') bad(`${item.id}: ${key} is missing`);
  if (!item.recipe && !item.loot?.length && !item.gather) bad(`${item.id}: nothing gives it`);
  for (const input of Object.keys(item.recipe?.ingredients ?? {})) if (!usable.has(input)) bad(`${item.id}: unknown ingredient ${input}`);
}
// Research: every node exists, has no circle and can be reached with its bench.
const nodes = {...Object.fromEntries(data('planned-research.json').map(n => [n.id, n])), ...Object.fromEntries(Object.values(TECH_NODES).map(n => [n.id, {workbench: n.requiredWorkbenchLevel, prerequisites: n.prerequisites}]))}, researched = new Set();
for (let moved = true; moved;) { moved = false; for (const [id, n] of Object.entries(nodes)) if (!researched.has(id) && n.prerequisites.every(q => researched.has(q))) { researched.add(id); moved = true; } }
for (const id of Object.keys(nodes)) if (!researched.has(id)) bad(`research ${id}: unknown prerequisite or a circle`);
for (const item of planned) if (item.recipe?.research) { const n = nodes[item.recipe.research], level = Number(/^workbench(\d)$/.exec(item.recipe.station ?? '')?.[1] ?? 0); if (!n) bad(`${item.id}: unknown research ${item.recipe.research}`); else if (n.workbench > level) bad(`${item.id}: researched at bench ${n.workbench}, made at bench ${level}`); }
// The list of 150 items from Gemini: every line leads to an item of ours.
const laterIds = new Set(later.map(i => i.id)), existingIds = new Set(existing.map(i => i.id)), gemini = data('gemini-150.json').map(g => ({...g, state: existingIds.has(g.itemId) ? 'in the game' : plannedIds.has(g.itemId) ? 'v0.20' : laterIds.has(g.itemId) ? 'later' : 'unknown'}));
for (const g of gemini) if (g.state === 'unknown') bad(`Gemini line ${g.n} ${g.geminiId}: no item ${g.itemId}`);
// Everything must be reachable from nature, animals and loot, without a circle.
const have = new Set(existing.filter(i => i.loot.length || i.sources.some(s => /^(gather|animal|scavenger|start|world)/.test(s))).map(i => i.id)), order = [];
for (const item of planned) if (item.loot?.length || item.gather) have.add(item.id);
const makes = [...Object.values(RECIPES).map(r => [r.resultItemId, Object.keys(r.ingredients), r.requiredWorkbenchLevel ?? 0]), ...COOK_RECIPES.map(r => [r.output, [...r.inputs.map(([i]) => i === 'water' ? 'waterBottle' : i), 'cookingBench'], 0]), ...batches.map(b => [b.output, [...b.inputs, ...b.fuels.slice(0, 1), b.station], 0]), ['cookedMeat', ['rawMeat', 'campfire'], 0], ...planned.filter(i => i.recipe).map(i => [i.id, [...Object.keys(i.recipe.ingredients), ...(i.recipe.station && i.recipe.station !== 'hand' ? [i.recipe.station] : [])], 0])];
for (let moved = true; moved;) { moved = false; for (const [result, inputs, bench] of makes) if (!have.has(result) && inputs.every(i => have.has(i)) && (!bench || have.has(`workbench${bench}`))) { have.add(result); order.push(result); moved = true; } }
have.add('emptyCanteen');
for (const id of usable) if (!have.has(id)) bad(`${id}: cannot be reached from the start of the game`);

// ---- output ----
const count = (list, f) => list.filter(f).length, grade = g => count(existing, i => i.grade === g);
const summary = {existing: existing.length, implemented: count(existing, i => i.state === 'implemented'), gradeA: grade('A'), gradeB: grade('B'), plannedC: planned.length, laterD: later.length, v020Total: existing.length + planned.length, withRecipe: count(existing, i => i.recipes.length > 0), inLoot: count(existing, i => i.loot.length > 0), icons: count(existing, i => i.icon), groundModels: count(existing, i => i.ground), handModels: count(existing, i => !/bare|missing/.test(i.hand)), bareHands: count(existing, i => i.hand === 'bare gloves'), placeable: count(existing, i => i.placed), withoutUnitTest: existing.filter(i => !i.unitTests).map(i => i.id), recipes: Object.keys(RECIPES).length, researchNodes: Object.keys(TECH_NODES).length, plannedResearchNodes: data('planned-research.json').length, meals: COOK_RECIPES.length, containers: Object.keys(CONTAINERS).length};
const kebab = id => id.replace(/[A-Z]/g, c => '_' + c.toLowerCase()), style = data('asset-defaults.json');
const job = (item, kind) => { const forms = item.forms ?? ['icon', 'ground', 'hand']; return {itemId: item.id, kind, stage: item.stage, priority: item.priority, name: {en: item.en, cs: item.cs}, purpose: item.use ?? item.work, design: item.design ?? item.visual, sizeMeters: item.size ?? 'keep the present size', parts: item.parts ?? 'see design', materials: item.materials ?? 'present slots', trianglesLod0: item.triangles ?? 'at most the present count + 50 %', lod: item.lod ?? style.lod[forms.includes('placed') ? 'placed' : 'item'], pivot: item.pivot ?? style.pivot[forms.includes('placed') ? 'placed' : 'item'], orientation: style.orientation, animation: item.animation ?? 'none', collision: forms.includes('placed') ? (item.collision ?? 'boxes from the visible shape, as SOLIDS_V6') : 'none; dropped items use the shared pickup radius', forms, glb: {...(forms.includes('ground') ? {ground: `public/assets/world-art/models-v7/items_v7.glb#${item.id}__lod0`} : {}), ...(forms.includes('hand') ? {hand: `public/assets/world-art/models-v7/held_v7.glb#${item.id}`} : {}), ...(forms.includes('placed') ? {placed: `public/assets/world-art/models-v7/stations_v7.glb#${item.id}__lod0`} : {})}, source: `assets-qa/env-art/models-v7/raw/${kebab(item.id)}.glb`, icon: `public/assets/world-art/icons-v4/${item.id}.webp`, fallback: item.fallback ?? 'plain shape in code, present icon until the new one is approved', checks: style.checks, needs: item.needs ?? [], approval: 'not started'}; };
const pieces = data('world-assets.json'), manifest = {version: 1, note: 'Generated by scripts/item-catalog.mjs. Edit planned-items.json, existing-items.json or world-assets.json instead.', states: style.states, items: [...planned.map(i => job(i, 'new')), ...existing.filter(i => i.grade === 'B' && i.visual).map(i => job({...i, use: i.work, forms: /^Icon only/.test(i.visual) ? ['icon'] : ['icon', 'ground', ...(grades[i.id].hand ? ['hand'] : []), ...(i.placed ? ['placed'] : [])]}, 'rework'))], world: pieces.map(p => ({...p, approval: p.approval ?? 'not started'}))};
summary.gemini = {lines: gemini.length, inTheGame: count(gemini, g => g.state === 'in the game'), v020: count(gemini, g => g.state === 'v0.20'), later: count(gemini, g => g.state === 'later')}; summary.modelJobs = manifest.items.length; summary.reworkModelJobs = count(manifest.items, i => i.kind === 'rework'); summary.iconOnlyJobs = count(manifest.items, i => i.forms.length === 1); summary.worldAssets = pieces.length;
const cell = v => String(v).replaceAll('|', '/'), list = a => a.length ? a.join(', ') : '–', table = (head, rows) => `| ${head.join(' | ')} |\n|${head.map(() => ' --- |').join('')}\n${rows.map(r => `| ${r.map(cell).join(' | ')} |`).join('\n')}\n`;
const need = r => r ? `${Object.entries(r.ingredients).map(([k, n]) => `${n} ${k}`).join(', ')}${r.count > 1 ? ` → ${r.count}` : ''} · ${r.station ?? (r.workbench ? `bench ${r.workbench}` : 'by hand')}${r.research ? ` · ${r.research}` : ''}` : '–';
const catalogue = `# Item catalogue for v0.20

Generated by \`node scripts/docs/item-catalog.mjs\` from the code of the game and from \`data/*.json\`. Do not edit this file by hand.

**${summary.existing} items are in the game**, ${summary.implemented} of them with a source and a use. ${summary.gradeA} stay as they are (A), ${summary.gradeB} are reworked in v0.20 (B, state of each below). **${summary.plannedC} new items are planned for v0.20** (C, nothing of them exists yet) and ${summary.laterD} are put off (D). v0.20 would then have ${summary.v020Total}.

| Fact | Count |
| --- | --- |
| Items with a crafting recipe | ${summary.withRecipe} |
| Items found in containers or caches | ${summary.inLoot} |
| Inventory icons | ${summary.icons} |
| Models on the ground | ${summary.groundModels} |
| Models in the hand / shown as empty gloves | ${summary.handModels} / ${summary.bareHands} |
| Placeable items with a placed model | ${summary.placeable} |
| Recipes, research nodes, meals, container kinds | ${summary.recipes}, ${summary.researchNodes}, ${summary.meals}, ${summary.containers} |
| Items no unit test names | ${list(summary.withoutUnitTest)} |

"Implemented" means: the game gives the item to the player and the item does something. It does not say the item is good; that is what A and B are for. A test counts when it names the ItemId; that is not a proof of full coverage.

## In the game: source, use and tests

${table(['ItemId', 'English / Czech', 'Grade', 'Source', 'Loot', 'Use', 'Unit / browser tests'], existing.map(i => [`\`${i.id}\``, `${i.en} / ${i.cs}`, i.grade, list(i.sources), list(i.loot), list(i.uses), `${i.unitTests} / ${i.browserTests}`]))}
## In the game: recipes

${table(['ItemId', 'Recipes'], existing.filter(i => i.recipes.length).map(i => [`\`${i.id}\``, i.recipes.map(need).join('<br>')]))}
## In the game: pictures and models

${table(['ItemId', 'Icon', 'In hand', 'On the ground', 'Placed'], existing.map(i => [`\`${i.id}\``, i.icon ? 'yes' : 'no', i.hand, i.ground ? `${i.ground.pack}, ${i.ground.triangles} tris, ${i.ground.lods} levels` : 'no', i.placed ? `${i.placed.pack}, ${i.placed.triangles} tris` : '–']))}
## B: what to change

${table(['ItemId', 'Stage', 'Priority', 'Look', 'Function', 'State'], existing.filter(i => i.grade === 'B').map(i => [`\`${i.id}\``, i.stage, i.priority, i.visual || '–', i.work || '–', i.progress || 'open']))}
## C: new in v0.20

Ingredients are a first proposal for the balance table (E6), not decided numbers.

${table(['ItemId', 'English / Czech', 'Stage', 'Priority', 'Use', 'Source', 'Recipe', 'Needs'], planned.map(i => [`\`${i.id}\``, `${i.en} / ${i.cs}`, i.stage, i.priority, i.use, list([...(i.gather ? [i.gather] : []), ...(i.loot ?? [])]), need(i.recipe), list(i.needs ?? [])]))}
## D: later, with the reason

${table(['ItemId', 'English / Czech', 'Reason'], later.map(i => [`\`${i.id}\``, `${i.en} / ${i.cs}`, i.reason]))}
## The list of 150 items from Gemini

Compared line by line. ${summary.gemini.inTheGame} lines are in the game, ${summary.gemini.v020} belong to v0.20, ${summary.gemini.later} are put off with the reason above. Several lines can lead to one item of ours. The links show how readable an item is in another game; nothing is copied from there.

${table(['Line', 'Gemini', 'Gemini: state, version', 'Our ItemId', 'State here', 'Reference'], gemini.map(g => [g.n, `\`${g.geminiId}\` ${g.name}`, `${g.geminiState}, ${g.geminiVersion}`, `\`${g.itemId}\``, g.state, g.reference]))}`;
const visual = `# Visual assets for v0.20

Generated by \`node scripts/docs/item-catalog.mjs\`. The full technical brief of every model is in [manifest.generated.json](data/manifest.generated.json): size, parts, materials, triangles, pivot, levels of detail, export path, icon and state of approval. The look is described in the [style guide](STYLE-GUIDE.md), the way from Blender to the game in the [pipeline](BLENDER-PIPELINE.md).

${summary.modelJobs} item jobs: ${planned.length} new and ${summary.reworkModelJobs} reworked, ${summary.iconOnlyJobs} of these only a new icon. ${summary.worldAssets} jobs for building pieces and the world. The new items of the list are in the game; what is left of each area is in [the plan by area](AREAS.md). Roman approved the look on 2026-12-25.

## Items

${table(['ItemId', 'Kind', 'Stage', 'Priority', 'Forms', 'Size', 'Triangles', 'Design'], manifest.items.map(i => [`\`${i.itemId}\``, i.kind, i.stage, i.priority, i.forms.join(', '), i.sizeMeters, i.trianglesLod0, i.design]))}
## Building pieces, containers and places

${table(['Asset', 'Kind', 'Stage', 'Priority', 'Size', 'Triangles', 'Design'], pieces.map(p => [`\`${p.id}\``, p.kind, p.stage, p.priority, p.size, p.triangles, p.design]))}`;
const files = {'ITEM-CATALOGUE.md': catalogue.trimEnd() + '\n', 'VISUAL-ASSETS.md': visual.trimEnd() + '\n', 'data/inventory.generated.json': JSON.stringify({summary, items: existing}, null, 1) + '\n', 'data/manifest.generated.json': JSON.stringify(manifest, null, 1) + '\n'};
for (const [name, text] of Object.entries(files)) { const p = join(out, name); if (check) { if (!existsSync(p) || readFileSync(p, 'utf8') !== text) bad(`${name} is out of date; run node scripts/docs/item-catalog.mjs`); } else writeFileSync(p, text); }
console.log(JSON.stringify(summary)); for (const p of problems) console.error('PROBLEM', p); console.log(problems.length ? `FAIL ${problems.length}` : 'PASS item catalogue'); process.exitCode = problems.length ? 1 : 0;
