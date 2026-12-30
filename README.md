# PlotWitness

**Active Research Project · Research Prototype v1.0.0**

PlotWitness is an independent research project by [Nabil Al-Harethi](https://github.com/nabilalharethi). It explores how people can spot mistakes in AI answers when an overall score looks fine.

Imagine asking an AI when a talk begins. It says **11:15**, which is correct. But the sentence it cites says the doors open at **09:30**. PlotWitness puts the answer, the cited sentence and the supporting evidence side by side so you can see the mistake.

[**Ask the data**](https://nabilalharethi.github.io/plotwitness/studio.html#ask) · [Find patterns](https://nabilalharethi.github.io/plotwitness/studio.html#patterns) · [Create a figure](https://nabilalharethi.github.io/plotwitness/studio.html) · [Open Answer Atlas](https://nabilalharethi.github.io/plotwitness/atlas.html) · [Try the example](https://nabilalharethi.github.io/plotwitness/evidence.html) · [Compare two runs](https://nabilalharethi.github.io/plotwitness/same-score.html) · [Open the full app](https://nabilalharethi.github.io/plotwitness/) · [Download](#download)

## Does the answer change if you move the starting point?

[Open Ask the data](https://nabilalharethi.github.io/plotwitness/studio.html#ask). The opening question is **Who gained the most?** Swedish and Arabic both gain six correct answers between Layouts 1 and 4.

Ask **What if we start at Layout 2?** French now leads with a gain of eight, from 11 to 19. The final scores stayed the same. Only the baseline changed.

[![The chart shows French gaining eight correct answers. The previous comparison tied Swedish and Arabic at six.](PlotWitness/docs/ask.png)](https://nabilalharethi.github.io/plotwitness/studio.html#ask)

Try **Compare Arabic and Swedish** and then **Challenge that**. The chart shows where the lead reverses. Open **Show calculation and exact values** to inspect the numbers, or **Save answer SVG** for a figure with the method and source. The four layouts rearrange the same options. They are not dates.

Questions use a local English grammar. Only unusual-profile questions fit a machine learning model. [Supported questions and limits](PlotWitness/research/STUDIO.md#ask-the-data)

## What did the comparison miss?

[Open the Pattern explorer](https://nabilalharethi.github.io/plotwitness/studio.html#patterns) and choose **Hidden peaks and dips**. In the recorded mT0-small example, the model got 16 French questions right in the first layout and 19 in the last. A comparison of those two values misses the dip to 11 in the second layout. Choose **Use small multiples** to see it alongside the other languages.

[![PlotWitness highlights the Swedish row across four answer layouts. Its isolation rank falls from first to ninth when the first layout is omitted.](PlotWitness/docs/patterns.png)](https://nabilalharethi.github.io/plotwitness/studio.html#patterns)

**Unusual profiles** fits a small Isolation Forest in your browser. Open **Check the method and all rows** to inspect the scores and see how the ranking changes when each measure is removed. Chart suggestions follow explicit rules. You choose which view and caption to use. [Methods, limits and a reproducible example](PlotWitness/research/STUDIO.md#find-patterns).

## Make a figure from your own data

[![PlotWitness Figure Studio showing the Arabic series moving from joint eighth to first across four answer layouts.](PlotWitness/docs/studio.png)](https://nabilalharethi.github.io/plotwitness/studio.html)

[Open Figure Studio](https://nabilalharethi.github.io/plotwitness/studio.html) and switch from **Rank paths** to **Small multiples**. Arabic and Swedish both gain six correct answers between the first and last layouts. What happens in the middle?

Choose **Open data** to paste your own spreadsheet. Select a label and 2–8 measures, then choose **Create figure**. Highlight a row, add a caption and export an SVG, PNG or interactive HTML file. [See the examples and chart guide](PlotWitness/research/STUDIO.md).

## Try it in a minute

1. Open [Evidence review](https://nabilalharethi.github.io/plotwitness/evidence.html). The example opens on **English · H02**.
2. The answer **11:15** matches the key. Compare **Cited · S1** (doors open at 09:30) with **Expected · S2** (the talk begins at 11:15). The answer is right, but the model pointed to the wrong sentence.
3. Choose **Follow up**, then switch from **Matrix** to **List** to see the decision next to both outcomes. Wait for the local save message, then reopen Evidence and choose **Resume review**. Select **Export review** for a portable copy.

Review recovery stores decisions, a selection and a fingerprint of your input in this browser. Reopen the same data to resume. Study recovery is optional and saves completed tasks. Use **Delete draft** or **Discard session** to clear local progress. [Recovery and privacy](PlotWitness/docs/EVIDENCE.md#local-recovery)

[![PlotWitness highlights the cited line about doors opening at 09:30 and the expected line about the talk starting at 11:15.](PlotWitness/docs/evidence.png)](https://nabilalharethi.github.io/plotwitness/evidence.html)

The demo uses 128 recorded SmolLM2 responses to four fictional questions in 16 languages. The checker compares short answers and citation IDs with a human-defined answer key. It cannot verify arbitrary claims. [Read the scoring rules and limitations](PlotWitness/docs/EVIDENCE.md).

## Research in progress

**Does highlighting a citation help people notice when the source is wrong, or could it make a misleading citation look more convincing?**

I designed a [pilot study](PlotWitness/research/PROTOCOL.md) in which each person reviews eight simulated cases. Four show a highlighted citation and four show plain text. The main question is how often people correctly accept or reject an answer. You can [try the reviewer task](https://nabilalharethi.github.io/plotwitness/evidence.html#study). The study is at the planning stage. No participant results are reported.

[Build your own experiment](https://nabilalharethi.github.io/plotwitness/studio.html#study) to compare two ways of presenting evidence. Edit the tasks, try a practice session and save your private design. Share the study HTML with reviewers. Open the returned results together to create a change plot. [Read the study instructions and limitations](PlotWitness/research/STUDIO.md#build-a-reviewer-experiment).

The separate model experiment below examines what a single accuracy score can hide.

[Explore simulated reviewer scores](https://nabilalharethi.github.io/plotwitness/atlas.html#study) or [run the optional local research console](PlotWitness/research/ATLAS.md#start-a-private-console). The public preview uses 48 generated sessions. The console imports completed study exports into SQLite or PostgreSQL.

## Preliminary result from a model experiment

**Two runs scored 277 out of 1,024. Only 19 cases were correct in both.**

[![Four bands of correct and incorrect answers with the path for English question B006 traced in dark blue.](PlotWitness/docs/atlas.png)](https://nabilalharethi.github.io/plotwitness/atlas.html)

[Open Answer Atlas](https://nabilalharethi.github.io/plotwitness/atlas.html) and choose **Isolate case**. Follow the dark line as the correct answer moves. Switch models or select one of 16 languages, then save an SVG figure or a CSV of the underlying cases.

What happens when you change the order of the four answer choices? I tested mT0-small on 64 Belebele reading questions in 16 languages. The passage, question and possible answers stayed the same. I matched the selected answers by their original identity after rotating the choices.

| Outcome | Cases |
| --- | ---: |
| Correct in both layouts | 19 |
| Correct only in the first layout | 258 |
| Correct only in the fourth layout | 258 |
| Wrong in both layouts | 489 |
| **Total** | **1,024** |

The 258 gains exactly offset the 258 losses. [Explore the individual cases](https://nabilalharethi.github.io/plotwitness/same-score.html) with Layout 1 and Layout 4 selected.

Try **B006** in English. The model picked the last choice in all four layouts. In Layout 1 that was the right answer. In Layout 4 the right answer had moved to the first position. [See the four predictions](PlotWitness/examples/order/mt0-small.csv).

I picked this pair after inspecting the scores. Each question appears in 16 translations, so these observations are related. The [research draft](PlotWitness/research/PlotWitness-Answer-Order-Study.pdf) covers all four layouts and two models. You can also inspect the [recorded predictions](PlotWitness/examples/order/) and [analysis script](PlotWitness/research/analyze.py).

## What can I do with my own data?

| Task | Where to start |
| --- | --- |
| Find regressions between model versions | [Run history](https://nabilalharethi.github.io/plotwitness/runs.html) aligns results by case and language. |
| Review sources and flag questionable answers | [Save a sample JSON file](https://nabilalharethi.github.io/plotwitness/evidence.html#guide), replace its cases and open it locally. |
| Compare interactive charts | [Follow the Altair tutorial](https://nabilalharethi.github.io/plotwitness/how-to-test-altair-charts.html) to reproduce a difference between two filters. |
| Explore how citation highlighting affects review | [Try eight simulated decisions](https://nabilalharethi.github.io/plotwitness/evidence.html#study) or read the [pilot protocol](PlotWitness/research/PROTOCOL.md). |

Browser comparisons run locally. Review exports can contain source text and predictions. Keep sensitive files out of public issues and commits.

## Download

For the latest research changes, [download the offline workspace](https://nabilalharethi.github.io/plotwitness/PlotWitness-Offline.zip). Extract **index.html** and open it in a recent browser. This ZIP updates when the tests on the main branch pass.

### Original v1.0.0 release

The original downloads predate draft recovery. For that snapshot, download the [offline HTML file](https://github.com/nabilalharethi/plotwitness/releases/download/v1.0.0/PlotWitness-1.0.0-Offline.html). Open **PlotWitness-1.0.0-Offline.html** in a recent browser and select **Evidence** in the toolbar. The examples work without an account, Python or a model download.

For the desktop app, open [v1.0.0 on GitHub](https://github.com/nabilalharethi/plotwitness/releases/tag/v1.0.0) and expand **Assets**. Choose the ZIP for your computer and extract the entire folder.

| Computer | ZIP label | Open after extraction |
| --- | --- | --- |
| Windows x64 | Windows-x64 | `PlotWitness.exe` |
| Mac with an M-series chip | macOS-AppleSilicon | `PlotWitness.app` |
| Mac with an Intel chip | macOS-Intel | `PlotWitness.app` |
| Linux x64 | Linux-x64 | `./PlotWitness` from the extracted folder |

The Windows build is unsigned and the macOS builds are not notarized. If your system blocks a build, keep its protections enabled and use the offline HTML file. [Desktop testing and signing notes](PlotWitness/desktop/README.md).

## Python quick start

Activate a Python 3.10+ virtual environment and run these commands from the repository root. The examples use recorded or synthetic data and need no model server.

```sh
cd PlotWitness
python -m pip install ./python
plotwitness-facts examples/facts/responses.json --out evidence-review.html
plotwitness-lab demo --db demo.db --out history.html
```

Open the two HTML reports in your browser. For local Hugging Face or Ollama models, SQLite history and automated regression checks, see the [Python guide](PlotWitness/python/README.md).

## Feedback

What was the first case you wanted to inspect? [Open an issue](https://github.com/nabilalharethi/plotwitness/issues/new) with the example ID, what you expected and what you saw. Please use public or fictional examples.

[User guide](https://nabilalharethi.github.io/plotwitness/guide.html) · [Developer documentation](PlotWitness/README.md) · [Contributing](PlotWitness/CONTRIBUTING.md) · [Citation](PlotWitness/CITATION.cff) · [Data credits and licensing](PlotWitness/NOTICE)
