# PlotWitness research build

Extract the [offline ZIP](https://nabilalharethi.github.io/plotwitness/PlotWitness-Offline.zip) and [Run history](../site/runs.html). The source distribution also includes a [research example](../research/same-score.html), [paper](../research/PlotWitness-Answer-Order-Study.pdf) and [Python guide](../python/README.md). Extract the archive first. Open HTML files in a recent browser with JavaScript enabled.

## Reproduce the build

Use Python 3.12 in a clean virtual environment and Node 24. Run from the PlotWitness source folder. Dependency installation requires package access. Inference and downloads of model weights are unnecessary for these checks.

```sh
python -m pip install build twine numpy==2.3.5
python -m build --outdir dist python
python -m twine check --strict dist/*
python -m pip install --no-deps dist/plotwitness-1.0.0-py3-none-any.whl
python -m unittest discover -s python/tests
plotwitness-lab demo --db demo.db --out history.html
python integrations/facts_demo.py
python integrations/version_demo.py
python research/analyze.py
python research/rotation_view.py
npm ci --ignore-scripts --no-fund --no-audit
npm run build
npm test
```

[GitHub Actions](../../.github/workflows/static.yml) runs the JavaScript and Python suites and an Electron launch check on Linux, Windows and macOS. Linux also runs the browser recovery test and model comparison. Only a passing main branch build publishes the web app and the latest offline ZIP. The nested workflow examples are inactive in this repository layout. The [desktop instructions](../desktop/README.md) cover native packaging. The v1.0.0 release files are preserved as the original snapshot.

To run the browser checks, install Playwright in the Python environment and run `python test/recovery_browser.py` from the PlotWitness directory after building. The test uses an installed Chrome browser or the Chromium executable specified by `PW_CHROMIUM`. All records are simulated.

## Research checks

The [analysis](../research/analyze.py) uses the recorded answers in examples/order. It regenerates order-analysis.json and by-question.csv with a fixed seed, retaining all translations of a question together. The paired layout example uses original answer identities. To reproduce the PDF after regenerating the data, install ReportLab and supply a directory containing Lato_400Regular.ttf and Lato_700Bold.ttf.

```sh
python research/paper.py ./fonts ./study-copy.pdf
```

Check tables 1 and 3, the sample sizes, and the post hoc selection language against the JSON before circulating. The two samples reuse the same benchmark and model families. The draft reports an exploratory model evaluation. No participant study was run.

## Before any publication

- Keep the sibling Launch directory private. Check the included data and third-party notices, select an appropriate license for original work, and confirm the public project name and links with the author. Check the repository for personal files, databases, exports, credentials and model weights.
- The Python package has a Private classifier and the Node package has private set to true. There is no automatic upload step. Keep those protections in place during local testing. No package name reservation or public availability is implied.
- The 1.0.0 builds are for private testing. The Linux app passed a headless launch. The other native targets were checked as archives. Test on real Windows, macOS and Linux machines, including file dialogs and printing. Windows has no publisher certificate. macOS is ad hoc signed without notarization. Use the HTML fallback if a system blocks a build.
- The 16-language main app supports inspecting translated cases. Run history, Evidence, Reviewer study, the guide and the Python reports currently use English. Ask reviewers to trace an individual loss, compare the same item across translations and explain the total score. Record task completion and interpretation errors separately.
