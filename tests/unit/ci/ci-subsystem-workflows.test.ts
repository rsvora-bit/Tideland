// @ts-nocheck — Node.js test reads workflow contracts directly.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const rootWorkflow = readFileSync('.github/workflows/tideland-ci.yml', 'utf8');
const websiteWorkflow = readFileSync('.github/workflows/tideland-ci-website-qa.yml', 'utf8');
const archiveWorkflow = readFileSync('.github/workflows/tideland-ci-archive-qa.yml', 'utf8');

function workflowJobs(source: string): Map<string, string> {
  const starts = [...source.matchAll(/^  ([a-z0-9_-]+):\s*$/gm)];
  return new Map(starts.map((match, index) => {
    const start = match.index!;
    const end = starts[index + 1]?.index ?? source.length;
    return [match[1], source.slice(start, end)];
  }));
}

describe('subsystem reusable workflow contracts', () => {
  const jobs = workflowJobs(rootWorkflow);

  it('keeps stable caller job IDs, names, conditions, concurrency and summary wiring', () => {
    for (const [runId, aggregateId, name, condition, reusablePath] of [
      ['project-release-qa-run', 'project-release-qa', 'Project Website QA', "needs.changes.outputs.run_website == 'true'", 'tideland-ci-website-qa.yml'],
      ['archive-build-qa-run', 'archive-build-qa', 'Historical Archive Compatibility QA', "needs.changes.outputs.run_archive == 'true'", 'tideland-ci-archive-qa.yml'],
    ]) {
      const runJob = jobs.get(runId);
      const aggregate = jobs.get(aggregateId);
      expect(runJob, `${runId} implementation remains`).toBeDefined();
      expect(runJob).toContain(`if: ${condition}`);
      expect(runJob).toContain(`uses: ./.github/workflows/${reusablePath}`);
      expect(aggregate, `${aggregateId} stable check remains`).toContain(`name: ${name}`);
      expect(aggregate).toContain(`needs: [changes, ${runId}]`);
      expect(aggregate).toContain('result');
      expect(rootWorkflow).toContain(`- ${aggregateId}`);
    }
    expect(jobs.size - 3).toBe(26);
    for (const [runId, aggregateId, name, mode] of [
      ['build-production-run', 'build-production', 'Build production (no QA bridge)', 'prod'],
      ['build-qa-run', 'build-qa', 'Build QA bundle (VITE_TIDELAND_QA=1)', 'qa'],
    ]) {
      expect(jobs.get(runId)).toContain('uses: ./.github/workflows/tideland-ci-build.yml');
      expect(jobs.get(runId)).toContain(`mode: ${mode}`);
      expect(jobs.get(aggregateId)).toContain(`name: ${name}`);
      expect(jobs.get(aggregateId)).toContain(`needs: [changes, ${runId}]`);
    }
    expect(rootWorkflow).toContain('group: tideland-ci-${{ github.event.pull_request.head.sha || github.sha }}-');
    expect(rootWorkflow).toContain('cancel-in-progress:');
    expect(rootWorkflow).toContain('EXP_WEBSITE:');
    expect(rootWorkflow).toContain('EXP_ARCHIVE:');
    expect(rootWorkflow).toContain('RES_WEBSITE:');
    expect(rootWorkflow).toContain('RES_ARCHIVE:');
    expect(rootWorkflow).toContain('AUTO_DEEP_QA: ${{ vars.TIDELAND_AUTO_DEEP_QA }}');
    expect(rootWorkflow).toContain('Set repository Actions variable TIDELAND_AUTO_DEEP_QA=true');
  });

  it('keeps website metadata, desktop/mobile browser QA and screenshot artifact behavior', () => {
    expect(websiteWorkflow).toContain('name: Project Website QA');
    expect(websiteWorkflow).toContain('timeout-minutes: 25');
    expect(websiteWorkflow).toContain('node scripts/verify-release-metadata.mjs');
    expect(websiteWorkflow).toContain('node scripts/qa/website/future-version-site-qa.mjs');
    expect(websiteWorkflow).toContain('node scripts/qa/website/project-site-release-qa.mjs');
    expect(websiteWorkflow).toContain('npm run test:website-performance');
    expect(websiteWorkflow).toContain('name: tideland-project-release-qa-${{ github.run_id }}-${{ github.run_attempt }}');
    expect(websiteWorkflow).toContain('path: test-results/project-site-release/');
    expect(websiteWorkflow).toContain('retention-days: 30');
  });

  it('keeps archive build, all-version verification, copied-save browser QA and ref immutability checks', () => {
    expect(archiveWorkflow).toContain('name: Historical Archive Compatibility QA');
    expect(archiveWorkflow).toContain('timeout-minutes: 180');
    expect(archiveWorkflow).toContain('timeout-minutes: 170');
    expect(archiveWorkflow).toContain('node scripts/build-version-archive.mjs site');
    expect(archiveWorkflow).toContain('node scripts/verify-version-archive.mjs site');
    expect(archiveWorkflow).toContain('node scripts/qa/archive/archive-browser-qa.mjs site');
    expect(archiveWorkflow).toContain('diff -u archive-tags-before.txt archive-tags-after.txt');
    expect(archiveWorkflow.match(/uses: actions\/upload-artifact@v4/g)).toHaveLength(2);
    expect(archiveWorkflow).toContain('if-no-files-found: error');
  });
});
