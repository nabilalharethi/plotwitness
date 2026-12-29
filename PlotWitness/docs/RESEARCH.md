# Which filter changed the answer?

## New in 0.6

The [three-language Belebele experiment](BELEBELE.md) extends the constructed chart fixtures with predictions from two frozen multilingual encoders. Its question inspector links the same source item across English, Swedish and Modern Standard Arabic. Inspect the 24 cases where the English result improved while a Swedish or Arabic result declined. All three aggregate point estimates increased in this experiment.

## The problem

An engineer refactors a model evaluation dashboard. The default chart still ranks the models in the same order. Every language on its own looks right, as does each task. A reviewer who checks Swedish support cases finds a different winner. Where should they look first?

PlotWitness explores one narrow question. Given two versions of an interactive chart with the same records and the same finite controls, which combination first changes the compared data marks, and what small example lets a colleague reproduce the change?

## Where this fits

This is a focused review of relevant work. It does not establish priority, exhaustive coverage of the literature or demand for this exact tool.

| Work or tool | What it contributes | Consequence for PlotWitness |
| --- | --- | --- |
| [Satyanarayan et al., Vega-Lite](https://vis.csail.mit.edu/pubs/vega-lite/) | A grammar for interactive graphics | Begin with named scalar variables in a shared declarative format. Broader selection grammars remain future work. |
| [Vega-Lite input bindings](https://vega.github.io/vega-lite/docs/bind.html) and [Vega View API](https://vega.github.io/vega/docs/api/view/) | Controls, signals, dataflow evaluation and SVG output | Run the chart engine and retain observable marks for each tested assignment. |
| [BackViz](https://johnguerra.co/students/2018NycholBazurtoBackViz/) | Interaction descriptions, screenshot comparisons and change reports | Interactive visualization regression testing already exists. Our prototype derives test inputs from domains and compares reported mark values. BackViz addresses visual changes that this method can miss. |
| [McNutt, Kindlmann and Correll, Surfacing Visualization Mirages](https://arxiv.org/abs/2001.02316) | Analysis can mislead at multiple stages in a visualization pipeline | A disagreement merits investigation. It cannot determine which conclusion is right. |
| [Chen et al., VizLinter](https://arxiv.org/abs/2108.10299) | Rule-based diagnosis and repair of visualization design problems | A candidate edit here is evaluated against a reference implementation under checked inputs. No design rules or automatically applied fixes are assumed. |
| [Microsoft VisEval](https://github.com/microsoft/VisEval) | Evaluation of visualization generation methods | A future study can test chart edits from AI tools alongside human edits. This prototype does not assess an LLM or infer intent from a prompt. |
| [NIST SP 800-142, Practical Combinatorial Testing](https://csrc.nist.gov/pubs/sp/800/142/final) | Interaction faults and combinations of factors | Measure which faults require several controls. The current ordered prefix has no pairwise covering-array guarantee. |
| [Zeller and Hildebrandt, Simplifying and Isolating Failure-Inducing Input](https://www.st.cs.uni-saarland.de/publications/details/zeller-tse-2002/) | Reduction of failure-inducing input by testing subsets | Preserve both observed outputs at a failing view and agreement of all earlier checks. Report when the search runs out of budget. |

The contribution to test is the combination of three steps in one review artifact. Find a disagreement that survives single-filter checks, retain a reduced case with both outputs, and see which one-edit reversions also restore agreement across the rest of the checked grid. These are engineering choices. Empirical evidence is needed to show that reviewers benefit.

## Version 0.2 numeric comparison

The original approach left two blind spots in the fixture suite. Strict mode now augments each description with the numeric fields directly bound to continuous positional channels and the direction in which a larger value moves on each scale. It derives the scale mapping at runtime so a descending domain can also trigger a mismatch. A width-only change should leave this result alone.

A first attempt used exact JavaScript number strings. Equal means of 75% produced 0.7499999999999997 and 0.7500000000000002 on one fixture because of floating-point accumulation order. Twelve significant digits remove that incidental mismatch. This is a fixed precision choice. Applications that care about smaller differences should choose explicit fields. Indirect position expressions, color, overlap and gestures remain open issues.

## Reproducible pilot

Run `npm run bench` for the table or `node bench/run.js --json` for the full data. The harness asserts the expected depth of the first difference in each case. Its two restricted strategies are computed from the same complete run to avoid changing chart execution order. It measures **detection by sets of inspected states**, without measuring duration or simulating human reviewers.

| Designed cases | Opening only | Opening + one changed control | Full grid, labels | Full grid, strict | One tested reversion restored label agreement |
| --- | ---: | ---: | ---: | ---: | ---: |
| 14 changes visible in mark descriptions | 3 | 7 | 14 | 14 | 11 |
| 4 style-only controls | 0 | 0 | 0 | 0 | 0 |
| 2 label-only misses | 0 | 0 | 0 | 2 | 0 |

Counts represent chart pairs flagged, except for the last column, which counts pairs with a successful reversion. The 14 examples deliberately include 3 immediate, 4 single-control, 5 two-control and 2 three-control failures. The table therefore reflects the design of the suite. Reporting a general accuracy or expected improvement from it would be misleading. Twelve positive cases share a synthetic template. The other two are the model and penguin examples. All defects were injected by the project author. None were discovered in external production systems.

The four controls change bar color, canvas width, background or axis font size. The two misses are important. Reversing the quantitative axis leaves the mark descriptions unchanged. A change of 0.0001 per row disappears under integer formatting. The automated test suite separately shows how raw datum fields expose a small numerical difference. Geometry and user interpretation require additional checks.

### Model example

The version 0.4 model example contains 32 languages, two tasks, two fictional models and 10 synthetic trials per combination. Cedar passes eight of 10 in every group. For Swedish support tasks, Reed passes nine under final grading and six under draft grading. In the Arabic support group Reed passes 10 and five. Each affected language has the opposite change on Search. Pairing languages with complementary changes preserves each task total as well.

The opening view, all 32 language totals and both task totals agree. The two charts differ in 48 of the 64 joint views. The remaining 16 joint views cover eight unchanged languages. The two charts disagree on the winner in all 48 changed cases. We constructed these outcomes to test whether a change of score field can be hidden in the totals. The dataset contains no prompts, language understanding tests or real model output. Each row represents a score. A separate calculation in the test suite checks the mean for both models and both grading fields against every rendered view.

The ordered search reaches its first discrepancy in view 36 of 99. The reduction found 29 rows in 216 subset probes on the pinned version, followed by a final replay. The test suite also removes each of those 29 rows independently and verifies that the preservation condition fails. The rates in this comparison use **formatted descriptions**. The reduced data do not recover the original denominators, distribution, confidence intervals or every later output. They serve only to reproduce a discrepancy.

### Paired classification outcomes

What would a reviewer miss by inspecting every bar? The [answer example](../examples/answers/labels.csv) has four synthetic trials for each of 32 languages and one model. Each run passes three trials per language. Eight groups trade one previously correct prediction for one new correct prediction. The result is 96 passes in each run, eight losses and eight gains. All 66 rendered views agree. Eighteen views cover at least one changed outcome because each affected language appears under two task settings, and both overall views include all eight affected languages.

A trial pairs a reference and a candidate prediction on the same item. Each prediction is scored against one expected label after trimming and NFC normalization. A loss is a transition from 1 to 0 and a gain from 0 to 1. In a group of n pairs, the change in percentage points is 100 × (gains − losses) / n. Retaining both counts distinguishes an unchanged group from one where gains cancel losses.

These designed cases test the software. They cannot establish linguistic competence, estimate model performance or show that a measured difference generalizes. The audit assumes items are aligned and labels are reliable. A label check cannot assess paraphrases or the quality of generated prose. The [saved report](../reports/answers/report.html) shows group counts. Use the desktop example to inspect individual predictions.

### Palmer Penguins example

Using the CC0 [Palmer Penguins dataset](https://github.com/allisonhorst/palmerpenguins), the reference requires both the specified island and sex to match. The modified chart accepts either when both filters are set. At Biscoe and female the reference contains 22 Adelie and 58 Gentoo. The candidate contains 95 Adelie, 34 Chinstrap and 124 Gentoo. Six joint views differ and six other views agree. The saved report skips reduction because preserving counts exactly can retain most records.

The optional Python demo also checks an equivalent rewrite of two sequential filters into one conjunction. The two implementations agree on all twelve combinations. Then it introduces the disjunction mistake.

## Next experiment

1. **Collect real examples first.** Recruit maintainers who can supply an old version, a revision and a small redistributable table. Record intended differences before looking at tool output. Start with five externally authored pairs. Keep unsupported charts in the denominator.
2. **Independently verify expected values.** Use a separate data query or manually computed table per relevant state. Ask two reviewers to adjudicate ambiguous changes. Label disagreement, actual defect and severity separately.
3. **Compare workflows.** Counterbalance tasks across reviewers. Give one condition ordinary chart review with screenshots and code diffs and another the same material plus PlotWitness. Use different cases per condition so the same person never solves a case twice. Include a reversed scale and a harmless title edit.
4. **Measure outcomes.** Primary measure is correct diagnosis within a fixed ten-minute task, judged using the independent table. Track time to reproduce, missed defects, unnecessary investigation of intended edits, perceived confidence, and the number of examples another person can replay. Pilot the timing and estimate variability before choosing a sample size for a larger study.
5. **Decide on expansion.** Prioritize the most common unsupported pattern in those cases. Consider pairwise covering arrays for wide domains, coverage for indirect scale expressions and fresh-session event replay. Evaluate any learned ranking of risky states against deterministic ordering on unseen repositories with equal budgets.

## Architecture notes

The product of domain sizes grows quickly. For a state budget B and M marks per view, both sides run up to B states. Sorting takes O(M log M) per side per view, in addition to the chart runtime. Stored results occupy O(B × M) entries plus any SVG strings. Diagnosis reruns up to twelve candidates. Each reduction probe recompiles a pair and may revisit every state through the first failing view. For large inputs, use terminal-only mode, `--no-reduce` and `--no-explain` first.

The state order is deterministic for the supported parameter domains. A single Vega view per side is reused during a scan. Programmatic signals bypass browser event handlers. Interaction history, locale, time zone, nondeterministic expressions and library changes can affect replay. Freeze dependencies and keep fixtures deterministic.
