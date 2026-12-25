// @ts-nocheck — Node.js test file reads the workflow YAML directly.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const workflow = readFileSync('.github/workflows/tideland-ci.yml', 'utf8');
const downloadAction = readFileSync('.github/actions/download-verified-build/action.yml', 'utf8');
const buildWorkflow = readFileSync('.github/workflows/tideland-ci-build.yml', 'utf8');
const archiveWorkflow = readFileSync('.github/workflows/tideland-ci-archive-qa.yml', 'utf8');

function workflowJobs(source: string): Map<string, string> {
  const starts = [...source.matchAll(/^  ([a-z0-9_-]+):\s*$/gm)];
  return new Map(starts.map((match, index) => {
    const start = match.index!;
    const end = starts[index + 1]?.index ?? source.length;
    return [match[1], source.slice(start, end)];
  }));
}

describe('CI build artifact retry selection', () => {
  const jobs = workflowJobs(workflow);

  it('exports the attempt used by each immutable build producer', () => {
    for (const [implementationJob, stableJob, mode, stableName, implementationName] of [
      ['build-production-run', 'build-production', 'prod', 'Build production (no QA bridge)', 'Production immutable build implementation'],
      ['build-qa-run', 'build-qa', 'qa', 'Build QA bundle (VITE_TIDELAND_QA=1)', 'QA immutable build implementation'],
    ]) {
      const implementation = jobs.get(implementationJob);
      const stable = jobs.get(stableJob);
      expect(implementation, `${implementationJob} exists`).toBeDefined();
      expect(implementation).toContain('name: ' + implementationName);
      expect(implementation).toContain('uses: ./.github/workflows/tideland-ci-build.yml');
      expect(implementation).toContain(`mode: ${mode}`);
      expect(stable).toContain(`name: ${stableName}`);
      expect(stable).toContain(`needs: [changes, ${implementationJob}]`);
      expect(stable).toContain(`artifact_attempt: \${{ needs.${implementationJob}.outputs.artifact_attempt }}`);
      expect(buildWorkflow).toContain('artifact_attempt: ${{ steps.artifact-attempt.outputs.artifact_attempt }}');
      expect(buildWorkflow).toContain('id: artifact-attempt');
      expect(buildWorkflow).toContain('artifact_attempt=${GITHUB_RUN_ATTEMPT}');
      expect(buildWorkflow).toContain('name: tideland-build-${{ inputs.mode }}-${{ github.sha }}-${{ github.run_id }}-${{ github.run_attempt }}');
    }
  });

  it('exports the producer attempt through the reusable workflow without changing consumer outputs', () => {
    expect(buildWorkflow).toContain('value: ${{ jobs.build.outputs.artifact_attempt }}');
    expect(buildWorkflow).toContain("VITE_TIDELAND_QA: ${{ inputs.mode == 'qa' && '1' || '0' }}");
    expect(buildWorkflow).toContain('GITHUB_SHA: ${{ github.sha }}');
    expect(buildWorkflow).toContain('timeout-minutes: 15');
  });

  it('makes every artifact consumer select the producing job attempt', () => {
    const consumers = [...jobs.entries()].filter(([, job]) => job.includes('./.github/actions/download-verified-build'));
    expect(consumers).toHaveLength(15);
    expect(workflow).not.toContain('actions/download-artifact@v4');

    for (const [jobId, job] of consumers) {
      const isProduction = job.includes('mode: prod');
      const producer = isProduction ? 'build-production' : 'build-qa';
      const mode = isProduction ? 'prod' : 'qa';
      expect(job, `${jobId} depends on ${producer}`).toMatch(new RegExp(`needs:.*\\b${producer}\\b`));
      expect(job, `${jobId} uses ${producer}'s recorded attempt`).toContain(
        `needs['${producer}'].outputs['artifact_attempt']`,
      );
      expect(job, `${jobId} uses the current workflow run ID`).toContain('run_id: ${{ github.run_id }}');
      const selectedAttempt = job.match(/producer_attempt:\s*([^\r\n]+)/)?.[1];
      expect(selectedAttempt, `${jobId} passes a producer attempt`).toBeDefined();
      expect(selectedAttempt, `${jobId} does not guess the attempt from its own context`).not.toContain('github.run_attempt');
      expect(job, `${jobId} verifies the correct build mode`).toContain(`mode: ${mode}`);
      expect(job, `${jobId} binds the manifest to the workflow commit`).toContain('commit_sha: ${{ github.sha }}');
      expect(job, `${jobId} selects the matching manifest`).toContain(`manifest_file: dist-manifest-${mode}.json`);
    }
  });

  it('passes the immutable QA producer identity through the archive reusable workflow', () => {
    const caller = jobs.get('archive-build-qa-run');
    const stable = jobs.get('archive-build-qa');
    expect(caller).toContain('name: Historical Archive Compatibility QA implementation');
    expect(caller).toContain('uses: ./.github/workflows/tideland-ci-archive-qa.yml');
    expect(caller).toContain("producer_attempt: ${{ needs['build-qa'].outputs['artifact_attempt'] }}");
    expect(caller).toContain('commit_sha: ${{ github.sha }}');
    expect(caller).toContain('run_id: ${{ github.run_id }}');
    expect(stable).toContain('name: Historical Archive Compatibility QA');
    expect(stable).toContain('needs: [changes, archive-build-qa-run]');

    expect(archiveWorkflow).toContain('timeout-minutes: 180');
    expect(archiveWorkflow).toContain('timeout-minutes: 170');
    expect(archiveWorkflow).toContain('run_id: ${{ inputs.run_id }}');
    expect(archiveWorkflow).toContain('producer_attempt: ${{ inputs.producer_attempt }}');
    expect(archiveWorkflow).toContain('commit_sha: ${{ inputs.commit_sha }}');
    expect(archiveWorkflow).toContain('name: tideland-archive-browser-qa-${{ github.run_id }}-${{ github.run_attempt }}');
    expect(archiveWorkflow).toContain('name: tideland-archive-verification-${{ github.run_id }}-${{ github.run_attempt }}');
  });

  it('downloads the caller-selected artifact and verifies the caller-selected manifest contract', () => {
    expect(downloadAction).toContain('uses: actions/download-artifact@v4');
    expect(downloadAction).toContain('name: tideland-build-${{ inputs.mode }}-${{ inputs.commit_sha }}-${{ inputs.run_id }}-${{ inputs.producer_attempt }}');
    expect(downloadAction).toContain('path: ${{ inputs.target_path }}');
    expect(downloadAction).not.toContain('inputs.artifact_name');
    expect(downloadAction).toContain('node scripts/dist-manifest.mjs verify');
    expect(downloadAction).toContain('TIDELAND_BUILD_MODE: ${{ inputs.mode }}');
    expect(downloadAction).toContain('TIDELAND_BUILD_SHA: ${{ inputs.commit_sha }}');
    expect(downloadAction).toContain('TIDELAND_BUILD_MANIFEST: ${{ inputs.manifest_file }}');
    expect(downloadAction).toContain('--mode="$TIDELAND_BUILD_MODE"');
    expect(downloadAction).toContain('--commit="$TIDELAND_BUILD_SHA"');
  });
});
