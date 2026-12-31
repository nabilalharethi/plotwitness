# PlotWitness

**See which AI answers changed, even when the score stayed the same.**

PlotWitness lets you compare two AI runs, trace an answer back to its source and explore your own data in a chart. The examples run in your browser without an account or installation.

[**Try the interactive demo**](https://nabilalharethi.github.io/plotwitness/atlas.html) · [Research analyst](https://www.nabil.se/research/plotwitness/studio.html#research) · [Download](#download)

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

## Does the result hold if I change the starting point?

[Open the research analyst](https://www.nabil.se/research/plotwitness/studio.html#research) and select **Try an example plan**. The first calculation compares Layout 2 with Layout 4. A second calculation starts at Layout 1. Review the steps and select **Run investigation**.

The leader changes. French gains eight from Layout 2, while Swedish and Arabic tie at six when starting from Layout 1. Choose a numbered result to inspect the chart and source values. **Save research note** downloads the question, original plan, reviewed calculations, charts and data for the measures used as one offline HTML file.

To investigate another question, type it in your language and select **Review**. Check the fields you are sharing before sending them. DeepSeek proposes two or three calculations. You can change them before running them. The chart and written findings use the values calculated by PlotWitness. These are exploratory checks.

## Ask your own question

[Ask with DeepSeek](https://www.nabil.se/research/plotwitness/studio.html#ask) in the online studio. Try this in English or Swedish.

> Which language gained the most from Layout 2 to Layout 4?
>
> Vilket språk ökade mest från Layout 2 till Layout 4?

1. Select **Review**. Check the question, table labels and previous operation. Only select **Send to DeepSeek** if you are comfortable sharing those fields via OrcaRouter.
2. Check the proposed calculation. It should show **Largest increase** from Layout 2 to Layout 4. Correct any mistakes, then choose **Calculate**.
3. French gained eight correct answers. Open **Show calculation and exact values** to see how 11 became 19.

PlotWitness calculates from the original values in your browser. The AI proposes an operation and can misinterpret a question. Your file, numeric cells and answer history stay on your device. Labels can still be sensitive. The free service has usage limits.

For a spreadsheet, close the question window, choose **Open data** and paste your table. New data resets the mode to **English rules**. Select DeepSeek again to opt in. You can also use the [offline rules](https://nabilalharethi.github.io/plotwitness/studio.html#ask) without a model.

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
