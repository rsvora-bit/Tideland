import * as THREE from 'three';
import type {RailStop} from '../../world/transport';
import type {RailWorks} from './railWorks';
import {switchBox} from './metroRooms';
import {within,type Kit,type KitSlot} from './kit';

type Tint=readonly [number,number,number];
const PALE:Tint=[.85,.84,.79],CONCRETE:Tint=[.66,.65,.61],FRAME:Tint=[.115,.135,.14],GREY:Tint=[.44,.46,.46],RUSTY:Tint=[.36,.38,.40],BLUE:Tint=[.035,.095,.15],GOLD:Tint=[.72,.47,.09],WHITE:Tint=[.84,.82,.75],PANE:Tint=[.80,.90,.90];
/** How the house differs from island to island: what its walls are made of, its colours and the roof over it. */
export interface HouseStyle{wall:KitSlot;body:Tint;trim:Tint;frame:Tint;sign:Tint;roof:'gable'|'vault'|'tank'|'awning';roofing:Tint}
/** An M of four strokes on the front of `m`. */
function letter(kit:Kit,m:THREE.Matrix4,size:number,tint:Tint):void{
  const w=size*.17,d=.016;for(const s of [-1,1]){kit.box('enamel',within(m,s*size*.36,0,0),[w,size,d],tint);kit.box('enamel',within(m,s*size*.165,size*.12,.001,0,0,s*-.52),[w*.92,size*.74,d],tint);}
}
/**
 * The house over the stairs of the metro: a low plinth, steel frames with dirty panes, a flat roof with a clear strip over the stairs, a canopy
 * on slim posts before the door and a mast with the sign. In the frame `m` the door looks to −Z; `X` mirrors for the side of the platform.
 */
export function entranceHouse(open:Kit,kit:Kit,out:RailWorks,stop:RailStop,m:THREE.Matrix4,X:(v:number)=>number,G:number,W:number,L:number,look:{tile:Tint;low:Tint;line:Tint},walls:(slot:KitSlot,tint:Tint)=>KitSlot,zone:number,style?:HouseStyle):void{
  const hw=W+.35,hl=L+.35,tall=3.1,sill=1.02,head=2.58,box=(slot:KitSlot,x:number,y:number,z:number,size:[number,number,number],tint:Tint)=>open.box(style&&tint===CONCRETE?style.wall:slot,within(m,X(x),G+y,z),size,style?tint===CONCRETE?style.body:tint===PALE?style.trim:tint===FRAME?style.frame:tint===BLUE?style.sign:tint:tint),inner=(slot:KitSlot,x:number,y:number,z:number,size:[number,number,number],tint:Tint)=>kit.box(walls(slot,tint),within(m,X(x),G+y,z),size,tint),solid=(x:number,y:number,z:number,size:[number,number,number],k=open)=>k.solid(within(m,X(x),G+y,z),size);
  // Corners and piers carry the roof; between them a plinth, panes and a beam.
  const piers=[-hl,-hl/3,hl/3,hl];for(const s of [-1,1]){
    box('concrete',s*hw,sill/2-.1,0,[.3,sill+.2,hl*2],CONCRETE);box('concrete',s*hw,(head+tall)/2,0,[.3,tall-head,hl*2],CONCRETE);box('concrete',s*hw,sill+.03,0,[.40,.07,hl*2+.06],PALE);solid(s*hw,tall/2,0,[.3,tall,hl*2]);
    for(const z of piers)box('concrete',s*(hw+.02),tall/2,z===-hl?z+.19:z===hl?z-.19:z,[.38,tall,.38],PALE);
    for(let k=0;k<3;k++){const a=piers[k]!+(k?.19:.38),b=piers[k+1]!-(k===2?.38:.19),long=b-a,mid=(a+b)/2,cols=3;box('glass',s*hw,(sill+head)/2+.03,mid,[.014,head-sill-.06,long],PANE);
      for(const y of [sill+.10,head-.03])box('steel',s*hw,y,mid,[.09,.07,long],FRAME);box('steel',s*hw,2.08,mid,[.07,.045,long],FRAME);for(let c=0;c<=cols;c++)box('steel',s*hw,(sill+head)/2+.03,a+(b-a)*c/cols,[.09,head-sill-.02,.055],FRAME);}
    // A painted line of the station runs round the plinth.
    box('enamel',s*(hw+.158),.78,0,[.014,.16,hl*2-.02],look.low);}
  box('concrete',0,sill/2-.1,hl,[hw*2,sill+.2,.3],CONCRETE);box('concrete',0,(head+tall)/2,hl,[hw*2,tall-head,.3],CONCRETE);box('concrete',0,sill+.03,hl,[hw*2+.06,.07,.40],PALE);solid(0,tall/2,hl,[hw*2,tall,.3]);box('enamel',0,.78,hl+.158,[hw*2,.16,.014],look.low);
  box('concrete',0,(sill+head)/2,hl,[.38,head-sill,.34],PALE);for(const s of [-1,1]){const c=s*(hw/2),wide=hw-.62;box('glass',c,(sill+head)/2+.03,hl,[wide,head-sill-.06,.014],PANE);for(const y of [sill+.10,2.08,head-.03])box('steel',c,y,hl,[wide,y===2.08?.045:.07,.08],FRAME);for(let k=0;k<=3;k++)box('steel',c-wide/2+wide*k/3,(sill+head)/2+.03,hl,[.055,head-sill-.02,.09],FRAME);}
  // Front: a wall with the name on the closed side, a portal of steel round the open one.
  box('concrete',-1.6,tall/2,-hl,[hw*2-3.2,tall,.3],CONCRETE);solid(-1.6,tall/2,-hl,[hw*2-3.2,tall,.3]);box('concrete',3.1,tall/2,-hl,[.5,tall,.3],CONCRETE);solid(3.1,tall/2,-hl,[.5,tall,.3]);box('concrete',1.5,tall-.3,-hl,[3,.6,.3],CONCRETE);solid(1.5,tall-.3,-hl,[3,.6,.3]);
  for(const x of [.05,2.80])box('steel',x,1.25,-hl,[.10,2.5,.42],FRAME);box('steel',1.42,2.46,-hl,[2.85,.10,.42],FRAME);box('concrete',1.42,.01,-hl,[2.7,.05,.5],[.50,.49,.46]);
  // Roof with a raised edge, a strip of panes over the stairs, two cowls of the ventilation and a pipe for the rain.
  box('concrete',0,tall+.12,0,[hw*2+.7,.24,hl*2+.7],[.58,.57,.54]);solid(0,tall+.14,0,[hw*2+.7,.28,hl*2+.7]);for(const s of [-1,1]){box('steel',s*(hw+.33),tall+.18,0,[.06,.42,hl*2+.76],FRAME);box('steel',0,tall+.18,s*(hl+.33),[hw*2+.7,.42,.06],FRAME);}
  box('concrete',0,tall+.34,1.2,[2.3,.24,6.6],PALE);for(const s of [-1,1])for(let k=0;k<6;k++)open.box('glass',within(m,X(s*.52),G+tall+.68,-1.55+k*1.1,0,0,X(s)*-.42),[1.16,.016,1.04],PANE);for(let k=0;k<=6;k++)for(const s of [-1,1])open.box('steel',within(m,X(s*.52),G+tall+.68,-2.1+k*1.1,0,0,X(s)*-.42),[1.2,.05,.05],FRAME);
  for(const z of [-3.9,5.3]){open.tube('steel',within(m,X(-2.3),G+tall+.2,z),.20,.20,.62,12,GREY);open.tube('steel',within(m,X(-2.3),G+tall+.80,z),.34,.12,.16,12,GREY);}open.tube('steel',within(m,X(-hw-.23),G+.05,hl-.75),.05,.05,tall+.1,8,GREY);
  if(style)roofOver(open,m,X,G+tall+.24,hw,hl,style);
  // Canopy: thin plates of steel with panes, carried by two posts; it leans a little back to the house.
  {const z0=-hl-.15,deep=2.7,mid=z0-deep/2,x0=-.35,x1=3.3,c=(x0+x1)/2,w=x1-x0;for(const x of [x0+.10,x1-.10]){open.tube('steel',within(m,X(x),G-.05,z0-deep+.25),.055,.055,2.86,10,FRAME);open.tube('steel',within(m,X(x),G,z0-deep+.25),.12,.09,.07,10,GREY);solid(x,1.4,z0-deep+.25,[.14,2.8,.14]);box('steel',x,2.86,mid,[.10,.16,deep],FRAME);}
    for(const z of [z0-.05,z0-deep/3,z0-deep*2/3,z0-deep+.04])box('steel',c,2.86,z,[w,.14,.07],FRAME);box('steel',c,2.90,z0-deep-.01,[w+.08,.30,.05],BLUE);for(let k=0;k<3;k++)box('glass',c,2.965,z0-.05-(k+.5)*(deep-.1)/3,[w-.12,.016,(deep-.1)/3-.06],PANE);
    box('steel',1.5,2.78,z0-.9,[1.5,.06,.18],GREY);box('glow',1.5,2.745,z0-.9,[1.36,.03,.10],[.92,1,.84]);out.boards.push({stop,m:within(m,X(c),G+2.90,z0-deep-.04,Math.PI),width:1.55,metro:true});}
  // Handrails by the door, short enough to come in from the side, a mat of steel, a bin, bollards in line with the posts of the canopy that keep cars away and leave the path before the house free.
  for(const x of [-.35,3.30]){for(const z of [-hl-.30,-hl-1.10])open.tube('steel',within(m,X(x),G,z),.024,.024,.98,8,GREY);for(const y of [.98,.55])box('steel',x,y,-hl-.70,[.045,.045,.90],GREY);solid(x,.5,-hl-.70,[.08,1,.90]);}
  box('steel',1.45,.036,-hl-.75,[2.2,.02,.9],[.20,.21,.21]);for(let k=0;k<10;k++)box('steel',1.45,.05,-hl-.35-k*.09,[2.16,.014,.022],[.42,.43,.42]);for(const x of [.2,1.45,2.7]){open.tube('steel',within(m,X(x),G-.1,-hl-2.6),.07,.07,.92,12,GOLD);open.tube('steel',within(m,X(x),G+.60,-hl-2.6),.074,.074,.10,12,FRAME);solid(x,.4,-hl-2.6,[.16,.9,.16]);}
  open.tube('rust',within(m,X(-1.0),G,-hl-.55),.20,.23,.74,12,RUSTY);solid(-1.0,.37,-hl-.55,[.42,.74,.42]);
  {// A case with the map of the line, a vending niche long empty: only a frame and faded paper.
    const f=within(m,X(-2.1),G+1.55,-hl-.17,Math.PI);open.box('steel',f,[1.35,1.02,.06],FRAME);open.box('enamel',within(f,0,0,.032),[1.24,.91,.008],[.60,.58,.50]);for(const [x,y,w,h,t] of [[-.1,.05,.75,.03,BLUE],[.24,-.1,.03,.33,BLUE],[-.25,.19,.03,.28,[.5,.14,.07]],[0,.33,.95,.09,BLUE],[-.1,-.33,.7,.03,GREY]] as const)open.box('enamel',within(f,x,y,.038),[w,h,.006],t);}
  // Mast with the sign on both faces, to be seen from the road.
  {const x=-hw+.25,z=-hl-2.6,f=within(m,X(x),G,z);open.tube('steel',f,.10,.08,4.9,12,FRAME);open.box('concrete',within(f,0,.06,0),[.62,.24,.62],PALE);open.solid(within(f,0,2.4,0),[.24,4.8,.24]);open.box('enamel',within(f,0,4.45,0),[1.22,1.22,.20],BLUE);open.box('steel',within(f,0,5.08,0),[1.30,.06,.28],GREY);open.box('steel',within(f,0,3.82,0),[1.30,.06,.28],GREY);
    for(const turn of [0,Math.PI]){const s=within(f,0,4.45,0,turn);open.box('enamel',within(s,0,0,.104),[1.10,1.10,.008],WHITE);open.box('enamel',within(s,0,0,.109),[1.02,1.02,.008],BLUE);letter(open,within(s,0,0,.12),.74,WHITE);open.box('glow',within(s,0,.665,.05),[1.0,.03,.05],[.92,1,.84]);}
    open.box('enamel',within(f,0,3.52,0),[.9,.26,.06],GOLD);}
  // Inside it is lit like the stairs: by the sky at the door and the panes and by its own lamp.
  for(const s of [-1,1]){inner('enamel',s*(hw-.17),.45,0,[.04,.9,hl*2-.3],look.low);inner('enamel',s*(hw-.17),.96,0,[.05,.12,hl*2-.3],look.tile);inner('enamel',s*(hw-.17),(head+tall)/2,0,[.04,tall-head,hl*2-.3],look.tile);for(const z of piers)inner('enamel',s*(hw-.18),(sill+head)/2,Math.sign(z)*Math.min(Math.abs(z),hl-.36),[.06,head-sill,.46],look.tile);}
  inner('enamel',0,.45,hl-.17,[hw*2-.3,.9,.04],look.low);inner('enamel',0,.96,hl-.17,[hw*2-.3,.12,.05],look.tile);inner('enamel',0,(head+tall)/2,hl-.17,[hw*2-.3,tall-head,.04],look.tile);inner('enamel',0,(sill+head)/2,hl-.18,[.46,head-sill,.06],look.tile);for(const s of [-1,1])inner('enamel',s*(hw-.33),(sill+head)/2,hl-.18,[.38,head-sill,.06],look.tile);
  for(const [y,h,t] of [[.45,.9,look.low],[2,2.2,look.tile]] as const)inner('enamel',-1.6,y,-hl+.17,[hw*2-3.5,h,.04],t);
  kit.box('concrete',within(m,0,G+tall-.02,0),[hw*2-.3,.04,hl*2-.3],PALE);
  // A low wall with a rail keeps people out of the first flight below.
  kit.box('concrete',within(m,X(-1.5),G+.5,-3.95),[3,1,.18],PALE);solid(-1.5,.5,-3.95,[3,1,.18],kit);kit.box('concrete',within(m,X(-1.5),G-.15,-5),[W,.3,2],[.5,.49,.46]);solid(-1.5,-.15,-5,[W,.3,2],kit);
  {const s=within(m,X(-.35),G+1.35,-hl+.195);switchBox(kit,s);out.switches.push({id:`${stop.id}-house-switch`,zone,m:s});}
  out.boards.push({stop,m:within(m,X(1.42),G+tall-.27,-hl-.17,Math.PI),width:2.5,metro:true});for(const s of [-1,1]){const at=X(s*(hw+.156));out.boards.push({stop,m:within(m,at,G+tall-.26,0,at>0?Math.PI/2:-Math.PI/2),width:2.4,metro:true});}
}
/** Something of its own on every flat roof, so that a station is known from the sea. */
function roofOver(kit:Kit,m:THREE.Matrix4,X:(v:number)=>number,y:number,hw:number,hl:number,s:HouseStyle):void{
  const box=(slot:KitSlot,x:number,up:number,z:number,size:[number,number,number],tint:Tint,roll=0,pitch=0)=>kit.box(slot,within(m,X(x),y+up,z,0,pitch,X(1)*roll),size,tint),solid=(x:number,up:number,z:number,size:[number,number,number],roll=0)=>kit.solid(within(m,X(x),y+up,z,0,0,X(1)*roll),size);
  if(s.roof==='gable'){const rise=1.75,half=hw+.55,pitch=Math.atan2(rise,half),span=half/Math.cos(pitch);for(const q of [-1,1]){box('sheet',q*half/2,rise/2+.10,0,[span+.05,.05,hl*2+1.2],s.roofing,-q*pitch);solid(q*half/2,rise/2+.10,0,[span,.1,hl*2+1.2],-q*pitch);}box('steel',0,rise+.14,0,[.34,.08,hl*2+1.24],s.frame);
    for(const z of [-hl-.2,hl+.2])for(let k=0;k<8;k++){const v=(k+.5)*rise/8;box(s.wall==='concrete'?'planks':s.wall,0,v+.02,z,[Math.max(.2,2*(half-.1)*(1-v/rise)),rise/8+.01,.08],k%2?s.body:s.trim);}}
  else if(s.roof==='vault'){const n=9,r=hw+.45,rise=1.3;for(let k=0;k<n;k++){const a=Math.PI*(k+.5)/n,b=Math.PI/n/2,x0=-Math.cos(a-b)*r,x1=-Math.cos(a+b)*r,y0=Math.sin(a-b)*rise,y1=Math.sin(a+b)*rise,long=Math.hypot(x1-x0,y1-y0),roll=Math.atan2(y1-y0,x1-x0);box('sheet',(x0+x1)/2,(y0+y1)/2+.06,0,[long+.04,.05,hl*2+.9],k%3===1?[s.roofing[0]*.86,s.roofing[1]*.86,s.roofing[2]*.86]:s.roofing,roll);solid((x0+x1)/2,(y0+y1)/2+.06,0,[long,.1,hl*2+.9],roll);for(const z of [-hl-.38,hl+.38])box('steel',(x0+x1)/2,(y0+y1)/2-.02,z,[long+.03,.12,.09],s.frame,roll);}for(const z of [-hl-.3,hl+.3])for(let k=0;k<6;k++){const v=(k+.5)*rise/6;box(s.wall,0,v,z,[2*r*Math.sqrt(1-(v/rise)**2)*.99,rise/6+.01,.07],s.body);}}
  else if(s.roof==='tank'){for(const [x,z] of [[-1.5,2.2],[.7,2.2],[-1.5,4.6],[.7,4.6]] as const){box('steel',x,1.0,z,[.13,2.1,.13],s.frame);solid(x,1.0,z,[.15,2.1,.15]);}for(const z of [2.2,4.6])box('steel',-.4,2.0,z,[2.5,.14,.14],s.frame);const t=within(m,X(-.4),y+2.08,3.4);kit.tube('rust',t,1.35,1.35,1.9,18,s.roofing);for(const v of [.3,.95,1.6])kit.tube('steel',within(t,0,v,0),1.38,1.38,.07,18,s.frame,false);kit.tube('rust',within(t,0,1.9,0),1.42,.12,.55,18,s.sign);kit.solid(within(t,0,.95,0),[2.3,1.9,2.3]);kit.tube('rust',within(m,X(1.1),y,3.4),.06,.06,2.4,8,s.frame);box('enamel',-.4,3.05,2.02,[1.5,.5,.03],s.sign);}
  else{for(const x of [-hw-.1,hw+.1])for(const z of [-hl+.2,0,hl-.2]){box('wood',x,.75,z,[.12,1.5,.12],s.trim);solid(x,.75,z,[.14,1.5,.14]);}for(let k=0;k<11;k++)box('planks',0,1.55+(k%2)*.02,-hl+.1+k*(hl*2-.2)/10,[hw*2+1.5,.05,.34],s.body);for(const x of [-hw-.1,hw+.1])box('wood',x,1.46,0,[.12,.12,hl*2+.4],s.trim);for(let k=0;k<4;k++)box('canvas',X(1)*(k%2?.5:-.6),1.64,-hl+1.3+k*3.1,[hw*1.3,.025,2.2],s.roofing,.02,(k%2?1:-1)*.02);solid(0,1.6,0,[hw*2+1.5,.14,hl*2+.4]);}
}
