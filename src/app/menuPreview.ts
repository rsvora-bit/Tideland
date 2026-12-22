import type {GameState} from '../core/types';

/** Set while a saved world is being built behind the menu; still present after a reload when that failed. */
export const PREVIEW_ATTEMPT_KEY='tideland:menu-preview-attempt';

export type MenuPreviewPlan=
  |{kind:'save';slot:number;state:GameState;fingerprint:string}
  |{kind:'new';seed:number}
  |{kind:'default';seed:number};

interface MenuPreviewInput {
  /** QA and benchmarks measure one fixed island. */
  fixed:boolean;
  previousAttemptFailed:boolean;
  latestSlot:number|null;
  load:(slot:number)=>GameState|null;
  randomSeed:()=>number;
  defaultSeed:number;
}

/**
 * Choose the island behind the menu: the latest save (Continue), otherwise the random island of the first New Game.
 * The fingerprint is taken before world creation touches the state, so a save changed since then is rebuilt.
 */
export function planMenuPreview(input:MenuPreviewInput):MenuPreviewPlan{
  if(input.fixed||input.previousAttemptFailed)return {kind:'default',seed:input.defaultSeed};
  if(input.latestSlot===null)return {kind:'new',seed:input.randomSeed()};
  const state=input.load(input.latestSlot);
  return state?{kind:'save',slot:input.latestSlot,state,fingerprint:JSON.stringify(state)}:{kind:'default',seed:input.defaultSeed};
}
