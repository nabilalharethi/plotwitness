# Answer Atlas

[Open Atlas](https://nabilalharethi.github.io/plotwitness/atlas.html) or select **Atlas** in the current offline workspace. All labels inside this research view are in English. No server is needed to explore the public examples.

## Trace a recorded answer

1. Open **Answer order** with mT0-small and all languages. The four vertical lines represent the four arrangements of the same answer choices. Band width counts cases. Color compares the first and fourth layouts, even when the middle answers change.
2. Select **Isolate case**. In English B006 the model picks the fourth position every time. The answer in that position changes from D to A to B to C. D is correct, so the dark line starts in the upper band and drops to the lower one.
3. Choose **Gained** or **Lost** to highlight the 258 cases in either direction. Choose a band to cycle through its cases. Use the arrows in the case inspector or move across the matrix with the keyboard. Select a language name to narrow the chart. The square colors encode the same outer comparison as the legend.
4. Switch to mT0-base. The first and fourth counts now differ. **Save figure** exports an SVG of the displayed paths and **Save CSV** exports all cases in the current model and language selection, including dimmed ones. A, B, C and D are stable answer identities.

The [prediction files](../examples/order/) contain 8,192 recorded picks across two models, four arrangements, 64 questions and 16 languages. The 1,024 cases per model include translations of the same items. These observations are related. We selected the equal-score comparison after inspecting the data. See the [experiment](PlotWitness-Answer-Order-Study.pdf) for scope and limitations.

The design draws on the chapters *Flight Patterns* and *Beautiful History* in Julie Steele and Noah Iliinsky (eds.), [Beautiful Visualization](https://nibmehub.com/opac-service/pdf/read/Beautiful%20Visualization%20_%20%20looking%20at%20data%20through%20the%20eyes%20of%20experts.pdf), O’Reilly, 2010. The Atlas uses original SVG drawings. It preserves the same case across four layouts and uses a separate matrix for comparison across languages.

## Explore the reviewer study

The [public preview](https://nabilalharethi.github.io/plotwitness/atlas.html#study) shows **48 generated sessions**. Its figures and JSON carry a simulation label. No human performance result is implied. Local collections open empty and never automatically mix in the fixture.

Each path connects a session’s score on four plain tasks to its score on four different highlighted tasks. The slope compares layouts, independent of presentation order. One extra correct answer is 25 percentage points for one session. We average these differences over complete sessions. A missing group or task has no accuracy estimate. Counts of agreement with misleading advice cannot distinguish persuasion from an independent error. See the [study protocol](PROTOCOL.md).

## Start a private console

Use Python 3.12 and Node 24 in a clone of the repository. In a virtual environment, run the following commands from the repository root.

```sh
cd PlotWitness
npm ci --ignore-scripts
npm run build
python -m pip install -r research/server/requirements.txt
python research/server/app.py
```

Open [the local console](http://127.0.0.1:8765/#study) and enter the temporary access key printed by the server. Keep that key private. Restarting rotates it. **Lock** clears the dashboard and key from the page. Stop the process with Ctrl+C.

1. Complete all eight decisions in **Evidence → Reviewer study** in the current build. Choose **Export session** and save the JSON outside the repository. Use fictional practice responses in a separate test database. Keep consent records and enrollment checks separate.
2. In the console choose **Open collection**, select the authorized files, confirm permission and choose **Import batch**. Each batch accepts 1–100 completed trial-2 exports up to 512 KiB combined. Wrong protocols, extra fields, incomplete sessions or repeated session IDs reject the entire batch. Earlier trial-1 exports remain readable with `research/reviewer.py`.
3. Check group balance and the paired counts. **Save counts** returns descriptive aggregates. The console sends no session IDs or raw responses back in the report. Very small groups may still be identifiable. Restrict access to all exports.
4. To withdraw one stored session, use its `session_id` from the original JSON, expand **Withdraw a session**, confirm and select **Withdraw**. This affects the active database only. Handle separate files, backups and any later re-imports under the study plan.

### Storage and limits

SQLite defaults to `~/.plotwitness/study.sqlite3`. Use `--db /path/to/private/pilot.sqlite3` to separate cohorts. An explicit file takes precedence over the optional `PLOTWITNESS_DATABASE_URL` environment variable. Use a PostgreSQL connection URL in that variable for a dedicated database with permission to create the `pw_sessions_v1` table. Keep credentials outside Git. Only use an approved database location. A remote PostgreSQL connection transfers stored data to that server.

This is a single-researcher prototype. The HTTP server binds to 127.0.0.1 and does not provide public hosting, participant accounts, automated retention, identity verification or database encryption. Keep it off public networks. Stored sessions include a random ID, assignment, protocol, eight decisions, confidence, elapsed times and interruption flags. Separate sessions started by the same individual require a separate enrollment check. Do not recruit participants before addressing the [facilitator checklist](PROTOCOL.md).

### Verification

Run `npm test`, then install `httpx==0.28.1` and `playwright==1.62.0` to run `python research/server/test_server.py -v` and `python test/atlas_browser.py`. The browser test uses Chrome or a Chromium executable specified by `PW_CHROMIUM`. CI runs database tests against both temporary SQLite files and a disposable PostgreSQL 16 service. The test database variable is separate from the application setting.

## Compare paired outcomes with uncertainty

[Open Uncertainty](https://nabilalharethi.github.io/plotwitness/atlas.html#uncertainty). Select a model, language and two layouts, or load paired observations. **Example CSV** gives you the first and fourth layouts of mT0-small across all languages. Change the confidence level to compare 90%, 95% and 99% intervals. **Save estimates** exports aggregate results, denominators, the level and the seed. **Save figure** exports both charts as one SVG.

In the default comparison 258 gains cancel out 258 losses. Accuracy changes by 0 percentage points while 516 of 1,024 cases (50.39%) switch correctness. The exploratory 95% interval runs from −11.13 to +11.04 percentage points for accuracy change and from 45.02% to 55.76% for the switch rate. A wrong answer changing into another wrong answer contributes to neither count.

### Import your own matched cases

The CSV header must be `case,question,before,after`. Each unique case identifies one evaluation in both runs. The question ID identifies a group of related observations, such as translations of the same question. Use the same ID in both columns for independent cases. Scores are binary, with 1 for correct and 0 for wrong. Downloads exclude imported identifiers. The source remains in tab memory until you reload or replace it.

### Reading the intervals

The analysis uses a paired cluster bootstrap. Each draw samples as many question IDs as in the original dataset, with replacement. All cases attached to an ID travel together, including both scores. For each draw we divide the net number of gains and the number of switches by the total cases drawn. This gives case-weighted estimates even when groups differ in size. The central percentiles of 5,000 draws give each interval, with linear interpolation between adjacent order statistics. Groups are sorted by ID and the seed is 1729.

This treats the source questions as independent draws from a relevant population of questions, conditional on the languages and model. Group related observations under a common ID if they share a passage or another sampling unit. The display suppresses intervals below ten groups and for a constant resampled statistic. Ten is a display safeguard and does not guarantee reliable coverage. Small samples and rare changes warrant caution. The recorded layouts were selected after inspection. These intervals are exploratory, with no adjustment for multiple comparisons.

For background see MacKinnon, Nielsen and Webb on [pairs cluster bootstrapping](https://www.sciencedirect.com/science/article/pii/S0304407622000781).
