# Manual Studio

**The draft and spec sheet both say “Power adapter included.” Would you send the manual to print?**　[中文](README.zh-CN.md)

Check page 2 of the packing list for a fictional speaker. Either choice produces a local review record with your decision, the conflicting text and a next step.

**[Make the print decision →](https://shizhen-yi.github.io/shizhen-yi/manual-studio/)**

[![The draft and spec say the adapter is included. Page 2 of the packing list says it is sold separately.](docs/three-sources-en.svg)](https://shizhen-yi.github.io/shizhen-yi/manual-studio/)

[Download the offline checker](https://github.com/shizhen-yi/shizhen-yi/blob/main/docs/offline/manual-review.html) · [Hosted exercise source](https://github.com/shizhen-yi/shizhen-yi/tree/main/docs/manual-studio)

## Which part gets the 24 W rating?

[Try two editing decisions](https://shizhen-yi.github.io/shizhen-yi/manual-studio/subjects.html) before you open the answer key. A speaker and its adapter share a page. One line needs a correction. Keep the other. Bring the [four-row CSV](examples/subject-check.csv) into the [editor](https://shizhen-yi.github.io/shizhen-yi/manual-studio/studio.html#en) to see both mistakes and their corrected pairs. [Inspect the tests and a remaining miss](eval/subjects/README.md).

## Review 40 more claims

Start with [the 24 W claim](https://shizhen-yi.github.io/shizhen-yi/manual-studio/evidence.html#T11). Whose rating is it? Make a call, then open the original AI replies and two independent reviews. Try [the charging-time example](https://shizhen-yi.github.io/shizhen-yi/manual-studio/evidence.html#U05) to see a miss in a later test. Download any row as CSV and import it in [the editor](https://shizhen-yi.github.io/shizhen-yi/manual-studio/studio.html#en) to run the review yourself.

**[Try the four-step review](https://shizhen-yi.github.io/shizhen-yi/manual-studio/studio.html#en-case)** · [How a shared mistake got through](https://shizhen-yi.github.io/shizhen-yi/manual-studio/retro-en.html)

[![Interactive case. Compare the draft against page 2 of the speaker manual.](docs/cover.png)](https://shizhen-yi.github.io/shizhen-yi/manual-studio/)

Manual Studio is an offline review workspace for technical writers and product managers. It keeps the text an editor can circulate for review separate from the brief a product owner can sign. No account, API key or backend is required. The sample product and reviewer roles are fictional.

## Try to break the review

1. **[Check the matching draft](https://shizhen-yi.github.io/shizhen-yi/manual-studio/studio.html#en-case).** Read the passage, then choose **Review release**. Download the decision log while the sign-off brief is locked.
2. Choose **Load corrected sheet R2**, then **Use source**. Check the export and return to the release review.
3. Click **Try a stale reply**. The previous batch's approval goes into the log and the new draft stays on hold.
4. Review the source, enter a role and record what the passage says. Save the brief. Change the approval to a rejection and watch the brief lock again.

[36-second bilingual walkthrough](docs/walkthrough.mp4) · [Example hold](examples/hold.json) · [Example handoff](examples/accepted.json) · [Current standalone HTML](https://shizhen-yi.github.io/shizhen-yi/manual-studio/studio-en.html)

## What the AI can change

[Replay a saved draft](https://shizhen-yi.github.io/shizhen-yi/manual-studio/studio.html#en-trial). An AI session received [six fictional rows](examples/trial-en/source.json) and a [drafting skill](skills/manual-draft/SKILL.md). The [returned JSON](examples/trial-en/answer.json) proposed two claims and left four blank. Compare a 36-month warranty to a source that promises two years. An abstention keeps the row and citation visible.

To use your own documents, open [the editor](https://shizhen-yi.github.io/shizhen-yi/manual-studio/studio.html#en). Import a redacted [CSV](examples/trial-en/sheet.csv). You can review a draft directly or export the reference fields through **AI draft** and bring back a response from an approved model. The app never sends your sheet to a model. Approval fields are outside the response schema.

## When the spec itself is wrong

The editor highlights missing conditions, numerical differences and changes in meaning. A source conflict can still stop sign-off when an editor approves the draft. Download `decision.json` for the claim IDs and reason codes.

**Who can sign?** The local tool never signs a manual. In [a completed example](examples/accepted.json), `ready: true` and `conclusion: "Go"` unlock a review brief. The record still says `identityVerified: false`, `authorizationRequired: true` and `releaseAuthorized: false`. Send the full manual and the brief to someone with sign-off authority. Never trigger printing from `ready`.

On 24 new synthetic items, plain AI matched the locked key 19 times. The default and proposed Skills each matched 18. We kept the default. After the first revision, incorrect releases against the original key dropped from 8 to 6 on 16 fresh items. Four of the 16 labels drew disagreement. The current rules have since seen both sets. [Inspect the disagreements, original replies and separate replays](eval/evidence/README.md).

## What the tests cover

| Check | Result on fixed examples | Inspect |
| --- | --- | --- |
| Reference consistency | 18 flags across 20 rows | [Values, citations and missing evidence](eval/README.md) |
| Release decisions | 11 holds, 7 passed local checks | [18 synthetic scenarios](eval/launch/results.json) |
| Wording | 18 pairs covering negation, scope and ambiguous shipping language | [Phrase fixtures](eval/phrases.json) |

These are development regressions. They include cases that exposed bugs and were then used to fix them. They do not measure model accuracy, user adoption or production reliability. The checks cover a limited set of units, conditions, models, packaging claims, codecs and embedded instructions. Always read the source.

## Run locally

Open `index.html` and choose **English** on the welcome screen. Build the current standalone files with the last command below. The [archived release](https://github.com/shizhen-yi/manual-studio/releases/latest) also includes standalone English and Chinese HTML files and the draft skill.

```sh
node --test tests/*.test.cjs
node tools/build.cjs --check
node eval/run.cjs
node eval/launch/run.cjs
node eval/phrases.cjs
node eval/evidence/run.cjs
node eval/evidence/transfer.cjs
python3 tools/site.py ../public
```

[Browser tests and CSV format](docs/run.md) · [Review API](docs/gate-api.md) · [Design notes](docs/decisions.md) · [English retrospective](stories/retrospective.en.md)

**Privacy.** Work lives in the current tab. Save before closing. Review files can contain omitted text, reasons and original passages. Use fictional inputs in public issues. A local record cannot verify identity or replace an authorized signature. The app never publishes the manual.
