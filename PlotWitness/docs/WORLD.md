# Cross-language checks and answer order

PlotWitness 0.9 · Private research build · Nabil Al-Harethi · 28 December 2026

## What the two tabs measure

| Workspace | Question set | Runs | Unit of analysis |
| --- | --- | --- | --- |
| Questions, default study | 900 questions, each in 16 languages | MiniLM and E5-small | 14,400 translation-specific pairs, 28,800 predictions |
| Answer order | 64 of those questions in two samples of 32, each in 16 languages and four layouts | mT0-small and mT0-base | 1,024 translation-specific cases, 8,192 predictions |

The two studies use different scoring methods. A translated question is paired with the same item in other languages. A rotated question is paired with itself. Treating every translation or layout as an independent question would overstate the evidence.

## Ranking four answers across 16 languages

The encoders compare question–answer text with the passage. The second encoder answered **473 more** items correctly overall. That total combines **2,264 gains** and **1,791 losses**. The first three languages reuse the checked predictions from the [original encoder run](BELEBELE.md). The other 13 use fresh inference with the same protocol and weights. Scores are cosine similarities. Accuracy under uniform guessing averages 25%.

| Language | CSV code | MiniLM correct | E5-small correct | Lost | Gained | Change in pp | 95% interval in pp |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| English | en | 255 | 260 | 113 | 118 | +0.56 | -2.77 to +3.88 |
| Swedish | sv | 249 | 278 | 124 | 153 | +3.22 | -0.44 to +6.79 |
| Modern Standard Arabic | ar | 245 | 260 | 123 | 138 | +1.67 | -1.78 to +5.26 |
| Spanish | es | 229 | 282 | 87 | 140 | +5.89 | +2.65 to +9.16 |
| French | fr | 242 | 281 | 98 | 137 | +4.33 | +0.91 to +7.66 |
| German | de | 246 | 286 | 98 | 138 | +4.44 | +1.22 to +7.67 |
| Portuguese | pt | 237 | 278 | 111 | 152 | +4.56 | +0.89 to +8.26 |
| Simplified Chinese | zh | 246 | 260 | 107 | 121 | +1.56 | -1.66 to +4.72 |
| Hindi | hi | 243 | 280 | 111 | 148 | +4.11 | +0.56 to +7.65 |
| Bengali | bn | 238 | 254 | 160 | 176 | +1.78 | -2.31 to +5.90 |
| Russian | ru | 251 | 290 | 110 | 149 | +4.33 | +0.90 to +7.76 |
| Japanese | ja | 267 | 304 | 117 | 154 | +4.11 | +0.55 to +7.67 |
| Korean | ko | 252 | 277 | 117 | 142 | +2.78 | -0.78 to +6.19 |
| Indonesian | id | 244 | 258 | 110 | 124 | +1.56 | -1.80 to +4.88 |
| Turkish | tr | 250 | 270 | 106 | 126 | +2.22 | -1.00 to +5.41 |
| Italian | it | 230 | 279 | 99 | 148 | +5.44 | +2.23 to +8.69 |
| All |  | 3924 | 4397 | 1791 | 2264 | +3.29 | +1.71 to +4.93 |

Denominators are 900 for each language and 14,400 overall. The combined accuracy changed from 27.2% to 30.5%. Changes use unrounded rates. Raw data are available for [MiniLM](../examples/world/mini.csv) and [E5-small](../examples/world/e5.csv), including all four scores. See the [complete results](../examples/world/study.json) and [aggregate report](../reports/world/report.html).

**431 of 900** questions had both a gain and a loss in different languages. On **71** of them English gained and at least one other language lost. The number of opportunities to observe opposing changes grows with the language panel. Comparing these counts directly with the earlier three-language totals would be misleading. On 3,554 language-specific items the models selected different wrong options.

The intervals use 10,000 paired bootstrap draws of 488 source passages with replacement using NumPy 2.3.5 and seed 20261228. Each draw keeps both encoders, all questions for that passage and all translations together. Denominators are recomputed for the sampled passages. Intervals are the 2.5th and 97.5th percentiles for each change. These are descriptive estimates with no multiple-comparison adjustment. They do not measure general language proficiency.

## Repeated options in the benchmark

Select **Repeated options**. After trimming surrounding whitespace, the strings in positions 2 and 4 are equal on B402 and B780 in each of the 16 translations. The detector flags 32 translated items. On B402, position 2 is the accepted choice, so selecting position 4 would receive no credit for the same text. B780 uses position 1 as the answer. A tied maximum is resolved by first position in both ranking runs.

The headline results retain the official key. Excluding both IDs in all languages leaves 14,368 items. The change goes from +3.285 to +3.334 percentage points. Check the [machine-readable findings](../examples/world/repeated.json) for the source link, original question number and position key. Neither ID occurs in the rotation sample.

## Paired tests across 488 passages

The [interactive review](../reports/paired.html) and [aggregate results](../examples/world/paired.json) use a separate two-sided test of zero change under within-passage model-label exchangeability. Each of the 488 source passages contributes its net gains. All translations and all questions from that passage swap model labels together. Of these blocks, 433 have nonzero net changes. The test assumes the block swaps are independent under the null. The [SDK](../python/README.md) counts exact sign assignments using integer arithmetic, with ties included.

The pooled change is +3.285 percentage points, with an unadjusted p-value of 0.00007385. For 16 language-specific tests, Holm adjustment leaves **Spanish** (adjusted p = 0.00816) and **Italian** (adjusted p = 0.01856) below 0.05. These tests are exploratory. Larger p-values do not demonstrate equal performance. The bootstrap intervals above are marginal and carry no multiplicity correction. A language can therefore have a positive interval and fail the adjusted test.

In the desktop app, **All 16** expands the table. The group values in the final column always use all 16 comparisons. Filtering the display does not recalculate the correction. The pooled result tests a different question from the language comparisons.

## What happens when only the order changes?

![Answer order and the selected option identities](answer-order.png)

A fixed question and passage can lead to different model choices if the same four answers move. The [option-order study by Pezeshkpour and Hruschka](https://arxiv.org/abs/2308.11483) motivated this control. We used four cyclic rotations instead of enumerating all 24 permutations. This balances how often each answer occupies each letter. It does not cover every pairwise or contextual ordering effect.

| Sample and model | Cases | Correct originally | Correct in all four | Same wrong answer | Changed answer | Same letter |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pilot · mT0-small | 512 | 135 | 0 | 1 | 511 | 292 |
| Pilot · mT0-base | 512 | 183 | 72 | 76 | 364 | 79 |
| Replication · mT0-small | 512 | 142 | 0 | 0 | 512 | 287 |
| Replication · mT0-base | 512 | 171 | 53 | 29 | 430 | 78 |
| Pooled · mT0-small | 1,024 | 277 | 0 | 1 | 1,023 | 579 |
| Pooled · mT0-base | 1,024 | 354 | 125 | 105 | 794 | 157 |

Each case is one question in one language observed across four layouts. Always correct, always the same wrong answer and changed answer partition these cases. A change includes moving between two wrong answers. Picking the same letter in all four layouts selects four different texts.

mT0-base changed its choice at least once on 71.1% of the pilot and 84.0% of the replication cases. Both samples show answer-order sensitivity, with a different observed magnitude. Across all cases, 229 of the 354 answers that started correct failed in at least one rotation. A further 363 initially wrong answers became correct at least once. Changing the order does not consistently help or hurt.

**Tokenizer sensitivity.** Both tokenizers emitted an unknown token for the character 큄 in the Korean passage for B258, once in each layout. We retained the original passage and included all examples in the main estimate. Dropping B258 across all languages leaves 779/1,008 changes for mT0-base (77.3%, compared with 77.5%) and 1,007/1,008 for mT0-small. The [machine-readable results](../examples/order/study.json) include this check. It measures the influence of the full question and cannot isolate a single character’s effect.

**Try B006 in English.** Select Answer order, then layout 3. The correct answer is the original fourth option. It is now under B. The row marker shows each model’s actual pick. The arrow sequence uses the original option numbers, regardless of where those answers moved. A filter matches a question if either model satisfies the condition. Select the question link to inspect the separate encoder results for that ID.

### Protocol and limitations

1. Start with the shared IDs B001 to B900. Order them by a deterministic digest of the study seed and ID, then take eight examples per original correct position, skipping already selected source passages. Freeze the 32 pilot IDs and exclude their source passages before selecting another 32 under the same balance constraint. Exclude ambiguous repeated answer text in any translation in the second sample. The same 64 IDs are used across languages. Selection does not depend on either model's predictions. The [selection function](../integrations/order_run.py) and [frozen IDs](../examples/order/study.json) are included.
2. Keep the English instruction template and original-language passage, question and answers from the [mT0 protocol](QA.md). Rotate answer texts left by 0, 1, 2 and 3. Letters A through D remain fixed. At the first decoder step take the largest of the four uncalibrated letter logits. The first tied letter wins. No fine-tuning, answer explanations or prompt search were used.
3. In the raw CSV, rotation is zero-based. The slot is one-based. Convert a predicted slot to an original answer number with `1 + ((slot - 1 + rotation) % 4)`. Compare that number with the original key, which never enters the prompt. Download the [small run](../examples/order/mt0-small.csv) or [base run](../examples/order/mt0-base.csv). The index and exact scores are retained.
4. The independent re-run of layout 1 disagreed with the earlier saved three-language predictions on 0 of 192 cases for mT0-small and 0 of 192 for mT0-base. The browser uses only the new four-layout runs for these results.
5. The 1,024 cases represent 64 distinct questions, translated 16 ways. The results are exploratory and prompt-specific. We cannot isolate linguistic ability or generalize an individual language ranking from 64 items. Because [xP3](https://huggingface.co/datasets/bigscience/xP3) includes FLORES-200 and [Belebele](https://arxiv.org/abs/2308.16884) uses FLORES-200 passages, prior exposure to passages is possible. Exact overlap is unknown.

## Reproduce results from the included files

Use Node 22.12 or newer, Python 3.12 and NumPy 2.3.5. Run from the project directory.

```sh
python integrations/belebele_stats.py examples/world --world
python integrations/order_stats.py examples/order
python -m pip install ./python
python integrations/paired_study.py
python integrations/repeated_options.py examples/world
npm ci --ignore-scripts
npm run examples
npm run build
npm test
node bin/plotwitness.js demo world --out plotwitness-out-world
```

The [question translations](../examples/world/questions.json) come from [facebook/belebele](https://huggingface.co/datasets/facebook/belebele/tree/c8e56b6fb6e58e7000e648ffb8828375ac7c059b/data). The [manifest](../integrations/world.json) records the source variant, language tag and digest for each file. Data are joined by source link, split and question number, then checked for matching keys. The [attribution and license](../NOTICE) describe the CC BY-SA 4.0 material. B-numbers are PlotWitness display IDs.

## Optional CPU inference

The UI replays stored outputs. Use new output folders for the commands below. Allow several GB of storage for the pinned model files. The first command installs Python dependencies. The ranking command downloads and verifies inputs unless cached. Use `--offline` with a populated cache. Add `--reuse` to reuse the original three languages as done for this release. The order commands permit downloading missing model files only with `--download`.

```sh
python -m pip install -r integrations/requirements-belebele.txt
python integrations/world_run.py --cache ../pw-cache --out ../rank-outputs --threads 5 --reuse
python integrations/belebele_stats.py ../rank-outputs --world
python integrations/order_run.py --wave pilot --cache ../pw-cache --out ../order-outputs/pilot --model mt0-base --threads 4 --download
python integrations/order_run.py --wave pilot --cache ../pw-cache --out ../order-outputs/pilot --model mt0-small --threads 4 --download
python integrations/order_run.py --wave replication --cache ../pw-cache --out ../order-outputs/replication --model mt0-base --threads 4 --download
python integrations/order_run.py --wave replication --cache ../pw-cache --out ../order-outputs/replication --model mt0-small --threads 4 --download
python integrations/order_stats.py ../order-outputs
```

For a new experiment with mT0 on all 900 questions in all 16 languages in original order, use the commands below. This optional extension is separate from the recorded 64-question study.

```sh
python integrations/qa_run.py --world --cache ../pw-cache --out ../qa-full --model mt0-small --download
python integrations/qa_run.py --world --cache ../pw-cache --out ../qa-full --model mt0-base --download
python integrations/belebele_stats.py ../qa-full --qa --world
node bin/plotwitness.js pair ../qa-full/mt0-small.csv ../qa-full/mt0-base.csv --out plotwitness-out-full
```

Hardware and library versions can change very close scores. Compare labels as well as logits. Only the source and recorded predictions ship with the project.
