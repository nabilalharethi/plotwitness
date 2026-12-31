# PlotWitness

**See which answers changed, which sources support them and which errors the average hides.**

PlotWitness is an offline evaluation workspace for developers and researchers. Compare multilingual predictions, inspect model citations and reproduce changes in interactive Vega-Lite and Altair charts. The first example runs in a browser with no account, server or model download.

[Answer Atlas and local research console](research/ATLAS.md) · [User guide](docs/START.md) · [Evidence and limitations](docs/EVIDENCE.md) · [Python SDK](python/README.md) · [Desktop](desktop/README.md) · [Research](research/PlotWitness-Answer-Order-Study.pdf) · [Pilot protocol](research/PROTOCOL.md)

## Try it in a minute

Download the source ZIP, extract it, then open `site/evidence.html` in a recent browser. Select **English · H02**. The model says 11:15 and cites the sentence about opening the doors. The **Cited** row shows S1. The **Expected** row shows S2, the sentence that gives the start time. Select **Follow up** to flag the case and switch to **List** to see the decision next to both outcomes. Wait for the draft to save, then reopen Evidence and select **Resume review**. See [local recovery](docs/EVIDENCE.md#local-recovery).

![The source inspector separates the model’s cited line from the accepted line for an English question](docs/evidence.png)

For your own data, select **How to use → Save sample JSON**. The tool checks short structured responses against approved values and source IDs. Human reviewers define the evidence. The example uses 128 recorded local responses to 64 related cases in 16 languages.

After running `npm ci` and `npm run build` in this directory, open `site/index.html` for the full desktop workspace or `site/guide.html` for the offline user manual. A separate [oversight task](research/PROTOCOL.md) compares highlighted citations with plain text using simulated recommendations. No human performance result is claimed.

## Investigate a result

[Research analyst](https://www.nabil.se/research/plotwitness/studio.html#research) combines two or three calculations in an editable plan. Select any finding to audit the plotted rows. The [research note guide](research/STUDIO.md#research-analyst) explains how to compare assumptions and what the exported HTML includes.

## Ask about a figure

[Ask the data](https://nabilalharethi.github.io/plotwitness/studio.html#ask) opens a worked example. Ask “Which row is most unusual?” and then “Without Layout 1?” to rerun the model and compare the results. Open a CSV in Studio to ask about your own rows. [Question examples and methods](research/STUDIO.md#ask-the-data)

For free-form questions, [open the hosted DeepSeek planner](https://www.nabil.se/research/plotwitness/studio.html#ask). Inspect the labels before sharing and the proposed rows and measures before calculating. [Hosted and offline setup](research/STUDIO.md#ask-the-data).

## Other comparisons

[Open the workspace](https://nabilalharethi.github.io/plotwitness/) · [Desktop builds](desktop/README.md) · [16 languages and answer order](docs/WORLD.md) · [Reading study](docs/QA.md) · [Altair tutorial](site/how-to-test-altair-charts.html) · [Chart benchmark](reports/benchmark.json)

![Inspect a Spanish question alongside the cross-language comparison in PlotWitness](docs/desktop.png)

## Run history

[Compare four models](site/runs.html) · [Same score, different answers](research/same-score.html) · [Research draft](research/PlotWitness-Answer-Order-Study.pdf) · [Python guide](python/README.md) · [Release checks](docs/RELEASE.md)

**Two runs scored 277 out of 1,024. Only 19 cases were correct in both.** Open the same-score example in a browser. Inspect Layout 1 against Layout 4. Each layout offered the same answers in a different order. The model lost 258 correct answers and gained 258 others. Switch to changed labels to see the cases where it changed from one incorrect answer to another as well. This comparison was selected after inspecting the scores. The [study](research/PlotWitness-Answer-Order-Study.pdf) reports the full four-layout analysis and its limitations.

Select **Run history** in the desktop workspace for a different question. Which of four models got a particular translation right? The bundled snapshot aligns 64 questions in 16 languages. The two retrieval baselines and the two mT0 readers use different scoring methods. Their order in this demonstration is for inspection and does not imply a release sequence. Compare any two columns and trace one question across languages.

![Select runs and inspect individual cases across model versions](docs/run-history.png)

To keep your own history, install the Python package and run the following commands in an empty directory.

```sh
plotwitness-lab demo --db demo.db --out demo.html
plotwitness-lab list --db demo.db --series "Support demo"
```

Open demo.html locally and inspect English case T02. Next, try two CSVs, a Python function, a local Hugging Face checkpoint or a local Ollama model. The [SDK guide](python/README.md) covers setup, input formats, SQLite records, export and automated regression limits. Only model execution needs optional dependencies or a local model service. The new history view and guide use English.

## Paired evaluations

[Python SDK and model adapters](python/README.md) · [Interactive paired report](reports/paired.html) · [Example regression](reports/support.html) · [CI workflow](../.github/workflows/static.yml) · [Study protocol](docs/WORLD.md)

Which answers became wrong after a model update? The Python package evaluates a callable or compares two prediction files, checks user-defined regression limits and writes an offline review. No runtime dependencies. The wheel is a private build. There is no public package release.

From the extracted PlotWitness source folder run the following in a fresh virtual environment.

```sh
python -m pip install ./python
plotwitness-eval examples/world/mini.csv examples/world/e5.csv --blocks examples/world/blocks.csv --max-losses 1791 --json comparison.json --html review.html
```

Open the bundled [paired report](reports/paired.html) in a browser to read individual questions, see the two predictions and compare translations of the same item. The 473 additional correct answers combine 2,264 gains with 1,791 losses. The report swaps labels by source passage. It uses Holm adjustment across 16 languages.

Try the [synthetic support example](reports/support.html) for a decision that changes when you inspect one language. The proposed classifier gets two more cases right overall but loses 25 percentage points in Swedish. The example policy allows a five-point drop and blocks the change. Use the [developer guide](python/README.md) to reproduce it.

The **Answer order** study now has a second set of 32 questions from different passages. Across both samples, mT0-base changed its selected answer text at least once on 794 of 1,024 cases. See [the methods and limitations](docs/WORLD.md).

## Start offline

Download the [latest offline workspace](https://nabilalharethi.github.io/plotwitness/PlotWitness-Offline.zip), extract the ZIP and open **index.html** in a recent browser. The app includes eight examples and the comparison engine. There is no account, server or model download. From a source checkout, run `npm ci` and then `npm run build` inside `PlotWitness/`. This generates `site/index.html` locally. The v1.0.0 native downloads are historical builds. See [desktop instructions and packaging](desktop/README.md).

## Check 16 languages

The default **Belebele · 16 languages** study compares MiniLM and E5-small on 14,400 records. Each row represents one of 900 questions, with a cell for each translation. The language menu in the results sheet selects the question text. The menu in the title bar changes the interface.

1. Select **ES** in the grid header. Expand **All 16** to compare every language. Select a language name in the table for its audit.
2. Select **Spanish · Pass → fail** in the left filter. There are 87 of these cases. Use the arrow keys to inspect a cell or choose an ID in the list. Choose **All** before searching outside the current filter.
3. Select **Repeated options**. On B402, options 2 and 4 have identical text. The published key selects 2. B780 also has repeated options. The score follows the released position key. The [research notes](docs/WORLD.md) include a sensitivity check.
4. Choose **Answer order** for the separate experiment with mT0-small and mT0-base. Switch between four layouts to follow the same answer text as it moves. The Pilot and Replication menus each cover 32 different questions. Select All to pool 64 questions and 1,024 language-specific cases.

![Compare answer choices across four layouts in the Answer order tab](docs/answer-order.png)

## Grade your own predictions

In **Questions**, choose a language, expand **Check predictions**, then download the template. Enter original option letters A–D or positions 1–4. You can combine languages in one UTF-8 CSV or use the [complete blank template](examples/world/template.csv). The following example illustrates the format with made-up picks.

```csv
id,language,prediction
B001,es,A
B051,ja,1
B008,zh,C
```

Upload it with **Check predictions**. The app matches each translated ID to the official key, grades your answers and compares the same filled rows with E5-small. Blank rows are skipped and the audit shows how many predictions were scored. A skipped row cannot cause a loss. Unknown IDs, duplicates, unknown languages and invalid choices stop the check. Only the original answer order is accepted. Codes and English names appear in [the study](docs/WORLD.md). One-file submissions support up to 14,400 rows and 1 MB. A saved report omits the CSV, IDs and individual choices.

```sh
node bin/plotwitness.js grade examples/order/submission.csv --out plotwitness-out-grade
node bin/plotwitness.js demo world --out plotwitness-out-world
```

The example submission is a format check. Use your own predictions to measure a model. Add `--fail-on-loss` to grade or pair to make a previously correct answer turning wrong return exit code 1.

## Try the three-language reading study

Open **Belebele · mT0** and select **B029**. With mT0-base the English and Swedish answers became incorrect while the Arabic answer became correct. Select a language cell to inspect the passage, question, four answers, scores and answer key. Choose **All** before searching for an arbitrary ID. Expand **Answer positions** to see how often each model chooses each letter across all 900 questions.

On 2,700 paired trials, mT0-base gained 665 answers and lost 406 compared with mT0-small. The default filter finds **53** questions with opposing changes across languages. **25** gained English and lost Swedish or Arabic. Both models used an English prompt with the original content and order. The training mixture and benchmark both use FLORES-200, so some passages may have been seen before. See the [experiment, limitations and reproduction steps](docs/QA.md) and [summary report](reports/qa/report.html).

Switch to **Belebele · MiniLM / E5** in the toolbar to see the same question with the two similarity-based baselines. This second study has 78 questions with opposing changes, including B001. The 95% intervals for all accuracy changes include zero. See [encoder methods](docs/BELEBELE.md) and the [encoder report](reports/belebele/report.html).

## Compare two CSV files

1. Open **Open pair…**. Under **Two CSV runs**, choose the baseline file with **A…** and the second file with **B…**. Download either the [mT0-small](examples/qa/mt0-small.csv) and [mT0-base](examples/qa/mt0-base.csv) pair or the [MiniLM](examples/belebele/mini.csv) and [E5-small](examples/belebele/e5.csv) examples.
2. Select **Match IDs**, then **Compare**. The audit works offline. A different file order is fine. For your own CSVs, use the same header in both files as shown below. A blank prediction counts as an incorrect answer.
3. Filter by language or by lost passes. **Save report** keeps the group totals and chart data. Trial IDs, predictions and expected labels stay out of the report. The passage inspector and bootstrap intervals are specific to the built-in studies.

```csv
id,language,expected,prediction
1,English,Yes,Yes
1,Swedish,Ja,Nej
1,Arabic,نعم,نعم
```

Files are matched by language, optional task and ID after trimming and Unicode NFC normalization. Matching is case-sensitive. Duplicate keys, missing partners and changed answer keys stop the comparison. The optional columns `score1` through `score4` must be supplied together. With scores, use option numbers 1–4 and make the prediction a highest-scoring choice. Each of the two files may contain up to 20,000 pairs and 2 MB. The generated pair table has a 6 MB limit. Large runs use totals for each view, weighted by trial count. The audit still checks individual outcomes. See [CSV limits](#check-your-own-scores).

After installing Node dependencies, run the same comparison in a terminal.

```sh
node bin/plotwitness.js pair examples/belebele/mini.csv examples/belebele/e5.csv --fail-on-loss --out plotwitness-out-study
```

The example exits with 1 because it loses previously correct answers. Use `npm run demo -- belebele` for the recorded study with uncertainty intervals. It exits with 0 on the expected demonstration. The standalone app includes the results. Only [optional inference](docs/BELEBELE.md#rerun-inference) requires downloading the models.

## Check interactive charts

![Reference and candidate agree overall. For Swedish support tasks Reed changes from 90% to 60% while Cedar stays at 80%.](docs/example.svg)

## Which answers changed when the pass rate stayed the same?

Open **Answer changes** in the Explorer. Both runs pass 96 of 128 trials (75%). The bars agree in all 66 views. Eight passes became failures, and eight failures became passes. This example uses invented classification results in 32 languages.

1. In **Language audit**, search for `Arabic`. The two runs both scored 3 out of 4. Look at the expected label and the two predictions on each changed trial.
2. Select **Open chart** to see those rates side by side. An amber triangle marks a view where losses and gains cancel out.
3. Return to **Language audit**, clear the search and select **Offsetting changes** to find the other affected groups. Use **Pass → fail** to review losses even in groups whose overall rate went up.

### Grade your own saved predictions

Select **Open pair…** then **Save answers CSV** to get [the full template](examples/answers/labels.csv). Each row must pair predictions for the **same item** with one expected label. A two-row file can reproduce the problem.

```csv
id,language,task,model,expected,before,after
a1,العربية,Classification,Cedar,نعم,نعم,لا
a2,العربية,Classification,Cedar,لا,نعم,لا
```

Save as UTF-8. Choose **CSV…**, select your file and click **Compare**. The language column accepts your own names and scripts. The example list places no restriction on the language you check.

- PlotWitness trims outer whitespace and applies Unicode NFC before comparing labels. Case, punctuation, accents and internal spaces matter. A blank prediction fails. Every expected label must be present. Grading happens locally. For translation quality or other open-ended answers, supply your own binary grades using [the scores format](#check-your-own-scores).
- Supply one or two models and at least one trial for every combination of language, task and model. The same size and naming limits apply to both formats. If included, `id` must be nonempty and unique within that combination. Without IDs, the tool numbers nonblank CSV records starting at 2 after the header.
- The audit lists only trials that changed between correct and incorrect. A wrong answer replaced by a different wrong answer stays a failure. Changing the generated JSON disconnects the audit from the edited charts. Import the original CSV again to restore it.
- A saved [report](reports/answers/report.html) includes group counts and chart data. PlotWitness omits the imported trial IDs, expected labels and predictions from its exports. Language, task and model names remain visible. Review the report before sharing.

## Using the desktop

Choose **Open pair…** and drop one trusted Vega-Lite JSON file into each pane, or browse for the two files. The reference goes in A and the candidate goes in B. Select **Compare**. Both files stay on your device. Review your inputs before sharing a report, which can include data from the charts.

- Choose **Interface language** beside the globe. This is separate from the model example’s **Language** filter. Switching the interface keeps your selected view. The app remembers the interface choice in local browser storage when available.
- The 16 languages are English, Swedish, Arabic, Spanish, French, German, Portuguese, Simplified Chinese, Hindi, Bengali, Russian, Japanese, Korean, Indonesian, Turkish and Italian. Arabic uses right-to-left controls. JSON and data values retain their original text. The command line, tutorial and some technical error details are in English.
- Select a cell in **Filter combinations** and use the arrow keys to move. Resize the Explorer by dragging its divider. Open **Values** for the compared mark descriptions or **JSON** for the original specifications.
- **Save report** creates a standalone HTML replay with the current language and view. A recipient can change languages, inspect the recorded views and print the comparison. Reopen the main app to compare a new pair.

| Shortcut | Action |
| --- | --- |
| Ctrl+O / Ctrl+S | Open a pair / save a report |
| Ctrl+Enter | Compare in the file dialog |
| F3 / Shift+F3 | Next / previous difference |
| F4 | First difference |
| F6 | Show or hide Explorer |
| F1 / Esc | Show help / dismiss the current menu or dialog |

Some keyboards require Fn for function keys. All comparison actions are also available on screen.

## Check results by language

Open **Model rankings**. Use **Language (32)** next to **Task**. The globe controls the menus separately. Start with Arabic and all tasks, then choose Support. Reed scores 100% in the final column and 50% in the draft column. Cedar stays at 80%. Try Portuguese for an example where the two versions agree across both tasks.

The demo contains 1,280 invented scores and two fictional models. Its 99 views cover the overall result, 32 language totals, two task totals and all 64 language–task intersections. The two versions agree on every total. They disagree on 48 intersections. This example tests a dashboard regression. It says nothing about the actual quality of any model or language.

The demo includes Swedish, English, Arabic, Spanish, Chinese, Hindi, French, German, Portuguese, Japanese, Bengali, Russian, Korean, Italian, Indonesian, Turkish, Danish, Norwegian, Finnish, Dutch, Polish, Ukrainian, Urdu, Persian, Vietnamese, Thai, Filipino, Swahili, Tamil, Hebrew, Malay and Punjabi.

Hosted demo links use stable filters such as `#evals/ar/support` or `#evals/sv/search`. Numeric links from version 0.3 remain supported. Links only represent the bundled examples.

### Check your own scores

Choose **Open pair…** and **Save sample CSV** for a template, or open [the supplied CSV](examples/evals/scores.csv). You can use any language or task names, including names in their original scripts.

1. Save a comma-separated UTF-8 CSV with the header `language,task,model,final,draft`. You may also include an `id` column. Each row is one already graded trial. Both score columns must contain 0 for fail or 1 for pass. Use the same grading criteria across the two columns.
2. Provide exactly two model names and at least one observation for both models in each language–task combination. Names are case-sensitive. Leading and trailing whitespace is trimmed. Reserve `All` for aggregate filters. Duplicate observations count separately. Each bar is a mean over the matching trials, so larger groups carry more weight.
3. Choose **CSV…** on the toolbar and select the file. PlotWitness builds two editable Vega-Lite charts locally. The reference reads `final` and the candidate reads `draft`. Click **Compare** to inspect all combinations. The importer accepts up to 5,000 rows, 1 MB per CSV or generated chart, and 128 views including totals. The number of views is (languages + 1) × (tasks + 1). Split larger imports into smaller files. Each file has its own totals.
4. Save a report to share the selected results. Check its contents before sharing. The **Language audit** compares the two scores on each row. Here A is final and B is draft, so a loss means the draft failed a trial the final version passed.

## Try a fix before changing any code

Start with **Model rankings**. Click **Opening view**, then **First difference**. Choose **Try this change** to apply the tested edit to a copy and press **Compare**. You should now see all 99 views agree. Try **Reversed axis** or **Hidden rounding** and inspect the exact compared values. The app uses strict comparisons by default.

The browser checks up to 128 states. Standalone Vega-Lite JSON and already graded score CSVs have limits of 1 MB per file and 5,000 rows. The larger two-run CSV limits are described above. It stops long comparisons after 30 seconds. Only the built-in examples support sharing a hosted view link. Custom results can be saved as standalone reports. Use the CLI for row reduction, larger fixtures or automated tests.

## Reproduce the smaller failure

Open [the model evaluation report](reports/evals/report.html) in a browser after downloading this project. No installation or internet connection is needed for any saved report. Hosted source viewers may display the HTML as text.

1. Choose **Opening view**. Cedar leads 80% to 75% in both charts.
2. Set the **Language** filter to **Swedish**. The charts still agree.
3. Set **Task** to **Support**. Reed now wins in the reference and loses in the candidate.
4. Inspect the checked edit and open the **Replay data** tab. The first failing view can be reproduced with 29 of 1,280 rows.

In Model rankings, the models and scores are synthetic. The regression uses draft scores where the reference uses final scores. A second [Palmer Penguins report](reports/penguins/report.html) uses 344 public observations with an intentionally changed filter. These are demonstrations, with no claims about real model performance or defects in the dataset.

## Run locally

Use Node.js 22.12 or later. Node 24 was used for the supplied results. Run the following in the extracted project root.

```sh
npm ci --ignore-scripts
npm run demo
npm run demo -- penguins --no-reduce
npm run demo -- answers
npm run demo -- world
npm run demo -- qa
npm run demo -- belebele
```

The demos print paths to new report directories. Use the local executable below to run checks against files. No npm release is required.

### Fail a build if it loses a pass

```sh
node bin/plotwitness.js scores examples/answers/labels.csv --fail-on-loss --json --out my-audit
```

This example **exits with 1**. The JSON shows `status: "match"` for the charts and `gate.failed: true` for the eight lost passes. The switch works with either CSV format. A complete run with no losses exits with 0, even when there are gains. Invalid inputs, incomplete checks or execution errors exit with 2. Omit the switch to use ordinary chart comparison status. Choose a new output directory each time.

### Check a chart pair

```sh
node bin/plotwitness.js examples/evals/reference.vl.json examples/evals/candidate.vl.json --out plotwitness-out
```

This example **exits with 1** because the inputs disagree. Choose a new output directory on each run. Omit `--out` for terminal-only checks. Replay the saved smaller case with the same comparison options.

```sh
node bin/plotwitness.js reports/evals/reference.min.vl.json reports/evals/candidate.min.vl.json --no-reduce
```

| Regular command | Meaning |
| --- | --- |
| 0 | All supported states were checked and compared marks agreed. At least one view contained data marks. |
| 1 | At least one observed difference, even if the remaining grid was too large. |
| 2 | Incomplete coverage without a difference, all views empty, unsupported input or execution error. |

Use `--json` for structured output. An inconclusive comparison has a JSON result. An input or execution error writes a diagnostic to stderr. Use `--help` for all options.

## Bring a chart pair

- Export **one unit** per chart with identical inline JSON rows in identical order. A table named in top-level `datasets` also works. Use the same variable parameter names, defaults and ordered options. A static chart has one state.
- Supported marks include bar, point, circle, square, tick, text and rect. Bind scalar parameters to select, radio, checkbox or integer range inputs. Provide an explicit default. No brushing, hover, multi-view composition, remote sources, lookup tables or custom descriptions in this version.
- By default the comparison uses sorted Vega descriptions of data marks and preserves duplicate counts. A changed label or format can trigger a difference. Equal rounded labels can hide one.
- Add `--strict` to check directly bound numeric x and y fields to 12 significant digits plus continuous scale directions. It can catch sub-label changes and reversed numeric axes. It ignores range sizes and can miss indirect expressions, categorical order, domain changes, small floating-point differences and non-positional encodings. It cannot be combined with `--fields`.
- Use `--fields category,score` to compare exact scalar fields on the **rendered datum** instead. Aggregation can rename or remove source fields. For stable names, use an explicit aggregate transform with an `as` name. Missing fields on a mark produce an error.
- This is a regression check. Both charts can be wrong, and a mismatch can be an intentional correction. The tool does not fully verify scale semantics, color meaning, clipping, spatial order, perceptual readability, or the behavior of actual browser gestures.

## Python and Altair

The optional adapter accepts Altair objects or Vega-Lite dictionaries. Keep the project directory intact. The adapter runs the local Node engine, so run the npm installation above first. From the project root, try the Altair 6.4 example in a Python environment.

```sh
python -m pip install altair==6.4.0
python integrations/altair_demo.py
```

In a notebook or test where you already have two chart objects, use the adapter directly.

```python
from integrations.altair_check import compare_charts, assert_same

result = compare_charts(before, after, strict=True, output="plotwitness-out-notebook")
if result["status"] == "different":
    print(result["records"][result["first"]]["values"])

# In a test, fail on differences and incomplete checks.
assert_same(before, after, strict=True, reduce_rows=False)
```

## Node API

```js
import { compare, html } from './src/index.js'
import { writeFile } from 'node:fs/promises'

const result = await compare(before, after, {
  maxStates: 128, maxProbes: 512, visuals: true, strict: true
})
await writeFile('comparison.html', html(result), { flag: 'wx' })
if (result.status !== 'match') process.exitCode = result.status === 'different' ? 1 : 2
```

## What you get

| Artifact | Contents |
| --- | --- |
| `report.html` | Self-contained replay of recorded SVGs, filter combinations, changed values and tested edits |
| `audit.json` | Group counts, pass totals, gains, losses and change in percentage points for CSV runs and the five evaluation demos |
| `result.json` | Machine-readable outcomes for every visited combination, plus reduction and edit results when available |
| `witness.json` | First disagreement, complete controls, expected outputs and zero-based original row indices when reduced |
| `*.min.vl.json` | Matched pair of reduced inputs. These appear only when a difference was found and reduction ran. |

**Keep sensitive data local.** Use trusted, deterministic specifications. Chart expressions execute in a Vega runtime. The program blocks URL data and uses interpreted expressions, but offers no isolation for hostile or resource-intensive input. Saved reports, JSON, command output and logs can include the source values. Row reduction provides no anonymization. Inspect outputs before sharing.

## How it works

The generator visits the default state, then states with one changed control, then two, and so on. It stops at `--max-states` (default 128, maximum 4096). The first observed disagreement uses the fewest non-default controls in that order. This measures controls, not click sequences. A partial grid with no disagreement is inconclusive.

The diagnosis tries up to 12 isolated scalar reversions within shared transform, encoding and mark structures. Each change is rechecked against **every visited state on the original data**. An edit that restores agreement is evidence for review. The program never modifies either original specification. Use `--no-explain` to skip this step.

The reducer tries deleting row chunks while preserving both compared outputs at the first discrepancy and agreement at every earlier state. Earlier absolute outputs and later states may change. It replays the final pair again. When `verified` is true, deleting any single remaining row breaks that predicate. A globally smaller set may exist. The search stops at `--max-probes` (default 512, maximum 5000) and discloses an unfinished search. Use `--no-reduce` for a faster check. SVG and row data can consume considerable memory for large reports.

## Reproduce the work

```sh
npm run build
npm test
npm run bench
npm run examples
node bench/figure.js
```

Run `npm run build` to rebuild the local HTML and third-party notices. The optional GitHub Pages workflow runs manually and builds the public demo from the bundled examples. It has not been deployed.

The benchmark includes 14 deliberate displayed-value changes, four style controls and two cases missed by label-only mode. Strict mode detects both of those extra changes. These are designed checks, not a population accuracy estimate. The [case-level results](reports/benchmark.json) record what was detected and missed. The [research notes](docs/RESEARCH.md) describe the comparisons, antecedents, design limits and a study to validate on independent examples. See [contribution guidance](CONTRIBUTING.md) to add a case.

**Status** · Evaluation build 1.0.0 by Nabil Al-Harethi. No public project license has been selected. Third-party data credits are in [NOTICE](NOTICE).
