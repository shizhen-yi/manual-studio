# Which part does the number describe?

[Two editing decisions](https://shizhen-yi.github.io/shizhen-yi/manual-studio/subjects.html) · [Four-row CSV](../../examples/subject-check.csv) · [Verification code](replay.cjs)

An imported sheet can agree with its draft and still credit the wrong part. The old check read “Included” as an adapter claim even under a cable heading. For measurements, a number anywhere in the passage could count. The revision looks for named parts in individual clauses and checks the heading when the value stands alone. It can distinguish some spares, cable types and equipment names in English and Chinese.

## What changed on synthetic examples

Two AI authors independently supplied 24 rows each without reading the implementation. Each key belongs to its author. The task was to decide whether a matching draft and a matching simulated approval could unlock the local brief. Each scored row also gets a mismatched batch, a mismatched revision and a wrong page before that approval. None of those 138 stale attempts was accepted.

| Set | Previous build | First attempt on unseen rows | After reviewing both sets |
| --- | --- | --- | --- |
| [A](a.json) | 15/24, 9 incorrect passes | 19/24, 2 incorrect passes and 3 incorrect holds | 23/24, 1 incorrect pass |
| [B](b.json) | 13/22, 8 incorrect passes and 1 incorrect hold | 16/22, 5 incorrect passes and 1 incorrect hold | 22/22 |

The first attempt on B used changes informed by A. These are tests of local rules, with no live model requests. The last column is a development replay on seen examples. It does not measure real-world accuracy. We kept the original labels. B contained identical inputs with opposite keys for `spare1` and `spare2`. Both are excluded from every column. The unfiltered first scores were 15/24 and 14/24 for the baseline, then 19/24 and 17/24 for the respective unseen attempts. [First-attempt decisions](attempts.json) preserve the rule hashes and outcomes. Intermediate implementations are not distributed.

**Remaining miss.** On H22, “Audio codec” leaves the device unstated. The author intended the speaker, but aptX belongs to the transmitter. The revised rule still allows the unqualified row. Writing “Speaker codec” in the label catches it. Unknown nouns, shared verbs, nested clauses and missing conditions still require a human reader. No local brief grants release authority. If a source changes without a new page or revision, use a fresh batch. The reply schema cannot distinguish different documents that reuse every identifier.

From a checkout with history, replay the published endpoints with Node.js 22 or later.

```sh
node eval/subjects/replay.cjs
node --test tests/subjects.test.cjs
prior=$(mktemp -d)
git archive d0e7dce9fd3f5123be0515cc799e53db0addd742 gate.js engine.js | tar -x -C "$prior"
node eval/subjects/replay.cjs "$prior/gate.js"
```

For a manual check import the four-row CSV in the English editor. Export the audit, then open the release review. C1 and W1 should produce `packaging` and `scope` in the decision JSON. C2 and W2 correct one value each. Both still need individual review.
