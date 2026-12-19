// @ts-nocheck — Node.js test file reads the workflow YAML directly.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const workflow = readFileSync('.github/workflows/tideland-ci.yml', 'utf8');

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
    for (const [jobId, prefix] of [
      ['build-production', 'tideland-build-prod-'],
      ['build-qa', 'tideland-build-qa-'],
    ]) {
      const job = jobs.get(jobId);
      expect(job, `${jobId} exists`).toBeDefined();
      expect(job).toContain('artifact_attempt: ${{ steps.artifact-attempt.outputs.artifact_attempt }}');
      expect(job).toContain('id: artifact-attempt');
      expect(job).toContain('artifact_attempt=${GITHUB_RUN_ATTEMPT}');
      expect(job).toContain(`name: ${prefix}\${{ github.sha }}-\${{ github.run_id }}-\${{ github.run_attempt }}`);
    }
  });

  it('makes every artifact consumer select the producing job attempt', () => {
    const consumers = [...jobs.entries()].filter(([, job]) => job.includes('actions/download-artifact@v4'));
    expect(consumers.length).toBeGreaterThan(0);

    for (const [jobId, job] of consumers) {
      const artifactName = job.match(/name:\s*(tideland-build-(?:qa|prod)-[^\r\n]+)/)?.[1];
      expect(artifactName, `${jobId} has a build artifact name`).toBeDefined();

      const producer = artifactName!.includes('tideland-build-prod-') ? 'build-production' : 'build-qa';
      expect(job, `${jobId} depends on ${producer}`).toMatch(new RegExp(`needs:.*\\b${producer}\\b`));
      expect(artifactName, `${jobId} uses ${producer}'s recorded attempt`).toContain(
        `needs['${producer}'].outputs['artifact_attempt']`,
      );
      expect(artifactName, `${jobId} does not guess the attempt from its own context`).not.toContain('github.run_attempt');
    }
  });
});
