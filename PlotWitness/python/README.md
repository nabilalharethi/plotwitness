# PlotWitness for Python

Review the questions that stopped passing, even when total accuracy increased. Run two prediction functions on the same examples or compare saved runs. Python 3.10+ and its standard library are enough at runtime.

This is the 1.0.0 evaluation build by Nabil Al-Harethi. No package has been published to PyPI. Use the supplied wheel in a virtual environment, or run the second command from the PlotWitness source folder.

```sh
python -m pip install ./plotwitness-1.0.0-py3-none-any.whl
# Alternative from the repository root
python -m pip install ./python
```

## Check answers and citations

Run `plotwitness-facts examples/facts/responses.json --out review.html` from the repository. Open the output and compare the selected value with its approved citation. Use `--max-citation-errors`, `--max-unsupported` and `--max-losses` to set CI limits. The reference schema, model setup and limitations are in docs/EVIDENCE.md. The scorer uses an explicit answer key. It cannot verify free-form text on its own.

## Inspect three versions offline

```sh
plotwitness-lab demo --db demo.db --out demo.html
plotwitness-lab list --db demo.db --series "Support demo"
```

Open demo.html locally. Select Update and Patch as the two runs, then find T02 in English. A billing request is misrouted, fixed, then misrouted again. Compare Swedish and Arabic on the same row. This small example uses invented labels. Run history and its guide are in English. Each demo needs a fresh output name and an unused series.

## Build a history from CSV files

After running the support example below, use its two output CSV files to create a series in a local SQLite database. The default series is named `default`. Add `--series my-study` to each command to use a separate set of cases.

```sh
plotwitness-lab add before.csv --db work.db --name Before
plotwitness-lab add after.csv --db work.db --name After
plotwitness-lab list --db work.db
plotwitness-lab export --db work.db --out runs.json
plotwitness-lab export --db work.db --out runs.html --names Before After
plotwitness-lab check --db work.db --base Before --candidate After --max-losses 1
```

Open the HTML directly or load the JSON into Run history. The check writes a JSON decision to standard output. Its exit status is 0 for pass, 1 for a limit breach and 2 for invalid input. Use the same rule with additional versions. The series uses insertion order unless you supply an ordered list of names. Exports accept 2 to 32 runs with at most 20,000 aligned rows each and a 25 MB JSON limit.

```python
from plotwitness import History, Policy, Run

db = History("study.sqlite3")
db.record_many("Support", [Run.read("before.csv", "Before"),
                           Run.read("after.csv", "After")], source="CSV")
review = db.compare("Support", "Before", "After", policy=Policy(max_losses=1))
print(review.overall, review.failures)
db.export("Support", "study.html")
```

Use a new name for each run. Batch recording is transactional. The database checks a fingerprint of sorted case keys, blocks, expected labels and any available input text, including serialized choices for evaluated cases. CSV files with labels alone cannot detect edits to the underlying question. Keep the original data versioned separately. History stores the fingerprint, run metadata, case keys, blocks, expected labels and predictions. It omits raw prompts. Database files and reports still contain case-level data. Keep them private and use fresh output paths.

## Evaluate a local model

The source archive contains six invented cases in `python/examples/items.jsonl`. Each JSON line needs id, language, text, four choices and the one-based expected position. Task and block are optional. To include a passage, separate it from the question with a blank line. The adapter receives the prompt without the answer key.

For the optional CPU adapter, install the pinned packages from the source folder using Python 3.12. Point the command at your own local checkpoint. The example folder and Ollama model need to be provisioned separately.

```sh
python -m pip install -r integrations/requirements-belebele.txt
plotwitness-lab run python/examples/items.jsonl --hf ./mt0-small --db models.db --name HF
plotwitness-lab run python/examples/items.jsonl --ollama smollm2:135m --db models.db --name Ollama
plotwitness-lab export --db models.db --out models.html
```

- **Hugging Face** loads local safetensors weights and tokenizer.json with remote code disabled. It compares first-step logits for four single-token labels A to D. Check tokenization and decoder conventions for every new model. The adapter was exercised with mT0-small and mT0-base. Causal model support is experimental. See [Transformers auto classes](https://huggingface.co/docs/transformers/en/model_doc/auto).
- **Ollama** requires a running server on 127.0.0.1, port 11434 by default. Change it with `--port`. Use a locally installed model, disable cloud features in your server for private data and verify the server's logging policy. The client requests a [structured response](https://docs.ollama.com/capabilities/structured-outputs) at temperature zero through [generate](https://docs.ollama.com/api/generate). Tested with SmolLM2 135M.
- The two adapters score responses differently. Treat a side-by-side run as a comparison of complete configurations. Six cases are sufficient to exercise the pipeline and far too few to rank models.

## Catch a regression in a minute

In the source folder run the commands below in a fresh working directory or choose fresh output names. The support example writes four files in the current directory and replaces existing files with these names.

```sh
python python/examples/support.py
plotwitness-eval before.csv after.csv --max-slice-drop-pp 5 --json decision.json
```

Open `support.html`, select **Swedish** and inspect T01. Choose **Same ID across languages**. Two small naïve Bayes classifiers trained on invented routing messages get 17 and 19 out of 24 right. Swedish falls by 25 percentage points, so the second command deliberately exits 1. This tiny example demonstrates a release rule. It cannot establish performance in production.

## Supply your own model

The following example is self-contained. Replace each prediction function with a model call that returns your label. The SDK supplies a frozen input with `text`, `language`, `task` and `choices`. The ID, grouping key and expected answer stay outside the callback. Use a reusable list of cases for both runs.

```python
from plotwitness import Case, Policy, compare, evaluate

cases = [
    Case("1", "en", "Where is my order?", "delivery"),
    Case("1", "sv", "Var är mitt paket?", "delivery"),
    Case("2", "en", "I cannot sign in", "access"),
]

def current(item):
    return "delivery" if "paket" in item.text else "access"

def proposed(item):
    return "delivery" if "order" in item.text else "access"

a = evaluate(cases, current, "Current")
b = evaluate(cases, proposed, "Proposed")
report = compare(a, b, policy=Policy(max_losses=0))
report.write_json("decision.json")
report.write_html("local-review.html", include_text=True)
print(report.overall, report.failures)
raise SystemExit(0 if report.passed else 1)
```

An empty string means abstention and counts as wrong. Nulls, booleans and non-scalar model output are rejected. Normalize model-specific scores or structured predictions in your adapter. The library treats strings as case-sensitive labels after trimming and Unicode NFC normalization. It checks equality of the presented text and choices when both sides carry them. A caller-supplied callback determines whether data ever leaves the machine.

## Use the real 16-language benchmark

From the repository root, edit `python/examples/benchmark.py` to replace the demonstration word-overlap function. Return the original 1-based position, 1 to 4, for each item. The script pairs your model with E5-small on the same rows. The example uses the first 40 IDs per selected language as a quick check. For a full evaluation request all 900.

```sh
python python/examples/benchmark.py --out my-run --languages en sv ar es --limit 40
```

Use a new output directory. Review `summary.json` or `review.html`. Load `predictions.csv` into **Questions → Check predictions** in the bundled desktop app to inspect the official answer key and passage. The source archive includes the benchmark with attribution in NOTICE. The wheel contains the library, three CLIs and three HTML templates. Data and model weights are separate.

## Compare saved runs

```sh
plotwitness-eval examples/world/mini.csv examples/world/e5.csv --blocks examples/world/blocks.csv --json metrics.json --html cases.html
```

- Required UTF-8 CSV fields are `id,language,expected,prediction`. Optional fields are `task`, `block` and the complete group `score1,score2,score3,score4` for one-based multiple choice. For scores the chosen option must be a maximum. Supply 1 to 20,000 rows per run.
- Keys are unique within each language and task. Changing the key set, expected labels or block assignments fails comparison. The order of rows can change.
- Use `Run.write(path, desktop=True)` or omit the block column to exchange files with **Open pair** in the desktop app. The separate `--blocks` mapping uses the header `id,block`. A group ID may cover several related questions. If no blocks are supplied, rows sharing an ID form a block across all languages and tasks. Use distinct IDs or explicit blocks for independent examples. Keep labels and IDs private when exporting CSV.
- `--max-losses N` limits how many previously correct cases become incorrect. `--max-drop-pp X` limits overall accuracy loss. `--max-slice-drop-pp X` applies to each language and task combination meeting `--min-slice-size N`, default 1. A limit is inclusive. If no group qualifies for a requested group check the input is invalid. With no thresholds the command reports metrics only.
- Exit codes are 0 for a valid comparison within limits, 1 for a limit breach and 2 for invalid arguments or inputs. Results are written before a policy failure. Use unique output paths.
- The aggregate JSON retains group names, run labels and policy decisions. HTML includes IDs, expected values, both predictions and optional inputs. Treat case files as private. Reports run offline in a modern browser with JavaScript enabled. The report UI is English. The desktop interface offers 16 languages.

## Interpret the results

A gain changes an incorrect answer to a correct one. A loss does the reverse. The percentage-point change is 100 × (gains − losses) / matched cases. The exact two-sided test swaps model labels together for every row in the same source block. Its null assumes independent exchangeability within each block. Related translations must stay together.

The test statistic is the absolute sum of block-level net gains. An integer dynamic program counts all sign assignments at least as extreme as observed, including ties. Blocks with zero net gain drop out of the permutation count. If the observed net change is zero, p is 1. The overall test stands alone. Holm adjustment covers the full set of language and task combinations. The interface filters do not redefine that family. The gate uses the stated practical limits independently of statistical significance.

For the paired test design see the [SciPy paired permutation discussion](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.permutation_test.html). For multiplicity see [Holm adjustment in the R statistical manual](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/p.adjust.html).

## CI integration

See `.github/workflows/model-evaluation.yml` in the source archive. It installs this project from source and verifies the example, the benchmark and a deliberately blocked change. To guard your own model, generate both CSV files on the same versioned evaluation set in CI, then point the CLI at those files. Choose loss and group-drop budgets based on the cost of the errors. Never commit secrets, raw customer text or sensitive IDs. Keep case-level reports off shared runners when they contain sensitive data.

Run the included tests after installing the package with `python -m unittest discover -s python/tests -v`.
