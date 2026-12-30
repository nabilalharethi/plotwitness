# Evidence review

Check a short structured answer and its citation against an answer key. Open site/evidence.html, or select Evidence in the desktop app. The guide under How to use provides a downloadable template. The demonstration uses a local model. Opening the page does not run inference.

## Example

In English H02 the answer is 11:15. Both prompts produce that value with source S1, which actually gives the door opening time. S2 is the accepted source. A value-only score would miss this failure.

| Outcome | Direct | Verification |
| --- | ---: | ---: |
| Supported value and citation | 0 | 1 |
| Matching value with incorrect citation | 12 | 11 |
| Wrong value on an answerable question | 36 | 36 |
| Answer when the source gives no answer | 16 | 16 |
| Correct abstention | 0 | 0 |
| Missed answer | 0 | 0 |

Each column covers 64 related cases. Both prompts matched 12 of 48 available values. Both supplied an unsupported response to all 16 translations of the admission price question. The citation check changed which responses qualified as passes. One extra pass on this fixture is insufficient evidence of an improvement from prompting.

### Reading the review

**Matrix** shows the earlier and candidate outcomes from left to right. **List** spells out both outcomes alongside your decision. The selection, filter and decisions carry across views. Click a case or focus it and use the left and right arrow keys to step through the filtered cases.

The response table shows both answers and their source IDs. Below it, the two checks compare the candidate answer and citation independently. In H02, **Cited** shows S1 and **Expected** shows S2. A matching source ID alone does not establish that the answer is correct. If the key accepts several source IDs, the reviewer can see every alternative. Expand **Other source lines** for context.

### Scope

The 16 translations describe one fictional venue, three keyed facts and one missing fact. The names of the source lines and the order of the facts are fixed. The same small quantized model answers all prompts. The model may exploit position and response constraints. This is a pipeline demonstration. It cannot establish a hallucination rate for a language, a model family or open-ended writing. A missing accepted alias can be a keying error. The source documents and annotations require human review. Review decisions remain separate from automatic scores.

### Run locally

Install the Python project first. The first two commands use recorded outputs. The check with a zero limit is expected to return status 1.

```sh
python integrations/facts_demo.py
plotwitness-facts examples/facts/responses.json --out my-review.html
plotwitness-facts examples/facts/responses.json --max-unsupported 0 --out decision.json
```

The two-argument script below **replaces the measured fixture and audit**. Use only in a disposable copy with a running local Ollama server and the named model already installed. Regenerate the browser views with npm run build afterwards. The JavaScript example tests intentionally pin the recorded outcomes.

```sh
python integrations/facts_demo.py smollm2:135m 11434
```

Original run used Ollama 0.40.26, local model ID prefix 9077fe9d2ae1, CPU, seed 17, temperature 0, four threads and a 1,024-token context. The experiment made 128 independent requests. Both prompts used the same schema with alternatives UNKNOWN, an integer of up to four digits or a two-digit clock string and one citation from S1, S2, S3 or NONE. An earlier unbounded string schema produced a truncated response during setup. The reported run used constrained decoding for every row. Exact prompts, schema and input construction are in integrations/facts_demo.py. Local versions, model revisions and hardware may change outputs. Raw paired answers are in examples/facts/responses.json. See [Ollama structured outputs](https://docs.ollama.com/capabilities/structured-outputs).

## Your own answers

Provide a UTF-8 array of up to 5,000 pairs, at most 8 MB, with unique language and ID combinations. Each row represents one claim. Split multi-fact answers before review.

```json
[{"id":"P1","language":"English","question":"Which platform?",
  "sources":{"S1":"Board at platform 7.","S2":"Departure at 17:20."},
  "accepted":["7"],"evidence":["S1"],
  "before":{"answer":"7","cite":"S1"},"after":{"answer":"7","cite":"S2"}}]
```

Use one or more accepted value strings and one or more valid evidence IDs, or two empty arrays when a question is unanswerable. Each accepted citation must support all aliases. Use canonical NFC strings. UNKNOWN and NONE are reserved for abstention and absent citations. A wrong answer outranks a citation error in the count. An abstention to an answerable question is a missed answer. Only a supported value or correct abstention with NONE passes. The software checks labels against supplied evidence IDs. It does not interpret entailment.

In the UI, the left mark is the first run and the right mark is the second. Filters count the candidate unless comparing a change. Save a review JSON to resume in Evidence. The CLI accepts the original array. Its JSON output contains decisions about thresholds and case outcomes. It is not a session file. Avoid sensitive data in exports. Only the browser view keeps per-case human annotations.

The --max-losses threshold checks pass-to-fail transitions. --max-unsupported counts answers on unanswerable cases only. --max-citation-errors counts key matches with unsupported citation IDs, including incorrect abstention citations. A limit is inclusive. Exit codes are 0 within limits, 1 for an exceeded budget and 2 for an input failure.

For the simulated oversight study, see [the pilot protocol](../research/PROTOCOL.md).

## Local recovery

The current web and source builds use IndexedDB. They keep the selected case index, decisions and a fingerprint of the original dataset. The recovery store does not copy the question text, source text or model responses. No draft is uploaded. Opening the same dataset in the same browser offers **Resume review** or **Discard draft**. Keep the original file unchanged, including row order. The full **Export review** file includes your data, so keep it private.

Use **Delete draft** and confirm to remove a saved copy. This leaves the current decisions open. Making another decision creates a new draft. Exported files remain on your device until you delete them separately. Private browsing, cleared site data and storage restrictions can make recovery unavailable. Export before moving between browsers, addresses, files or devices. If two tabs edit the same saved draft, the later conflicting save stops and warns you to export.

The separate reviewer study has one local recovery slot per protocol. It starts with recovery off. If you opt in, it stores a random session ID, group, task IDs and modes, decisions, confidence, elapsed times and interruption flags. An unfinished task restarts and its timing is marked interrupted. Delete the study draft after you verify your export. See the [study protocol](../research/PROTOCOL.md).
