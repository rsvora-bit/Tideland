/**
 * Caves and mines of a new island (revision 12): every passage walked in and out, ore and loot in reach, a save inside.
 *   TIDELAND_QA_URL=<QA build> TIDELAND_QA_SEED=731942 node scripts/qa/world/caves-qa.mjs [walk|shots|save]
 */
import {openGame} from '../lib/play.mjs';
const seed=process.env.TIDELAND_QA_SEED||'731942',part=process.argv[2]||'walk',g=await openGame({name:`caves-qa-${part}-${seed}`,query:'?world=12'}),{api}=g;
await g.world(seed);if(part!=='save')await api(()=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.sim().state.timeOfDay=11;});
const caves=await api(()=>window.__TIDELAND.cavesForTest());g.check(caves.length>1,'the island has caves',caves.map(c=>`${c.kind} ${c.mouth.x.toFixed(0)},${c.mouth.z.toFixed(0)}`).join(' | '));
if(part==='walk'){
  const res=await api(()=>{const a=window.__TIDELAND,out=[];for(const c of a.cavesForTest())c.runs.forEach((r,k)=>{const s=Math.sin(c.mouth.out),n=Math.cos(c.mouth.out),front=[7,4,2].map(d=>({x:c.mouth.x+s*d,z:c.mouth.z+n*d})).map(p=>({...p,y:a.height(p.x,p.z)})),main=c.runs[0],p0=r[0],join=k?main.findIndex(m=>m.x===p0.x&&m.z===p0.z):0,way=[...front,...(k?main.slice(0,join):[]).filter(p=>p.reach>=0),...r.filter(p=>p.reach>=0).slice(0,k?-2:-4)];
      for(const [name,path] of [['in',way],['out',[...way].reverse()]]){const t=a.walkPathForTest(path);out.push({id:c.id,kind:c.kind,run:k,name,ok:t.ok,at:t.at,left:t.left,want:t.want,goal:path[t.left],metres:t.metres,below:a.trainForTest?.()?.below,solids:t.ok?undefined:a.solidsNearForTest(t.at[0],t.at[1]+.9,t.at[2])});}});return out;});
  for(const r of res)if(!r.ok)console.log(JSON.stringify(r));g.check(res.every(r=>r.ok),'every passage can be walked in and out',`${res.filter(r=>r.ok).length}/${res.length} ways`);
  const ore=await api(()=>{const a=window.__TIDELAND,nodes=a.nodes();return a.cavesForTest().flatMap(c=>c.ores.map(o=>{const n=nodes.find(n=>Math.hypot(n.position.x-o.x,n.position.z-o.z)<.05);return{id:c.id,kind:o.kind,found:n?.kind,off:n?n.position.y-o.y:null};}));});g.check(ore.every(o=>o.found===o.kind&&Math.abs(o.off)<.01),'ore stands on the floor of the caves',`${ore.length} rocks`);
}else if(part==='shots'){
  await g.lock();await g.page.keyboard.press('Digit2');await g.wait(700);await g.page.mouse.click(640,360,{button:'right'});await g.wait(700);
  const only=process.env.CAVES?.split(',').map(Number);
  for(const [i,c] of caves.entries()){if(only&&!only.includes(i))continue;const s=Math.sin(c.mouth.out),n=Math.cos(c.mouth.out),main=c.runs[0],room=main.length-2,views=[['front',{x:c.mouth.x+s*11+n*3,z:c.mouth.z+n*11-s*3},{x:c.mouth.x,y:c.mouth.y+1.4,z:c.mouth.z}],['door',main.find(p=>p.reach>=5),main.find(p=>p.reach>=14)],['back',main.find(p=>p.reach>=11),main.find(p=>p.reach>=0)],['hall',main[room-4],main[room]],['branch',c.runs[1].at(-6),c.runs[1].at(-1)]];
    for(const [name,p,t] of views){const set=()=>api(([p,t])=>{const a=window.__TIDELAND;a.teleport({x:p.x,y:(p.reach===undefined?a.height(p.x,p.z):p.y)+.1,z:p.z});a.lookAt({x:t.x,y:t.y+(t.reach===undefined?0:1.1),z:t.z});},[p,t]);await set();await g.wait(name==='front'?1100:600);await set();await g.wait(250);await g.shot(`${c.id}-${name}`);}}
}else{
  const c=caves[0],p=c.runs[0].at(-4);await api(p=>window.__TIDELAND.teleport({x:p.x,y:p.y+.2,z:p.z}),p);await g.wait(900);await g.page.keyboard.press('Escape');await g.wait(900);await g.menu();await g.page.locator('[data-action="continue"]').click();await g.ready('playing');await g.wait(900);
  const q=await api(()=>({...window.__TIDELAND.sim().state.player.position}));g.check(Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)<1,'a save inside a cave brings the player back to the same floor',JSON.stringify([p,q]));
}
await g.finish();await g.browser.close();
