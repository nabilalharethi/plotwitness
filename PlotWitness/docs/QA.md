# What did the higher score hide?

The larger mT0 model answered **259 more items correctly** across English, Swedish and Modern Standard Arabic. If you only looked at that number, you would miss 406 previously correct answers that became wrong. On 53 of the 900 questions, the difference favored a different model depending on the language.

## Inspect two examples

Open the [offline workspace](https://nabilalharethi.github.io/plotwitness/PlotWitness-Offline.zip) with the **Belebele · mT0** study. The grid uses a plus for a gain and a minus for a loss. A tick means both models were right. A cross means both were wrong, even if they chose different options.

- **B029** asks about a castle. Both English and Swedish go from the correct second option to the third. The Arabic translation goes from the third to the correct second option. Switch languages to see the choices and scores. The question ID is stable across both studies.
- **B053** is the first row in **English gain, Swedish or Arabic loss**. The second model gets English right, loses Swedish, and keeps the same wrong answer in Arabic. There are 25 items in this subset of the 53. Select **All** to search outside a filter.

The [summary report](../reports/qa/report.html) has aggregate counts. The full inspector uses the retained predictions in [mT0-small](../examples/qa/mt0-small.csv) and [mT0-base](../examples/qa/mt0-base.csv).

## Accuracy and paired changes

Each language has 900 items with four choices. The two middle counts describe the direction from mT0-small to mT0-base. Differences are in percentage points, computed before rounding.

| Language | Small correct | Base correct | Lost | Gained | Change | 95% interval |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| English | 245 | 342 | 123 | 220 | +10.78 | +6.80 to +14.75 |
| Swedish | 231 | 345 | 124 | 238 | +12.67 | +8.59 to +16.76 |
| Modern Standard Arabic | 249 | 297 | 159 | 207 | +5.33 | +1.21 to +9.38 |
| All 2,700 items | 725 | 984 | 406 | 665 | +9.59 | +6.48 to +12.78 |

Accuracy went from 26.85% to 36.44%. Uniform random guessing averages 25%. In 750 additional language-specific trials, both models were wrong and selected different options. A question with multiple gains or losses still counts once in the 53.

The [analysis script](../integrations/belebele_stats.py) samples 488 source passages with replacement 10,000 times using NumPy 2.3.5 and seed 20261228. Each draw keeps all linked questions, languages and both predictions together. It recomputes the difference in item-level accuracy and takes the 2.5th and 97.5th percentiles. The overall statistic averages the three equally sized language groups. These intervals describe variation across resampled passages for this fixed prompt and model pair. They exclude training variation and changes in prompts. Comparing the intervals alone cannot establish differences between languages.

## Check for answer-position effects

Expand **Answer positions** above the question. The figures use all 900 questions per language regardless of the current grid filter.

| Run | A | B | C | D |
| --- | ---: | ---: | ---: | ---: |
| Answer key in each language | 206 | 251 | 246 | 197 |
| English · small | 90 | 298 | 239 | 273 |
| English · base | 215 | 167 | 115 | 403 |
| Swedish · small | 75 | 496 | 76 | 253 |
| Swedish · base | 333 | 190 | 110 | 267 |
| Arabic · small | 61 | 404 | 177 | 258 |
| Arabic · base | 264 | 159 | 101 | 376 |

In Swedish, mT0-small picked B on 55.1% of the questions. B was correct on 27.9%. This imbalance is a reason to run a controlled experiment. Fixed option order confounds position with answer content. The next control would rotate each question through all four option positions, map predictions back to answer text and measure consistency. This run preserved the original order.

## Protocol

- **Data.** The [Belebele benchmark](https://huggingface.co/datasets/facebook/belebele) has parallel versions of a multiple-choice reading task. This run uses the 900 matched questions from each of eng_Latn, swe_Latn and arb_Arab already packaged in [questions.json](../examples/belebele/questions.json). See [source selection](BELEBELE.md) and [attribution](../NOTICE). Passage text, questions, options and labels retain their CC BY-SA 4.0 terms.
- **Models.** [mT0-small](https://huggingface.co/bigscience/mt0-small) and [mT0-base](https://huggingface.co/bigscience/mt0-base) are multilingual instruction-tuned models. Their [xP3 mixture](https://huggingface.co/datasets/bigscience/xP3) includes multiple-choice QA tasks. The previous [MiniLM and E5 run](BELEBELE.md) compares text similarity. The two protocols use different scores and should be interpreted separately.
- **Scoring.** The [inference script](../integrations/qa_run.py) places each passage, question and its four choices in an English instruction template. It leaves the content in the target language and preserves the option order. At decoder step one, compare raw logits for A, B, C and D (tokens 298, 364, 371 and 431). Pick the largest, taking the first in a tie. The CSV stores the 1-based position. Scores are uncalibrated. The answer key is used only after scoring. There were zero unknown tokens. Maximum input lengths were 465, 517 and 632 tokens respectively, with no truncation. No supervised training was performed here.
- **Possible training overlap.** The [mT0 paper](https://arxiv.org/abs/2211.01786) appeared in 2022 and the [Belebele preprint](https://arxiv.org/abs/2308.16884) in 2023. The published xP3 task list names FLORES-200 as a translation source. Belebele uses FLORES-200 passages. The documentation leaves exact passage overlap unresolved. It does not show that the full question and answer pairs were in the training data. Publication dates alone cannot rule out exposure.
- **Scope.** This is a fixed-prompt, fixed-order comparison of two checkpoints on three translations. It does not isolate a causal effect of model size or measure general language proficiency. Prompt wording, option distribution, prior exposure and translation may all matter.

## Reproduce from saved predictions

From the project directory, use Node 22.12+ and Python 3.11+ with NumPy 2.3.5. The first command checks the scores and regenerates [study.json](../examples/qa/study.json). The app and report builds use the recorded CSVs without model downloads.

```sh
python integrations/belebele_stats.py examples/qa --qa
npm ci --ignore-scripts
npm run examples
npm run build
node bin/plotwitness.js demo qa --out plotwitness-out-qa
npm test
```

## Optional inference

Use a fresh Python 3.12 environment. The recorded run used PyTorch 2.7.1 CPU on Linux, FP32, batches of eight sorted by token length, and the library versions below. Allow roughly 3.6 GB for model files in addition to Python packages and working memory. The [manifest](../integrations/qa_models.json) pins both Hugging Face revisions and file digests. The download flag fetches missing files and verifies them before loading. Omit that flag with a populated cache. Use an empty results directory to preserve previous runs.

```sh
python -m pip install -r integrations/requirements-belebele.txt
python integrations/qa_run.py --cache ../model-cache --out ../qa-results --model mt0-small --threads 5 --download
python integrations/qa_run.py --cache ../model-cache --out ../qa-results --model mt0-base --threads 4 --download
python integrations/belebele_stats.py ../qa-results --qa
```

Compare the resulting IDs, labels and predictions with the recorded files. Small floating-point changes across CPUs or library builds can affect close decisions. Neither the portable HTML nor the desktop app performs inference.
