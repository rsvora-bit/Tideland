import {expect,it} from 'vitest';
// @ts-expect-error Vite serves the raw source; the test project has no type for it.
import rules from '../../../src/building/rules.ts?raw';
import {messageText} from '../../../src/ui/v19/messages';

it('shows every reason for a refused building piece in Czech',()=>{
  const reasons=[...rules.matchAll(/'((?:Aim|Outside|Cannot|Terrain|Foundation|Socket|Another|Attachment|Move|Step|Not|Structure|Invalid|Unknown|Obstructed)[^']* [^']*)'/g)].map(match=>match[1]!);
  expect(new Set(reasons).size).toBeGreaterThan(8);
  for(const reason of reasons)expect(messageText(reason,true),reason).not.toBe(reason);
});
