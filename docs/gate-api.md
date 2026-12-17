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

- `create(audit,batch)` validates the P04 schema, rows and original flags, checks decisions against the reference and makes a fresh immutable state. Use a batch such as `LOT-08`. Audit pages are positive integers, with null allowed for missing initial pages.
- `receive(state,reply)` returns a new state. A receipt has exactly `batch,version,id,page,decision,reviewer,note`. All are nonempty strings. Page is a decimal string. Decision is `approve` or `reject`. Reviewer and note are limited to 64 and 300 code points. Invalid, duplicate or mismatched replies produce a history event without changing the active verdict. The latest accepted event per ID wins. Identical content cannot restore a superseded approval. A batch supports 1,000 events.
- `report(state)` returns `ready,issues,batch,version,processed,total,conclusion`. Counts cover required checks. Missing required rows remain blocking.
- `dossier(state)` preserves the latest verdict and event history. Download it before changing the source or restarting a batch. Exported JSON cannot restore an approval. A local actor can edit files, so the evidence has no tamper-proof or identity guarantee.

The UI accepts CSV and proposed draft JSON. Programmatic receipt ingestion is a library feature. No mailbox ingestion, remote signing or publishing is connected.
