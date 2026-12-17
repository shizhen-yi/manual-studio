# P05 · Release decisions

Run `node eval/launch/run.cjs` from the project root. The runner verifies hashes for [fixtures](fixtures.json) and six CSVs, checks the expected event codes, replays real application logic and compares output to [results.json](results.json).

| Case family | Runs | Hold | Pass |
| --- | ---: | ---: | ---: |
| Two revisions, required omission, AAC conflict | 4 | 2 | 2 |
| Missing reply, correction, withdrawal, exact replay | 4 | 3 | 1 |
| Wrong batch, revision, page or ID | 4 | 4 | 0 |
| Paired Chinese and English adapter cases A, B, C | 6 | 2 | 4 |
| Total | 18 | 11 | 7 |

**Comparator.** All 18 drafts have reached the export step, after corrections when necessary. Treating export as approval would pass all 18. Eleven require a hold. The release check held those eleven and allowed the other seven. The comparator is a hypothetical shortcut. The earlier editor made no release decisions.

**Limits.** The set is synthetic, small, deliberately skewed and includes regressions derived from development failures. The AAC case initially passed despite a contradictory quote and a simulated reviewer agreeing. A bounded phrase check was added after observing that failure. This is regression coverage, with no estimate of accuracy on future documents. The labels are AI-authored and lack independent human validation.

## 中文复核说明

18 个场景都先取得可下载的送审稿。把“可下载”当成“可送签”是假设基线，会放过全部 11 个本应暂缓的场景。本版在同一组输入上拦住 11 个，另 7 个按预期可送签。用例由 AI 编写，包含修复后重新跑的 AAC 反例，不代表真实业务误放率。

A 组先把错误草稿修到与正确的标准值一致。B 组让草稿和标准表同时出错，并模拟复核人同意，要求仍能拦住。C 组两处均正确，用于检查误拦。中英文各跑一次。
