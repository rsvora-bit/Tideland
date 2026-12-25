/**
 * Pictures of trains on a new island (revision 12), for judging by eye.
 *   TIDELAND_QA_URL=<QA build> node scripts/qa/world/train-look.mjs <outside|cab> [hour] [rain]
 * `outside` lines up one vehicle of every kind on the longest open stretch; `cab` stands in the cab of each engine.
 */
import {openGame} from '../lib/play.mjs';
const part=process.argv[2]||'outside',hour=Number(process.argv[3]||11),rain=process.argv[4]==='rain',g=await openGame({name:`train-look-${part}-${hour}${rain?'-rain':''}`,query:'?world=12'}),{api}=g;
await g.world(process.env.TIDELAND_QA_SEED||'731942');await api(([h,r])=>{const a=window.__TIDELAND;a.dev('testing');a.dev('god');a.setHourForTest(h);a.setWeatherForTest(r?'rain':'clear');},[hour,rain]);
await g.wait(1500);const line=await api(()=>{const r=window.__TIDELAND.transportForTest().rail;return{n:r.points.length,bed:r.bed,length:r.length,siding:r.sidings[0]};});
// The longest run of open track without points or bridges.
let best=[0,0];for(let i=0;i<line.n;i++){let k=0;while(k<line.n&&line.bed[(i+k)%line.n]==='ground')k++;if(k>best[1])best=[i,k];}
const kinds=['metro','open','covered','heavy','flat','metalOre','sulfurOre','charcoal','fuelTank','loot','service'],at=((best[0]+best[1]*(Number(process.env.WHERE)||.6))%line.n)*4;
await api(([kinds,at])=>{const a=window.__TIDELAND,t=a.sim().state.progression.train;t.rakes.length=0;let id=101,z=at;const half={metro:2.9,open:3.4,covered:3.7,heavy:4.6};for(const k of kinds){const h=half[k]??3.3;z-=h;const engine=k in half,car={id:id++,kind:k,flip:false,aside:-1};if(engine)Object.assign(car,{fuel:6,notch:0,lights:true});const load={metalOre:{ore:700},sulfurOre:{sulfurOre:300},charcoal:{charcoal:850},fuelTank:{fuel:30}}[k];if(!engine||k==='covered')car.cargo=load??{};t.rakes.push({at:(z+1e5*0+a.transportForTest().rail.length)%a.transportForTest().rail.length,speed:0,cars:[car]});z-=h+2.2;}t.next=id;a.trainDo('refit');},[kinds,at]);
await g.wait(1200);
if(part==='outside'){for(let i=0;i<kinds.length;i++){for(const side of (process.env.SIDES||'1').split(',').map(Number)){await api(([id,side])=>{const a=window.__TIDELAND,p=a.trainPlaceForTest(id,side*6.2,1.2,5.4),q=a.trainPlaceForTest(id,0,1.7,-.3);a.standForTest(p.x,p.z);a.dev('fly');const eye={x:p.x,y:Math.max(q.y+.9,a.height(p.x,p.z)+1.7),z:p.z};a.teleport({x:eye.x,y:eye.y-1.65,z:eye.z});a.lookAt(q);},[i+101,side]);await g.wait(700);await g.shot(`${String(i+1).padStart(2,'0')}-${kinds[i]}${side<0?'-r':''}`);await api(()=>window.__TIDELAND.dev('fly'));}}}
else for(const [i,kind] of kinds.slice(0,4).entries()){await api(id=>{const a=window.__TIDELAND,y=id===104?1.6:1.1,z={101:1.8,102:2.3,103:2.6,104:2.1}[id],p=a.trainPlaceForTest(id,0,y,z);a.teleport(p);},i+101);await g.wait(400);await api(id=>window.__TIDELAND.trainDo('drive',id),i+101);await g.wait(1300);await g.shot(`cab-${kind}`);
  if(i===3||i===1){await api(id=>{const a=window.__TIDELAND,q=a.trainPlaceForTest(id,.8,id===104?2.35:1.9,id===104?2.6:2.9);a.lookAt(q);},i+101);await g.wait(300);await g.shot(`desk-${kind}`);await api(id=>{const a=window.__TIDELAND,q=a.trainPlaceForTest(id,6,2.6,id===104?1.5:1.8);a.lookAt(q);},i+101);await g.wait(300);await g.shot(`left-${kind}`);}await api(()=>window.__TIDELAND.trainDo('leave'));}
console.log(JSON.stringify(await api(()=>window.__TIDELAND.trainForTest().ready)));await g.finish();await g.browser.close();
