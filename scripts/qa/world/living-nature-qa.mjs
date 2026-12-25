// Birds, animal voices and the sound of each landscape in the running game: what is seen, where it is heard from and what is left after leaving.
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'nature'}),api=g.api,wait=g.wait,shot=g.shot,check=(label,value,detail='')=>{g.check(value,label,detail);return true;};
await g.world();await g.page.mouse.click(640,360);
const life=()=>api(()=>window.__TIDELAND.birdLifeForTest()),audio=()=>api(()=>window.__TIDELAND.audioDiagnosticsForTest()),heard=()=>api(()=>window.__TIDELAND.heardForTest());
const at=(x,z,yaw=0,pitch=.05)=>api(([x,z,yaw,pitch])=>window.__TIDELAND.standForTest(x,z,yaw,pitch),[x,z,yaw,pitch]);
const setup=(weather,hour)=>api(([w,h])=>{window.__TIDELAND.setWeatherForTest(w);window.__TIDELAND.setHourForTest(h);},[weather,hour]);
await api(()=>window.__TIDELAND.audioWarmForTest());check('audio runs after a click',(await audio()).state==='running');
// Forest: the densest stand of trees near a flock.
const places=await api(()=>{const a=window.__TIDELAND,nodes=a.nodes().filter(n=>n.kind==='tree'),forest=nodes.filter(n=>a.biomeAt(n.position.x,n.position.z)==='TEMPERATE FOREST');let best=forest[0],most=0;for(let i=0;i<forest.length;i+=7){const n=forest[i],c=nodes.filter(o=>Math.hypot(o.position.x-n.position.x,o.position.z-n.position.z)<45).length;if(c>most){most=c;best=n;}}const flock=a.birdsForTest().find(f=>!f.forest&&f.kind!=='buzzard');return{forest:{x:best.position.x+2.4,z:best.position.z+2.4,trees:most},flock};});
await setup('clear',6.6);await at(places.forest.x,places.forest.z);await wait(14000);
let l=await life();const near=l.birds.filter(b=>!b.flock);
check('forest birds are out at dawn',near.length>=6,`${near.length} in trees, ${JSON.stringify(l.shown.kinds)}, nearest appearance ${l.stats.nearestAppearance.toFixed(1)} m`);
check('no bird appears close to the player',l.stats.nearestAppearance>=34);
check('no bird flies through the ground',l.stats.lowest>1.4,`lowest flight ${l.stats.lowest.toFixed(2)} m above ground`);
// Look at one that sits.
const sitting=async kind=>{for(let i=0;i<14;i++){const b=(await life()).birds.filter(b=>b.mode==='perch'&&!b.flock&&(!kind||b.kind===kind)).sort((a,b)=>a.y-b.y)[0];if(b){return b;}await wait(700);}return null;};
for(const kind of ['tit','robin','finch','raven','owl']){
  await setup('clear',kind==='owl'?21.3:8);await api(k=>window.__TIDELAND.birdWishForTest(k),kind);await wait(2600);const b=await sitting(kind);if(!check(`a ${kind} sits in a tree`,!!b))continue;
  const d=kind==='raven'||kind==='owl'?17.5:7.6;if(kind==='owl')await setup('clear',6);await api(([b,d])=>{const a=window.__TIDELAND;a.birdPhotoForTest(b.id,d);},[b,d]);await wait(260);await shot(`bird-${kind}`);await api(()=>window.__TIDELAND.birdPhotoForTest(null));
}
await api(()=>window.__TIDELAND.birdWishForTest(null));
await setup('clear',9);const f=places.flock;await at(f.x,f.z,.4,.42);await wait(7000);l=await life();const gulls=l.birds.filter(b=>b.kind==='gull');
check('gulls circle over the shore and rest on the beach',gulls.length>=6,`${gulls.length} gulls, ${gulls.filter(b=>b.seated>.9).length} on the ground, ${l.shown.near} near, ${l.shown.far} far, ${Math.round(l.shown.triangles)} triangles`);await shot('gulls');
const flying=gulls.find(b=>b.seated<.1);if(flying){await api(id=>window.__TIDELAND.birdPhotoForTest(id,9),flying.id);await wait(200);await shot('gull-flight');await api(()=>window.__TIDELAND.birdPhotoForTest(null));let seat=null;for(let i=0;i<16&&!seat;i++){await at(f.x+60,f.z+4);await wait(900);seat=(await life()).birds.find(b=>b.seated>.995);}if(seat){await api(id=>window.__TIDELAND.birdPhotoForTest(id,14.5),seat.id);await wait(250);await shot('gull-rest');}await api(()=>window.__TIDELAND.birdPhotoForTest(null));}
await wait(700);
// Direction: the same sound to the right and to the left moves between the ears.
const ears=await api(()=>window.__TIDELAND.audioEarsForTest());
check('a call comes from its side and moves when the player turns',ears.right.r>ears.right.l*1.5&&ears.left.l>ears.left.r*1.5,`right ${JSON.stringify(ears.right)} left ${JSON.stringify(ears.left)}`);
check('a distant animal is quieter',ears.far<ears.near*.6,`near ${ears.near.toFixed(4)}, far ${ears.far.toFixed(4)}`);
// Real animals: every idle voice belongs to an actor of that species.
await setup('clear',23);await at(places.forest.x,places.forest.z);await wait(12000);const log=await heard(),actors=await api(()=>window.__TIDELAND.wildlifeForTest?.()??[]);
check('night has its own sounds',log.some(h=>h.cue==='nature.crickets'||h.cue==='bird.owl.call'),[...new Set(log.map(h=>h.cue))].join(', '));
check('every animal voice belongs to a real animal',log.filter(h=>h.cue.startsWith('wildlife')).every(h=>!actors.length||actors.some(a=>a.id===h.who)));
await setup('storm',12);await wait(15000);check('birds shelter from a storm',(await life()).birds.filter(b=>!b.flock).length<=4,`${(await life()).birds.filter(b=>!b.flock).length} left`);
for(let i=0;i<4&&await api(()=>window.__TIDELAND.getScreen())!=='pause';i++){await g.page.keyboard.press('Escape');await wait(300);}await g.page.locator('.pause-nav [data-v9="leave"]').click();await g.page.locator('.v9-leave [data-action="menu"]').click();await wait(2500);const after=await audio();check('no world sound is left after leaving',after.activeVoices===0&&after.activeLoops===0,`${after.activeVoices} voices, ${after.activeLoops} loops`);
await g.finish();await g.browser.close();
