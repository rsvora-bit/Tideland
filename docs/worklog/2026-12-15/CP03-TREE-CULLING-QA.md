# CP03 — Tree culling and lifecycle QA

- Exact QA build source SHA: `858d8c696f5f844e1e5e92978809973bc9bffe0a` (the subsequent `5019924` commit changed only worklog text).
- Command: `TIDELAND_QA_SCREENSHOTS=0 node scripts/qa-server.mjs --mode=vite --port=5173 --log=/tmp/tideland-cp03-tree-culling-preview.log -- node scripts/tree-culling-qa.mjs`.
- Result: PASS, seed `731942`, revision 6, 1,500 deterministic trees, no browser/WebGL errors.
- Renderer: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)`. Functional QA only; not Apple M5 GPU or performance evidence.
- 64/128/256 m spatial-index evaluations covered the complete tree set without duplicate candidates. At the runtime 128 m cell size, 397 cells index 1,500 trees; the final captured cull had 473 candidates, 303 visible trees and 0.30 ms reported cull CPU time.
- Authored per-instance tree LODs remained active. At the reported route, High displayed 320,324 visible triangles and Ultra 437,357. The test also validated model budgets and five climate-specific instanced rock variants.
- A harvested tree remained in its compact instance slot while falling, then was removed after settling. The final compacted instance count matched the visible count.
- Detailed local JSON: ignored `test-results/tree-culling/vegetation-qa.json`. No screenshot capture was requested for this run.
- No gameplay, world generation, saves, tree IDs or collision rules were changed by this QA.
