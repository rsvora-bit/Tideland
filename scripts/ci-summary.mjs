/**
 * Render an honest CI status summary distinguishing success, failure,
 * cancelled, and skipped checks. Never treats skipped as passed.
 */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

export function evaluateCiSummary({ tier, isReleaseValidation, results, expected }) {
  const rows = [];
  const problems = [];
  for (const item of results) {
    const status = item.result || 'missing';
    const required = Boolean(expected[item.key]);
    let note = '';
    if (status === 'failure') {
      problems.push(`${item.label} failed`);
      note = 'FAILED';
    } else if (status === 'cancelled') {
      problems.push(`${item.label} was cancelled`);
      note = 'CANCELLED';
    } else if (required && status !== 'success') {
      problems.push(`${item.label} was required but reported "${status}"`);
      note = 'REQUIRED BUT NOT EXECUTED';
    } else if (!required && status === 'skipped') {
      note = 'Skipped by routing (NOT a pass)';
    } else if (status === 'success') {
      note = 'Executed and passed';
    }
    rows.push({ label: item.label, status, required, note });
  }
  return { ok: problems.length === 0, rows, problems, tier, isReleaseValidation };
}

export function formatCiSummaryMarkdown(summary) {
  const lines = [
    `## Tideland CI Summary`,
    ``,
    `- **Tier:** \`${summary.tier}\``,
    `- **Full Release Validation:** \`${summary.isReleaseValidation}\``,
    `- **Overall result:** ${summary.ok ? (summary.isReleaseValidation ? '**PASS (all Full Release QA gates)**' : '**PASS (selected checks only)**') : '**FAIL**'}`,
    ``,
    `| Job | Required by plan | Result | Interpretation |`,
    `| --- | :---: | --- | --- |`,
    ...summary.rows.map(r => `| ${r.label} | ${r.required ? 'yes' : 'no'} | \`${r.status}\` | ${r.note} |`),
    ``,
    `> Software-rendered cloud CI (SwiftShader) is a functional check only, **not** a hardware performance benchmark. Skipped jobs are never counted as passes.`,
  ];
  if (!summary.isReleaseValidation) {
    lines.push(``, `> This run does **not** satisfy Full Release QA. Run \`workflow_dispatch\` with \`tier=full-release\` on \`dev/v0.19.0-player-experience\` before any release.`);
  }
  if (summary.problems.length) {
    lines.push(``, `### Blocking issues`, ...summary.problems.map(p => `- ${p}`));
  }
  return lines.join('\n') + '\n';
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const env = process.env;
  const bool = v => v === 'true';
  const expected = {
    changes: env.EXP_CHANGES !== undefined ? bool(env.EXP_CHANGES) : true,
    validate: bool(env.EXP_VALIDATE),
    buildProd: bool(env.EXP_BUILD_PROD),
    buildQa: bool(env.EXP_BUILD_QA),
    productionBridge: bool(env.EXP_PROD_BRIDGE),
    browserWorld: bool(env.EXP_BROWSER_WORLD),
    browserSave: bool(env.EXP_BROWSER_SAVE),
    islandWorld: bool(env.EXP_ISLAND_WORLD),
    rendering: bool(env.EXP_RENDERING),
    cp06: bool(env.EXP_CP06),
    vegetation: bool(env.EXP_VEGETATION),
    treeCullingCp07: bool(env.EXP_TREE_CULLING_CP07),
    materialShared: bool(env.EXP_MATERIAL_SHARED),
    cp03Cp05: bool(env.EXP_CP03_CP05),
    materialShards: bool(env.EXP_MATERIAL_SHARDS),
    geometry: bool(env.EXP_GEOMETRY),
    parity: bool(env.EXP_PARITY),
    interface: bool(env.EXP_INTERFACE),
    techTree: bool(env.EXP_TECH_TREE),
    website: bool(env.EXP_WEBSITE),
    archive: bool(env.EXP_ARCHIVE),
  };
  const results = [
    { key: 'changes', label: 'Routing & Diff Check (`changes`)', result: env.RES_CHANGES },
    { key: 'validate', label: 'Quick CI (`validate`)', result: env.RES_VALIDATE },
    { key: 'buildProd', label: 'Build Production (`build-production`)', result: env.RES_BUILD_PROD },
    { key: 'buildQa', label: 'Build QA (`build-qa`)', result: env.RES_BUILD_QA },
    { key: 'productionBridge', label: 'Production QA-bridge check (`production-bridge-check`)', result: env.RES_PROD_BRIDGE },
    { key: 'browserWorld', label: 'World QA (`browser-world-qa`)', result: env.RES_BROWSER_WORLD },
    { key: 'browserSave', label: 'Save Lifecycle QA (`browser-save-qa`)', result: env.RES_BROWSER_SAVE },
    { key: 'islandWorld', label: 'Development Island World (`island-world`)', result: env.RES_ISLAND_WORLD },
    { key: 'rendering', label: 'Development Island Rendering (`rendering`)', result: env.RES_RENDERING },
    { key: 'cp06', label: 'CP06 Living World QA (`cp06-living-world-qa`)', result: env.RES_CP06 },
    { key: 'vegetation', label: 'Development Island Vegetation (`vegetation`)', result: env.RES_VEGETATION },
    { key: 'treeCullingCp07', label: 'Tree Culling RB-1 & CP07 Diversity (`tree-culling-cp07-qa`)', result: env.RES_TREE_CULLING_CP07 },
    { key: 'materialShared', label: 'Material Shared (`material-shared`)', result: env.RES_MATERIAL_SHARED },
    { key: 'cp03Cp05', label: 'CP03 Impostor & CP05 KTX2 Integration (`cp03-cp05-integration-qa`)', result: env.RES_CP03_CP05 },
    { key: 'materialShards', label: 'Material Shards 1–6 (`material-shards`)', result: env.RES_MATERIAL_SHARDS },
    { key: 'geometry', label: 'Geometry & Rock Collision (`geometry-collision-qa`)', result: env.RES_GEOMETRY },
    { key: 'parity', label: 'Legacy v0.16 Rock Parity (`legacy-parity-qa`)', result: env.RES_PARITY },
    { key: 'interface', label: 'Interface 2.0 QA (`interface-browser-qa`)', result: env.RES_INTERFACE },
    { key: 'techTree', label: 'Tech Tree QA (`tech-tree-qa`)', result: env.RES_TECH_TREE },
    { key: 'website', label: 'Project Website QA (`project-release-qa`)', result: env.RES_WEBSITE },
    { key: 'archive', label: 'Historical Archive QA (`archive-build-qa`)', result: env.RES_ARCHIVE },
  ];
  const summary = evaluateCiSummary({
    tier: env.CI_TIER || 'unknown',
    isReleaseValidation: bool(env.IS_RELEASE_VALIDATION),
    results,
    expected,
  });
  const md = formatCiSummaryMarkdown(summary);
  if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, md);
  console.log(md);
  if (!summary.ok) process.exitCode = 1;
}
