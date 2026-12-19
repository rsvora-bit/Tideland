// @ts-nocheck — Node.js test file reads the workflow YAML and composite action directly.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const workflow = readFileSync('.github/workflows/tideland-ci.yml', 'utf8');
const websiteWorkflow = readFileSync('.github/workflows/tideland-ci-website-qa.yml', 'utf8');
const archiveWorkflow = readFileSync('.github/workflows/tideland-ci-archive-qa.yml', 'utf8');
const setupAction = readFileSync('.github/actions/setup-playwright-chromium/action.yml', 'utf8');

function workflowJobs(source: string): Map<string, string> {
  const starts = [...source.matchAll(/^  ([a-z0-9_-]+):\s*$/gm)];
  return new Map(starts.map((match, index) => {
    const start = match.index!;
    const end = starts[index + 1]?.index ?? source.length;
    return [match[1], source.slice(start, end)];
  }));
}

describe('shared Playwright Chromium setup', () => {
  it('is used by every job that previously repeated the Chromium cache and install steps', () => {
    const sources = [workflow, websiteWorkflow, archiveWorkflow];
    const callers = sources.flatMap((source) => [...workflowJobs(source).entries()])
      .filter(([, job]) => job.includes('./.github/actions/setup-playwright-chromium'));

    expect(callers).toHaveLength(17);
    for (const source of sources) {
      expect(source).not.toContain('actions/cache@v4');
      expect(source).not.toContain('steps.pw-cache.outputs.cache-hit');
      expect(source).not.toContain('playwright install-deps chromium');
      expect(source).not.toContain('playwright install --with-deps chromium');
    }

    for (const [jobId, job] of callers) {
      expect(job, `${jobId} has one setup action`).toContain('uses: ./.github/actions/setup-playwright-chromium');
      expect(job.match(/uses: \.\/\.github\/actions\/setup-playwright-chromium/g)).toHaveLength(1);
    }
  });

  it('preserves the cache key, install commands, and cache-hit branch behavior', () => {
    expect(setupAction).toContain('uses: actions/cache@v4');
    expect(setupAction).toContain('id: pw-cache');
    expect(setupAction).toContain('path: ~/.cache/ms-playwright');
    expect(setupAction).toContain("key: playwright-chromium-${{ runner.os }}-${{ hashFiles('package-lock.json') }}");
    expect(setupAction).toContain('PLAYWRIGHT_CACHE_HIT: ${{ steps.pw-cache.outputs.cache-hit }}');
    expect(setupAction).toContain('npx playwright install-deps chromium');
    expect(setupAction).toContain('npx playwright install --with-deps chromium');
    expect(setupAction).toContain('if [ "$PLAYWRIGHT_CACHE_HIT" = "true" ]; then');
  });
});
