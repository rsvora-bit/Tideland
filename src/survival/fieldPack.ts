import type {GameState,ItemStack} from '../core/types';
import {createStation,sendAcross,transfer,type SlotRef,type Station} from './stations';

/** Twelve more places on the back. They are a small bag of their own, so a full bag has to be emptied before it can be taken off. */
export const PACK_SLOTS=12;
export const wearsPack=(state:GameState)=>state.player.equipment?.back==='fieldPack';
export const packHolds=(state:GameState)=>!!state.player.pack?.some(Boolean);
/** The bag as a container, so that everything that works with a chest works with it. */
export function packStation(state:GameState):Station|null{if(!wearsPack(state))return null;const s=createStation('worn-pack','storage',state.player.position);s.inventory=state.player.pack??=Array<ItemStack|null>(PACK_SLOTS).fill(null);return s;}
export function movePack(state:GameState,from:SlotRef,to:SlotRef,split:boolean,fits:(p:(ItemStack|null)[])=>boolean):boolean{
  const bag=packStation(state);if(!bag||!transfer(state.inventory,bag,from,to,split,fits))return false;state.player.pack=bag.inventory;return true;
}
export function sendPack(state:GameState,from:SlotRef,half:boolean,fits:(p:(ItemStack|null)[])=>boolean):boolean{const bag=packStation(state);if(!bag||!sendAcross(state.inventory,bag,from,half,fits))return false;state.player.pack=bag.inventory;return true;}
