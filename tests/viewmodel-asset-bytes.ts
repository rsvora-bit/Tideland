// @ts-nocheck — Node built-in filesystem typings are not part of this browser-only project.
import {readFileSync} from 'node:fs';

/** Raw bytes of a CP03 prototype viewmodel asset. */
export function readViewmodelAsset(file:string):Uint8Array{
  return new Uint8Array(readFileSync(new URL(`../src/rendering/viewmodel/assets/${file}`,import.meta.url)));
}
