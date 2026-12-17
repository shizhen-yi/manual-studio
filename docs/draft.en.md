# A single saved drafting trial

An independent AI session was instructed to read only the [skill](../skills/manual-draft/SKILL.md) and [fictional sources](../examples/trial-en/source.json) and return one JSON object. No target answers were provided. Its [response](../examples/trial-en/answer.json) contains proposed values for the two inputs and per-speaker dimensions. It abstained on four rows.

A separate [bilingual replay](draft.md) uses a comparable set of inputs. The reviewer identified a two-year versus 36-month warranty conflict, a missing passage, an instruction embedded inside a quote, and an unsupported extra codec. These observations were made after reading the output. The model supplied no explanations. This single trial provides an inspectable example, without an accuracy estimate.

Choose **Replay a model draft** or import [the blank sheet](../examples/trial-en/sheet.csv), then paste the response into **AI draft**. Blank proposals require omission or a verified resubmission. Retained claims still require review. The separate SPK-2025.02 JSON pair illustrates the schema with aligned references.
