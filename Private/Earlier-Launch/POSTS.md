# PlotWitness launch drafts

Use only after the links are live. Replace all template fields manually or use the included URL helper.

## README opening

[Try the model comparison]({{DEMO}}#order/B006/en) · [Test your own charts]({{DEMO}}#own) · [Python tutorial]({{DEMO}}how-to-test-altair-charts.html)

## LinkedIn · PlotWitness 1.0

I got the same score twice and almost none of the same questions right.

I tested mT0-small on 64 reading questions in 16 languages. I kept each passage, question and set of answers fixed and rotated the order of the four choices.

Two layouts caught my attention. In both, the model scored 277 out of 1,024. Only 19 cases were correct in both layouts. It lost 258 correct answers and gained 258 others.

That is why I built Run history into PlotWitness. I can pick two runs, see exactly which cases changed and follow the same question across translations.

I spotted this particular pair after reviewing the scores. The research draft covers all four layouts, two mT0 models and the limits of this small sample. The 16 translations of each question are related.

When you review a model update, which lost answers would make you stop the release?

Try the four-model comparison at {{DEMO}}runs.html

Read the study at {{REPO}}/blob/main/research/PlotWitness-Answer-Order-Study.pdf

#MachineLearning #ModelEvaluation #DataVisualization

## LinkedIn · PlotWitness 0.9

What would you do if a model got 473 more questions right, but missed 1,791 questions your previous model answered correctly?

I built PlotWitness to find those questions.

I compared MiniLM and E5-small as answer rankers on 900 Belebele questions in 16 languages. The total accuracy improved by 3.28 percentage points. Underneath that number were 2,264 gains and 1,791 losses.

In a separate experiment, I took 64 questions and rotated the same four answers through every position. Across 1,024 question-language cases, mT0-base changed its selected answer at least once in 794. The first 32 questions showed a change rate of 71.1%. On 32 new questions from different passages, it was 84.0%.

That difference between samples is why I kept both visible in the app.

I’ve also added a Python package that can test a developer’s own model, generate an offline report and stop a build if too many previously correct answers are lost.

Which errors would you want a model update to catch before release?

Try the second sample at {{DEMO}}#order/B012/en/replication
Read the method and limitations at {{REPO}}/blob/main/docs/WORLD.md

#MachineLearning #ModelEvaluation #HumanAIInteraction

## LinkedIn · PlotWitness 0.8

I kept the question, passage and four answer choices identical. Then I moved the correct answer to another position.

Would the model still pick the same answer?

I built an experiment into PlotWitness using 32 Belebele questions in 16 languages. For each of the 512 cases I rotated the answers through all four positions and tracked the text the model chose, even when its letter changed.

mT0-base changed its answer at least once in 364 cases. It got 183 right in the original order, and only 72 of those stayed correct across all four layouts.

Try question B006 in English. Compare the second layout with the third. The model picks B both times, but only one of those answers is correct.

It's a small, deliberately balanced sample. I’d like to know how often teams test answer order before relying on a multiple-choice benchmark.

Explore B006 at {{DEMO}}#order/B006/en
See the method and limitations at {{REPO}}/blob/main/docs/WORLD.md

#MachineLearning #ModelEvaluation #DataVisualization

## LinkedIn · PlotWitness 0.7

The larger model got 259 more answers right. It also missed 406 answers the smaller model had right.

I built PlotWitness to see which questions were hidden inside that average. I compared mT0-small and mT0-base on the same 900 Belebele questions in English, Swedish and Arabic.

Try B029. It asks about a castle. The larger model fixes the Arabic answer and loses both the English and Swedish answers. I found 53 questions where the change went in opposite directions across languages.

One detail I want to test next is answer order. In Swedish, the smaller model picked B 496 times, even though B was correct only 251 times. Would it still choose the same answer if I moved it to another position?

I used one fixed prompt and option order. Both the training mixture and the benchmark draw on FLORES-200, so some passages may have appeared during training.

Explore the question at {{DEMO}}#qa/B029/en

Read the method or try your own pair of CSVs at {{REPO}}/blob/main/docs/QA.md

#MachineLearning #DataVisualization #HumanComputerInteraction

## LinkedIn · Real model comparison

49 more right answers. 360 previously correct answers lost.

I compared MiniLM and E5-small on 900 Belebele questions in English, Swedish and Modern Standard Arabic. I used the encoders to rank four answer options by similarity to a passage.

The most interesting question in PlotWitness is the first one. It asks about playing an accordion. Switching encoders fixed the English and Swedish answers and broke the Arabic one.

I found 78 questions where the direction of change differed across languages. On 24, English improved while Swedish or Arabic got worse.

Both approaches scored close to the 25% chance baseline. The uncertainty intervals for changes include zero. The open question for me is whether stronger question-answering models show similar patterns.

You can inspect each prediction and its translation in the browser, or compare your own CSV files locally.

Try the accordion question at {{DEMO}}#belebele/B001/en

Code and methods at {{REPO}}/blob/main/docs/BELEBELE.md

Dataset by Bandarkar et al. at https://huggingface.co/datasets/facebook/belebele

## LinkedIn · Paired answers

Both versions scored 75%. Which eight answers did we lose?

I built a small experiment in PlotWitness with 128 invented classification trials across 32 languages. Every single chart agreed, even after filtering by language.

When I lined up the answers, eight previously correct predictions had become wrong. Eight others had improved. The two changes cancelled out.

Try the Arabic example. Both runs got three out of four right. Can you spot the answer that changed from correct to incorrect?

PlotWitness can check saved labels locally, or use your own pass and fail scores. I also added a command-line option for teams that want to flag every lost pass.

Try the example at {{DEMO}}#answers/0

Source code at {{REPO}}

Which failures would you want to review before shipping a model update?

## LinkedIn · Model rankings

Two AI dashboards. The same 1,280 rows. Different winners.

I built a synthetic evaluation where both charts picked Cedar overall. They also agreed when I filtered by language or by task independently.

Then I selected Swedish and Support together.

Reed scored 90% in one chart and 60% in the other. Cedar stayed at 80%.

One chart was using draft scores. That is the kind of mistake I wanted PlotWitness to help a reviewer reproduce.

The browser demo lets you explore the failing view, test a proposed edit on a copy and compare your own Vega-Lite or Altair charts locally.

Try the opening view, then choose First difference.

{{DEMO}}#evals/all/all

I’m looking for a few public or synthetic chart pairs from people who maintain dashboards. What filter combination has surprised you in a real project?

## LinkedIn follow-up · 32 evaluation languages

I checked 32 language totals. Every one matched.

Then I split the same scores by task. In 48 of 64 combinations, a different model came out on top.

I built this synthetic case for PlotWitness to test a specific problem. A dashboard used draft scores in place of final grades. The errors cancelled out in the totals.

You can try the Arabic support example here. Switch Task to All and see what disappears.

{{DEMO}}#evals/ar/support

You can also import your own scored CSV locally. I’m interested in which combinations you check before trusting an evaluation dashboard.

## LinkedIn follow-up · Reviewing the same chart in different languages

I wanted a reviewer in Sweden and a reviewer reading Arabic to open the same chart comparison and point to the same difference.

So I gave PlotWitness a desktop-style interface and added 16 interface languages. You can save the exact filter combination as an offline report. Someone else can open it, switch languages and inspect the same numbers.

One design detail mattered more than I expected. In the model example, switching the interface to Swedish and filtering the data for Swedish tasks are two different actions. Only one should change the results.

Try selecting Swedish and Support in the example, then change the interface language beside the globe.

{{DEMO}}#evals/all/all

If you use dashboards in more than one language, which labels would you keep in their original form?

## Altair Show and tell

**Testing an Altair refactor across every dropdown combination**

I built PlotWitness while exploring how to test changes to interactive charts. This Python example has three orders and two dropdowns. Both versions show a total of 45 at the opening view. With SE and web selected, the intended result is 20 and the edited chart shows 45.

The example includes the independent calculation and a passing assertion for an equivalent refactor.

{{DEMO}}how-to-test-altair-charts.html

The current adapter checks unit charts with finite scalar controls. I would appreciate a small public example that shows where this approach breaks down, especially a filter pattern you use in a notebook.

## Vega-Lite Show and tell

**What should a chart regression test check when the mark labels agree?**

I made a comparison where two bar charts have identical mark labels, but one y-axis points in the opposite direction.

{{DEMO}}#axis/0

I added a strict check for direct numeric positions and continuous scale direction in PlotWitness. The first implementation flagged insignificant floating-point differences in a mean. Using 12 significant digits removes that noise in the example, with the tradeoff that smaller differences can disappear.

Which other changes in a Vega-Lite encoding have you seen slip through label-based tests? A small public example would be very useful.

Source and scope documentation are here.

{{REPO}}

## Portfolio card

**PlotWitness · Interactive chart regression testing**

Compare two versions of an Altair or Vega-Lite chart. Replay the first filter combination where they disagree, test an isolated edit and export an offline report.

[Try the demo]({{DEMO}}#evals/sv/support) · [View source]({{REPO}})

## Short invitation for a private pilot

I’m testing a tool that looks for differences between two versions of an interactive chart. Would you have ten minutes to try it with a synthetic example? I’m interested in where the workflow gets confusing. You don’t need to share your own data.
