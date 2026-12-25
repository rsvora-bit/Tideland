import {RECIPES} from './recipes';
import {TECH_NODES,TECH_NODE_IDS,type TechNodeId} from './techTree';

/** Places of the research tree, in rem. Everything comes from the recipes and the research of the game: a new recipe or node shows up here by itself. */
export interface TreeBox {x:number;y:number;w:number;h:number}
export interface TreeItem extends TreeBox {recipe:string}
export interface TreeResearch extends TreeBox {id:TechNodeId;items:TreeItem[]}
export interface TreeColumn extends TreeBox {/** 0 holds what everybody can make from the start. */tier:0|1|2|3}
export interface TreeEdge {from:TechNodeId;to:TechNodeId;path:string}
export interface TreeLayout {width:number;height:number;columns:TreeColumn[];start:TreeItem[];research:TreeResearch[];edges:TreeEdge[]}

const CARD_W=15.2,CARD_H=5.4,TILE=4.6,GAP=.7,PER_ROW=3,COLUMN_GAP=8,HEAD=4.2,PAD=1.4,BLOCK_GAP=2.2;
/** Order from top to bottom that keeps the lines from crossing. Nodes missing here follow at the end. */
const ORDER:readonly TechNodeId[]=['efficiencyTooling','workbench2Research','fieldKitchen','fieldEngineering','fieldWorkshop','fieldMedicine','workbench3Research','materialRefining','advancedFabrication','advancedMedicine','workshopLighting','renewablePower','industrialArmor','armoryEngineering'];
const rank=(id:TechNodeId)=>{const at=ORDER.indexOf(id);return at<0?ORDER.length+TECH_NODE_IDS.indexOf(id):at;};
/** Recipes nobody has to research, whatever table they need. */
export const startRecipes=():string[]=>Object.values(RECIPES).filter(recipe=>!recipe.requiredTech).map(recipe=>recipe.id);
const tiles=(recipes:readonly string[],x:number,y:number):TreeItem[]=>recipes.map((recipe,i)=>({recipe,x:x+(i%PER_ROW)*(TILE+GAP),y:y+Math.floor(i/PER_ROW)*(TILE+GAP),w:TILE,h:TILE}));
const rows=(count:number)=>Math.ceil(count/PER_ROW)*(TILE+GAP)-GAP;

export function layoutTechTree():TreeLayout{
  const start=startRecipes(),columnX=(tier:number)=>PAD+tier*(CARD_W+COLUMN_GAP),height=(id:TechNodeId)=>CARD_H+GAP+rows(TECH_NODES[id].unlocksRecipes.length);
  const byTier=([1,2,3] as const).map(tier=>TECH_NODE_IDS.filter(id=>TECH_NODES[id].tier===tier).sort((a,b)=>rank(a)-rank(b))),tall=(ids:readonly TechNodeId[])=>ids.reduce((sum,id)=>sum+height(id)+BLOCK_GAP,-BLOCK_GAP);
  const inner=Math.max(rows(start.length),...byTier.map(tall)),research:TreeResearch[]=[];
  byTier.forEach((ids,i)=>{let y=HEAD+PAD+(inner-tall(ids))/2;const x=columnX(i+1);for(const id of ids){research.push({id,x,y,w:CARD_W,h:CARD_H,items:tiles(TECH_NODES[id].unlocksRecipes,x,y+CARD_H+GAP)});y+=height(id)+BLOCK_GAP;}});
  const at=new Map(research.map(node=>[node.id,node])),edges=research.flatMap(node=>TECH_NODES[node.id].prerequisites.flatMap(id=>{const from=at.get(id);if(!from)return [];const x0=from.x+from.w,y0=from.y+from.h/2,x1=node.x,y1=node.y+node.h/2,mid=(x0+x1)/2;return[{from:id,to:node.id,path:`M${x0} ${y0}C${mid} ${y0} ${mid} ${y1} ${x1} ${y1}`}];}));
  // The bar with the zoom buttons lies over the empty strip at the bottom.
  const total=HEAD+PAD+inner+4;
  return{width:columnX(3)+CARD_W+PAD,height:total,columns:([0,1,2,3] as const).map(tier=>({tier,x:columnX(tier)-PAD,y:0,w:CARD_W+PAD*2,h:total})),start:tiles(start,columnX(0),HEAD+PAD),research,edges};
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
