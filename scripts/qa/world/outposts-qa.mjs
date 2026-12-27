/** The real character walks into every abandoned place, climbs the lookout, is stopped by walls, reads the notes and opens the loot. */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'outposts'}),{page}=g,api=g.api;
try{
  await g.world();await api(()=>{window.__TIDELAND.setWeatherForTest('clear');window.__TIDELAND.setHourForTest(11);});
  const everywhere=await api(()=>window.__TIDELAND.sitesForTest()),sites=everywhere.filter(s=>s.kind>7&&s.kind!==18);g.check(new Set(sites.map(s=>s.kind)).size===10,'a new island has all ten kinds of abandoned places on land',`${sites.length} places`);
  const world=(s,x,z)=>({x:s.x+x*Math.cos(s.yaw)+z*Math.sin(s.yaw),z:s.z-x*Math.sin(s.yaw)+z*Math.cos(s.yaw)});
  const walk=(s,a,b)=>api(([a,b])=>window.__TIDELAND.walkThroughForTest({...a,y:0},{...b,y:0},.035),[world(s,...a),world(s,...b)]),local=(s,p)=>{const dx=p[0]-s.x,dz=p[2]-s.z;return[dx*Math.cos(s.yaw)-dz*Math.sin(s.yaw),p[1]-s.y,dx*Math.sin(s.yaw)+dz*Math.cos(s.yaw)];};
  // In the frame of the model (x right, z towards the visitor): ways in that must be open and walls that must hold.
  const WAYS={8:[[[-1.5,.5],[-1.5,-5]]],9:[[[1.2,-3.45],[-2.3,-3.0]]],10:[[[1.2,.2],[.6,-6.6]],[[-8,-5.4],[-4.7,-5.2]]],11:[[[-1.2,1.6],[-1.1,-5.2]]],12:[[[.2,.8],[.3,-6.0]]],13:[[[-9.6,-4.2],[-.6,-4.2]]],14:[[[-.05,.4],[-.1,-6.6]]],15:[[[.9,-1],[.5,-4.8]],[[3.75,-1],[3.75,-4.4]]],16:[[[2.9,.6],[1.9,-3.6]]],17:[[[-3.3,-2.6],[-3.1,-5.6]],[[2.4,-.6],[2.4,-5.4]]]};
  const WALLS={8:[[[0,-9.5],[0,-4]],[[-5.4,-6.2],[-1,-6.2]],[[5.2,-3.7],[0,-3.7]]],9:[[[-5.6,-4.4],[-2.4,-4.4]],[[-3.2,-7],[-3.2,-3.6]]],10:[[[-3,-11.5],[-3,-6]],[[-4.2,.2],[-4.2,-4]]],11:[[[-2.4,-9],[-2.4,-5]],[[7,-4.2],[1,-4.2]]],12:[[[-1.6,-9],[-1.6,-4.5]]],13:[[[3.6,-8],[3.6,-5.6]]],14:[[[-6.6,-7.4],[-2,-7.4]],[[-1.5,-11],[-1.5,-6]],[[-2,.4],[-2,-4]]],15:[[[-7.4,-6],[-3.8,-6]],[[0,-11],[0,-7]],[[-5.4,3.4],[-5.4,.3]]],16:[[[-6.6,-7.6],[-2.4,-7.6]],[[-2.5,-11],[-2.5,-6.6]]],17:[[[-3.4,-10],[-3.4,-6.2]],[[7.2,-5],[3.4,-5]],[[9.8,-.4],[6.6,-.4]]]};
  const seen=new Set(),bad=[],heights={};
  for(const s of sites){if(seen.has(s.kind))continue;seen.add(s.kind);
    for(const [a,b] of WAYS[s.kind]){const t=await walk(s,a,b),e=local(s,t.at(-1)),left=Math.hypot(e[0]-b[0],e[2]-b[1]);heights[s.kind]=+e[1].toFixed(2);if(left>.7)bad.push(`${s.kind} way ${JSON.stringify([a,b])} stopped at ${e.map(v=>v.toFixed(2))}`);}
    for(const [a,b] of WALLS[s.kind]){const t=await walk(s,a,b),e=local(s,t.at(-1));if(Math.hypot(e[0]-b[0],e[2]-b[1])<.6&&e[1]<1.2)bad.push(`${s.kind} wall ${JSON.stringify([a,b])} let the player through`);}}
  g.check(!bad.length,'doors are open, stairs can be climbed and walls hold',bad.join('; ')||`floor heights ${JSON.stringify(heights)}`);g.check(heights[13]>4.4,'the lookout can be climbed',`${heights[13]} m`);
  const read=[],loot=[];
  for(const s of sites){const info=await api(id=>window.__TIDELAND.outpostForTest(id),s.id);
    for(const [what,at] of [['note',info.note],['loot',info.loot]]){let hit=null;
      for(let k=0;k<12&&!hit;k++){const a=k*Math.PI/6,stood=await api(([at,a])=>window.__TIDELAND.standAtForTest({x:at.x+Math.sin(a)*1.35,y:at.floor,z:at.z+Math.cos(a)*1.35},at),[at,a]);if(!stood)continue;await g.wait(110);hit=await api(()=>window.__TIDELAND.targetForTest());if(hit!==(what==='note'?`note-${s.id}`:`loot-${s.id}`))hit=null;}
      if(!hit){(what==='note'?read:loot).push(`${s.id} out of reach`);continue;}
      if(what==='note'){await page.keyboard.press('e');await g.wait(120);const w=await api(()=>window.__TIDELAND.snapshot().progression.waypoint);if(!w||!everywhere.some(o=>o.id!==s.id&&Math.hypot(o.x-w.x,o.z-w.z)<1))read.push(`${s.id} marks nothing`);if(s.kind===13)await g.shot('note');}
      else if(s.kind===10||s.kind===8||s.kind>=13)await g.shot(`inside-${s.kind}`);}}
  g.check(!read.length,'every note can be read and marks another place',read.join('; ')||`${sites.length} notes`);g.check(!loot.length,'every crate can be reached',loot.join('; ')||`${sites.length} crates`);
  const filled=await api(()=>window.__TIDELAND.snapshot().progression.stations.filter(s=>s.id.includes('outpost')&&!s.id.includes('outpost-18')).map(s=>({id:s.id,kind:s.kind,items:s.inventory.filter(Boolean).length})));g.check(filled.length===sites.length+6&&filled.every(s=>s.items>0),'crates and six sealed cases hold loot',`${filled.length} containers`);
  await g.finish({sites,heights});
}catch(error){await g.shot('failure').catch(()=>{});console.error(String(error).slice(0,1500));process.exitCode=1;}finally{await g.browser.close();}
