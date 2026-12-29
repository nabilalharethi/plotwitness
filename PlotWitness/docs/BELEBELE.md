# The same question, three languages, two encoders

What happens to individual answers when the average score rises? We ran two pretrained multilingual encoders over all 900 aligned Belebele questions in English, Swedish and Modern Standard Arabic. Each item has four options. Each encoder chose one option per language. The desktop example replays these 5,400 predictions without contacting a server.

## What changed

| Language | MiniLM correct | E5-small correct | Pass → fail | Fail → pass | Change in percentage points | 95% interval |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| English | 255 / 900 | 260 / 900 | 113 | 118 | +0.56 | −2.77 to +3.88 |
| Swedish | 249 / 900 | 278 / 900 | 124 | 153 | +3.22 | −0.44 to +6.79 |
| Modern Standard Arabic | 245 / 900 | 260 / 900 | 123 | 138 | +1.67 | −1.78 to +5.26 |
| All three | 749 / 2,700 | 798 / 2,700 | 360 | 409 | +1.81 | −0.44 to +4.08 |

The average rose from 27.74% to 29.56%. The change is computed before rounding. E5-small gained 409 correct answers and lost 360, yielding 49 more correct answers overall. On 644 additional language–question pairs, the models picked different wrong options. Those pairs have no effect on accuracy.

**78 of 900 questions** had at least one language where E5-small was correct and MiniLM was wrong, and at least one language with the reverse outcome. **24 of these 78** gained a correct answer in English while losing one in Swedish or Arabic. No language had a lower overall point estimate with E5-small in this run.

### Reproduce a specific case

Open the desktop app and choose **Belebele · MiniLM / E5**. Set **Opposite changes** and select **B001**. For this question about playing an accordion, the answer key is option 1 in every language. In English and Swedish, MiniLM picked option 3 and E5-small picked option 1. In Arabic the choices reversed. Switch languages above the options to check each prediction, passage and score. Use the arrow keys in the question list to move between rows and translations.

Select **English gain, Swedish or Arabic loss** to inspect the 24 cases. Select **All** before searching for an arbitrary question. Click a language name in the summary to inspect all gains and losses for that language. Click an ID in the audit to return to the item. On an HTTP deployment, view links such as `#belebele/B001/ar` identify a public benchmark item. Locally, the same suffix works on a file URL. Exports keep the summary and omit question text, IDs and model picks.

## Method and limits

- **Source.** [Bandarkar et al., ACL 2024](https://aclanthology.org/2024.acl-long.44/), [Belebele test data](https://huggingface.co/datasets/facebook/belebele) and [repository](https://github.com/facebookresearch/belebele). We used eng_Latn, swe_Latn and arb_Arab. The data include [FLORES-200](https://github.com/facebookresearch/flores) passages. The adapted data carry [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) credits in [NOTICE](../NOTICE). We used the test set for evaluation only.
- **Identity.** Sort the source link, split if available and question number. This snapshot omits split. Each language contains 900 unique keys covering 488 unique source links. We verified identical key sets and answer numbers before assigning local IDs B001 through B900. Use the source key for comparisons across dataset revisions.
- **A.** [Paraphrase multilingual MiniLM L12 v2](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2). Embed each passage and each question followed by one space and one option.
- **B.** [Multilingual E5-small](https://huggingface.co/intfloat/multilingual-e5-small). Use the same input construction with the model's retrieval prefixes `passage: ` and `query: `.
- **Decision.** For each model, use its tokenizer and frozen BERT encoder in evaluation mode on CPU. Mean-pool the unpadded hidden states including special tokens and normalize to unit length. Select the option with the highest cosine similarity to the passage. Ties go to the first option. Both runs use a 512-token limit, and no input needed truncation. No gold answer enters the ranker. Similarity scores are model-specific and cannot be interpreted as probabilities.
- **Uncertainty.** Resample 488 source passages with replacement 10,000 times using NumPy's default generator with seed 20261228. Keep the same passages, questions, translations and predictions paired across both encoders. Divide the net correct count by the actual number of resampled items each time. Use the 2.5th and 97.5th percentiles. Overall accuracy weights all 2,700 language–question pairs equally. Intervals describe sensitivity to passage sampling. They do not measure all sources of uncertainty or correct for multiple comparisons.
- **Interpretation.** These are two different encoders and input conventions. A gain or loss describes their direction of comparison. It cannot establish a model update caused a regression, or identify the cause of an individual error. All intervals for score changes include zero. Random uniform guessing has expected accuracy of 25%. The method tests similarity-based ranking on a reading task and is a weak baseline for comprehension. The observed patterns should be rechecked with dedicated question-answering models before drawing wider conclusions.

## Reproduce the study

For the recorded run, install the JavaScript dependencies from the project root and run the following commands. The demo writes a standalone report. The pair command checks the two exports independently and exits with 1 because it finds lost passes. Choose a new output directory each time.

```sh
npm ci --ignore-scripts
node bin/plotwitness.js demo belebele --out study-report
node bin/plotwitness.js pair examples/belebele/mini.csv examples/belebele/e5.csv --fail-on-loss --out pair-report
```

Recalculate all statistics from the included outputs without downloading model weights. This rewrites `study.json` in the specified study folder. The test suite also recomputes the model picks from the four saved option scores and checks all counts.

```sh
python -m pip install numpy==2.3.5
python integrations/belebele_stats.py examples/belebele
```

### Rerun inference

The reference run uses Python 3.12 and PyTorch 2.7.1 CPU. Use a fresh virtual environment. For a CPU-only installation, choose the CPU build of PyTorch for your platform. The first run downloads roughly 1 GB of public benchmark data, tokenizers and model files in addition to the Python dependencies. The script pins model and data revisions and checks every input against a recorded digest. It loads only local safetensors weights after download. Model weights stay outside the release. You can point `--cache` at another directory or use `--offline` with an existing cache. Each output folder must be new.

```sh
python -m pip install -r integrations/requirements-belebele.txt
python integrations/belebele_run.py --out plotwitness-out-study
python integrations/belebele_stats.py plotwitness-out-study
```

Compare the generated files with [the frozen results](../examples/belebele). Floating-point scores can vary by hardware. Investigate changed predictions separately. No retraining or API key is required.
