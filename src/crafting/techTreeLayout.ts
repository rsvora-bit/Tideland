import {RECIPES} from './recipes';
import {TECH_NODES,TECH_NODE_IDS,type TechNodeId} from './techTree';

/** Places of the research tree, in rem. Everything comes from the recipes and the research of the game: a new recipe or node shows up here by itself. */
export interface TreeBox {x:number;y:number;w:number;h:number}
export interface TreeItem extends TreeBox {recipe:string}
export interface TreeResearch extends TreeBox {id:TechNodeId;items:TreeItem[];/** Card and items together. */group:TreeBox}
/** One level of the workbench: a band across the tree. */
export interface TreeBand extends TreeBox {/** 0 holds what everybody can make from the start. */tier:0|1|2|3}
export interface TreeEdge {from:TechNodeId;to:TechNodeId;path:string}
export interface TreeLayout {width:number;height:number;bands:TreeBand[];start:TreeItem[];research:TreeResearch[];edges:TreeEdge[]}

const CARD_H=5.4,TILE=4.6,GAP=.7,HEAD=4.6,PAD=1.6,GROUP_PAD=.7,GROUP_GAP=1.6,LANE=1.1;
/** Order from left to right that keeps the lines from crossing. Nodes missing here follow at the end. */
const ORDER:readonly TechNodeId[]=['efficiencyTooling','fieldKitchen','workbench2Research','fieldEngineering','fieldWorkshop','fieldMedicine','workbench3Research','materialRefining','advancedFabrication','advancedMedicine','workshopLighting','renewablePower','industrialArmor','armoryEngineering','gunsmithing'];
const rank=(id:TechNodeId)=>{const at=ORDER.indexOf(id);return at<0?ORDER.length+TECH_NODE_IDS.indexOf(id):at;};
/** Recipes nobody has to research, whatever table they need. */
export const startRecipes=():string[]=>Object.values(RECIPES).filter(recipe=>!recipe.requiredTech).map(recipe=>recipe.id);
const tiles=(recipes:readonly string[],x:number,y:number,perRow:number):TreeItem[]=>recipes.map((recipe,i)=>({recipe,x:x+(i%perRow)*(TILE+GAP),y:y+Math.floor(i/perRow)*(TILE+GAP),w:TILE,h:TILE}));
const span=(count:number)=>count*(TILE+GAP)-GAP,perRow=(id:TechNodeId)=>TECH_NODES[id].unlocksRecipes.length>8?4:3;
const cardW=(id:TechNodeId)=>span(perRow(id)),groupH=(id:TechNodeId)=>GROUP_PAD*2+CARD_H+GAP+span(Math.ceil(TECH_NODES[id].unlocksRecipes.length/perRow(id)));
/** Down, across in a lane of its own, and down again. */
const elbow=(x0:number,y0:number,x1:number,y1:number,lane:number)=>{const side=Math.sign(x1-x0),r=Math.min(.7,Math.abs(x1-x0)/2,lane-y0,y1-lane);return r<.05?`M${x0} ${y0}V${y1}`:`M${x0} ${y0}V${lane-r}Q${x0} ${lane} ${x0+side*r} ${lane}H${x1-side*r}Q${x1} ${lane} ${x1} ${lane+r}V${y1}`;};

export function layoutTechTree():TreeLayout{
  const start=startRecipes(),byTier=([1,2,3] as const).map(tier=>TECH_NODE_IDS.filter(id=>TECH_NODES[id].tier===tier).sort((a,b)=>rank(a)-rank(b)));
  const wide=(ids:readonly TechNodeId[])=>ids.reduce((sum,id)=>sum+cardW(id)+GROUP_PAD*2+GROUP_GAP,-GROUP_GAP),inner=Math.max(...byTier.map(wide)),width=inner+PAD*2;
  const across=Math.floor((inner+GAP)/(TILE+GAP)),startX=PAD+Math.min(GROUP_PAD,(inner-span(across))/2),bands:TreeBand[]=[{tier:0,x:0,y:0,w:width,h:HEAD+span(Math.ceil(start.length/across))+PAD}],research:TreeResearch[]=[],lanes=new Map<TechNodeId,number>();
  byTier.forEach((ids,i)=>{
    // Every research of the level above that leads here has its own lane, so lines never lie on each other.
    const from=(byTier[i-1]??[]).filter(id=>ids.some(to=>TECH_NODES[to].prerequisites.includes(id))),last=bands[bands.length-1]!,top=last.y+last.h+1.2,y=top+HEAD+from.length*LANE;
    from.forEach((id,k)=>lanes.set(id,top+HEAD-.4+k*LANE));let x=PAD+(inner-wide(ids))/2;
    for(const id of ids){const w=cardW(id),h=groupH(id);research.push({id,x:x+GROUP_PAD,y:y+GROUP_PAD,w,h:CARD_H,group:{x,y,w:w+GROUP_PAD*2,h},items:tiles(TECH_NODES[id].unlocksRecipes,x+GROUP_PAD,y+GROUP_PAD+CARD_H+GAP,perRow(id))});x+=w+GROUP_PAD*2+GROUP_GAP;}
    bands.push({tier:(i+1) as 1|2|3,x:0,y:top,w:width,h:y-top+Math.max(...ids.map(groupH))+PAD});
  });
  const at=new Map(research.map(node=>[node.id,node])),edges=research.flatMap(node=>TECH_NODES[node.id].prerequisites.flatMap((id,k,all)=>{const from=at.get(id);if(!from)return [];return[{from:id,to:node.id,path:elbow(from.group.x+from.group.w/2,from.group.y+from.group.h,node.x+node.w/2+(k-(all.length-1)/2)*2.4,node.group.y,lanes.get(id)!)}];})),end=bands[bands.length-1]!;
  // The bar with the zoom buttons lies over the empty strip at the bottom.
  return{width,height:end.y+end.h+4,bands,start:tiles(start,startX,HEAD,across),research,edges};
}

/** The next box in a direction, as the eye would choose it: near, and rather straight ahead than aside. */
export function boxTowards<T extends TreeBox>(from:TreeBox,boxes:readonly T[],dx:-1|0|1,dy:-1|0|1):T|null{
  const cx=from.x+from.w/2,cy=from.y+from.h/2;let best:T|null=null,least=Infinity;
  for(const box of boxes){const x=box.x+box.w/2-cx,y=box.y+box.h/2-cy,ahead=x*dx+y*dy;if(ahead<.5)continue;
    // Boxes that overlap the way straight ahead count as straight.
    const aside=dx?Math.max(0,Math.abs(y)-(from.h+box.h)/2+.2):Math.max(0,Math.abs(x)-(from.w+box.w)/2+.2),cost=ahead+aside*3+(dx?Math.abs(y):Math.abs(x))*.05;if(cost<least){least=cost;best=box;}}
  return best;
}
/** Every box that can be chosen in the tree. */
export const treeBoxes=(layout:TreeLayout):(TreeResearch|TreeItem)[]=>[...layout.start,...layout.research.flatMap(node=>[node,...node.items])];
