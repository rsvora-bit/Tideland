import * as THREE from 'three';

/**
 * The number of point lights is part of every shader. A lamp that appears in the scene or leaves it would make the whole
 * world link its shaders again, a stop of a tenth of a second and more for each of them. So the lamps of the game stay
 * in the scene at zero strength, and the shader passes over a light that is out or too far away to reach the surface.
 */
const at='getPointLightInfo( pointLight, geometryPosition, directLight );',chunk=THREE.ShaderChunk as Record<string,string>,source=chunk.lights_fragment_begin!;
const from=source.indexOf(at),call=source.indexOf('RE_Direct(',from);
if(from>=0&&call>from&&!source.slice(from,call).includes('if ( directLight.visible ) '))chunk.lights_fragment_begin=`${source.slice(0,call)}if ( directLight.visible ) ${source.slice(call)}`;
/** Tells the tests whether the version of three.js still has the place this relies on. */
export const LIGHTS_SKIPPED=chunk.lights_fragment_begin!.includes('if ( directLight.visible ) RE_Direct(');
