import type {ItemId,ItemStack} from '../core/types';

/** What the plate of a crate says. It is read from what really lies inside, so it never lies and never changes the loot. */
export const CARGO_TYPES=['machines','electronics','metals','building','arms'] as const;
export type CargoType=typeof CARGO_TYPES[number];
export const CARGO_ORIGINS=['land','sea','lab','ship'] as const;
export type CargoOrigin=typeof CARGO_ORIGINS[number];
export const CARGO_WORDS:Readonly<Record<CargoType,readonly [string,string]>>={machines:['Machine parts','Strojní díly'],electronics:['Electronics','Elektronika'],metals:['Metals','Kovy'],building:['Building materials','Stavební materiál'],arms:['Arms','Zbrojní materiál']};
export const ORIGIN_WORDS:Readonly<Record<CargoOrigin,readonly [string,string]>>={land:['inland depot','vnitrozemský sklad'],sea:['sea cargo','námořní náklad'],lab:['laboratory','laboratoř'],ship:['Tidehauler','Tidehauler']};
const WEIGHT:Partial<Record<ItemId,readonly [CargoType,number]>>={semiAutoBody:['arms',90],smgBody:['arms',90],rifleBody:['arms',90],rifleAmmo:['arms',3],pistolAmmo:['arms',.9],shotgunShells:['arms',1.2],techParts:['electronics',14],wiring:['electronics',2.2],blueprint:['electronics',9],hqMetal:['metals',2.4],scrap:['metals',.35],sheetMetal:['metals',4],machineParts:['machines',6],gears:['machines',5],spring:['machines',5],fuel:['machines',4],tarp:['building',5],glassPane:['building',4]};
export function cargoType(loot:readonly ItemStack[]):CargoType{const sum=new Map<CargoType,number>();for(const s of loot){const w=WEIGHT[s.itemId];if(w)sum.set(w[0],(sum.get(w[0])??0)+w[1]*s.count);}let best:CargoType='building',most=0;for(const type of CARGO_TYPES)if((sum.get(type)??0)>most){most=sum.get(type)!;best=type;}return best;}
export const cargoOrigin=(id:string):CargoOrigin=>/^event-cargo-/.test(id)?'ship':/^drift-|rig/.test(id)?'sea':/lab|vault/.test(id)?'lab':'land';
/** Two letters and a number that stay with a crate for good, as painted on it. */
export function cargoCode(id:string):string{let h=2166136261;for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619);h>>>=0;return `${{land:'LD',sea:'SC',lab:'LB',ship:'TH'}[cargoOrigin(id)]}-${String(h%900+100)}`;}
