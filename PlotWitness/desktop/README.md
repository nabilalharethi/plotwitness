# PlotWitness desktop preview

Extract the entire ZIP into its own folder. Keep the executable and supporting files together. No account, model downloads, Python or Node installation is needed to use the app.

| System | Archive label | Open |
| --- | --- | --- |
| Windows x64 | Windows-x64 | PlotWitness.exe |
| Linux x86-64 | Linux-x64 | Run `./PlotWitness` from the extracted directory in a graphical session |
| Mac with M-series chip | macOS-AppleSilicon | PlotWitness.app |
| Mac with Intel chip | macOS-Intel | PlotWitness.app |

This private preview has no Windows publisher certificate. The Mac app is ad hoc signed locally and has no Apple Developer ID or notarization. Linux needs a compatible graphical environment with GTK and Chromium sandbox support. If your system blocks a build, keep OS protections enabled and open the included **PlotWitness.html** in a recent desktop browser. This copy has the same examples and analysis tools. Build the current source with `npm ci` and `npm run build` in `PlotWitness/` to generate `site/index.html`.

## Source review

Select **Evidence** to inspect paired answers alongside referenced text. The **Reviewer study** tab offers eight synthetic tasks with a session export. Run history, Evidence and the study use English. The same browser tools are in site/evidence.html. The desktop ZIPs are named PlotWitness-1.0.0 followed by the platform label.

## Run history

Choose **Run history** in the toolbar. Compare two columns from four saved models on 1,024 aligned cases. Select a case to inspect its other translations. Load your own snapshot with the JSON file control. Use [the Python guide](../python/README.md) to create it with plotwitness-lab. The desktop page reads local snapshots. SQLite recording and model inference run separately in Python. The history view and its embedded guide are in English.

## Paired comparisons

In **Questions**, the last column shows p-values from a paired test grouped by passage. Per-language results are Holm adjusted. The overall row uses a single unadjusted test. Select **Answer order** and change the sample selector from **All** (64 questions) to **Pilot** or **Replication** (32 questions each). The navigation, model totals, language list and summary export follow the selected sample. The CSV buttons always download the complete, pooled runs.

## Study overview

The default study opens with 16 translations of 900 parallel questions. Select the language in the output sheet independently of the interface. Expand **Check predictions** for a blank CSV for that language. The two tabs, **Questions** and **Answer order**, use different model pairs and have different sample sizes. The [research notes](../docs/WORLD.md) cover both.

## Get oriented

- The toolbar selector switches studies. The left grid lists question IDs and the right pane shows the selected translation and scores. Drag the divider to adjust the width. Click a language cell or use the arrow keys in the grid.
- In the results table, select a language for its audit. Choose a question ID there to return to the supporting text. Use **Answer positions** for the option frequencies across all questions, even when the grid is filtered.
- Choose **Open pair…** to compare two saved CSV runs or two Vega-Lite charts. Select **Save report** to keep an HTML summary. Keep your inputs separately. Imported data are held in memory and closing the app ends the session.
- Use Ctrl or Command with +, - or 0 to zoom or reset. With a small screen, use the browser version for a stacked view.

The app reads the same self-contained page from disk on each platform. The renderer is sandboxed with Node access disabled. The shell blocks HTTP and WebSocket requests from the page. A short list of source links can open in your default browser. There is no updater or model server. Electron and Chromium notices ship next to the executable.

## Build from source

Use a Unix build host with Python 3.11+, Node 22.12+, npm, zip and unzip. The Python packager can build all four ZIPs. On Windows, use a Linux build environment for packaging. The JavaScript app and smoke checks also work directly from a checkout.

```sh
npm ci --ignore-scripts
npm run build
npm test
python desktop/package.py --download --cache ../runtimes --out ../release --target win32-x64 --target linux-x64
python desktop/package.py --download --cache ../runtimes --out ../release --target darwin-arm64 --target darwin-x64 --sign-tool rcodesign
```

[Electron 45.8.2](https://github.com/electron/electron/releases/tag/v45.8.2) ZIPs are verified against pinned SHA-256 digests before extraction. Omit `--download` to use a populated cache offline. Mac packaging uses [rcodesign 0.29.0](https://github.com/indygreg/apple-platform-rs/releases/tag/apple-codesign%2F0.29.0) without an identity or timestamp server. On a Mac the script also runs Apple's codesign verifier. See the [Electron packaging guide](https://www.electronjs.org/docs/latest/tutorial/application-distribution) and [signing guide](https://www.electronjs.org/docs/latest/tutorial/code-signing) before public distribution.

## Release checks

The optional **Desktop launch checks** workflow can run the packaged page on three host operating systems when manually started. It does not publish artifacts or test signing policies. On a matching host with Python 3.11+ you can run the same check with the official Electron ZIP in your cache.

```sh
python desktop/native_check.py --cache ../runtimes --download
```


The packager checks ZIP integrity, binary architecture, notices, app resources and byte equality of the bundled page with the portable copy. On macOS it also checks helper executables, local signature page hashes, resource seals and symlink preservation. These checks do not establish publisher identity or test OS launch policies.

Use a stock Electron executable from the matching runtime for a disposable launch test. The test opens a real BrowserWindow, changes language and study, and checks that Node globals stay hidden. The temporary test harness is excluded from distributed runtimes.

```sh
python desktop/smoke.py /path/to/electron
# Linux headless runner
python desktop/smoke.py /path/to/electron --ozone-platform=headless --disable-gpu
```

Before a public release, extract on each OS, launch, switch studies, check the Arabic view, import and export local files, print, resize and reopen. Check both Mac architectures. Record launch and dialog behavior separately from automated test results.
