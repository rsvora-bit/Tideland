import * as THREE from 'three';
import type {RailStop} from '../../world/transport';
import type {RailBoard,RailWorks} from './railWorks';
import {boardMaterial} from './underMaterial';

type SignLanguage='cs'|'en';
/** Direction of the line to the left of somebody who looks at the wall of the platform. */
const wayLeft=(s:RailStop):1|-1=>s.side>0?1:-1;
/** Name boards and boards with the next stations of one line. Every name is painted once; the boards of a hall can be made and dropped with it. */
export class StationSigns{
  private readonly under:RailStop[];private readonly names:THREE.CanvasTexture;private readonly directions:THREE.CanvasTexture|null;private readonly own:{dispose():unknown}[]=[];private readonly looks=new Map<string,THREE.Material>();private language:SignLanguage|null=null;
  constructor(private readonly stops:readonly RailStop[],private readonly name:(stop:RailStop,language:SignLanguage)=>string,/** Number of the switch the boards of a hall obey. */private readonly zoneOf:(stop:RailStop)=>number){
    this.under=stops.filter(s=>s.under);const canvas=(w:number,h:number)=>{/* the picture itself is made when it is first painted */const texture=new THREE.CanvasTexture({width:w,height:h} as HTMLCanvasElement);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;this.own.push(texture);return texture;};this.names=canvas(512,96*stops.length);this.directions=this.under.length?canvas(768,104*this.under.length):null;
  }
  /** The next stations each way, as somebody on the platform sees them. */
  neighbours(stop:RailStop,way:1|-1):RailStop{const list=[...this.stops].sort((a,b)=>a.at-b.at),i=list.indexOf(stop);return list[(i+way+list.length)%list.length]!;}
  private look(kind:'below'|'above'|'ways'):THREE.Material{let m=this.looks.get(kind);if(!m){m=kind==='above'?new THREE.MeshStandardMaterial({map:this.names,roughness:.7,name:'Station names'}):kind==='below'?boardMaterial(this.names,'Station names below'):boardMaterial(this.directions!,'Directions below');this.looks.set(kind,m);this.own.push(m);}return m;}
  private mesh(kind:'below'|'above'|'ways',list:readonly {stop:RailStop;m:THREE.Matrix4;half:number;high:number;row:number}[],rows:number):THREE.Mesh|null{
    if(!list.length)return null;const pos:number[]=[],uv:number[]=[],nor:number[]=[],index:number[]=[],zone:number[]=[],v=new THREE.Vector3();for(const b of list){const at=pos.length/3;for(const [x,y] of [[-b.half,-b.high],[b.half,-b.high],[b.half,b.high],[-b.half,b.high]] as const){v.set(x,y,0).applyMatrix4(b.m);pos.push(v.x,v.y,v.z);v.set(0,0,1).transformDirection(b.m);nor.push(v.x,v.y,v.z);uv.push(x>0?1:0,1-(b.row+(y>0?0:1))/rows);zone.push(this.zoneOf(b.stop));}index.push(at,at+1,at+2,at,at+2,at+3);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));if(kind!=='above')g.setAttribute('zone',new THREE.Float32BufferAttribute(zone,1));g.setIndex(index);const m=this.look(kind),mesh=new THREE.Mesh(g,m);mesh.name=m.name;mesh.receiveShadow=kind==='above';return mesh;
  }
  /** Boards of the platforms are lit by the lamps above them while those burn; those in the open by the sky. */
  boards(boards:readonly RailBoard[],below:boolean):THREE.Mesh|null{
    const v=new THREE.Vector3();return this.mesh(below?'below':'above',boards.filter(b=>{v.setFromMatrixPosition(b.m);const deep=b.stop.under&&!!b.stop.entrance&&(!!b.stop.link||v.y<b.stop.entrance.y-1);return deep===below;}).map(b=>({stop:b.stop,m:b.m,half:b.width/2,high:b.width*96/512/2,row:this.stops.indexOf(b.stop)})),this.stops.length);
  }
  ways(ways:RailWorks['ways']):THREE.Mesh|null{return this.mesh('ways',ways.map(w=>({stop:w.stop,m:w.m,half:1.8,high:1.8*104/768,row:this.under.indexOf(w.stop)})),this.under.length);}
  /** Again only when the language changes. */
  paint(language:SignLanguage):void{if(this.language===language)return;if(!this.language)for(const t of [this.names,this.directions]){if(!t)continue;const c=document.createElement('canvas'),size=t.image as {width:number;height:number};c.width=size.width;c.height=size.height;t.image=c;}this.language=language;this.paintNames(language);this.paintWays(language);}
  private paintWays(language:SignLanguage):void{
    if(!this.directions)return;const W=768,H=104,c=(this.directions.image as HTMLCanvasElement).getContext('2d')!;this.under.forEach((s,i)=>{const k={stop:s,left:wayLeft(s)};const y=i*H;c.fillStyle='#d9d4c4';c.fillRect(0,y,W,H);c.fillStyle='#1d4256';c.fillRect(0,y,W,9);c.fillRect(W/2-1.5,y+22,3,H-36);c.textBaseline='middle';
      for(const left of [true,false]){const next=this.neighbours(k.stop,(left?k.left:-k.left) as 1|-1),name=this.name(next,language),x0=left?18:W/2+18,wide=W/2-36,tip=left?x0:x0+wide,d=left?1:-1;c.fillStyle='#1d4256';c.beginPath();c.moveTo(tip,y+58);c.lineTo(tip+d*30,y+34);c.lineTo(tip+d*30,y+50);c.lineTo(tip+d*52,y+50);c.lineTo(tip+d*52,y+66);c.lineTo(tip+d*30,y+66);c.lineTo(tip+d*30,y+82);c.fill();
        c.textAlign=left?'left':'right';c.fillStyle='#23221e';let size=36;do c.font=`600 ${size}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`;while(c.measureText(name).width>wide-66&&--size>15);c.fillText(name,tip+d*64,y+50);c.font='600 18px "Barlow Condensed","Arial Narrow",Arial,sans-serif';c.fillStyle='#6b675b';c.fillText(next.under?(language==='cs'?'podzemní stanice':'underground station'):(language==='cs'?'zastávka na povrchu':'stop on the surface'),tip+d*64,y+80);}
      c.textAlign='left';let r=i*6143+97;for(let q=0;q<50;q++){r=(r*1103515245+12345)&0x7fffffff;c.fillStyle=q%3?'rgba(60,52,44,.26)':'rgba(120,70,38,.36)';c.fillRect(r%W,y+(r>>9)%H,1+(r>>5)%6,2+(r>>13)%12);}});
    this.directions.needsUpdate=true;
  }
  /** White on blue below the ground, black on white above. */
  private paintNames(language:SignLanguage):void{
    const W=512,H=96,c=(this.names.image as HTMLCanvasElement).getContext('2d')!;this.stops.forEach((s,i)=>{const y=i*H,name=this.name(s,language);c.save();c.beginPath();c.rect(0,y,W,H);c.clip();c.fillStyle=s.under?'#1d4256':'#d8d3c2';c.fillRect(0,y,W,H);c.fillStyle=s.under?'#d8b04a':'#8c3b26';c.fillRect(0,y+H-11,W,5);
      const ink=s.under?'#eee9da':'#23221e';let from=24;if(s.under){c.fillStyle='#d8b04a';c.beginPath();c.arc(50,y+42,27,0,7);c.fill();c.fillStyle='#1d4256';c.font='700 40px "Barlow Condensed","Arial Narrow",Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('M',50,y+44);from=94;}
      c.textAlign='left';c.textBaseline='middle';c.fillStyle=ink;let size=54;do c.font=`600 ${size}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`;while(c.measureText(name).width>W-from-20&&--size>20);c.fillText(name,from,y+43);
      let r=i*7919+31;for(let k=0;k<44;k++){r=(r*1103515245+12345)&0x7fffffff;c.fillStyle=k%3?'rgba(60,52,44,.30)':'rgba(120,70,38,.40)';c.fillRect(r%W,y+(r>>9)%H,1+(r>>5)%6,2+(r>>13)%12);}c.restore();});
    this.names.needsUpdate=true;
  }
  dispose():void{for(const o of this.own)o.dispose();}
}
