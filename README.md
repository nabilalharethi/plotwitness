# PlotWitness

**PlotWitness is a visual tool for evaluating language models.** Compare two runs, find newly wrong answers and check which sources a model cited. Open a demo without signing up, installing Python or downloading a model.

[**Try the same-score experiment**](https://nabilalharethi.github.io/plotwitness/same-score.html) · [Check a citation](https://nabilalharethi.github.io/plotwitness/evidence.html) · [Open the full app](https://nabilalharethi.github.io/plotwitness/) · [Download v1.0.0](https://github.com/nabilalharethi/plotwitness/releases/tag/v1.0.0)

## Two runs scored 277 out of 1,024. Only 19 cases were correct in both.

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

## Can a correct answer cite the wrong sentence?

Open [Evidence review](https://nabilalharethi.github.io/plotwitness/evidence.html) and select **English · H02**. The model says the talk begins at **11:15**. It cites the sentence about when the doors open. The next sentence supports the answer.

[![PlotWitness highlights the cited line about doors opening at 09:30 and the expected line about the talk starting at 11:15.](PlotWitness/docs/evidence.png)](https://nabilalharethi.github.io/plotwitness/evidence.html)

The checker compares short answers and citation IDs with a human-defined key. It cannot establish the truth of arbitrary text. The demo uses 128 recorded SmolLM2 responses to four fictional questions in 16 languages. [Read the scoring rules and limitations](PlotWitness/docs/EVIDENCE.md).

## What can I do with my own data?

| Task | Where to start |
| --- | --- |
| Find regressions between model versions | [Run history](https://nabilalharethi.github.io/plotwitness/runs.html) aligns results by case and language. |
| Review sources and flag questionable answers | [Save a sample JSON file](https://nabilalharethi.github.io/plotwitness/evidence.html#guide), replace its cases and open it locally. |
| Compare interactive charts | [Follow the Altair tutorial](https://nabilalharethi.github.io/plotwitness/how-to-test-altair-charts.html) to reproduce a difference between two filters. |
| Explore how citation highlighting affects review | [Try eight simulated decisions](https://nabilalharethi.github.io/plotwitness/evidence.html#study) or read the [pilot protocol](PlotWitness/research/PROTOCOL.md). |

Browser comparisons run locally. Review exports can contain source text and predictions. Keep sensitive files out of public issues and commits.

## Run offline

Download the [standalone HTML file](https://github.com/nabilalharethi/plotwitness/releases/download/v1.0.0/PlotWitness-1.0.0-Offline.html) and open it in a recent browser. The [release](https://github.com/nabilalharethi/plotwitness/releases/tag/v1.0.0) also includes Windows x64, Linux x64 and macOS builds for Apple silicon and Intel. Check the [desktop testing and signing notes](PlotWitness/desktop/README.md) before installing.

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

Created by [Nabil Al-Harethi](https://github.com/nabilalharethi).
