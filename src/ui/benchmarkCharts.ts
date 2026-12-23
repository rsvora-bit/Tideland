const esc=(value:unknown):string=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const STEPS=[5,8,10,12.5,16.67,20,25,33.33,50,100,200];
interface Scene {id:string;name:string;weather?:string;timeOfDay?:number;metrics:{averageFps:number;onePercentLow:number;p95FrameMs:number;graph:number[]}}

/** One vertical range for all scenes, so their curves can be compared. It holds every frame but the rarest spikes, which are cut at the top. */
export function frameRange(scenes:readonly Scene[]):{low:number;high:number}{
  const values=scenes.flatMap(scene=>scene.metrics.graph).filter(Number.isFinite).sort((a,b)=>a-b);if(!values.length)return {low:0,high:20};
  const middle=values[Math.floor(values.length/2)]!,peak=values[Math.floor((values.length-1)*.995)]!;return {low:0,high:Math.max(middle*1.35,peak*1.12,4)};
}
/** Frame time of one scene as a filled curve over its measured seconds. */
export function frameCurve(scene:Scene,range:{low:number;high:number},label:string):string{
  const W=320,H=96,y=(ms:number)=>H-Math.min(1,Math.max(0,(ms-range.low)/(range.high-range.low)))*H,graph=scene.metrics.graph,points=graph.map((ms,i)=>`${(graph.length<2?0:i/(graph.length-1)*W).toFixed(1)},${y(ms).toFixed(1)}`);
  const guide=STEPS.filter(step=>step<range.high*.93&&step>range.high*.3).at(-1);if(!points.length)return '';
  return `<svg class="benchmark-curve" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}"><polygon points="0,${H} ${points.join(' ')} ${W},${H}"/><polyline points="${points.join(' ')}"/>${guide?`<line x1="0" x2="${W}" y1="${y(guide).toFixed(1)}" y2="${y(guide).toFixed(1)}"/>`:''}</svg>${guide?`<span class="benchmark-guide" style="bottom:${((guide-range.low)/(range.high-range.low)*100).toFixed(1)}%">${guide<10?guide:Math.round(guide)} ms</span>`:''}`;
}
/** A card per place: what it looked like, how fast it ran and how steady it was. */
export function benchmarkSceneCards(scenes:readonly Scene[],pictures:ReadonlyMap<string,string>,cs:boolean,weather:(kind:string)=>string):string{
  const range=frameRange(scenes),number=(value:number)=>value.toLocaleString(cs?'cs-CZ':'en-GB',{minimumFractionDigits:0,maximumFractionDigits:0}),slowest=Math.min(...scenes.map(scene=>scene.metrics.averageFps)),spread=Math.max(...scenes.map(scene=>scene.metrics.averageFps))-slowest;
  return `<ol class="benchmark-cards">${scenes.map(scene=>{const picture=pictures.get(scene.id),hour=scene.timeOfDay??0,clock=`${Math.floor(hour)}:${String(Math.round(hour%1*60)).padStart(2,'0')}`;
    return `<li${spread>1&&scene.metrics.averageFps===slowest?' data-slowest':''}><figure>${picture?`<img src="${esc(picture)}" alt="">`:''}<figcaption><b>${esc(scene.name)}</b><span>${clock} · ${esc(weather(scene.weather??'clear'))}</span></figcaption></figure><dl><div><dt>${cs?'Průměr':'Average'}</dt><dd>${number(scene.metrics.averageFps)} FPS</dd></div><div><dt>${cs?'Nejhorší 1 %':'Slowest 1%'}</dt><dd>${number(scene.metrics.onePercentLow)} FPS</dd></div></dl><div class="benchmark-plot">${frameCurve(scene,range,cs?`Čas snímku, ${scene.name}`:`Frame time, ${scene.name}`)}</div></li>`;}).join('')}</ol>`;
}
