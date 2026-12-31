# Figure Studio and Experiment Builder

[Open Studio](https://nabilalharethi.github.io/plotwitness/studio.html) or choose **Studio** in the [current offline workspace](https://nabilalharethi.github.io/plotwitness/PlotWitness-Offline.zip). The editor and reviewer instructions are in English. You can use Unicode labels and task content. The tools work locally in a modern browser. Save a project or design before closing the page.

## Read the first figure

In the default mT0-small example, the model got 17 of 64 Arabic questions right in Layout 1 and 23 right in Layout 4. In the first layout it tied for eighth. In the last it ranked first. Select **Swedish** to see a gain of six from a different starting point. Switch to **Small multiples** to compare the middle two layouts. Which series dipped before the final layout?

These are [recorded predictions](../examples/order/) on different arrangements of the same four answer options. The 16 languages share translated items. The four layouts have no time dimension. This example does not establish a general ranking of language ability. Use [Answer Atlas](ATLAS.md) to trace individual questions behind the totals.

## Research analyst

Open [Research analyst](https://www.nabil.se/research/plotwitness/studio.html#research) or select it in **Question mode** in the hosted edition. Choose **Try an example plan** to work locally without contacting the provider. For the sample data, try changing the comparison from Layout 2–4 to Layout 1–4. A tie can replace a single leader.

For an AI-assisted plan, type your question and select **Review**. Your current calculation, row and measure names and question are shown before sending them to DeepSeek via OrcaRouter. The current calculation supplies the baseline for follow-ups. The browser excludes prior answers and numbers. Labels may themselves contain personal information.

- Review the operations and adjust the selected measures and rows. You can use two or three distinct calculations. If one fails, the complete previous result remains visible.
- Select a numbered finding to see the chart and exact values. A follow-up question starts from the selected calculation. Reopen earlier investigations from **Questions** in the same tab.
- The HTML research note includes the question, source description, original and final calculations, charts, results and plotted values for each measure used. Check the file before sharing. Unrelated questions and unselected numeric columns are excluded.

The first finding is the main comparison. Other steps test the proposed assumptions. The count of matching leaders comes from all valid alternatives for the first operation. Ties count as matching only if the full set of leaders is the same. A change in the outcome does not establish a cause.

## Ask the data

[Online Studio](https://www.nabil.se/research/plotwitness/studio.html#ask) opens the sample in DeepSeek mode. **Review** shows the fields that would be shared. **Send to DeepSeek** forwards the question, measure and row labels and previous operation through the site to OrcaRouter. Labels may identify people. Avoid sensitive data. Your cells, file, earlier questions and study records stay out of the request.

DeepSeek returns a proposed calculation. Check the operation, rows and measures before selecting **Calculate**. The browser computes the result and stores any corrections in the current tab. The model may misunderstand a valid question. Rejecting a plan, cancelling or hitting a usage limit leaves the last result in place. Switching tables or clearing the session resets the mode to English rules.

The static edition uses English rules. Shared figures cannot contact the API. The older [offline launcher](LOCAL.md) remains available for existing installations.

For a hosted build run `npm run build` in the PlotWitness directory, followed by `node scripts/online-studio.js /path/to/hosted/studio.html`. The destination directory must exist. Serve that copy with the [server handler](https://github.com/nabilalharethi/portfolio/blob/main/src/lib/research-ai.server.ts) at `/api/research/ai` on the same origin. Keep the provider key in the server environment. The build leaves the offline copy unchanged.

[Open the worked example](https://nabilalharethi.github.io/plotwitness/studio.html#ask) or use **Ask the data** in Studio. Load a table first to work with your own values. The opening answer is an example calculated on the current table. For a table with no increase, it shows the largest absolute change.

### Try a conversation

| Ask | What to check in the recorded example |
| --- | --- |
| Who gained the most? | Swedish goes from 12 to 18 and Arabic from 17 to 23. Both gain six correct answers. |
| What if we start at Layout 2? | French moves from 11 to 19. Its gain of eight is the largest. |
| Why? | Inspect the subtraction and the exact input rows. The explanation describes the calculation. |
| Compare Arabic and Swedish | The gaps in layout order are +5, +4, −2 and +5. The square and circle markers distinguish the paths. |
| Challenge that | Layout 3 reverses the direction of the first gap. Arabic has 16 and Swedish has 18. |
| Which row is most unusual? | The Isolation Forest gives Swedish the highest score, 0.5524. |
| Without Layout 1? | The model fits the three remaining measures. Arabic ranks first by isolation score, and Swedish moves to ninth. |

Select a previous question to continue from it. **Compare them** works when exactly two rows shared the lead. **Table labels** inserts the spelling from the file. Quote a name such as “Rank” that could also be part of a question. Give rows and measures different names.

### How to read the answers

- A short English grammar maps a question to column indices, row indices and a supported calculation. It accepts Unicode labels. Check the displayed operation and scope before interpreting the answer. Rephrase unsupported requests using an example. This tool cannot establish causation, forecast outcomes, or test significance.
- Ask about the largest increase, decrease, absolute change or rank movement. The default comparison uses the first and last measures. A single starting measure changes the baseline. Two named measures set the direction explicitly. Rank 1 follows the figure’s rank setting. A gain always means a numerical increase. “Improved” follows the ranking direction.
- Ask “Highest in Layout 3?” or “Lowest in Layout 2?” for a single column. If no column is specified, the last column is used. Tied leaders are all marked. A query for an increase returns no leader if every change is zero or negative.
- Ask “Show the mean” or “Show the median” for a summary across the plotted rows of each measure. After grouping, each group mean has equal weight. A single named row is compared with the column median. For two named rows the gap is the first row minus the second.
- **Challenge that** opens the first available alternative with a different result, or the first available check if they all agree. For changes, the panel enumerates every other column pair in the same direction, prioritizing the current finish. The count requires an identical set of leaders, including ties. For extrema, it checks other columns. For row comparisons it checks signs against the first displayed gap. Mean and median are compared with one another.
- For unusual profiles the tool fits the [local Isolation Forest](#find-patterns) again after omitting each selected measure. The same minimum of eight rows and four distinct profiles applies to each question. Unavailable fits are marked and excluded from the count. The comparison counts describe sensitivity to the selected inputs. They are not confidence estimates.
- Calculations use the plotted JavaScript numbers. Scores and chart labels are rounded for display. Ties use unrounded scores. **Show calculation and exact values** gives the source rows and computed values. **Save answer SVG** exports the current comparison with its scope, labels, method and data source. Check the contents before sharing.
- The full-table button applies a suggested chart type and, when possible, highlights one row. The original columns and caption stay in the editor. Use **Undo** to restore the previous figure. Ask the data is also available in newly exported interactive HTML figures.

The latest 30 turns stay in memory while this table and ranking direction are active. **Clear** returns to the example. Project files and interactive exports omit the question history. They include the plotted data. In English rules mode the browser handles questions itself. In local model mode the question, labels and previous operation go to Ollama on your computer.

## Find patterns

Open the [Pattern explorer](https://nabilalharethi.github.io/plotwitness/studio.html#patterns) or select **Find patterns** after creating a figure. Each option answers a different question about your plotted rows. The model runs locally on demand. No account, external model, telemetry or network request is needed.

| Question | How the rows are ordered | Suggested view |
| --- | --- | --- |
| Which profiles are easier to separate? | Descending isolation score across numeric measures | Heatmap |
| What did the endpoints hide? | Largest distance above both endpoints or below both endpoints among the middle values | Small multiples |
| Whose position changed most? | Absolute difference between first and last rank, respecting your ranking direction | Rank paths |
| Which endpoints differ most? | Absolute difference between the last and first values | Change plot |

Choose any row from the menu. Each strip uses the same horizontal scale. A blue point marks the selection. The hollow diamond marks the median in value comparisons. In the rank comparison, rank 1 is at the left. Multiple rows can share a value or rank. Use **Check the method and all rows** for unrounded numbers, input values, ties and the model sensitivity table. Selecting a row in that table updates the comparison.

The first row shown is a starting point for inspection. Ties use input order. For tied middle extremes the first one is shown. Disabled comparisons state why they are unavailable. A flat table offers a heatmap with no highlighted row. The three calculated comparisons use plain arithmetic. The suggestion rules above and caption templates are fixed. Only the unusual-profile calculation fits a machine learning model.

**Use view** applies the chart and highlight. The caption changes only if you select the checkbox. **Undo** restores your previous figure until your next figure edit or project save. Close the explorer to leave your work untouched. Saved projects recompute the analysis when opened. Interactive HTML exports include the explorer and plotted data. Readers can use **Reset figure** to restore your original view. SVG and PNG are static.

### Reproduce a sensitivity check

1. Keep the default mT0-small example. Select **Unusual profiles**. Swedish has the highest isolation score (0.5524). The median score for the 16 languages is 0.4792.
2. The four Swedish counts are 12, 13, 18 and 18. The first is five below the median for that layout. Open **Check the method and all rows**.
3. Removing layouts 1, 2, 3 and 4 individually gives isolation ranks 9, 3, 2 and 1 for Swedish. The top position depends on which columns are included. These are ranks of model scores, separate from the ranks of correct answers.
4. Choose **Hidden peaks and dips**. Two rows tie at a distance of five. French, the first tied row in file order, drops to 11 between endpoints of 16 and 19. Apply **Small multiples** to compare the middle layouts.

### Model and limitations

The implementation follows Liu, Ting and Zhou, [Isolation Forest](https://cs.nju.edu.cn/zhouzh/zhouzh.files/publication/icdm08b.pdf), ICDM 2008. Studio uses all plotted rows in each of 256 trees, a fixed seed (0x5eed0421), and a height limit of ceil(log2 n). At each node it randomly selects a varying numeric column and splits within its local range. The expected remaining path length for an unsplit group of size m is c(m) = 2 times the sum of 1/k for k from 2 through m. The score is 2 raised to the negative mean corrected path length divided by c(n). Duplicate profiles share a score. Identical profiles throughout a refit receive the neutral score 0.5.

The model option requires at least eight plotted rows and four distinct profiles. Those are display safeguards chosen for this prototype. The sensitivity check refits once per omitted measure. A tied first place does not count as an outright first. The same seed helps reproduce a comparison, but changing the set or order of columns can change the partitions. Scores are relative to the selected data. They cannot establish an error, a cause or statistical significance. Analyze comparable rows and measures with common units. Use the original measurements for inference. If repeated labels were averaged, every resulting row counts once regardless of group size.

Grouping suggestions by question draws on [Foresight, Recommending Visual Insights](https://arxiv.org/abs/1707.03877). The research question for this prototype is whether showing evidence and sensitivity helps readers challenge an automated suggestion. The software tests check calculations and interaction. A user study is still needed to evaluate that question.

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
