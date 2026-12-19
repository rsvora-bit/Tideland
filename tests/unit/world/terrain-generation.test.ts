import {describe,it,expect} from 'vitest';
import {IslandTerrain,terrainRockWeight} from '../../../src/terrain/island';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {validateGameState} from '../../../src/save/storage';
describe('world generation compatibility',()=>{
  it('blends Gen5 exposed rock across moderate and steep hillsides while retaining cliff and altitude coverage',()=>{
    expect(terrainRockWeight(.32,24,5)).toBeGreaterThan(.24);
    expect(terrainRockWeight(.5,24,5)).toBeLessThan(terrainRockWeight(.5,24,4));
    expect(terrainRockWeight(.9,24,5)).toBeGreaterThan(.9);
    expect(terrainRockWeight(.1,82,5)).toBeGreaterThan(.9);
  });
 it('preserves legacy saves and records the generator on new worlds',()=>{
  const state=new GameSimulation(731942,{x:28,y:6,z:212}).state;
  expect(state.worldGeneration).toBe(5);expect(validateGameState(state)).toBe(true);const legacy={...state,worldGeneration:3};delete legacy.worldRevision;expect(validateGameState(legacy)).toBe(true);
  delete state.worldGeneration;delete state.worldRevision;
  expect(validateGameState(state)).toBe(true);
  expect(new GameSimulation(state.seed,state.player.position,state).state.worldGeneration).toBeUndefined();
  expect(validateGameState({...state,worldGeneration:99})).toBe(false);
 });
 it('is deterministic, changes inland landforms and preserves the construction clearing',()=>{
  const legacy=new IslandTerrain(731942,1),current=new IslandTerrain(731942,2),repeat=new IslandTerrain(731942,2);
  expect(current.heights).toEqual(repeat.heights);
  expect(current.heightAt(0,-70)).toBeGreaterThan(legacy.heightAt(0,-70)+10);
  for(const x of [22,25,28])for(const z of [218,221,224])expect(current.heightAt(x,z)).toBeCloseTo(legacy.heightAt(x,z),4);
  for(const t of [legacy,current,repeat]){expect([...t.heights].every(Number.isFinite)).toBe(true);t.geometry.dispose();t.heightTexture.dispose();}
 });
});
