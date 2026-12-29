// @ts-nocheck — imports JS CI routing & summary modules directly.
import { describe, expect, it } from 'vitest';
import { classifyCiPlan, formatRoutingSummary, planToOutputs } from '../../../scripts/ci-routing.mjs';
import { evaluateCiSummary, formatCiSummaryMarkdown } from '../../../scripts/ci-summary.mjs';

describe('three-tier CI routing', () => {
  it('keeps ordinary dev pushes on Quick CI unless automatic deep QA is enabled', () => {
    const changedPaths = ['src/ui/UI.ts', 'public/assets/materials/catalog.json'];
    const fast = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.19.0-player-experience',
      changedPaths,
      autoDeepQa: false,
    });
    expect(fast.tier).toBe('quick');
    expect(fast.runQuick).toBe(true);
    expect(fast.needsProdBuild).toBe(true);
    expect(fast.needsQaBuild).toBe(false);
    expect(Object.values(fast.subsystems).some(Boolean)).toBe(false);
    expect(formatRoutingSummary(fast)).toContain('Skipped jobs are **not** executed passes');

    const deep = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.19.0-player-experience',
      changedPaths,
      autoDeepQa: true,
    });
    expect(deep.tier).toBe('subsystem');
    expect(deep.subsystems.interface).toBe(true);
    expect(deep.subsystems.materialShards).toBe(true);
    expect(deep.needsQaBuild).toBe(true);
  });

  it('does not let the automatic dev toggle disable manually dispatched subsystem or release QA', () => {
    const subsystem = classifyCiPlan({
      eventName: 'workflow_dispatch',
      requestedTier: 'subsystem',
      requestedSubsystems: 'tech-tree',
      autoDeepQa: false,
    });
    expect(subsystem.subsystems.techTree).toBe(true);
    expect(subsystem.needsQaBuild).toBe(true);

    const release = classifyCiPlan({ eventName: 'workflow_dispatch', autoDeepQa: false });
    expect(release.tier).toBe('full-release');
    expect(release.isReleaseValidation).toBe(true);
    expect(Object.values(release.subsystems).every(Boolean)).toBe(true);
  });

  it('routes pure docs and historical evidence JSON without running game builds or browser QA', () => {
    const plan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['docs/WORKFLOW-RULES.md', 'AGENTS.md', 'docs/evidence/cp29/tech-tree-results.json'],
    });
    expect(plan.tier).toBe('docs-only');
    expect(plan.docsOnly).toBe(true);
    expect(plan.runQuick).toBe(false);
    expect(plan.needsProdBuild).toBe(false);
    expect(plan.needsQaBuild).toBe(false);
    expect(plan.isReleaseValidation).toBe(false);
    expect(Object.values(plan.subsystems).some(Boolean)).toBe(false);
  });

  it('does not treat metadata docs or runtime-consumed JSON under docs/ as docs-only', () => {
    const readme = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['README.md'],
    });
    expect(readme.docsOnly).toBe(false);
    expect(readme.tier).toBe('quick');
    expect(readme.runQuick).toBe(true);
    expect(readme.needsQaBuild).toBe(false);

    const changelog = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['CHANGELOG.md'],
    });
    expect(changelog.docsOnly).toBe(false);
    expect(changelog.tier).toBe('subsystem');
    expect(changelog.subsystems.website).toBe(true);
    expect(changelog.needsQaBuild).toBe(false);

    const assetReg = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['docs/asset-selection-v0.17.json'],
    });
    expect(assetReg.docsOnly).toBe(false);
    expect(assetReg.subsystems.islandWorld).toBe(true);
    expect(assetReg.subsystems.materialShared).toBe(true);
    expect(assetReg.subsystems.materialShards).toBe(true);
    expect(assetReg.subsystems.vegetation).toBe(true);
    expect(assetReg.subsystems.archive).toBe(false);

    const unknownDocsJson = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['docs/runtime-config.json'],
    });
    expect(unknownDocsJson.docsOnly).toBe(false);
    expect(unknownDocsJson.unknownPaths).toEqual(['docs/runtime-config.json']);
    expect(unknownDocsJson.subsystems.materialShards).toBe(true);
    expect(unknownDocsJson.subsystems.techTree).toBe(true);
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

  it('runs production and archive QA for version archive changes', () => {
    const plan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.21.0-survival-2',
      changedPaths: ['.github/workflows/tideland-release.yml', 'scripts/build-version-archive.mjs'],
    });
    expect(plan.subsystems.archive).toBe(true);
    expect(plan.needsProdBuild).toBe(true);
    expect(plan.needsQaBuild).toBe(true);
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

  it('routes cross-cutting environment.ts to island, material shards, geometry, world, save, and interface', () => {
    const plan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['src/rendering/environment.ts'],
    });
    expect(plan.subsystems.islandWorld).toBe(true);
    expect(plan.subsystems.rendering).toBe(true);
    expect(plan.subsystems.vegetation).toBe(true);
    expect(plan.subsystems.materialShared).toBe(true);
    expect(plan.subsystems.materialShards).toBe(true);
    expect(plan.subsystems.geometry).toBe(true);
    expect(plan.subsystems.world).toBe(true);
    expect(plan.subsystems.save).toBe(true);
    expect(plan.subsystems.interface).toBe(true);
    expect(plan.subsystems.archive).toBe(false);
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
    expect(plan.subsystems.materialShards).toBe(true);
    expect(plan.subsystems.techTree).toBe(true);
    expect(plan.subsystems.website).toBe(true);
    expect(plan.isReleaseValidation).toBe(false);
    expect(formatRoutingSummary(plan)).toContain('Conservative fallback paths');
  });

  it('selects all active browser suites consistently for core/build/CI changes and keeps targeted helpers scoped', () => {
    for (const file of [
      'src/app/GameApp.ts',
      'vite.config.ts',
      'tsconfig.json',
      '.github/workflows/tideland-ci.yml',
      'scripts/qa-server.mjs',
      'scripts/dist-manifest.mjs',
      'package.json',
    ]) {
      const plan = classifyCiPlan({
        eventName: 'push',
        ref: 'refs/heads/dev/v0.18.0-living-world',
        changedPaths: [file],
      });
      expect(plan.subsystems.productionBridge, file).toBe(true);
      expect(plan.subsystems.world, file).toBe(true);
      expect(plan.subsystems.save, file).toBe(true);
      expect(plan.subsystems.interface, file).toBe(true);
      expect(plan.subsystems.islandWorld, file).toBe(true);
      expect(plan.subsystems.rendering, file).toBe(true);
      expect(plan.subsystems.vegetation, file).toBe(true);
      expect(plan.subsystems.materialShared, file).toBe(true);
      expect(plan.subsystems.materialShards, file).toBe(true);
      expect(plan.subsystems.geometry, file).toBe(true);
      expect(plan.subsystems.techTree, file).toBe(true);
      expect(plan.subsystems.archive, file).toBe(false);
      expect(plan.unknownPaths, file).toEqual([]);
      if (file.startsWith('.github/workflows/') || file === 'package.json') {
        expect(plan.subsystems.website, file).toBe(true);
      }
    }

    const helper = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['scripts/ci-routing.mjs', 'scripts/ci-summary.mjs', 'scripts/check-no-qa-bridge.mjs', 'src/vite-env.d.ts'],
    });
    expect(helper.subsystems.productionBridge).toBe(true);
    expect(helper.subsystems.materialShards).toBe(false);
    expect(helper.subsystems.techTree).toBe(false);
    expect(helper.needsQaBuild).toBe(false);

    const metaScript = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['scripts/verify-release-metadata.mjs'],
    });
    expect(metaScript.subsystems.website).toBe(true);
    expect(metaScript.subsystems.materialShards).toBe(false);

    const publish = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['.github/workflows/tideland-pages.yml'],
    });
    expect(publish.subsystems.website).toBe(true);
    expect(publish.subsystems.archive).toBe(true);
    expect(publish.subsystems.productionBridge).toBe(true);
    expect(publish.subsystems.materialShards).toBe(false);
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

  it('preserves website and core suite routing regardless of changed-path ordering', () => {
    const plan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['.github/workflows/tideland-ci.yml', 'scripts/check-no-qa-bridge.mjs'],
    });
    expect(plan.subsystems.website).toBe(true);
    expect(plan.subsystems.productionBridge).toBe(true);
    expect(plan.subsystems.materialShards).toBe(true);
    expect(plan.subsystems.techTree).toBe(true);
    expect(plan.subsystems.geometry).toBe(true);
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

  it('routes CP03/CP05/CP06/CP07 sources and QA scripts to the matching CI subsystems', () => {
    const impostorPlan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['src/rendering/impostorBillboard.ts', 'src/rendering/worldDiversity.ts', 'scripts/qa/rendering/cp07-diversity-qa.mjs'],
    });
    expect(impostorPlan.unknownPaths).toEqual([]);
    expect(impostorPlan.subsystems.vegetation).toBe(true);
    expect(impostorPlan.subsystems.islandWorld).toBe(true);

    const ktxPrepPlan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['scripts/prepare-development-ktx2-family.mjs', 'scripts/qa/rendering/cp03-cp05-integration-qa.mjs'],
    });
    expect(ktxPrepPlan.unknownPaths).toEqual([]);
    expect(ktxPrepPlan.subsystems.materialShared).toBe(true);

    const livingWorldPlan = classifyCiPlan({
      eventName: 'push',
      ref: 'refs/heads/dev/v0.18.0-living-world',
      changedPaths: ['scripts/qa/rendering/cp06-living-world-qa.mjs'],
    });
    expect(livingWorldPlan.unknownPaths).toEqual([]);
    expect(livingWorldPlan.subsystems.rendering).toBe(true);
    expect(livingWorldPlan.subsystems.islandWorld).toBe(true);
  });

  it('wires split parallel CP03/CP05/CP06/CP07 CI jobs into ci-summary', async () => {
    const fs = await import('node:fs');
    const workflow = fs.readFileSync('.github/workflows/tideland-ci.yml', 'utf8');
    const summaryScript = fs.readFileSync('scripts/ci-summary.mjs', 'utf8');
    for (const [job, exp, res, key] of [
      ['cp06-living-world-qa', 'EXP_CP06', 'RES_CP06', 'cp06'],
      ['tree-culling-cp07-qa', 'EXP_TREE_CULLING_CP07', 'RES_TREE_CULLING_CP07', 'treeCullingCp07'],
      ['cp03-cp05-integration-qa', 'EXP_CP03_CP05', 'RES_CP03_CP05', 'cp03Cp05'],
    ]) {
      expect(workflow).toContain(`\n  ${job}:`);
      expect(workflow).toContain(`- ${job}`);
      expect(workflow).toContain(`${exp}:`);
      expect(workflow).toContain(`${res}:`);
      expect(summaryScript).toContain(`env.${exp}`);
      expect(summaryScript).toContain(`env.${res}`);
      expect(summaryScript).toContain(`key: '${key}'`);
    }
  });
});
