/**
 * Compares the generated world of two builds for several seeds: every node, landform, place, road, rain barrel and a grid of heights and biomes.
 *   node scripts/qa/world/same-world.mjs http://127.0.0.1:5126/ http://127.0.0.1:5124/ [seed …]
 */
import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {openGame} from '../lib/play.mjs';
const [before,after,...seeds]=process.argv.slice(2),list=seeds.length?seeds:['731942','4021','88'],results=[];
for(const base of [before,after]){const rows={};for(const seed of list){process.env.TIDELAND_QA_URL=base;const game=await openGame({name:'same-world'});await game.world(seed);
  const parts=await game.api(()=>{const a=window.__TIDELAND,w=a.world(),half=w.size/2,heights=[],biomes=[];for(let x=-half+5;x<half;x+=11)for(let z=-half+5;z<half;z+=11){heights.push(a.height(x,z));biomes.push(a.biome(x,z));}return {nodes:a.nodes().map(n=>[n.id,n.kind,n.position,n.scale,n.rotation]),landforms:a.landformsForTest(),places:w.pois,roads:w.trails,barrels:a.rainBarrelsForTest(),stations:a.snapshot().progression.stations.map(s=>[s.id,s.kind,s.position,s.rotation,s.inventory]),heights,biomes};});
  rows[seed]=Object.fromEntries(Object.entries(parts).map(([k,v])=>[k,`${v.length}:${createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0,16)}`]));assert.deepEqual(game.errors,[]);await game.browser.close();}results.push(rows);}
for(const seed of list)for(const [part,value] of Object.entries(results[0][seed]))console.log(results[1][seed][part]===value?'PASS same':'FAIL different',seed,part,value,results[1][seed][part]===value?'':results[1][seed][part]);
assert.deepEqual(results[1],results[0]);
