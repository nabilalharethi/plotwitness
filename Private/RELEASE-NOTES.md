# PlotWitness 1.0.0

A local workspace for checking model answers, citations and interactive charts.

**Start in your browser.** Download PlotWitness-1.0.0-Offline.html and open it locally in a recent browser with JavaScript enabled. Choose Evidence and open English H02. See whether the sentence cited by the model actually supports its answer.

- Compare saved answers side by side and inspect related translations across 16 languages.
- Check short claims against approved answers and source IDs. Flag disputed cases for follow-up.
- Explore two answer layouts with the same score and 516 changes in correctness.
- Try eight simulated human-review decisions using plain and highlighted citations.
- Use Python to evaluate a local model, keep run history in SQLite or set CI limits.

The smaller Evidence and Same-Score HTML files work on their own. The PDF is an exploratory research draft. The complete source ZIP includes setup, test data, attribution and the user manual in site/guide.html.

## Scope

Evidence checks structured values against curated keys. It cannot verify arbitrary text. The demo has four fictional questions in 16 translations. The human-review exercise is a pilot instrument. No participant outcomes are claimed. Reports can include case-level data. Keep sensitive exports private.

## Compatibility

Use the browser build on Windows, Linux or macOS. Run history, Evidence and the study use English. Python tooling requires Python 3.10 or later. Open an issue with your operating system, browser, example ID and a minimal public reproduction.
