import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const VALID_TIERS = Object.freeze(['quick', 'subsystem', 'full-release']);

export const VALID_SUBSYSTEMS = Object.freeze([
  'world',
  'save',
  'interface',
  'island-world',
  'rendering',
  'vegetation',
  'material',
  'geometry',
  'parity',
  'tech-tree',
  'production-bridge',
  'website',
  'archive',
]);

function emptySubsystems() {
  return {
    world: false,
    save: false,
    interface: false,
    islandWorld: false,
    rendering: false,
    vegetation: false,
    materialShared: false,
    materialShards: false,
    geometry: false,
    parity: false,
    techTree: false,
    productionBridge: false,
    website: false,
    archive: false,
  };
}

function enableAllSubsystems() {
  return {
    world: true,
    save: true,
    interface: true,
    islandWorld: true,
    rendering: true,
    vegetation: true,
    materialShared: true,
    materialShards: true,
    geometry: true,
    parity: true,
    techTree: true,
    productionBridge: true,
    website: true,
    archive: true,
  };
}

function applyManualSubsystem(subsystems, key) {
  switch (key) {
    case 'world':
      subsystems.world = true;
      break;
    case 'save':
      subsystems.save = true;
      break;
    case 'interface':
      subsystems.interface = true;
      break;
    case 'island-world':
      subsystems.islandWorld = true;
      break;
    case 'rendering':
      subsystems.rendering = true;
      break;
    case 'vegetation':
      subsystems.vegetation = true;
      break;
    case 'material':
      subsystems.materialShared = true;
      subsystems.materialShards = true;
      break;
    case 'geometry':
      subsystems.geometry = true;
      break;
    case 'parity':
      subsystems.parity = true;
      break;
    case 'tech-tree':
      subsystems.techTree = true;
      break;
    case 'production-bridge':
      subsystems.productionBridge = true;
      break;
    case 'website':
      subsystems.website = true;
      break;
    case 'archive':
      subsystems.archive = true;
      break;
    default:
      throw new Error(`Unknown subsystem "${key}". Valid values: ${VALID_SUBSYSTEMS.join(', ')}`);
  }
}

export function parseManualSubsystems(raw) {
  if (!raw || !raw.trim()) return [];
  const items = raw
    .split(',')
    .map(item => item.trim().toLowerCase())
    .filter(Boolean);
  for (const item of items) {
    if (!VALID_SUBSYSTEMS.includes(item)) {
      throw new Error(`Unknown subsystem "${item}". Valid values: ${VALID_SUBSYSTEMS.join(', ')}`);
    }
  }
  return [...new Set(items)];
}

function isDocsPath(p) {
  return (
    (p.startsWith('docs/') && p.endsWith('.md')) ||
    p.startsWith('docs/evidence/') ||
    p.startsWith('docs/screenshots/') ||
    p === 'AGENTS.md' ||
    p === 'RESUME-CHECKPOINT.md'
  );
}

function isAssetSelectionPath(p) {
  return /^docs\/asset-selection-[^/]+\.json$/.test(p);
}

function isReleaseMetadataDocPath(p) {
  return p === 'CHANGELOG.md' || p === 'README.md';
}

function isWebsitePath(p) {
  return (
    p.startsWith('website/') ||
    p === 'scripts/assemble-project-site.mjs' ||
    p === 'scripts/build-project-site.mjs' ||
    p === 'scripts/sync-project-site-github.mjs' ||
    p === 'scripts/qa/website/project-site-qa.mjs' ||
    p === 'scripts/qa/website/project-site-release-qa.mjs' ||
    p === 'scripts/qa/website/performance-site-qa.mjs' ||
    p === 'scripts/qa/website/future-version-site-qa.mjs'
  );
}

function isMaterialPath(p) {
  return (
    p.startsWith('public/assets/development-island/materials/') ||
    p.startsWith('src/rendering/developmentMaterial') ||
    p.startsWith('src/rendering/developmentKtx2') ||
    p === 'src/rendering/material-scale-overrides.json' ||
    /^src\/rendering\/approved(Rock|Soil|Coast|Grass|Snow|Bark|Wood|Masonry|Metal|MetalPlate03|Equipment|AmbientCGFamily|AmbientCGBark|AmbientCGScaleOverride)Sources\.json$/.test(p) ||
    p === 'scripts/qa/rendering/material-qa-shards.mjs' ||
    p === 'scripts/verify-development-materials.mjs' ||
    p === 'scripts/verify-ktx2-bundle.mjs' ||
    p === 'scripts/prepare-development-island-textures.mjs' ||
    p === 'scripts/prepare-selected-surface-family.mjs' ||
    p === 'scripts/prepare-selected-rock-family.mjs' ||
    p === 'scripts/prepare-development-ktx2-family.mjs' ||
    p === 'scripts/qa/rendering/cp03-cp05-integration-qa.mjs' ||
    p === 'scripts/fetch-selected-ambientcg-family.mjs' ||
    p === 'scripts/fetch-selected-polyhaven-family.mjs' ||
    p === 'scripts/ambientcg-scale.mjs' ||
    p === 'tests/unit/materials/development-material-manifest.test.ts' ||
    p === 'tests/unit/materials/development-texture-upload.test.ts' ||
    p === 'tests/unit/world/material-qa-coverage.test.ts'
  );
}

function isVegetationOrPropsPath(p) {
  return (
    p.startsWith('public/assets/development-island/vegetation/') ||
    p.startsWith('public/assets/development-island/props/') ||
    p.startsWith('src/rendering/alphaCoverageMipmaps') ||
    p.startsWith('src/rendering/grassCoverage') ||
    p === 'src/rendering/vegetationSpatial.ts' ||
    p === 'src/rendering/impostorBillboard.ts' ||
    p === 'src/rendering/worldDiversity.ts' ||
    /^src\/rendering\/approved(Fern02|Shrub01|Shrub02|Celandine01|SearsiaLucida|GrassMedium01|TreeSmall02|IslandTree01|FirTree01|SandRocksSmall01|Barrel03|WoodenCrate01|OldMilitaryCrate|PlasticCrate01|MetalJerrycan|AmbientCGLeafAtlas|PolyHavenPeriwinkleAtlas)Sources\.json$/.test(p) ||
    p.startsWith('scripts/prepare-fern-') ||
    p.startsWith('scripts/prepare-shrub-') ||
    p === 'scripts/prepare-leaf-atlas-preview.mjs' ||
    p === 'scripts/prepare-selected-vegetation-lods.mjs' ||
    p === 'scripts/qa/rendering/tree-culling-qa.mjs' ||
    p === 'scripts/qa/rendering/cp07-diversity-qa.mjs' ||
    p === 'scripts/import-selected-static-props.mjs' ||
    p === 'scripts/fetch-selected-polyhaven-atlas.mjs' ||
    p.startsWith('scripts/verify-fern-') ||
    p.startsWith('scripts/verify-shrub-') ||
    p === 'scripts/verify-leaf-atlas-preview.mjs' ||
    p === 'scripts/verify-selected-vegetation-lods.mjs' ||
    p === 'scripts/verify-selected-static-props.mjs' ||
    p === 'tests/unit/materials/foliage-geometry.test.ts' ||
    p === 'tests/unit/world/vegetation-spatial.test.ts' ||
    p === 'tests/unit/world/rb1-vegetation-correctness.test.ts' ||
    p === 'tests/unit/world/world-diversity.test.ts' ||
    p === 'tests/unit/rendering/impostor-billboard.test.ts' ||
    p === 'tests/unit/materials/generated-tree-materials.test.ts'
  );
}

function isRenderingPath(p) {
  return (
    p === 'src/rendering/DepthAO.ts' ||
    p === 'src/rendering/WorldPostFX.ts' ||
    p === 'src/rendering/textureFiltering.ts' ||
    p === 'src/rendering/materials.ts' ||
    p === 'src/rendering/Flame.ts' ||
    p === 'src/rendering/ImpactFX.ts' ||
    p === 'src/rendering/GatheringFeedback.ts' ||
    p === 'src/world/atmosphere.ts' ||
    p === 'src/world/coastalAtmospherePalette.ts' ||
    p === 'src/world/coastalLighting.ts' ||
    p === 'src/world/horizon.ts' ||
    p === 'src/world/climate.ts' ||
    p === 'src/world/materials.ts' ||
    p === 'src/world/mineralMaps.ts' ||
    p === 'tests/unit/rendering/atmosphere.test.ts' ||
    p === 'tests/unit/rendering/coastal-lighting.test.ts' ||
    p === 'tests/unit/rendering/depth-ao.test.ts' ||
    p === 'tests/unit/materials/weather-materials.test.ts' ||
    p === 'tests/unit/world/weather-runtime.test.ts' ||
    p === 'tests/unit/rendering/environment-visuals.test.ts' ||
    p === 'scripts/qa/rendering/cp06-living-world-qa.mjs'
  );
}

function isEnvironmentHubPath(p) {
  return p === 'src/rendering/environment.ts' || p === 'src/world/developmentIsland.ts' || p === 'src/world/models.ts';
}

function isWorldGeometryPath(p) {
  return (
    p.startsWith('public/assets/world/') ||
    p.startsWith('tools/world-assets/') ||
    p === 'scripts/export-world-assets.mjs' ||
    p === 'scripts/verify-world-assets.mjs' ||
    p === 'scripts/qa/geometry/development-geometry-qa.mjs' ||
    p === 'scripts/qa/geometry/rock-collision-qa.mjs' ||
    p === 'scripts/qa/geometry/cp28-legacy-rock-parity-qa.mjs' ||
    p === 'tests/unit/world/rock-geometry.test.ts' ||
    p === 'tests/unit/gameplay/collision-bounds.test.ts'
  );
}

function isUiPath(p) {
  return p.startsWith('src/ui/') || p === 'src/rendering/HeldItem.ts' || p.startsWith('public/assets/items/') || /^public\/assets\/world-art\/icons-v[47]\//.test(p);
}

function isGameplaySaveOrWorldPath(p) {
  return (
    p.startsWith('src/save/') ||
    p.startsWith('src/simulation/') ||
    p.startsWith('src/crafting/') ||
    p.startsWith('src/inventory/') ||
    p.startsWith('src/items/') ||
    p.startsWith('src/building/') ||
    p.startsWith('src/combat/') ||
    p.startsWith('src/entities/') ||
    p.startsWith('src/survival/') ||
    p.startsWith('src/physics/') ||
    p.startsWith('src/player/') ||
    p.startsWith('src/camera/') ||
    p.startsWith('src/input/') ||
    p.startsWith('src/audio/') ||
    p.startsWith('src/benchmark/') ||
    p.startsWith('src/diagnostics/') ||
    p.startsWith('src/terrain/') ||
    p.startsWith('src/config/') ||
    p === 'src/world/noise.ts'
  );
}

function isArchivePath(p) {
  return (
    p === '.github/workflows/tideland-release.yml' ||
    p === 'scripts/build-version-archive.mjs' ||
    p === 'scripts/verify-version-archive.mjs' ||
    p === 'scripts/verify-version-archive.test.mjs' ||
    p === 'scripts/qa/archive/archive-browser-qa.mjs'
  );
}

function isCoreOrBuildPath(p) {
  return (
    p.startsWith('src/app/') ||
    p.startsWith('src/core/') ||
    p === 'src/main.ts' ||
    p === 'index.html' ||
    p === 'package.json' ||
    p === 'package-lock.json' ||
    /^tsconfig(\..*)?\.json$/.test(p) ||
    /^vite\.config\./.test(p) ||
    p === '.github/workflows/tideland-ci.yml' ||
    p.startsWith('scripts/qa-server') ||
    p === 'scripts/dist-manifest.mjs'
  );
}

function isPublishWorkflowPath(p) {
  return p === '.github/workflows/tideland-pages.yml' || p === '.github/workflows/tideland-release.yml';
}

function isOtherWorkflowPath(p) {
  return p.startsWith('.github/workflows/') && p !== '.github/workflows/tideland-ci.yml' && !isPublishWorkflowPath(p);
}

function isTargetedCiHelperPath(p) {
  return (
    p === 'src/vite-env.d.ts' ||
    p === 'scripts/ci-routing.mjs' ||
    p === 'scripts/ci-summary.mjs' ||
    p === 'scripts/check-no-qa-bridge.mjs' ||
    p === 'scripts/verify-release-metadata.mjs'
  );
}

function isPureUnitTestPath(p) {
  return p.startsWith('tests/') && p.endsWith('.test.ts');
}

function isTargetedQaScript(p) {
  return (
    p === 'scripts/qa/rendering/development-island-qa.mjs' ||
    p === 'scripts/qa/world/testing-mode-qa.mjs' ||
    p === 'scripts/qa/ui/interface20-qa.mjs' ||
    p === 'scripts/qa/tech-tree/tech-tree-qa.mjs'
  );
}

/**
 * Pure CI routing planner.
 * Never weakens release gates: manual `workflow_dispatch` defaults to `full-release`.
 */
export function classifyCiPlan({
  eventName,
  changedPaths = [],
  requestedTier = '',
  requestedSubsystems = '',
  ref = '',
  autoDeepQa = true,
}) {
  const normalizedPaths = [...new Set(changedPaths.map(p => p.trim().replaceAll('\\', '/')).filter(Boolean))];
  const subsystems = emptySubsystems();
  const reasons = [];
  const unknownPaths = [];

  if (eventName === 'workflow_dispatch') {
    const tier = (requestedTier || 'full-release').trim().toLowerCase();
    if (!VALID_TIERS.includes(tier)) {
      throw new Error(`Invalid tier "${tier}". Valid values: ${VALID_TIERS.join(', ')}`);
    }
    if (tier === 'full-release') {
      return {
        tier: 'full-release',
        docsOnly: false,
        runQuick: true,
        needsProdBuild: true,
        needsQaBuild: true,
        isReleaseValidation: true,
        subsystems: enableAllSubsystems(),
        reasons: ['Explicit workflow_dispatch full-release validation (all gates mandatory).'],
        unknownPaths: [],
        changedPaths: normalizedPaths,
      };
    }
    if (tier === 'quick') {
      if (requestedSubsystems.trim()) {
        throw new Error('Do not pass subsystems when tier=quick; use tier=subsystem.');
      }
      return {
        tier: 'quick',
        docsOnly: false,
        runQuick: true,
        needsProdBuild: true,
        needsQaBuild: false,
        isReleaseValidation: false,
        subsystems,
        reasons: ['Explicit workflow_dispatch quick CI (does NOT replace Full Release QA).'],
        unknownPaths: [],
        changedPaths: normalizedPaths,
      };
    }
    const selected = parseManualSubsystems(requestedSubsystems);
    if (selected.length === 0) {
      throw new Error(`tier=subsystem requires explicit subsystems (${VALID_SUBSYSTEMS.join(', ')}).`);
    }
    for (const key of selected) applyManualSubsystem(subsystems, key);
    return {
      tier: 'subsystem',
      docsOnly: false,
      runQuick: true,
      needsProdBuild: true,
      needsQaBuild: needsQaBuildFor(subsystems),
      isReleaseValidation: false,
      subsystems,
      reasons: [`Explicit workflow_dispatch subsystem selection: ${selected.join(', ')} (does NOT replace Full Release QA).`],
      unknownPaths: [],
      changedPaths: normalizedPaths,
    };
  }

  // Pull requests against main must run conservative validation (Quick + core subsystem checks).
  // Pushing to `main` validates Quick + production bridge exclusion without running dev-only heavy suites.
  if (normalizedPaths.length === 0) {
    reasons.push('No changed paths detected; running conservative Quick CI + production bridge check.');
    subsystems.productionBridge = true;
    return {
      tier: 'subsystem',
      docsOnly: false,
      runQuick: true,
      needsProdBuild: true,
      needsQaBuild: false,
      isReleaseValidation: false,
      subsystems,
      reasons,
      unknownPaths: [],
      changedPaths: [],
    };
  }

  const allDocs = normalizedPaths.every(isDocsPath);
  if (allDocs) {
    return {
      tier: 'docs-only',
      docsOnly: true,
      runQuick: false,
      needsProdBuild: false,
      needsQaBuild: false,
      isReleaseValidation: false,
      subsystems,
      reasons: ['All changed files are documentation/metadata markdown or JSON.'],
      unknownPaths: [],
      changedPaths: normalizedPaths,
    };
  }

  for (const p of normalizedPaths) {
    if (isDocsPath(p)) continue;

    if (isAssetSelectionPath(p)) {
      subsystems.islandWorld = true;
      subsystems.materialShared = true;
      subsystems.materialShards = true;
      subsystems.vegetation = true;
      reasons.push(`asset-selection-register (Quick CI + all material shards/shared, vegetation, island-world): ${p}`);
      continue;
    }
    if (isReleaseMetadataDocPath(p)) {
      if (p === 'CHANGELOG.md') {
        subsystems.website = true;
        reasons.push(`release-metadata+website (consumed by release & project-site scripts): ${p}`);
      } else {
        reasons.push(`release-metadata (Quick CI verify-release-metadata): ${p}`);
      }
      continue;
    }
    if (isWebsitePath(p)) {
      subsystems.website = true;
      reasons.push(`website: ${p}`);
      continue;
    }
    if (isArchivePath(p)) {
      subsystems.archive = true;
      subsystems.website = true;
      reasons.push(`archive+website: ${p}`);
      continue;
    }
    if (isTargetedQaScript(p)) {
      if (p === 'scripts/qa/rendering/development-island-qa.mjs') {
        subsystems.islandWorld = true;
        subsystems.rendering = true;
        subsystems.vegetation = true;
        subsystems.materialShared = true;
        subsystems.materialShards = true;
        reasons.push(`development-island-full-script: ${p}`);
      } else if (p === 'scripts/qa/world/testing-mode-qa.mjs') {
        subsystems.world = true;
        subsystems.save = true;
        reasons.push(`world+save-script: ${p}`);
      } else if (p === 'scripts/qa/ui/interface20-qa.mjs') {
        subsystems.interface = true;
        reasons.push(`interface-script: ${p}`);
      } else if (p === 'scripts/qa/tech-tree/tech-tree-qa.mjs') {
        subsystems.techTree = true;
        reasons.push(`tech-tree-script: ${p}`);
      }
      continue;
    }
    if (isMaterialPath(p)) {
      subsystems.materialShared = true;
      subsystems.materialShards = true;
      subsystems.islandWorld = true;
      reasons.push(`material+island-world (cross-cutting combined preview): ${p}`);
      continue;
    }
    if (isVegetationOrPropsPath(p)) {
      subsystems.vegetation = true;
      subsystems.islandWorld = true;
      reasons.push(`vegetation+island-world (cross-cutting zone/prop): ${p}`);
      continue;
    }
    if (isEnvironmentHubPath(p)) {
      subsystems.islandWorld = true;
      subsystems.rendering = true;
      subsystems.vegetation = true;
      subsystems.materialShared = true;
      subsystems.materialShards = true;
      subsystems.geometry = true;
      subsystems.world = true;
      subsystems.save = true;
      subsystems.interface = true;
      reasons.push(`environment-hub (cross-cutting incl. material shards, world, save, interface): ${p}`);
      continue;
    }
    if (isRenderingPath(p)) {
      subsystems.rendering = true;
      subsystems.islandWorld = true;
      reasons.push(`rendering+island-world: ${p}`);
      continue;
    }
    if (isWorldGeometryPath(p)) {
      subsystems.geometry = true;
      subsystems.islandWorld = true;
      subsystems.world = true;
      if (p.startsWith('public/assets/world/legacy-v0.16/') || p === 'scripts/qa/geometry/cp28-legacy-rock-parity-qa.mjs') {
        subsystems.parity = true;
        reasons.push(`world-geometry+legacy-parity: ${p}`);
      } else {
        reasons.push(`world-geometry+island-world+world: ${p}`);
      }
      continue;
    }
    if (isUiPath(p)) {
      subsystems.interface = true;
      subsystems.world = true;
      subsystems.save = true;
      subsystems.techTree = true;
      reasons.push(`ui+world+save+tech-tree: ${p}`);
      continue;
    }
    if (isGameplaySaveOrWorldPath(p)) {
      subsystems.world = true;
      subsystems.save = true;
      subsystems.interface = true;
      subsystems.techTree = true;
      if (p.startsWith('src/save/') || p.startsWith('src/terrain/') || p.startsWith('src/physics/') || p === 'src/world/noise.ts') {
        subsystems.islandWorld = true;
        reasons.push(`gameplay/save/terrain/physics+island-world: ${p}`);
      } else {
        reasons.push(`gameplay/save/config: ${p}`);
      }
      continue;
    }
    if (isPublishWorkflowPath(p)) {
      subsystems.productionBridge = true;
      subsystems.website = true;
      subsystems.archive = true;
      reasons.push(`publish-workflow (website+archive+production-bridge): ${p}`);
      continue;
    }
    if (isOtherWorkflowPath(p)) {
      subsystems.productionBridge = true;
      subsystems.website = true;
      reasons.push(`workflow-other (production-bridge+website): ${p}`);
      continue;
    }
    if (isTargetedCiHelperPath(p)) {
      if (p === 'scripts/verify-release-metadata.mjs') {
        subsystems.website = true;
        reasons.push(`release-metadata-script (Quick CI + website): ${p}`);
      } else {
        subsystems.productionBridge = true;
        reasons.push(`ci-helper-or-types (Quick CI + production-bridge): ${p}`);
      }
      continue;
    }
    if (isCoreOrBuildPath(p)) {
      subsystems.productionBridge = true;
      subsystems.world = true;
      subsystems.save = true;
      subsystems.interface = true;
      subsystems.islandWorld = true;
      subsystems.rendering = true;
      subsystems.vegetation = true;
      subsystems.materialShared = true;
      subsystems.materialShards = true;
      subsystems.geometry = true;
      subsystems.techTree = true;
      if (p.startsWith('.github/workflows/') || p === 'package.json' || p === 'package-lock.json') {
        subsystems.website = true;
      }
      reasons.push(`core/build/ci (cross-cutting all active browser suites): ${p}`);
      continue;
    }
    if (isPureUnitTestPath(p)) {
      reasons.push(`unit-test-only (Quick CI): ${p}`);
      continue;
    }

    // Conservative fallback for any unknown/unmapped path.
    unknownPaths.push(p);
    subsystems.productionBridge = true;
    subsystems.world = true;
    subsystems.save = true;
    subsystems.interface = true;
    subsystems.islandWorld = true;
    subsystems.rendering = true;
    subsystems.vegetation = true;
    subsystems.materialShared = true;
    subsystems.materialShards = true;
    subsystems.techTree = true;
    subsystems.website = true;
    reasons.push(`conservative-fallback (unknown path): ${p}`);
  }

  // On PRs to main, always verify production QA-bridge exclusion as well.
  if (eventName === 'pull_request') {
    subsystems.productionBridge = true;
  }

  // On push to main, keep post-merge checks fast & non-destructive (Quick CI + prod bridge check).
  // Release tags / pre-release full-release dispatch execute the full matrix before merging.
  const isMainPush = eventName === 'push' && ref === 'refs/heads/main';
  if (isMainPush) {
    const mainSubs = emptySubsystems();
    mainSubs.productionBridge = true;
    return {
      tier: 'quick',
      docsOnly: false,
      runQuick: true,
      needsProdBuild: true,
      needsQaBuild: false,
      isReleaseValidation: false,
      subsystems: mainSubs,
      reasons: ['Push to main runs Quick CI and production QA-bridge exclusion check; Full Release QA runs before merge.'],
      unknownPaths,
      changedPaths: normalizedPaths,
    };
  }

  // Ordinary pushes to the active development branch keep the fast validation
  // path unless the repository-level TIDELAND_AUTO_DEEP_QA variable is enabled.
  // workflow_dispatch tiers and main/PR routing return above and remain unchanged.
  const isDevPush = eventName === 'push' && /^refs\/heads\/dev\//.test(ref);
  if (isDevPush && !autoDeepQa) {
    return {
      tier: 'quick',
      docsOnly: false,
      runQuick: true,
      needsProdBuild: true,
      needsQaBuild: false,
      isReleaseValidation: false,
      subsystems: emptySubsystems(),
      reasons: ['Automatic deep QA is disabled for dev pushes; Quick CI and the production build remain enabled. Set repository variable TIDELAND_AUTO_DEEP_QA=true to restore path-based automatic subsystem QA.'],
      unknownPaths,
      changedPaths: normalizedPaths,
    };
  }

  const anySubsystem = Object.values(subsystems).some(Boolean);
  return {
    tier: anySubsystem ? 'subsystem' : 'quick',
    docsOnly: false,
    runQuick: true,
    needsProdBuild: true,
    needsQaBuild: needsQaBuildFor(subsystems),
    isReleaseValidation: false,
    subsystems,
    reasons: [...new Set(reasons)],
    unknownPaths,
    changedPaths: normalizedPaths,
  };
}

export function needsQaBuildFor(subsystems) {
  return Boolean(
    subsystems.world ||
    subsystems.save ||
    subsystems.interface ||
    subsystems.islandWorld ||
    subsystems.rendering ||
    subsystems.vegetation ||
    subsystems.materialShared ||
    subsystems.materialShards ||
    subsystems.geometry ||
    subsystems.parity ||
    subsystems.techTree ||
    subsystems.archive
  );
}

export function planToOutputs(plan) {
  return {
    tier: plan.tier,
    game: String(plan.runQuick),
    docs_only: String(plan.docsOnly),
    is_release_validation: String(plan.isReleaseValidation),
    needs_prod_build: String(plan.needsProdBuild),
    needs_qa_build: String(plan.needsQaBuild),
    run_world: String(plan.subsystems.world),
    run_save: String(plan.subsystems.save),
    run_interface: String(plan.subsystems.interface),
    run_island_world: String(plan.subsystems.islandWorld),
    run_rendering: String(plan.subsystems.rendering),
    run_vegetation: String(plan.subsystems.vegetation),
    run_material_shared: String(plan.subsystems.materialShared),
    run_material_shards: String(plan.subsystems.materialShards),
    run_geometry: String(plan.subsystems.geometry),
    run_parity: String(plan.subsystems.parity),
    run_tech_tree: String(plan.subsystems.techTree),
    run_production_bridge: String(plan.subsystems.productionBridge),
    run_website: String(plan.subsystems.website),
    run_archive: String(plan.subsystems.archive),
    unknown_count: String(plan.unknownPaths.length),
  };
}

export function formatRoutingSummary(plan) {
  const active = Object.entries(plan.subsystems)
    .filter(([, enabled]) => enabled)
    .map(([name]) => name);
  const skipped = Object.entries(plan.subsystems)
    .filter(([, enabled]) => !enabled)
    .map(([name]) => name);
  const lines = [
    `## CI Routing Plan`,
    ``,
    `- **Tier:** \`${plan.tier}\``,
    `- **Docs only:** \`${plan.docsOnly}\``,
    `- **Full release validation:** \`${plan.isReleaseValidation}\``,
    `- **Needs production build:** \`${plan.needsProdBuild}\``,
    `- **Needs QA build:** \`${plan.needsQaBuild}\``,
    `- **Changed paths:** ${plan.changedPaths.length}`,
    `- **Selected subsystems (${active.length}):** ${active.length ? active.map(s => `\`${s}\``).join(', ') : 'none'}`,
    `- **Skipped subsystems (${skipped.length}):** ${skipped.length ? skipped.map(s => `\`${s}\``).join(', ') : 'none'}`,
  ];
  if (!plan.isReleaseValidation) {
    lines.push(``, `> Skipped jobs are **not** executed passes. Full Release QA (\`workflow_dispatch\` with \`tier=full-release\`) remains mandatory before any release.`);
  }
  if (plan.unknownPaths.length) {
    lines.push(``, `### Conservative fallback paths`, ...plan.unknownPaths.map(p => `- \`${p}\``));
  }
  if (plan.reasons.length) {
    lines.push(``, `### Reasons`, ...plan.reasons.slice(0, 40).map(r => `- ${r}`));
    if (plan.reasons.length > 40) lines.push(`- …and ${plan.reasons.length - 40} more`);
  }
  return lines.join('\n') + '\n';
}

function collectChangedPathsFromGit(env) {
  const eventName = env.EVENT_NAME || '';
  if (eventName === 'workflow_dispatch') return [];
  if (eventName === 'pull_request') {
    const base = env.PR_BASE_SHA;
    const head = env.PR_HEAD_SHA;
    execFileSync('git', ['diff', '--check', `${base}...${head}`], { stdio: 'inherit' });
    return execFileSync('git', ['diff', '--name-only', `${base}...${head}`], { encoding: 'utf8' })
      .split(/\r?\n/)
      .filter(Boolean);
  }
  const before = env.BEFORE_SHA || '';
  const current = env.CURRENT_SHA || 'HEAD';
  if (/^0+$/.test(before) || !before) {
    execFileSync('git', ['diff', '--check', '--root', current], { stdio: 'inherit' });
    return execFileSync('git', ['diff-tree', '--root', '--no-commit-id', '--name-only', '-r', current], { encoding: 'utf8' })
      .split(/\r?\n/)
      .filter(Boolean);
  }
  execFileSync('git', ['diff', '--check', before, current], { stdio: 'inherit' });
  return execFileSync('git', ['diff', '--name-only', before, current], { encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(Boolean);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const changedPaths = process.env.TIDELAND_CHANGED_PATHS
    ? process.env.TIDELAND_CHANGED_PATHS.split(/\r?\n/).filter(Boolean)
    : collectChangedPathsFromGit(process.env);
  const plan = classifyCiPlan({
    eventName: process.env.EVENT_NAME || 'push',
    changedPaths,
    requestedTier: process.env.REQUESTED_TIER || '',
    requestedSubsystems: process.env.REQUESTED_SUBSYSTEMS || '',
    ref: process.env.GITHUB_REF || '',
    autoDeepQa: /^(1|true|yes|on)$/i.test(process.env.AUTO_DEEP_QA || ''),
  });
  if (plan.docsOnly) {
    for (const path of changedPaths) {
      if (path.endsWith('.json') && fs.existsSync(path)) {
        JSON.parse(fs.readFileSync(path, 'utf8'));
      }
    }
  }
  const outputs = planToOutputs(plan);
  if (process.env.GITHUB_OUTPUT) {
    const lines = Object.entries(outputs).map(([k, v]) => `${k}=${v}`).join('\n') + '\n';
    fs.appendFileSync(process.env.GITHUB_OUTPUT, lines);
  }
  const summary = formatRoutingSummary(plan);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  }
  console.log(summary);
}
