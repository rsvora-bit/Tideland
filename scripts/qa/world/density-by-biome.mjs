/** Trees, ore and plants to gather per hectare of each biome, and the walk to the nearest one, on three islands. A measurement, not a check. */
import fs from 'node:fs';import {openGame} from '../lib/play.mjs';
const all=[];for(const seed of (process.env.SEEDS||'731942,4021,88').split(',')){const game=await openGame({name:'density',width:640,height:360}),{api}=game;await game.world(seed);
  const r=await api(()=>{const a=window.__TIDELAND,size=a.world().size??1100,half=size/2,step=8,area={},cells=[];for(let x=-half;x<half;x+=step)for(let z=-half;z<half;z+=step){if(a.height(x,z)<.6)continue;const b=a.biome(x,z);area[b]=(area[b]??0)+step*step/1e4;cells.push([x,z,b]);}
    const nodes=a.nodes(),kinds={};for(const n of nodes){const k=n.kind??n.type;(kinds[k]??=[]).push(n.position);}
    const rows={};for(const [k,list] of Object.entries(kinds)){for(const p of list){const b=a.biome(p.x,p.z);((rows[b]??={})[k]??={n:0,walk:[]}).n++;}}
    // Straight walk to the nearest of a kind from 60 places of each biome.
    const by={};for(const c of cells)(by[c[2]]??=[]).push(c);for(const [b,list] of Object.entries(by))for(const [k,places] of Object.entries(kinds)){const w=[];for(let i=0;i<60;i++){const c=list[Math.floor((i+.5)/60*list.length)];let best=1e9;for(const p of places)best=Math.min(best,(p.x-c[0])**2+(p.z-c[1])**2);w.push(Math.sqrt(best));}w.sort((x,y)=>x-y);((rows[b]??={})[k]??={n:0}).walk=[Math.round(w[30]),Math.round(w[54])];}
    return {area,rows};});
  all.push({seed,...r});await game.browser.close();}
const biomes=[...new Set(all.flatMap(r=>Object.keys(r.area)))].sort(),kinds=[...new Set(all.flatMap(r=>Object.values(r.rows).flatMap(o=>Object.keys(o))))].sort();
console.log(`| Biome | ha | ${kinds.map(k=>`${k} per ha`).join(' | ')} |`);console.log(`| --- | --- | ${kinds.map(()=>'---').join(' | ')} |`);
for(const b of biomes)console.log(`| ${b} | ${all.map(r=>(r.area[b]??0).toFixed(0)).join(' / ')} | ${kinds.map(k=>all.map(r=>r.area[b]>0?((r.rows[b]?.[k]?.n??0)/r.area[b]).toFixed(1):'–').join(' / ')).join(' | ')} |`);
console.log('\nWalk in metres to the nearest one: middle and nine of ten places, first island');for(const b of biomes)console.log(b,kinds.map(k=>`${k} ${all[0].rows[b]?.[k]?.walk?.join('/')??'–'}`).join(' · '));
fs.mkdirSync('test-results/v020',{recursive:true});fs.writeFileSync('test-results/v020/density.json',JSON.stringify(all));
