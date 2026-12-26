/**
 * What a player gets when the game starts. The published game and the development server (`npm run dev`) start the same way: the survivor wakes up on
 * the shore, with the hands of the published game, over the island they will most likely enter. Only a QA build (`VITE_TIDELAND_QA=1`) starts plainly,
 * so that its suites are fast and repeatable; they ask for each part in the address: `?wake=1`, `?viewmodel=production`, `?menu-island=player`.
 * On the development server `?wake=0`, `?viewmodel=legacy` and `?menu-island=fixed` switch the parts off.
 */
export interface PlayMode{wake:boolean;hands:boolean;playerIsland:boolean}
export function playMode(search:string,build:{dev:boolean;qa:boolean}):PlayMode{
  const p=new URLSearchParams(search),part=(name:string,on:string,off:string)=>build.qa?p.get(name)===on:!build.dev||p.get(name)!==off;
  return{wake:part('wake','1','0'),hands:part('viewmodel','production','legacy'),playerIsland:part('menu-island','player','fixed')};
}
