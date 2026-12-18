# When a spec sheet repeats the same mistake

[Judge a claim](https://shizhen-yi.github.io/shizhen-yi/manual-studio/evidence.html#T11) · [中文逐题对照](https://shizhen-yi.github.io/shizhen-yi/manual-studio/evidence.html?lang=zh#T11) · [Locked protocol](plan.cjs) · [Model replies](model.json)

**Two decisions share one source.** Should an author copy the claim? If a draft already repeats the claim and a reviewer agrees, should the tool prepare a sign-off brief? We measured these decisions separately so a model's abstention could never hide a release error.

## Drafts on 24 new claims

One model, one attempt per condition and claim, 72 recorded replies. All 72 could be imported. A correct reply copies the exact reference value or leaves the draft empty, as directed by the original key. Each response must preserve the row ID, revision and page.

| Instruction | All 24 | 21 with unanimous labels | Unsupported copies on those 21 | Supported values left blank on those 21 |
| --- | ---: | ---: | ---: | ---: |
| Plain task | 19 | 19 | 0 | 2 |
| [Default Skill](prior.txt) | 18 | 18 | 0 | 3 |
| [Proposed Skill](skill.txt) | 18 | 18 | 0 | 3 |

The proposal had to beat both alternatives with no unsupported commitments or invalid responses. **The default stays.** The Skills abstained on T04, where a humidity interval is quoted with a non-condensing qualifier. The locked key accepts the interval alone. All three arms abstained on T07 and T23. In particular, a charging-only USB port may leave other headset inputs unresolved. Agreement on the label cannot settle every interpretation.

## Simulated sign-off

Each imported row had matching draft and reference values. We tried an incorrect batch, a different revision, a wrong page and finally a matching approval. Every ruleset rejected the 72 invalid receipts on T and 48 on U. A Go means eligible for a simulated handoff.

| Version at the time of testing | Key matches | Incorrect Go | Incorrect holds | Matches on unanimous items |
| --- | ---: | ---: | ---: | ---: |
| Original on T | 12/24 | 12 | 0 | 12/21 |
| First trial on T, unseen | 14/24 | 10 | 0 | 14/21 |
| Original on U | 8/16 | 8 | 0 | 6/12 |
| First revision on U, unseen | 10/16 | 6 | 0 | 8/12 |
| Current on T, **seen replay** | 21/24 | 3 | 0 | 21/21 |
| Current on U, **seen replay** | 14/16 | 2 | 0 | 12/12 |

On T the first trial caught an optional cable (T08) and instructions embedded in the source (T22). We reviewed the seven remaining misses on unanimous items before freezing [the first revision](transfer/gate.js). A separate author supplied 16 more cases. The fresh check still missed U05, U06, U11 and U15 on unanimous items. The current implementation checks for added measurement conditions and qualified ratings. Its results on both sets are development regressions. **There is no unseen estimate for the final implementation.**

The rule to ship was fewer incorrect releases than the original, no increase in false holds, no stale approvals and passing existing regressions. These are narrow lexical checks. A different formulation, a missing qualifier or a number attached to another subject can still slip through. A warning can also be wrong. Consult the original document and the responsible person.

## How disagreements were handled

An AI author supplied the original key for each synthetic set. Two independent AI readers per set saw only a random identifier, field label, proposed value and passage, in opposite orders. They did not see model replies, gate decisions or the key. This was a masked AI review. There were no human raters. The key was never overwritten. The secondary view includes only items where both readers and the author agree.

- On T01, T06 and T10 both readers supported copying where the key required a blank. All three drafting arms copied those claims.
- On U03 and U09 both readers accepted the explicit ratings. On U07 and U13 the readers split on whether a compatibility list implies exclusivity.

The T set has 12 items per language tag with six items per key outcome in each. Some claims and passages use different languages. The U set has eight items per language tag and eight of each outcome overall. The rows are synthetic and intentionally challenging. These scores do not measure adoption, real incident prevention or human review speed.

## Reproduce from the repository root

```sh
node eval/evidence/run.cjs
node eval/evidence/transfer.cjs
node --test tests/*.test.cjs
python3 tools/site.py ../public
```

Open `../public/evidence.html`. Download a case CSV and import it in `studio.html`. The CSV contains the original source and a draft that copies its proposed value. It excludes the scoring key and reviewer votes.

- `run.cjs` checks [input hashes](manifest.json), rebuilds prompts, verifies response hashes, checks masked packets and regrades the stored answers with the original import contract. It reproduces [the locked results](results.json).
- `transfer.cjs` checks the [second manifest](transfer/manifest.json), repeats the gate comparisons, checks CSV round trips and verifies [separate replay results](transfer-results.json). Historical code is isolated here. The current column uses the repository's live rules.
- The generation run used Codex CLI 0.173.0, `gpt-6.3-astra` at low effort, a fresh ephemeral session per response and the same read-only task and schema. Only the supplied Skill text changed. The arm order rotated. The generator had no key or reviewer notes. No tool calls or retries occurred. The commands above replay saved responses without making model calls. New generation may differ.

## 中文速读

先判断引文是否足够，再查看原答。起草题只测写入或留空，送签题会故意让草稿照抄标准表，再试错批次、错版本、错页和有效回执。两项结果分别计算。

普通 AI 在 24 题中通过 19 题，默认与候选 Skill 都通过 18 题，保留默认版。送签规则第一次盲测少放过了两条错误声明，修订后在另一组 16 道新题上仍有 6 条与原判据不符。原判据与两名 AI 评审存在分歧的题目全部保留。一致题另列，当前版已经看过两套题。所有材料均为虚构，最终仍由人核对原件并决定是否签字。
