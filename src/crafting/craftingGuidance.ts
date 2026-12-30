import {OUTPOSTS} from '../world/outposts';
import type {Language,Vec3} from '../core/types';
import {WORKBENCH_CRAFT_RANGE,type Station} from '../survival/stations';
import type {TechNodeId} from './techTree';

export interface WorkbenchProximity {
  requiredLevel:number;
  nearbyLevel:number;
  nearestLevel:number;
  nearestDistance:number|null;
  satisfied:boolean;
}

/** Summarize the existing five-metre workbench rule for readable recipe guidance. */
export function workbenchProximity(stations:readonly Station[],position:Vec3,requiredLevel:number):WorkbenchProximity{
  let nearbyLevel=0,nearestLevel=0,nearestDistance:number|null=null;
  for(const station of stations){
    if(!station.kind.startsWith('workbench'))continue;
    const level=Number(station.kind.slice(-1));
    const distance=Math.hypot(position.x-station.position.x,position.y-station.position.y,position.z-station.position.z);
    if(distance<=WORKBENCH_CRAFT_RANGE)nearbyLevel=Math.max(nearbyLevel,level);
    if(nearestDistance===null||distance<nearestDistance){nearestDistance=distance;nearestLevel=level;}
  }
  return {requiredLevel,nearbyLevel,nearestLevel,nearestDistance,satisfied:requiredLevel<=0||nearbyLevel>=requiredLevel};
}

export function poiName(language:Language,kind:number):string{
  const names:Record<number,[string,string]>={
    24:['Harbor','Přístav'],25:['Broken coaster','Zlomený parník'],26:['Sunken flying boat','Potopený hydroplán'],27:['Tipped barge','Převrácený člun'],
    0:['Coastal utility shack','Pobřežní technická bouda'],
    1:['Collapsed relay site','Zřícené rádiové stanoviště'],
    2:['Quarry outpost','Lomová základna'],
    3:['Overgrown camp','Zarostlý tábor'],
    4:['Stormwatch Station','Meteorologická stanice'],
    5:['Breakwater Cargo Wreck','Nákladní vrak na vlnolamu'],
    6:['Tidal Survey Pier','Přílivové měřicí molo'],
    7:['Highland Relay','Horský vysílač'],
    ...Object.fromEntries(Object.entries(OUTPOSTS).map(([kind,place])=>[Number(kind),[...place.name]])),
  };
  return names[kind]?.[language==='cs'?1:0]??(language==='cs'?'Místo zájmu':'Point of interest');
}

const techNames:Record<TechNodeId,[string,string]>={
  efficiencyTooling:['Efficiency Tooling','Zdokonalené nástroje'],
  fieldEngineering:['Field Engineering','Polní inženýrství'],
  fieldWorkshop:['Field Workshop','Polní dílna'],
  materialRefining:['Material Refining','Zpracování materiálů'],
  renewablePower:['Renewable Power','Obnovitelná energie'],
  fieldKitchen:['Field Kitchen','Polní kuchyně'],
  workbench2Research:['Workbench II Research','Výzkum pracovního stolu II'],
  fieldMedicine:['Field Medicine','Polní medicína'],
  advancedFabrication:['Advanced Fabrication','Pokročilá výroba'],
  workbench3Research:['Workbench III Research','Výzkum pracovního stolu III'],
  workshopLighting:['Workshop Lighting','Osvětlení dílny'],
  armoryEngineering:['Armory Engineering','Zbrojní inženýrství'],
  industrialArmor:['Industrial Armor','Průmyslová zbroj'],
  advancedMedicine:['Advanced Field Medicine','Pokročilá polní medicína'],
  powerTools:['Power Tools','Motorové nářadí'],
  gunsmithing:['Gunsmithing','Puškařství'],
};

export function techNodeName(language:Language,id:TechNodeId):string{return techNames[id][language==='cs'?1:0];}

export function recipeCategoryName(language:Language,category:string):string{
  if(language!=='cs')return category;
  const names:Record<string,string>={Tools:'Nástroje',Survival:'Přežití',Building:'Stavby',Weapons:'Zbraně',Utilities:'Užitkové',Equipment:'Výstroj',Ammunition:'Munice',Materials:'Materiály'};
  return names[category]??category;
}
