/** The deep metro by hand: at every station each door opens with E, lets the player through and shuts again from within, and each light switch is seen, reached and works both ways.
 *   TIDELAND_QA_URL=<QA build> [ONLY=deep-harbor,…] [TIDELAND_QA_SEED=731942] node scripts/qa/world/deep-metro-qa.mjs */
import {openGame} from '../lib/play.mjs';
const only=process.env.ONLY?.split(','),g=await openGame({name:'deep-metro'}),{api,page}=g;
try{
  await g.world(process.env.TIDELAND_QA_SEED??'731942');await api(()=>window.__TIDELAND.dev('god'));await g.lock();
  let stops=await api(()=>{const l=window.__TIDELAND.deepMetroForTest().line;return l.stops.map(s=>({id:s.id,link:s.link,p:l.points[Math.round(s.at/4)%l.points.length]}));});g.check(stops.length>=5,'the line has its stations',stops.map(s=>s.id).join(' '));if(only)stops=stops.filter(s=>only.includes(s.id));
  // A place in the frame of a door: x along the leaf, z towards whoever stands before it.
  const place=(m,x,y,z)=>({x:m[0]*x+m[8]*z+m[12],y:m[13]+y,z:m[2]*x+m[10]*z+m[14]}),within=(m,p)=>{const x=p.x-m[12],z=p.z-m[14];return{x:m[0]*x+m[2]*z,y:p.y-m[13],z:m[8]*x+m[10]*z};};
  const stand=async(p,at,ms=260)=>{await api(([p,at])=>{const a=window.__TIDELAND;a.teleport(p);a.lookAt(at);},[p,at]);await g.wait(ms);await api(at=>window.__TIDELAND.lookAt(at),at);await g.wait(140);},feet=()=>api(()=>({...window.__TIDELAND.sim().state.player.position})),seen=new Set(),lamps=new Set();
  for(const stop of stops){
    await stand({x:stop.p.x,y:stop.p.y+.3,z:stop.p.z},{x:stop.p.x+1,y:stop.p.y+1.4,z:stop.p.z},1200);const depth=await api(()=>window.__TIDELAND.deepMetroForTest());g.check(depth.inside,`${stop.id}: the player is inside the deep metro`,`${depth.depth.toFixed(0)} m below the ground, ${depth.report.built} of ${depth.report.parts} parts stand`);
    const doors=(await api(()=>window.__TIDELAND.metroDoorsForTest())).filter(d=>!seen.has(d.id)&&Math.hypot(d.at.x-stop.p.x,d.at.y-stop.p.y,d.at.z-stop.p.z)<130),bad=[];
    for(const d of doors){seen.add(d.id);const m=d.hinge;await stand(place(m,.52,.08,1.15),place(m,.52,1.1,0));const on=await api(()=>window.__TIDELAND.interaction());await page.keyboard.press('KeyE');const swung=open=>g.until(([id,open])=>{const l=window.__TIDELAND.metroDoorsForTest().find(d=>d.id===id);return !!l&&l.open===open&&l.turn===(open?1.6:0);},[d.id,open],4000).then(()=>true,()=>false),open=await swung(true);
      await api(at=>window.__TIDELAND.lookAt(at),place(m,.52,1.5,-3));await page.keyboard.down('KeyW');await g.until(({m})=>{const p=window.__TIDELAND.sim().state.player.position;return m[8]*(p.x-m[12])+m[10]*(p.z-m[14])<-.95;},{m},2200).catch(()=>false);await page.keyboard.up('KeyW');const now=within(m,await feet());
      const through=now.z<-.9&&Math.abs(now.y)<.4;await stand(place(m,.52,.08,-1.6),place(m,.52,1.1,0),200);
      // The open leaf stands to the side of the way; from within the hand reaches for it there.
      let shut=false;for(const at of [[.02,1.1,-.5],[.1,1.1,-.2],[.02,1.1,-.8],[.52,1.1,0]]){await api(at=>window.__TIDELAND.lookAt(at),place(m,...at));await g.wait(140);if(!/CLOSE|ZAVŘÍT/.test((await api(()=>window.__TIDELAND.interaction()))?.action??''))continue;await page.keyboard.press('KeyE');shut=await swung(false);break;}
      if(!(on&&open&&through&&shut)){bad.push({id:d.id,prompt:on?.action??null,open,at:Object.values(now).map(v=>+v.toFixed(2)),shut});await g.shot(`bad-${d.id}`);}}
    g.check(!bad.length,`${stop.id}: ${doors.length} doors open, let through and shut`,bad.map(b=>JSON.stringify(b)).join('\n'));
    const switches=(await api(()=>window.__TIDELAND.switchesForTest())).filter(s=>s.id.startsWith('metro-')&&!lamps.has(s.id)&&Math.hypot(s.at[0]-stop.p.x,s.at[1]-stop.p.y,s.at[2]-stop.p.z)<130),dark=name=>api(name=>(window.__TIDELAND.sim().state.progression.darkStations??[]).includes(name),name),wrong=[];
    for(const s of switches){lamps.add(s.id);await stand({x:s.at[0]+s.out[0]*1.05,y:s.at[1]-1.22,z:s.at[2]+s.out[2]*1.05},{x:s.at[0],y:s.at[1],z:s.at[2]},320);const prompt=await api(()=>window.__TIDELAND.interaction());await page.keyboard.press('KeyE');await g.wait(260);const off=await dark(s.name);await page.keyboard.press('KeyE');await g.wait(260);const on=!await dark(s.name);if(!(prompt&&off&&on&&(s.name===stop.id||s.name===stop.link)))wrong.push({id:s.id,name:s.name,prompt:prompt?.action??null,off,on});}
    g.check(switches.length>0&&!wrong.length,`${stop.id}: ${switches.length} light switches work both ways`,wrong.map(b=>JSON.stringify(b)).join('\n'));
  }
  await g.finish();
}catch(error){console.error('FAIL',error.message);await g.shot('failure').catch(()=>{});process.exitCode=1;}finally{await g.browser.close();}
