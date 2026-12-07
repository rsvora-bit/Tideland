// @ts-nocheck — Node built-in filesystem typings are not part of this browser-only project.
import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';

const manifest=JSON.parse(readFileSync(new URL('../public/assets/development-island/materials/manifest.json',import.meta.url),'utf8'));

describe('approved material provenance manifest',()=>{
  it('records distinct source hashes for the two different roughness JPGs',()=>{
    const rock=manifest.materials['rock-01'].maps.roughness,ground=manifest.materials['ground-085'].maps.roughness;
    expect(rock.bytes).toBe(1772336);expect(rock.sha256).toBe('fad2e7353b9af032a36d394d33b23154ec7bce3371f9e9436cf318c5f863d64d');
    expect(ground.bytes).toBe(3238961);expect(ground.sha256).toBe('b5f26a034808796329eb1ee7419d6d267e48a0f960a37409999fea55efbbf075');
    expect(ground.sha256).not.toBe(rock.sha256);
  });
});
