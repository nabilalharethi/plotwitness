# PlotWitness

**See which AI answers changed, even when the score stayed the same.**

PlotWitness lets you compare two AI runs, trace an answer back to its source and explore your own data in a chart. The examples run in your browser without an account or installation.

[**Try the interactive demo**](https://nabilalharethi.github.io/plotwitness/atlas.html) · [Ask a question](https://nabilalharethi.github.io/plotwitness/studio.html#ask) · [Download](#download)

## Same score. 516 different outcomes.

I gave one model the same reading questions twice. I changed only the order of the four answer choices.

The model got **277 out of 1,024** right both times. But **258** answers went from right to wrong, and **258** went from wrong to right. Only **19** were right both times.

[![Answer Atlas traces the model’s choices across four layouts. The selected case switches from correct to incorrect when the correct answer moves.](PlotWitness/docs/atlas.png)](https://nabilalharethi.github.io/plotwitness/atlas.html)

**Try it in 30 seconds.** [Open Answer Atlas](https://nabilalharethi.github.io/plotwitness/atlas.html) and click **Isolate case**. Watch English question **B006**. The model picks the last position every time, even as the correct answer moves to the first.

<details>
<summary>Where did the numbers come from?</summary>

This example compares layouts 1 and 4 for mT0-small on 64 Belebele questions in 16 languages. The 1,024 cases include translations of the same questions. I selected these layouts after inspecting the scores. The result describes this comparison and may differ for other models or data.

[Inspect all cases](https://nabilalharethi.github.io/plotwitness/same-score.html) · [Recorded predictions](PlotWitness/examples/order/) · [Analysis code](PlotWitness/research/analyze.py) · [Research draft](PlotWitness/research/PlotWitness-Answer-Order-Study.pdf)

</details>

[Explore uncertainty](https://nabilalharethi.github.io/plotwitness/atlas.html#uncertainty) to see how much the result varies when different questions are sampled. You can also compare two sets of your own results with a CSV.

## Ask your own question

[Open Ask the data](https://nabilalharethi.github.io/plotwitness/studio.html#ask). The example asks **“Who gained the most?”** Swedish and Arabic tie at +6. Type **“What if we start at Layout 2?”** French now leads at +8. Open **Show calculation and exact values** to check the arithmetic.

To use your own spreadsheet, close the question window, choose **Open data** and paste your table. You can save the chart as an image or share an interactive HTML figure.

**Optional local AI** lets you ask in your own words. Ollama suggests a calculation. You can correct the rows or columns before PlotWitness calculates the result and draws the chart. [Set up local AI](PlotWitness/research/LOCAL.md)

## What else can I check?

| Question | Try it |
| --- | --- |
| Did the model cite the right sentence? | [Review a correct answer with a misleading citation](https://nabilalharethi.github.io/plotwitness/evidence.html) |
| Which answers got worse after an update? | [Compare two runs](https://nabilalharethi.github.io/plotwitness/runs.html) |
| Did a chart hide a peak or dip? | [Explore patterns](https://nabilalharethi.github.io/plotwitness/studio.html#patterns) |
| Does highlighting evidence help people spot mistakes? | [Try the pilot study](https://nabilalharethi.github.io/plotwitness/evidence.html#study) or [design a study](https://nabilalharethi.github.io/plotwitness/studio.html#study) |

## Larger datasets

[Open Database in Answer Atlas](https://nabilalharethi.github.io/plotwitness/atlas.html#database). Compare gains and losses by language or any other group. PlotWitness Data reads large CSV files into a local SQLite database. Only the group totals and labels go into the report.

## Download

| Edition | How to start |
| --- | --- |
| [Offline workspace](https://nabilalharethi.github.io/plotwitness/PlotWitness-Offline.zip) | Extract the ZIP and open `index.html`. No model needed. |
| [PlotWitness Data](https://nabilalharethi.github.io/plotwitness/PlotWitness-Data.zip) | Includes an example CSV and an offline viewer. [Three steps to your first report](PlotWitness/research/data/DATA.md) |
| [Studio with local AI](https://nabilalharethi.github.io/plotwitness/PlotWitness-Local.zip) | Extract the ZIP and follow `START.txt`. Requires Python and Ollama. [Setup guide](PlotWitness/research/LOCAL.md) |
| [Original desktop release](https://github.com/nabilalharethi/plotwitness/releases/tag/v1.0.0) | Earlier Windows, macOS and Linux builds. These predate local AI. [Platform and signing notes](PlotWitness/desktop/README.md) |

## About the research

PlotWitness is an independent research prototype by [Nabil Al-Harethi](https://github.com/nabilalharethi). I’m studying how people notice mistakes in AI answers. The [reviewer study](PlotWitness/research/PROTOCOL.md) uses simulated cases. No participant results are claimed.

Found an answer that surprised you? [Share the public example ID and what you noticed](https://github.com/nabilalharethi/plotwitness/issues/new). Please leave out private data.

[User guide](https://nabilalharethi.github.io/plotwitness/guide.html) · [Developer guide](PlotWitness/README.md) · [Python](PlotWitness/python/README.md) · [Contributing](PlotWitness/CONTRIBUTING.md) · [Citation](PlotWitness/CITATION.cff) · [Data credits](PlotWitness/NOTICE)
