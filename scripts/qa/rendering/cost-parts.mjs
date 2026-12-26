/**
 * Time of a whole frame, read back from the graphics card, with one part of the picture left out at a time. A tool, not a check.
 *   TIDELAND_QA_ANGLE=metal TIDELAND_QA_URL=http://127.0.0.1:5124/ node scripts/qa/rendering/cost-parts.mjs [forest]
 */
import {openGame} from '../lib/play.mjs';
const forest=process.argv[2]==='forest',game=await openGame({name:'cost-parts',width:1280,height:720}),{page,api}=game;
await page.addInitScript(()=>{const hub=new EventTarget();window.__THREE_DEVTOOLS__=hub;window.__seen={scenes:[],renderer:null};hub.addEventListener('observe',e=>{if(e.detail?.isScene)window.__seen.scenes.push(e.detail);else if(e.detail?.getRenderTarget)window.__seen.renderer=e.detail;});});
await game.world();await api(forest=>{const a=window.__TIDELAND;a.settingsForTest({quality:'high',vsync:false});a.sim().state.timeOfDay=10;const s=a.world().spawn;let p=s;if(forest){let best=-1;const trees=a.nodes().filter(n=>n.kind==='tree'||/tree|oak|pine/i.test(n.type??n.kind??''));for(let i=0;i<trees.length;i+=7){const t=trees[i].position;let n=0;for(const o of trees)if(Math.hypot(o.position.x-t.x,o.position.z-t.z)<45)n++;if(n>best){best=n;p={x:t.x+3,y:t.y,z:t.z+3};}}}a.teleport({x:p.x,y:a.height(p.x,p.z)+.1,z:p.z});a.lookAt({x:p.x+80,y:p.y+4,z:p.z-80});},forest);await game.wait(6000);await api(()=>window.__TIDELAND.setCapturePaused(true));
const cost=()=>api(async()=>{const r=await window.__TIDELAND.renderCostForTest(60);return typeof r==='number'?r:r.medianMs??r.p50??r.median??JSON.stringify(r);});
const scene=()=>`window.__seen.scenes.find(s=>s.getObjectByName('Tideland — procedural island'))`;
const hide=pattern=>page.evaluate(([find,pattern])=>{const s=eval(find),re=new RegExp(pattern,'i'),list=[];s.traverse(o=>{if((o.isMesh||o.isInstancedMesh)&&o.visible&&(re.test(o.name)||re.test(o.material?.name??''))){o.visible=false;list.push(o);}});window.__hidden=list;return list.length;},[scene(),pattern]);
const show=()=>page.evaluate(()=>{for(const o of window.__hidden)o.visible=true;});
const rows=[];const base=[];const take=async(name,on,off)=>{const a=await cost();await on();await game.wait(150);const b=await cost();await off();await game.wait(150);const c=await cost();base.push(a,c);rows.push([name,(a+c)/2-b]);};
const setting=(patch,back)=>[()=>api(p=>window.__TIDELAND.settingsForTest(p),patch),()=>api(p=>window.__TIDELAND.settingsForTest(p),back)];
// The sky painted first again, as in v0.19: a negative number is what the present order saves. Taken three times, the difference is small.
const order=early=>page.evaluate(([find,early])=>{const s=eval(find);s.traverse(o=>{if(o.renderOrder>=40&&o.renderOrder<=41||o.userData.skyMoved){if(early){o.userData.skyMoved=o.renderOrder;o.renderOrder=-100+o.renderOrder;}else{o.renderOrder=o.userData.skyMoved;delete o.userData.skyMoved;}}});},[scene(),early]);
for(let i=0;i<3;i++)await take('sky before the ground',()=>order(true),()=>order(false));if(process.argv.includes('sky')){for(const [n,v] of rows)console.log(v.toFixed(2).padStart(7),n);console.log('whole frame',(base.reduce((a,b)=>a+b)/base.length).toFixed(2),'errors',game.errors);await game.browser.close();process.exit(0);}
await take('post processing (all)',...setting({postProcessing:false},{postProcessing:true}));await take('ambient occlusion',...setting({ambientOcclusion:false},{ambientOcclusion:true}));await take('bloom',...setting({bloom:false},{bloom:true}));
await take('shadow map drawn again',()=>page.evaluate(()=>{window.__seen.renderer.shadowMap.autoUpdate=false;}),()=>page.evaluate(()=>{window.__seen.renderer.shadowMap.autoUpdate=true;}));
for(const [name,re] of [['ground','^Island ground'],['tree crowns','canopy'],['trunks','trunks'],['undergrowth and flowers','understory|meadow'],['grass','grass|tuft|blade'],['rocks','rock|granite|cliff|landform|stone'],['water','ocean|water|sea'],['clouds and sky','sky|cloud']])await take(name,()=>hide(re),show);
console.log('whole frame',(base.reduce((a,b)=>a+b)/base.length).toFixed(2),'ms');for(const [n,v] of rows)console.log(v.toFixed(2).padStart(7),n);console.log('errors',game.errors);await game.browser.close();
