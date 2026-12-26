/** Metres within which a fire or a lamp lights its surroundings. */
export const LAMP_REACH=18;
/** Metres by which another lamp must be nearer before it takes over, and seconds of the change. */
const LEAD=.8,FADE=.4;
export interface BurningLamp<T>{id:string;item:T;distance:number}
/**
 * Gives a fixed number of real lights to the nearest burning lamps, whatever the size of the base. A light goes out softly at the lamp
 * it leaves and comes up at the next one, so nothing switches at once while the player walks.
 */
export class LampLights<T>{
  private readonly slots:{id:string|null;strength:number}[];
  constructor(count:number){this.slots=Array.from({length:count},()=>({id:null,strength:0}));}
  /** What each light does now; `null` where it is off. */
  update(lamps:readonly BurningLamp<T>[],seconds:number):({item:T;strength:number}|null)[]{
    const step=Math.max(0,seconds)/FADE,held=new Set(this.slots.map(s=>s.id)),near=lamps.filter(l=>l.distance<LAMP_REACH).sort((a,b)=>a.distance-(held.has(a.id)?LEAD:0)-b.distance+(held.has(b.id)?LEAD:0)),wanted=near.slice(0,this.slots.length),keep=new Set(wanted.map(l=>l.id));
    for(const slot of this.slots){
      if(slot.id!==null&&keep.has(slot.id)){slot.strength=Math.min(1,slot.strength+step);continue;}
      slot.strength=slot.id!==null&&lamps.some(l=>l.id===slot.id)?Math.max(0,slot.strength-step):0;if(slot.strength>0)continue;
      slot.id=wanted.find(l=>!this.slots.some(s=>s.id===l.id))?.id??null;if(slot.id!==null)slot.strength=Math.min(1,step);
    }
    return this.slots.map(slot=>{const lamp=slot.id===null?undefined:lamps.find(l=>l.id===slot.id);return lamp?{item:lamp.item,strength:slot.strength}:null;});
  }
}
