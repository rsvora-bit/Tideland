// @ts-nocheck — Node built-in filesystem typings are not part of this browser-only project.
import { readFileSync } from 'node:fs';
const read = (f: string): string => readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8');
/** Source of the modules that send messages to the interface. */
export const messageSources: string = ['app/GameApp.ts', 'app/benchmark/BenchmarkRunner.ts', 'app/combat/RangedCombat.ts', 'app/testing/TestMode.ts', 'simulation/GameSimulation.ts', 'building/HammerMenu.ts', 'ui/UI.ts'].map(read).join('\n');
