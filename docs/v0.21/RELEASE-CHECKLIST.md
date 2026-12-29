# v0.21.0 release checklist

Candidate only. Publication requires owner approval.

1. Complete Windows playtest and RTX 5060 benchmark using [the guide](WINDOWS-PLAYTEST.md). Record settings and results.
2. Resolve findings and repeat affected checks. Verify D3D11 grates, train outside the metro and the owner's old save.
3. Check [Tideland Launcher releases](https://github.com/rsvora-bit/Tideland-Launcher/releases) before updating links. Windows v0.5.2 is published; macOS v0.6.0 remains in development. Replace screenshots only after separately approved captures are ready.
4. Update the README top banner to v0.21.0 and complete release notes and date after approval.
5. Run full-release CI on the final candidate and record the run and result.
6. After owner approval merge into main, then tag v0.21.0.
7. Verify the GitHub Release contains dist.zip and dist.zip.sha256 and check the downloaded checksum.

Keep v0.20.0 as the published timeline entry until release. Do not mark skipped jobs as passed.
