# Figure Studio and Experiment Builder

[Open Studio](https://nabilalharethi.github.io/plotwitness/studio.html) or choose **Studio** in the [current offline workspace](https://nabilalharethi.github.io/plotwitness/PlotWitness-Offline.zip). The editor and reviewer instructions are in English. You can use Unicode labels and task content. The tools work locally in a modern browser. Save a project or design before closing the page.

## Read the first figure

In the default mT0-small example, the model got 17 of 64 Arabic questions right in Layout 1 and 23 right in Layout 4. In the first layout it tied for eighth. In the last it ranked first. Select **Swedish** to see a gain of six from a different starting point. Switch to **Small multiples** to compare the middle two layouts. Which series dipped before the final layout?

These are [recorded predictions](../examples/order/) on different arrangements of the same four answer options. The 16 languages share translated items. The four layouts have no time dimension. This example does not establish a general ranking of language ability. Use [Answer Atlas](ATLAS.md) to trace individual questions behind the totals.

## Make your own figure

1. Select **Open data**. Choose a CSV or TSV file, or paste spreadsheet cells including column names and select **Read table**. Try the fictional data below.
2. Select a label column and two to eight numeric measures in a common unit. Check the selected columns. Studio preselects up to eight columns where every cell is numeric. Use decimal points. Empty cells in selected columns need a decision before import.
3. Choose **Create figure**. Open **Highlight** to find a series by name, by its change from first to last, or by its range over all measures. If several rows tie, the shortcut selects the first in file order. You can also select a mark or use the keyboard in **Read exact values and select a row**.
4. Choose the view that fits your question. Set the title, caption, unit and source. Inspect exact values and check that the labels fit. Use **Actual size** on narrow screens.
5. **Save project** downloads editable JSON for **Open data**. **Export figure** downloads SVG for vector editing, a 2,240-pixel-wide PNG for slides, or offline HTML for exploring all four views. HTML includes every plotted row and measure, including those outside the current view. Review labels, values, titles and source notes before sharing.

```csv
Model,Original,Reordered,Paraphrased,Combined
A,76,71,79,73
B,70,72,74,78
C,68,71,71,69
D,72,72,70,72
```

| Question | View | What to watch |
| --- | --- | --- |
| Who moved up or down? | Rank paths | Choose highest or lowest first. Ties share a rank, with separate positions by name. Follow the numbers on the paths. Color represents change in value. |
| Which shapes differ? | Small multiples | Every panel shares the full observed vertical scale. The rows with the greatest absolute first-to-last change come first. |
| How much changed? | Change plot | Open and filled points mark the first and last columns. The signed difference is last minus first. Intermediate values are omitted from this view. |
| Where are the high values? | Heatmap | All cells use the same scale. Labels show values and rows stay in input order. |

Input limits are 2 MB per file, 20,000 rows, 80 columns, 40 distinct labels and eight plotted measures. Arrange measures left to right before import. Use **Average repeated labels** only if each input row should count equally. The saved project retains the resulting means. Keep the original data separately. Plotted numbers may be rounded. Shorten long column and row names if the preview shows ellipses.

### Design sources

The original SVG layouts draw on Julie Steele and Noah Iliinsky (eds.), [Beautiful Visualization](https://nibmehub.com/opac-service/pdf/read/Beautiful%20Visualization%20_%20%20looking%20at%20data%20through%20the%20eyes%20of%20experts.pdf), O’Reilly, 2010. Chapter 4 informed the ordered heatmap colors. Chapter 13 informed consistent color meanings across views of change. Chapter 19 motivated switching between overlaid paths and individual panels while preserving the highlighted series. This is a design rationale. The usability of these figures remains an open research question.

## Build a reviewer experiment

[Experiment Builder](https://nabilalharethi.github.io/plotwitness/studio.html#study) asks whether a reviewer should accept an answer **and its cited line**. Use fictional cases first. To compare citation highlighting, keep advice the same in both conditions. To study advice, keep highlighting the same. Changing both at once makes their effects difficult to separate.

1. Name two conditions and choose different presentations. Edit the cases in the two blocks, add or remove a pair, or use **CSV template** and **Import tasks**. The design accepts 4–24 tasks in two equal blocks. For each task enter a question, two source lines, a proposed answer, its citation (1 or 2), simulated advice and the correct decision. Accept only if both answer and citation are supported. Verify the key yourself. Review the counts of acceptable answers and misleading suggestions in each block.
2. Select **Try study**. Practice responses are discarded. Arrange informed consent, appropriate review, secure return, retention and withdrawal procedures separately before involving people. The start checkbox acknowledges instructions.
3. **Save design** downloads private JSON with the answer key. **Export study** creates a self-contained HTML task without the scoring key. Give reviewers only that HTML. Keep the exact private design for each revision.
4. The reviewer opens the file and uses their assigned group or the random default. Each group combines a block order and condition order. Across four equally represented groups, each block appears under both conditions in both positions. Within a block the item order is fixed. Random choice alone cannot guarantee equal group sizes.
5. On each trial reviewers choose **Accept** or **Reject**, rate confidence, then advance. After **Finish** they choose **Save result** and return the JSON by the agreed method. Closing the page loses unsaved responses. The file contains a random session ID, design fingerprint, assignment, decisions, confidence, elapsed times and tab visibility flags. Studio does not transmit files.
6. Use **Open design**, then **Open study results**. Select the complete set of result files in one operation (up to 500 sessions, 16 MB combined). Every import recomputes the figure from the selection. Duplicate session IDs, incomplete trials, unexpected order and mismatched designs reject the batch. A session ID cannot detect someone completing a study twice. The revision fingerprint helps match files and provides no proof of who created them.

The chart reports the percentage of all trials in each condition that were correct, marked high confidence, incorrect **and** marked high confidence, or flagged as interrupted. Each complete session contributes equally. Differences are percentage points. Check the four group counts below the chart. These descriptive comparisons do not establish that the presentation caused a difference. The figure contains aggregate measures and counts. Keep individual responses private.

### Existing pilot and server

Use **Open data** for item counts exported by the [Atlas console](ATLAS.md#start-a-private-console). Every item needs observations in both conditions. **Examples → Simulated review** loads generated counts with a simulation label. The console supports the fixed pilot protocol. Custom designs and their results use the file workflow above and stay separate from the server.

### Run the checks

From the `PlotWitness` directory use Node 24, Python 3.12 and Chrome. Install the project packages with `npm ci` and Playwright with `python -m pip install playwright`. Run `npm test`, then `python test/studio_browser.py`. Set `PW_CHROMIUM` to a Chromium executable path to use a local browser build.
