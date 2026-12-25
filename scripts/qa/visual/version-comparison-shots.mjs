// The picture list of the v0.18 / v0.19 comparison. Seed 731942 everywhere.
//   eye:[x,z,height above ground]  yaw in radians or look:[x,z,height above ground]  time in hours
//   `fresh` is the matching view on the redesigned island of a new v0.19 world: another place with the same subject.
const ground=(x,z,yaw,down=1.25)=>({eye:[x,z,1.65],look:[x+Math.cos(yaw)*down,z+Math.sin(yaw)*down,0]});
const at=(x,z,yaw,up=1.65,rise=.25,far=30)=>({eye:[x,z,up],look:[x+Math.cos(yaw)*far,z+Math.sin(yaw)*far,null,rise]});
const air=(x,z,up,yaw)=>({eye:[x,z,up],look:[x+Math.cos(yaw)*120,z+Math.sin(yaw)*120,20,'absolute']});
export const LANDSCAPE=[
  {id:'coast-day',title:'Coast and sea by day',time:10.5,...at(-416,-416,0),fresh:at(-598,364,0)},
  {id:'coast-bay',title:'Sandy bay',time:10.5,...at(-104,-26,5.5)},
  {id:'coast-dunes',title:'Beach under the snowy hills',time:15,...at(-182,-494,2.36)},
  {id:'coast-morning',title:'Low morning sun on the shore',time:7,...at(-286,-416,3.14)},
  {id:'shore-ground',title:'Sand at the feet',time:11,...ground(-104,-26,5.5),fresh:ground(-598,364,0)},
  {id:'forest-1',title:'Forest, eye level',time:10.5,...at(-494,260,2.36),fresh:at(-208,208,2.36)},
  {id:'forest-2',title:'Trees around a boulder',time:10.5,...at(-208,234,3.93),fresh:at(-624,312,4.71)},
  {id:'forest-3',title:'Under the crowns',time:14,...at(-260,-78,3.93),fresh:at(338,-104,3.93)},
  {id:'forest-ground',title:'Forest floor',time:11,...ground(-208,234,1),fresh:ground(-624,312,4.71)},
  {id:'marsh',title:'Wetland',time:10.5,...at(-650,260,.79),fresh:at(-572,-26,2.36)},
  {id:'marsh-edge',title:'Wetland meets forest',time:16,...at(-676,-52,.79),fresh:at(-598,-156,5.5)},
  {id:'arid-road',title:'Dry land and a worn road',time:10.5,...at(598,208,3.93),fresh:at(442,416,4.71)},
  {id:'arid',title:'Dry coast',time:15,...at(546,338,3.93),fresh:at(286,650,.79)},
  {id:'meadow',title:'Meadow',time:10.5,...at(-234,260,4.71),fresh:at(494,104,3.93)},
  {id:'meadow-hill',title:'Meadow below the snow line',time:10.5,...at(-130,-416,.79),fresh:at(-338,-182,0)},
  {id:'meadow-ground',title:'Meadow at the feet',time:11,...ground(520,130,3.93),fresh:ground(494,104,3.93)},
  {id:'mountain',title:'View from the snowy ridge',time:10.5,...at(156,-156,3.14,1.65,-1),fresh:at(26,-26,3.93,1.65,-1)},
  {id:'mountain-rocks',title:'Snow, rocks and lowland',time:10.5,...at(338,78,3.93,1.65,-1),fresh:at(338,104,3.93,1.65,-1)},
  {id:'air-south-west',title:'South-west coast from 150 m',time:10.5,...air(-400,520,150,-1.2),fresh:air(-400,520,150,-1.2)},
  {id:'air-south-east',title:'South-east shore from 160 m',time:10.5,...air(300,450,160,-2.2),fresh:air(300,450,160,-2.2)},
  {id:'air-west',title:'The wet west from 150 m',time:10.5,...air(-600,-200,150,.3),fresh:air(-600,-200,150,.3)},
  {id:'air-north',title:'North coast from 150 m',time:10.5,...air(200,-450,150,1.9),fresh:air(200,-450,150,1.9)},
  {id:'air-low',title:'Treetops from 45 m',time:16.5,...air(-494,260,45,2.36),fresh:air(-208,208,45,2.36)},
];
export const WEATHER=[
  {id:'water-clear',title:'Water in clear weather',time:12,...at(-780,26,3.6,1.65,-1.2),fresh:at(-754,26,3.14,1.65,-1.2)},
  {id:'water-storm',title:'Water in a storm',time:13,weather:'storm',...at(-780,26,3.6,1.65,-1.2),fresh:at(-754,26,3.14,1.65,-1.2)},
  {id:'sunset-coast',title:'Sunset on the coast',time:18.1,...at(-416,-416,3.14),fresh:at(-676,-390,2.36)},
  {id:'sunset-forest',title:'Sunset in the forest',time:17.8,...at(-494,260,2.36),fresh:at(-208,208,2.36)},
  {id:'rain-meadow',title:'Rain over the meadow',time:13,weather:'rain',...at(-234,260,4.71),fresh:at(494,104,3.93)},
  {id:'rain-forest',title:'Rain in the forest',time:11,weather:'rain',...at(-208,234,3.93),fresh:at(-624,312,4.71)},
  {id:'storm-coast',title:'Storm on the coast',time:15,weather:'storm',...at(-416,-416,0),fresh:at(-598,364,0)},
  {id:'fog-marsh',title:'Fog over the wetland',time:8,weather:'fog',...at(-650,260,.79),fresh:at(-572,-26,2.36)},
  {id:'night-coast',title:'Night on the coast',time:0,...at(-416,-416,0),fresh:at(-598,364,0)},
  {id:'night-forest',title:'Night in the forest',time:23,...at(-494,260,2.36),fresh:at(-208,208,2.36)},
  {id:'dawn-air',title:'Dawn over the island',time:6.6,...air(-400,520,90,-1.2),fresh:air(-400,520,90,-1.2)},
];
export const RESOURCES=[['stone',2,'Stone node'],['metal',2,'Metal ore'],['sulfur',2,'Sulfur ore'],['hqmetal',2,'High quality metal ore'],['wood',3,'Driftwood'],['berries',4,'Berry bush'],['fiber',3,'Fibre plant']];
export const SITES=['Coastal utility shack','Collapsed relay site','Quarry outpost','Overgrown camp','Stormwatch Station','Breakwater Cargo Wreck','Tidal Survey Pier','Highland Relay'];
export const HELD=[['rock','Rock'],['torch','Lit torch at night'],['hatchet','Hatchet'],['pickaxe','Pickaxe'],['hammer','Building hammer'],['bow','Bow'],['spear','Spear']];
