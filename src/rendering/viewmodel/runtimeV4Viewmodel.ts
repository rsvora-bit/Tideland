import { ViewmodelRig } from './ViewmodelRig';

/** Ordinary-game entrypoint for the authored V4 hands and held-item clips. */
export function loadRuntimeV4Viewmodel(): Promise<ViewmodelRig> {
  return ViewmodelRig.loadRuntimeV4();
}
