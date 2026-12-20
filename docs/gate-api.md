# Local review API

Load `engine.js` before `gate.js` in a browser. The same module is available through CommonJS.

```js
const {create, report, receive, dossier} = require('./gate.js');
const {audits, replies, batch} = require('./eval/launch/fixtures.json');
let state = create(audits.v2_clean, batch);
console.log(report(state).conclusion); // No-Go
for (const reply of replies.v2_clean) state = receive(state, reply);
console.log(dossier(state).conclusion); // Go
```

- `create(audit,batch)` validates the draft audit schema, rows and original flags, checks decisions against the reference and makes a fresh immutable state. Use a batch such as `LOT-08`. Audit pages are positive integers, with null allowed for missing initial pages.
- `receive(state,reply)` returns a new state. A receipt has exactly `batch,version,id,page,decision,reviewer,note`. All are nonempty strings. Page is a decimal string. Decision is `approve` or `reject`. Reviewer and note are limited to 64 and 300 code points. Invalid, duplicate or mismatched replies produce a history event without changing the active verdict. The latest accepted event per ID wins. Identical content cannot restore a superseded approval. A batch supports 1,000 events.
- `report(state)` returns `ready,issues,batch,version,processed,total,conclusion`. Counts cover required checks. Missing required rows remain blocking.
- `dossier(state)` preserves the latest verdict and event history. Download it before changing the source or restarting a batch. Exported JSON cannot restore an approval. A local actor can edit files, so the evidence has no tamper-proof or identity guarantee.

The UI accepts CSV and proposed draft JSON. Programmatic receipt ingestion is a library feature. No mailbox ingestion, remote signing or publishing is connected.

## Source checks

- `require('./draft.js').review(rows)` accepts complete, validated sheet rows and returns `{id, codes}` entries. These hints never edit a draft or approve a claim.
- `contradiction(field)` takes a retained field with `value`, `label` and `source.quote`. A nonempty code prevents sign-off, even with a matching approval. Codes include `numeric`, `scope`, `condition`, `model`, `codec`, `packaging`, `instruction` and `unclear`. An empty result only means that no rule fired.
- When the browser downloads `decision.json`, it adds `evidence` to the dossier. Each entry has the retained claim's `id` and the rule's `reason`. The library's `dossier(state)` retains its earlier shape.

See [the rule comparison](../eval/evidence/README.md) for missed conditions, false releases and disputed labels.

## Checking the subject

A short packaging status needs a specific label. For example, use `Charging cable` in place of `Contents`. An ambiguous item can produce `unclear`. A rating attached to a different device can produce `scope`. See [two sets of paired checks](../eval/subjects/README.md). The checker recognizes only a limited vocabulary. Always include a part name when another part appears on the same page. Start a new batch whenever a passage changes, even if the page number stays the same.
