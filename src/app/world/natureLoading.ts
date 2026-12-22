import type {Environment} from '../../rendering/environment';
import type {V4SurfaceLibrary} from '../../rendering/envArt/v4SurfaceLibrary';
import type {NatureTextures} from '../../rendering/nature/natureAssets';
import {measureAsync} from '../../benchmark/startupTrace';

async function surfaces(library:V4SurfaceLibrary):Promise<Omit<NatureTextures,'atlas'>>{
  const [granite,sandstone,moss,bark]=await Promise.all([library.pair('stone'),library.family('textures-v4/sandstone'),library.family('textures-v4/moss'),library.pair('bark')]);return{granite,sandstone,moss,bark};
}
/** Rocks and fallen trees with their colliders. A failure leaves neither picture nor collider behind. */
export async function loadLandforms(environment:Environment,library:V4SurfaceLibrary):Promise<void>{
  if(!environment.landforms.length)return;
  try{const count=await measureAsync('world.landforms','world',async()=>environment.loadLandforms({...await surfaces(library),atlas:null}));console.info(`Island landforms ready · ${count}`);}
  catch(error){console.warn('Island landforms unavailable; the island stays without them.',error);}
}
/** Needs the foliage atlas of the trees. */
export async function loadGroundCover(environment:Environment,library:V4SurfaceLibrary):Promise<void>{
  try{await measureAsync('world.groundCover','world',async()=>environment.loadGroundCover(await surfaces(library)));}
  catch(error){console.warn('Dense ground cover unavailable; keeping the scattered plants.',error);}
}
/** Surfaces and small shapes that would otherwise stay from the first renderer. Run after the rocks have their final form. */
export async function loadScenery(environment:Environment,library:V4SurfaceLibrary):Promise<void>{
  try{const count=await measureAsync('world.scenery','world',async()=>environment.useAuthoredScenery(await surfaces(library)));console.info(`Authored scenery ready · ${count} placements unchanged`);}
  catch(error){console.warn('Authored scenery unavailable; keeping the simple stones, seaweed and pools.',error);}
}
