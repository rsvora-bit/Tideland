// @ts-nocheck — Node built-in filesystem typings are not part of this browser-only project.
import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {LIGHTS_SKIPPED} from '../../../src/rendering/steadyLights';

describe('lamps that stay in the scene',()=>{
  it('a light that is out or out of reach costs the shader nothing',()=>{
    expect(LIGHTS_SKIPPED).toBe(true);const chunk=THREE.ShaderChunk.lights_fragment_begin,loop=chunk.slice(chunk.indexOf('NUM_POINT_LIGHTS'),chunk.indexOf('NUM_SPOT_LIGHTS'));
    expect(loop.match(/if \( directLight\.visible \) RE_Direct\(/g)).toHaveLength(1);
    // three.js unrolls the loop with this expression; the added words must not end it early.
    expect(/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\w+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/.exec(loop)?.[3]).toContain('RE_Direct(');
  });
  it('the shared lamp of the hands and vehicles is never taken out of the scene',()=>{
    const game=readFileSync('src/app/GameApp.ts','utf8');expect(game).toContain('torchLight');expect(game).not.toMatch(/torchLight\.visible\s*=/);
  });
});
