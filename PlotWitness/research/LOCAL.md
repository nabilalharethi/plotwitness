# Ask your data with a local model

Ask **“Which language made the biggest leap from Layout 2 to Layout 4?”** A model on your computer suggests which calculation to run. Check the proposal, correct it if necessary and choose **Calculate**. PlotWitness reads the numbers from your table, draws the chart and shows the underlying values.

[Download Studio with local AI](https://nabilalharethi.github.io/plotwitness/PlotWitness-Local.zip) · [Try the browser version with English rules](https://nabilalharethi.github.io/plotwitness/studio.html#ask)

## First run

1. Install [Python 3.10 or newer](https://www.python.org/downloads/) and [Ollama](https://ollama.com/download). Start Ollama. On Linux, run `ollama serve` in another terminal if the service is stopped.
2. Download a local chat model once. Try `ollama pull qwen2.5:1.5b`. The [model](https://ollama.com/library/qwen2.5:1.5b) is a separate download. The ZIP contains the launcher, Studio, notices and instructions.
3. Extract the entire ZIP. Open a terminal in the extracted folder. On Windows, you can right-click the folder and choose **Open in Terminal**.
4. Run the command for your computer and leave the terminal open.

| Operating system | Command |
| --- | --- |
| Windows | `py plotwitness_local.py` |
| macOS or Linux | `python3 plotwitness_local.py` |

5. The local page opens in your browser. Select **Connect Ollama**. If several models appear, choose one under **Question mode**.
6. Ask the question above and click **Interpret**. Look for **Largest increase**, **From** Layout 2, **To** Layout 4. Adjust any wrong fields. Click **Calculate**. The French row went from 11 to 19, a gain of eight correct answers.
7. Choose **Show calculation and exact values** to inspect the proposed and final selections. Select a different comparison under **Change endpoints** to see whether the conclusion holds.

Press Ctrl+C in the launcher terminal to stop the local page. Ollama runs separately. The public website, ordinary offline workspace, shared HTML figures and original desktop release work independently of Ollama.

![Studio after confirming the proposed comparison. French leads with a gain of eight and the chart shows the source values 11 and 19.](../docs/local-ai.png)

## Use your own data

Close the question window. Choose **Open data**, paste your table and select one label and two to eight numeric measures. Reopen **Ask the data**. Changing the data resets question mode to English rules. Select your model again to opt in for that table.

Try **“Show me how Arabic stacks up against Swedish”** in the bundled example. The proposal should compare Arabic with Swedish across all four measures. A model can also interpret other languages. Try **“Vad är medianen för varje kolumn?”** and verify that **Median by measure** is selected. Language quality varies by model. The interface and calculated answers use English.

The [available calculations](STUDIO.md#ask-the-data) cover increases, decreases, absolute changes, rank movements, single-column highs and lows, means, medians, unusual profiles, two-row comparisons and a row against the median. A plan can also request evidence for the previous result or test another comparison. These descriptive calculations cannot establish causes, predict the future or prove significance.

## What stays on this computer?

- The launcher serves one page on `127.0.0.1` using a temporary port. The browser starts in English rules mode. It contacts Ollama only after you connect through the launcher.
- PlotWitness sends the question, row names, measure names and the previous operation to Ollama at `127.0.0.1:11434`. Table cells, source files, past questions and answers stay out of the model request. Labels and questions can still contain private information.
- Use a trusted local Ollama installation. The launcher filters remote models and checks the selected model before each question. You can also [disable Ollama cloud features](https://docs.ollama.com/faq#how-do-i-disable-ollamas-cloud-features) with `OLLAMA_NO_CLOUD=1` and restart Ollama. Model downloads require an internet connection.
- PlotWitness checks the model’s [structured output](https://docs.ollama.com/capabilities/structured-outputs) against the active table. A valid plan can still misunderstand you. Confirm the selections and compare any English rules suggestion. A rejected plan leaves the previous result unchanged.
- The latest 30 questions stay in tab memory. **Clear** returns to the example. Exports omit the question history and model selection. Review shared figures carefully because they include plotted data.

## Troubleshooting

| What happened | What to do |
| --- | --- |
| Only **Local AI setup** appears | Launch the Python file and open the address it prints. Double-clicking `studio.html` opens the standalone edition. |
| No model appears | Run `ollama list`, check that a local model is installed and refresh. Choose a chat model that supports structured output. Embedding and cloud models cannot interpret questions here. |
| A question times out or gives a bad plan | Try explicit labels from **Table labels**, choose **Review English rules instead** when offered, or change **Question mode** to **English rules**. Cancel discards the response. Ollama may finish computing in the background. |
| The browser did not open | Copy the printed local address into a browser on the same computer. Use `--no-browser` to start without opening a tab. |

## From a source checkout

From the repository’s `PlotWitness` folder, run `npm ci` and `npm run build`. Then run `python research/local/plotwitness_local.py` using Python 3.10 or later. The launcher uses the Python standard library. The normal browser tests use a simulated Ollama service so they can run without a model download.
