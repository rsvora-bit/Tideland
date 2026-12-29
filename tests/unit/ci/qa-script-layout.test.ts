// @ts-nocheck — Node.js test reads package and workflow entrypoint contracts.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { classifyCiPlan } from '../../../scripts/ci-routing.mjs';

const packageJson = JSON.parse(readFileSync('package.json', 'utf8'));
const workflow = readFileSync('.github/workflows/tideland-ci.yml', 'utf8');
const routing = readFileSync('scripts/ci-routing.mjs', 'utf8');

function collectMjsFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name).replaceAll('\\', '/');
    return entry.isDirectory() ? collectMjsFiles(path) : path.endsWith('.mjs') ? [path] : [];
  });
}

describe('subsystem browser QA script layout', () => {
  const qaFiles = collectMjsFiles('scripts/qa');
  const referencedPaths = [JSON.stringify(packageJson.scripts), workflow, routing]
    .flatMap((source) => [...source.matchAll(/scripts\/qa\/[\w/-]+\.mjs/g)].map((match) => match[0]));

  it('keeps every browser QA entrypoint below a subsystem directory', () => {
    expect(qaFiles.length).toBeGreaterThanOrEqual(50);
    expect(qaFiles.every((path) => path.split('/').length >= 4)).toBe(true);
    expect(new Set(qaFiles).size).toBe(qaFiles.length);
  });

  it('keeps every package, workflow and routing entrypoint reference resolvable', () => {
    expect(referencedPaths.length).toBeGreaterThanOrEqual(50);
    for (const path of new Set(referencedPaths)) {
      expect(existsSync(path), path).toBe(true);
    }
  });

  it('keeps relative imports and import.meta resource paths resolvable after moves', () => {
    for (const path of qaFiles) {
      const source = readFileSync(path, 'utf8');
      const relativeReferences = [
        ...source.matchAll(/(?:from\s*|import\()\s*['"](\.\.?\/[^'"]+)['"]/g),
        ...source.matchAll(/new URL\(\s*['"](\.\.?\/[^'"]+)['"]\s*,\s*import\.meta\.url/g),
      ];
      for (const match of relativeReferences) {
        const target = resolve(dirname(path), match[1]);
        expect(existsSync(target), `${path} references missing ${match[1]}`).toBe(true);
      }
    }
  });

  it('preserves stable package script names and CI job/check identifiers', () => {
    expect(packageJson.scripts['test:browser']).toBe('node scripts/qa/ui/polish-qa.mjs');
    expect(packageJson.scripts['test:tech-tree']).toBe('node scripts/qa/tech-tree/tech-tree-qa.mjs');
    expect(workflow).toContain('interface-browser-qa:');
    expect(workflow).toContain('tech-tree-qa:');
    expect(routing).toContain("p === 'scripts/qa/rendering/material-qa-shards.mjs'");
  });

  it('preserves subsystem routing for explicitly routed QA entrypoints', () => {
    const expectedSubsystems = new Map([
      ['scripts/qa/archive/archive-browser-qa.mjs', ['website', 'archive']],
      ['scripts/qa/geometry/cp28-legacy-rock-parity-qa.mjs', ['geometry', 'parity', 'islandWorld', 'world']],
      ['scripts/qa/geometry/development-geometry-qa.mjs', ['geometry', 'islandWorld', 'world']],
      ['scripts/qa/geometry/rock-collision-qa.mjs', ['geometry', 'islandWorld', 'world']],
      ['scripts/qa/rendering/cp03-cp05-integration-qa.mjs', ['islandWorld', 'materialShared', 'materialShards']],
      ['scripts/qa/rendering/cp06-living-world-qa.mjs', ['islandWorld', 'rendering']],
      ['scripts/qa/rendering/cp07-diversity-qa.mjs', ['islandWorld', 'vegetation']],
      ['scripts/qa/rendering/development-island-qa.mjs', ['islandWorld', 'rendering', 'vegetation', 'materialShared', 'materialShards']],
      ['scripts/qa/rendering/material-qa-shards.mjs', ['islandWorld', 'materialShared', 'materialShards']],
      ['scripts/qa/rendering/tree-culling-qa.mjs', ['islandWorld', 'vegetation']],
      ['scripts/qa/tech-tree/tech-tree-qa.mjs', ['techTree']],
      ['scripts/qa/ui/interface20-qa.mjs', ['interface']],
      ['scripts/qa/world/testing-mode-qa.mjs', ['world', 'save']],
      ['scripts/qa/website/future-version-site-qa.mjs', ['website']],
      ['scripts/qa/website/performance-site-qa.mjs', ['website']],
      ['scripts/qa/website/project-site-qa.mjs', ['website']],
      ['scripts/qa/website/project-site-release-qa.mjs', ['website']],
    ]);

    for (const [path, enabledSubsystems] of expectedSubsystems) {
      const plan = classifyCiPlan({
        eventName: 'push',
        ref: 'refs/heads/dev/v0.19.0-player-experience',
        changedPaths: [path],
      });
      expect(plan.unknownPaths, path).toEqual([]);
      expect(plan.needsQaBuild, path).toBe(path.includes('archive-browser-qa.mjs') || (!path.includes('/archive/') && !path.includes('/website/')));
      for (const subsystem of Object.keys(plan.subsystems)) {
        expect(plan.subsystems[subsystem], `${path} routes ${subsystem}`).toBe(enabledSubsystems.includes(subsystem));
      }
    }
  });

  it('keeps unspecified QA path changes on the conservative fallback', () => {
    const explicitlyRoutedPaths = new Set([
      'scripts/qa/archive/archive-browser-qa.mjs',
      'scripts/qa/geometry/cp28-legacy-rock-parity-qa.mjs',
      'scripts/qa/geometry/development-geometry-qa.mjs',
      'scripts/qa/geometry/rock-collision-qa.mjs',
      'scripts/qa/rendering/cp03-cp05-integration-qa.mjs',
      'scripts/qa/rendering/cp06-living-world-qa.mjs',
      'scripts/qa/rendering/cp07-diversity-qa.mjs',
      'scripts/qa/rendering/development-island-qa.mjs',
      'scripts/qa/rendering/material-qa-shards.mjs',
      'scripts/qa/rendering/tree-culling-qa.mjs',
      'scripts/qa/tech-tree/tech-tree-qa.mjs',
      'scripts/qa/ui/interface20-qa.mjs',
      'scripts/qa/world/testing-mode-qa.mjs',
      'scripts/qa/website/future-version-site-qa.mjs',
      'scripts/qa/website/performance-site-qa.mjs',
      'scripts/qa/website/project-site-qa.mjs',
      'scripts/qa/website/project-site-release-qa.mjs',
    ]);
    for (const path of qaFiles.filter((file) => !explicitlyRoutedPaths.has(file))) {
      const plan = classifyCiPlan({
        eventName: 'push',
        ref: 'refs/heads/dev/v0.19.0-player-experience',
        changedPaths: [path],
      });
      expect(plan.unknownPaths, path).toEqual([path]);
      expect(plan.subsystems.world, path).toBe(true);
      expect(plan.subsystems.techTree, path).toBe(true);
    }
  });
});
