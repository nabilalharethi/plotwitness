# Private preview 1.0.0

Open PlotWitness/research/same-score.html first. Ask what changed when two layouts both scored 277. Compare the 258 losses with the 258 gains. This particular pair emerged after looking at the results. Read the full analysis in PlotWitness/research/PlotWitness-Answer-Order-Study.pdf.

Next open PlotWitness/site/runs.html to compare four models. The same view is in the main app under Run history. See PlotWitness/docs/RELEASE.md for clean build instructions. The newest LinkedIn draft in POSTS.md needs live links before use. Everything here is private.

## Support example

Start with PlotWitness/reports/support.html. The sample uses invented ticket text. Select Swedish and open T01. Ask the viewer to explain why the model fails the five-point release check even though the total rises. Then open PlotWitness/reports/paired.html to investigate an actual 16-language model comparison.

For a reproducible developer demo use PlotWitness/python/README.md. The wheel can be installed from disk. Keep the Launch directory outside any future public repository. No GitHub workflow, external message or package publication has been triggered.

In the desktop app, choose Answer order and move between Pilot, Replication and All. Record whether the viewer can distinguish a change of letter from a change of answer text. The new draft in POSTS.md is ready for private review. The previous draft refers to the pilot only.

## Earlier examples

Open PlotWitness/site/index.html. In the first study, choose Spanish and filter to Pass → fail. Switch to Answer order, select English and open B006. For mT0-base, compare the first and third layouts. The model picks a different answer even though the question and all four answers are unchanged.

To try your own model, go back to Questions and expand Check predictions. Fill the prediction column for any subset of the template and open it locally. Read PlotWitness/docs/WORLD.md for the two protocols, the raw counts and the limitations. Use PlotWitness/docs/desktop.png and PlotWitness/docs/answer-order.png as the images for this version. The 0.8 LinkedIn draft covers the first sample. The two clips and Answer-positions.png show earlier versions.

The four ZIPs use the same local build. Archive checks covered all four targets. The Linux shell was exercised headlessly. Allow time for hands-on testing on Windows, Mac and Linux, including save dialogs, display scaling and printing. Resolve publisher signing and Mac notarization before offering public desktop downloads.

# How people will find PlotWitness

Nabil, start with the people who already review interactive charts. If a Python developer asks “How do I test an Altair chart after changing a filter?”, the tutorial answers a concrete question and gives them a working comparison.

## What is in this release

- **PlotWitness** contains the code, tests, sample reports, offline desktop app, social preview and GitHub workflows. Only this folder belongs in the source repository.
- **Launch** contains these private planning notes, draft messages, a URL helper and two silent walkthroughs. Both clips show the earlier interface. Use the 28-second PlotWitness-Belebele.mp4 for the real model comparison and the 19-second PlotWitness-LinkedIn.mp4 for the synthetic ranking example. Keep this folder outside the public source tree. No releases, posts, external messages or uploads to GitHub have been made.

## While private

Open the offline desktop app from the source folder at `site/index.html`. At Linnaeus University, show it to two classmates who use Python or visualization tools and one developer who maintains a dashboard. Ask them to find the difference without hints. Watch whether they can reproduce the example in under a minute, then invite them to try an approved, non-sensitive chart pair. Record failures before changing the interface.

Start the real reading study with the earlier **Belebele · mT0** example. Ask someone to find a question that improved in English and got worse in another language. Count how many steps it takes them to find the translated question and identify both model choices. Ask what the 95% interval tells them. The methods are in `docs/BELEBELE.md`. The app uses real predictions from two mT0 models for this study. Give the data authors credit when sharing screenshots or extracts.

For the synthetic paired test, open **Answer changes**. Tell the reviewer that both runs scored 75% and ask whether all the same items passed. Can they identify a lost pass, explain what offset it and find the corresponding chart? The full example contains eight losses and eight gains. Use **Open pair…** and **Save answers CSV** for a local template. The included video covers the separate **Model rankings** example.

For a data trial, ask someone to find Arabic and Support in **Language (32)** and **Task** while leaving the menus in English. Compare the result with Arabic across all tasks. Try the CSV template with one language name the example does not include.

For a second trial, ask a Swedish or Arabic speaker to open a saved report and change its interface language using the globe. Ask them to explain which numbers changed when they switched language. The data should stay identical. Check that the **Interface language** and the **Language** filter feel distinct. Ask fluent readers to review menu labels, error messages and the wording of the interpretation before a public launch.

A quick question to ask after the trial is “Which check would you keep in your own project?” An unsupported chart is as useful a finding as a successful demo.

## When you choose to publish

1. **Prepare the repository.** Use the name `plotwitness` under your chosen account. Verify naming, rights and the project license before describing it as open source. The draft package is private and UNLICENSED. Update the README status and selected license metadata in the package and lockfile. Keeping npm private until you choose to release a package is fine.
2. **Verify the public inputs.** Only include approved public examples and synthetic data. Review `examples`, `reports` and `site`. Run `npm ci --ignore-scripts`, `npm run build`, `npm test` and `npm run bench`. Publish the contents of the PlotWitness folder, including its hidden .github directory, as the repository root.
3. **Publish the demo separately.** In Settings → Pages select GitHub Actions. Run the included **Publish PlotWitness demo** workflow manually from the default branch. It builds the demo, tutorial, preview image and sitemap in `_site`. A push alone will not publish Pages. Confirm the real deployed URL before sharing. A public Pages link is discoverable by others.
4. **Give GitHub visitors a short route.** Add the website URL to About, insert the hosted demo and tutorial links at the top of the README, upload `docs/preview.png` under Social preview and pin the repository to your profile. Add a link to the public demo from your portfolio, if you want to make that change. No edits to nabil.se are required for the project to work.
5. **Test as a visitor.** From a signed-out desktop and a phone, open the links, navigate the examples, run the JSON demo, download a report and confirm a shared example link opens on the expected view. The build was tested locally with automated DOM and worker checks. Live deployment and device review remain unverified.

## Suggested repository metadata

**Description**

Compare multilingual predictions by ID, inspect lost passes, and test interactive Vega-Lite and Altair charts offline.

**Topics**

`vega-lite` `altair` `data-visualization` `regression-testing` `chart-testing` `data-quality` `python` `javascript` `interactive-visualization` `model-evaluation` `multilingual-nlp`

**Search-focused tutorial**

“How to test interactive Altair charts in Python” is included in the Pages build. It uses a tiny order dataset and a passing Python regression test. Use the actual tutorial URL when answering a relevant question and disclose that you built the tool. A sitemap can help discovery after publication. It cannot guarantee indexing or rank.

## First two weeks

| When | Action | What to learn |
| --- | --- | --- |
| Day 1 | Publish the approved repo and working demo. Share the attached video on LinkedIn with the opening-view link. | Can viewers explain why the winner flips? |
| Day 3 | Share the Python tutorial in [Altair Show and tell](https://github.com/vega/altair/discussions/categories/show-and-tell) after reviewing its current community guidance. | Can an independent user export a pair? |
| Day 5 | Respond to questions, reproduce one report and improve the example that confused people most. | Which chart pattern blocks adoption? |
| Days 7–10 | If the numeric example is useful to maintainers, share the distinct axis example in [Vega-Lite Show and tell](https://github.com/vega/vega-lite/discussions/categories/show-and-tell). Avoid duplicate announcements. | Which versions, transforms or encodings are unsupported? |
| Day 14 | Review GitHub Insights → Traffic, feedback and external examples. Record the numbers while available. | Did anyone run it twice or keep a check in a project? |

**Proposed targets for the first two weeks** are five independent trials, three shareable chart pairs and one retained regression test. These are goals, with no claim about current traction. The offline desktop app has no tracking. Repository traffic is a separate signal and does not tell you how many people ran a comparison. Ask testers for voluntary feedback.

If traffic is low, revisit where the tutorial is linked. If visitors arrive but cannot use the tool, inspect unsupported charts and simplify the export steps. If people try it once but never return, prioritize a workflow they can run in their existing test suite.

## Fill in the links

Use the drafts in POSTS.md. Once the repository and demo exist, run the optional helper in this Launch folder. Replace the two bracketed arguments with real HTTPS URLs, without brackets.

```sh
node prepare-links.mjs [repository-url] [demo-url]
```

The helper writes a local `READY-TO-REVIEW.md` and refuses to overwrite an existing one. It neither contacts a website nor posts a message. Check the finished links before sending anything.

## Guidance and sources

- [GitHub topics and discovery](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics)
- [Repository traffic and the 14-day window](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository/viewing-traffic-to-a-repository)
- [Social preview images](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview)
- [GitHub Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
- [Pinning a repository](https://docs.github.com/en/account-and-profile/how-tos/profile-customization/pinning-items-to-your-profile)
