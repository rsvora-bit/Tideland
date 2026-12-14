// @ts-nocheck — imports JS CI routing & summary modules directly.
import { describe, expect, it } from 'vitest';
import { classifyCiPlan, formatRoutingSummary, planToOutputs } from '../scripts/ci-routing.mjs';
import { evaluateCiSummary, formatCiSummaryMarkdown } from '../scripts/ci-summary.mjs';

describe('three-tier CI routing', () => {
  it('routes docs-only changes without running game builds or browser QA', () => {
    const plan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['docs/WORKFLOW-RULES.md', 'AGENTS.md', 'README.md'],
    });
    expect(plan.tier).toBe('docs-only');
    expect(plan.docsOnly).toBe(true);
    expect(plan.runQuick).toBe(false);
    expect(plan.needsProdBuild).toBe(false);
    expect(plan.needsQaBuild).toBe(false);
    expect(plan.isReleaseValidation).toBe(false);
    expect(Object.values(plan.subsystems).some(Boolean)).toBe(false);
  });

  it('routes website-only changes to Quick CI + website QA', () => {
    const plan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['website/index.html'],
    });
    expect(plan.tier).toBe('subsystem');
    expect(plan.runQuick).toBe(true);
    expect(plan.subsystems.website).toBe(true);
    expect(plan.needsQaBuild).toBe(false);
    expect(plan.subsystems.materialShards).toBe(false);
    expect(plan.subsystems.archive).toBe(false);
  });

  it('routes material changes to material-shared, all 6 shards, and cross-cutting island-world', () => {
    const plan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['src/rendering/developmentMaterialVariants.ts'],
    });
    expect(plan.tier).toBe('subsystem');
    expect(plan.subsystems.materialShared).toBe(true);
    expect(plan.subsystems.materialShards).toBe(true);
    expect(plan.subsystems.islandWorld).toBe(true);
    expect(plan.needsQaBuild).toBe(true);
    expect(plan.isReleaseValidation).toBe(false);
  });

  it('routes vegetation changes to vegetation + cross-cutting island-world', () => {
    const plan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['src/rendering/vegetationSpatial.ts'],
    });
    expect(plan.subsystems.vegetation).toBe(true);
    expect(plan.subsystems.islandWorld).toBe(true);
    expect(plan.subsystems.materialShards).toBe(false);
  });

  it('routes cross-cutting environment.ts broadly without skipping impacted suites', () => {
    const plan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['src/rendering/environment.ts'],
    });
    expect(plan.subsystems.islandWorld).toBe(true);
    expect(plan.subsystems.rendering).toBe(true);
    expect(plan.subsystems.vegetation).toBe(true);
    expect(plan.subsystems.materialShared).toBe(true);
    expect(plan.subsystems.geometry).toBe(true);
  });

  it('routes legacy rock assets to geometry, world, island-world, and v0.16 parity', () => {
    const plan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['public/assets/world/legacy-v0.16/manifest.json'],
    });
    expect(plan.subsystems.geometry).toBe(true);
    expect(plan.subsystems.parity).toBe(true);
    expect(plan.subsystems.islandWorld).toBe(true);
    expect(plan.subsystems.world).toBe(true);
  });

  it('routes UI and save changes to world, save, interface, and tech-tree', () => {
    const uiPlan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['src/ui/TechTree.ts'],
    });
    expect(uiPlan.subsystems.interface).toBe(true);
    expect(uiPlan.subsystems.world).toBe(true);
    expect(uiPlan.subsystems.save).toBe(true);
    expect(uiPlan.subsystems.techTree).toBe(true);

    const savePlan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['src/save/storage.ts'],
    });
    expect(savePlan.subsystems.save).toBe(true);
    expect(savePlan.subsystems.islandWorld).toBe(true);
    expect(savePlan.subsystems.techTree).toBe(true);
  });

  it('routes unknown file paths through conservative fallback and records them explicitly', () => {
    const plan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['experimental/new-mystery-module.xyz'],
    });
    expect(plan.tier).toBe('subsystem');
    expect(plan.unknownPaths).toEqual(['experimental/new-mystery-module.xyz']);
    expect(plan.subsystems.productionBridge).toBe(true);
    expect(plan.subsystems.world).toBe(true);
    expect(plan.subsystems.save).toBe(true);
    expect(plan.subsystems.interface).toBe(true);
    expect(plan.subsystems.islandWorld).toBe(true);
    expect(plan.subsystems.rendering).toBe(true);
    expect(plan.subsystems.vegetation).toBe(true);
    expect(plan.subsystems.materialShared).toBe(true);
    expect(plan.subsystems.website).toBe(true);
    expect(plan.isReleaseValidation).toBe(false);
    expect(formatRoutingSummary(plan)).toContain('Conservative fallback paths');
  });

  it('defaults manual workflow_dispatch to full-release with every mandatory gate enabled', () => {
    const plan = classifyCiPlan({
      eventName: 'workflow_dispatch',
      ref: 'refs/heads/dev/v0.18.0-living-world',
    });
    expect(plan.tier).toBe('full-release');
    expect(plan.isReleaseValidation).toBe(true);
    expect(plan.needsProdBuild).toBe(true);
    expect(plan.needsQaBuild).toBe(true);
    for (const value of Object.values(plan.subsystems)) {
      expect(value).toBe(true);
    }
    const outputs = planToOutputs(plan);
    expect(outputs.run_archive).toBe('true');
    expect(outputs.run_parity).toBe('true');
    expect(outputs.run_tech_tree).toBe('true');
    expect(outputs.run_material_shards).toBe('true');
  });

  it('supports explicit manual quick and subsystem dispatch and rejects invalid inputs', () => {
    const quick = classifyCiPlan({
      eventName: 'workflow_dispatch',
      requestedTier: 'quick',
      ref: 'refs/heads/dev/v0.18.0-living-world',
    });
    expect(quick.tier).toBe('quick');
    expect(quick.isReleaseValidation).toBe(false);
    expect(quick.needsProdBuild).toBe(true);
    expect(quick.needsQaBuild).toBe(false);

    const sub = classifyCiPlan({
      eventName: 'workflow_dispatch',
      requestedTier: 'subsystem',
      requestedSubsystems: 'tech-tree, parity, material',
      ref: 'refs/heads/dev/v0.18.0-living-world',
    });
    expect(sub.tier).toBe('subsystem');
    expect(sub.subsystems.techTree).toBe(true);
    expect(sub.subsystems.parity).toBe(true);
    expect(sub.subsystems.materialShared).toBe(true);
    expect(sub.subsystems.materialShards).toBe(true);
    expect(sub.subsystems.archive).toBe(false);
    expect(sub.isReleaseValidation).toBe(false);

    expect(() => classifyCiPlan({ eventName: 'workflow_dispatch', requestedTier: 'bogus' })).toThrow(/Invalid tier/);
    expect(() => classifyCiPlan({ eventName: 'workflow_dispatch', requestedTier: 'subsystem', requestedSubsystems: '' })).toThrow(/requires explicit subsystems/);
    expect(() => classifyCiPlan({ eventName: 'workflow_dispatch', requestedTier: 'subsystem', requestedSubsystems: 'unknown-job' })).toThrow(/Unknown subsystem/);
    expect(() => classifyCiPlan({ eventName: 'workflow_dispatch', requestedTier: 'quick', requestedSubsystems: 'tech-tree' })).toThrow(/Do not pass subsystems/);
  });

  it('always checks production QA-bridge exclusion on PRs to main', () => {
    const plan = classifyCiPlan({
      eventName: 'pull_request',
      ref: 'refs/pull/99/merge',
      changedPaths: ['src/rendering/vegetationSpatial.ts'],
    });
    expect(plan.subsystems.productionBridge).toBe(true);
    expect(plan.subsystems.vegetation).toBe(true);
  });

  it('keeps pure unit-test edits in Quick CI without unnecessary browser shards', () => {
    const plan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['tests/frame-loop.test.ts'],
    });
    expect(plan.tier).toBe('quick');
    expect(plan.runQuick).toBe(true);
    expect(plan.needsQaBuild).toBe(false);
  });

  it('preserves website routing regardless of changed-path ordering', () => {
    const plan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['.github/workflows/tideland-ci.yml', 'scripts/check-no-qa-bridge.mjs'],
    });
    expect(plan.subsystems.website).toBe(true);
    expect(plan.subsystems.productionBridge).toBe(true);
    expect(plan.unknownPaths).toEqual([]);
  });
});

describe('honest CI summary evaluation', () => {
  it('distinguishes skipped from passed and fails on cancelled or missing required jobs', () => {
    const ok = evaluateCiSummary({
      tier: 'quick',
      isReleaseValidation: false,
      expected: { validate: true, archive: false },
      results: [
        { key: 'validate', label: 'Quick CI', result: 'success' },
        { key: 'archive', label: 'Archive QA', result: 'skipped' },
      ],
    });
    expect(ok.ok).toBe(true);
    const md = formatCiSummaryMarkdown(ok);
    expect(md).toContain('Skipped by routing (NOT a pass)');
    expect(md).toContain('does **not** satisfy Full Release QA');

    const bad = evaluateCiSummary({
      tier: 'full-release',
      isReleaseValidation: true,
      expected: { validate: true, techTree: true, archive: true },
      results: [
        { key: 'validate', label: 'Quick CI', result: 'success' },
        { key: 'techTree', label: 'Tech Tree', result: 'cancelled' },
        { key: 'archive', label: 'Archive QA', result: 'skipped' },
      ],
    });
    expect(bad.ok).toBe(false);
    expect(bad.problems).toHaveLength(2);
  });
});
