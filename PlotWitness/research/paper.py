"""Render the research draft with ReportLab and local Lato fonts."""

from pathlib import Path
import json, sys
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase import pdfmetrics
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT

HERE = Path(__file__).resolve().parent
for face, path in [("L", "Lato_400Regular.ttf"), ("B", "Lato_700Bold.ttf")]:
    pdfmetrics.registerFont(TTFont(face, str(Path(sys.argv[1]) / path)))
pdfmetrics.registerFontFamily("L", normal="L", bold="B")
W, H = A4
pdf = canvas.Canvas(sys.argv[2], pagesize=A4, invariant=1)
pdf.setAuthor("Nabil Al-Harethi")
pdf.setTitle("Same score, different answers | A multilingual study of answer order")
INK = "#16334D"
TEAL = "#006F68"
STEEL = "#506679"
LIGHT = "#ECF2F6"
RED = "#A44124"
BLUE = "#295984"
X = 47
R = W - X
WIDTH = R - X


def color(h):
    return colors.HexColor(h)


def txt(x, y, s, size=10, face="L", c=INK, align="left"):
    pdf.setFillColor(color(c))
    pdf.setFont(face, size)
    assert (
        x + (pdfmetrics.stringWidth(s, face, size) if align == "left" else 0) < W - 19
    ), (s, x)
    fn = {
        "left": pdf.drawString,
        "right": pdf.drawRightString,
        "center": pdf.drawCentredString,
    }[align]
    fn(x, H - y, s)


def rect(x, y, w, h, c):
    pdf.setFillColor(color(c))
    pdf.rect(x, H - y - h, w, h, stroke=0, fill=1)


def line(y, c="#C7D6E0", weight=0.65):
    pdf.setStrokeColor(color(c))
    pdf.setLineWidth(weight)
    pdf.line(X, H - y, R, H - y)


def page(no, label):
    global y
    txt(X, 34, "PLOTWITNESS     /     RESEARCH NOTE     •     01", 8.4, "B", TEAL)
    txt(R, 34, label.upper(), 8.4, "B", STEEL, "right")
    line(45)
    line(794)
    txt(
        X,
        811,
        "Nabil Al-Harethi     /     Research draft     /     29 December 2026",
        8.5,
        "L",
        STEEL,
    )
    txt(R, 811, f"{no}   /   4", 9, "B", STEEL, "right")
    y = 67


def end():
    print("bottom", round(y, 1))
    assert y < 791
    pdf.showPage()


def head(s):
    global y
    txt(X, y + 13, s, 14.5, "B", TEAL)
    y += 22


def title(s):
    global y
    txt(X, y + 20, s, 24, "B")
    y += 34


def para(s, size=11, lead=15, margin=9, c=INK):
    global y
    p = Paragraph(
        s,
        ParagraphStyle(
            "normal",
            fontName="L",
            textColor=color(c),
            fontSize=size,
            leading=lead,
            alignment=TA_LEFT,
        ),
    )
    _, h = p.wrap(WIDTH, 700)
    p.drawOn(pdf, X, H - y - h)
    y += h + margin


def cap(s):
    para(s, 9.3, 12.5, 12, STEEL)


def table(rows, widths, ht=24):
    global y
    assert sum(widths) == 500
    for i, cols in enumerate(rows):
        if i == 0:
            rect(X, y, WIDTH, ht, INK)
        elif i % 2 == 1:
            rect(X, y, WIDTH, ht, LIGHT)
        px = X
        for j, (s, w) in enumerate(zip(cols, widths)):
            face = "B" if not i or j == 0 else "L"
            size = 9.35 if i == 0 else 10.1
            assert pdfmetrics.stringWidth(s, face, size) < w - 8, (w, s)
            txt(
                px + 7 if not j else px + w - 7,
                y + ht * 0.66,
                s,
                size,
                face,
                "#FFFFFF" if not i else INK,
                "left" if j == 0 else "right",
            )
            px += w
        y += ht
    line(y)
    y += 7


d = json.loads((HERE / "order-analysis.json").read_text())
raw = json.loads((HERE / "same-score.json").read_text())["rows"]
assert sum(r[4] == r[3] == r[7] for r in raw) == 19
assert sum(r[4] != r[7] and r[4] != r[3] and r[7] != r[3] for r in raw) == 451
assert (
    d["mt0-base"]["pooled"]["changed"] == 794
    and d["mt0-small"]["pooled"]["changed"] == 1023
)
page(1, "01    Findings")
txt(X, 97, "Same score, different answers", 32, "B")
txt(
    X,
    124,
    "A multilingual study of answer order in reading comprehension",
    15,
    "L",
    STEEL,
)
txt(X, 151, "Nabil Al-Harethi", 11.7, "B", TEAL)
txt(
    R,
    151,
    "Independent research draft   ·   Not peer reviewed",
    9.4,
    "L",
    STEEL,
    "right",
)
y = 171
head("Abstract")
para(
    "If two arrangements of a multiple-choice test give the same total score, how often do the same answers remain correct? We rotated four options on 64 Belebele questions in 16 languages and scored two mT0 checkpoints. The 1,024 question–language cases produced 8,192 predictions. In a post hoc comparison, mT0-small answered 277 cases correctly in each of two layouts. Only 19 cases were correct in both. Across all four layouts, mT0-base changed its selected answer in 794 cases. We report how often the answer changed, whether it stayed correct, and how these measures differ from accuracy."
)
head("An unchanged total hides 516 changes in correctness")
para(
    "In the first layout, options appeared in their published order. In the fourth, the last answer moved to the first position and the others shifted right. We matched choices by their original answer identities before computing the following counts."
)
table(
    [
        ["Layout 1", "Layout 4 correct", "Layout 4 wrong", "Total"],
        ["Correct", "19", "258", "277"],
        ["Wrong", "258", "489", "747"],
        ["Total", "277", "747", "1,024"],
    ],
    [144, 135, 128, 93],
)
cap(
    "Table 1. Paired outcomes for mT0-small. The off-diagonal cells cancel in the total score. Each case contributes to one cell."
)
y += 3
txt(X, y + 7, "LAYOUT 1 TO LAYOUT 4     /     ALL 1,024 CASES", 8.9, "B", STEEL)
y += 19
left = X
for n, c in [(19, BLUE), (258, RED), (258, TEAL), (489, "#C6D5E0")]:
    width = WIDTH * n / 1024
    rect(left, y, width, 24, c)
    left += width
y += 41
for pos, (lab, c) in zip(
    [0, 118, 243, 373],
    [
        ("19 both correct", BLUE),
        ("258 lost", RED),
        ("258 gained", TEAL),
        ("489 both wrong", "#859EB2"),
    ],
):
    rect(X + pos, y - 8, 8, 8, c)
    txt(X + pos + 14, y, lab, 9.4, "B", INK)
y += 14
cap(
    "Figure 1. Bar lengths represent the four cells above. Among the 489 cases wrong in both layouts, 451 switched from one wrong answer to another."
)
head("What the two scores leave out")
para(
    "The score in either layout was 27.1%. Of the 277 original successes, only 6.9% survived this particular rearrangement. In all, 967 cases changed answer text. The 516 changes in correctness and the 451 changes between wrong answers account for every switch."
)
para(
    "We selected this pair of layouts after examining the scores. It illustrates how a total can obscure change. The primary descriptive comparison below uses all four layouts and reports the two question samples separately.",
    10.6,
    14.6,
)
end()
page(2, "02    Study design")
title("A controlled change to answer order")
head("Motivation and question")
para(
    "Behavioral tests can reveal failures that a single benchmark score misses [1]. Prior work has shown that changing option order can alter a language model’s multiple-choice results [2]. Here we ask a narrower question. With the passage, question, answer texts and instruction fixed, how often does a model select a different answer across four cyclic orders? A second question concerns the subset of original successes that survive all four orders."
)
head("Data and sampling")
para(
    "Belebele provides parallel reading-comprehension questions across 122 language variants [3]. We used 900 aligned questions per language from 16 variants. The selected panel included English, Swedish, Modern Standard Arabic, Spanish, French, German, Portuguese, Simplified Chinese, Hindi, Bengali, Russian, Japanese, Korean, Indonesian, Turkish and Italian."
)
para(
    "The pilot contains 32 question IDs from distinct passages. A deterministic ordering of IDs and a quota of eight correct keys per letter governed selection. A second set of 32 used the same quotas and excluded all pilot passages. Repeated answer texts were excluded from the second sample. We verified all four options were distinct after trimming in every selected translation. No model scores entered the selection rule."
)
head("Manipulation and scoring")
para(
    "The mT0-small and mT0-base checkpoints [4] received an English instruction and the passage, question and options in the target language. We took the highest first-step logit among the four letter tokens A to D. A tie went to the earliest token in that list. The scoring pipeline kept the key outside the prompt. No model was fine-tuned."
)
table(
    [
        ["Illustration B006, English", "A", "B", "C", "D", "mT0-base pick"],
        ["Layout 1", "1", "2", "3", "4", "C → 3"],
        ["Layout 2", "2", "3", "4", "1", "B → 3"],
        ["Layout 3", "3", "4", "1", "2", "B → 4"],
        ["Layout 4", "4", "1", "2", "3", "D → 3"],
    ],
    [170, 48, 48, 48, 48, 138],
    22,
)
cap(
    "Table 2. Numbers identify original answers. The correct answer is 4. In layouts 2 and 3 the model picks the same letter, B, yet the selected answer changes from 3 to 4."
)
head("What counts as a change?")
para(
    "A case is a question paired with a language. We recover the original answer index from its displayed position and rotation. A switch occurs if the four recovered indices are not identical. A case is consistently correct only when each recovered index equals the published key. The 16 translations of each question stay together in the uncertainty analysis."
)
end()
page(3, "03    Results")
title("How often did the answer change?")
para(
    "mT0-base changed its answer in 364 of 512 pilot cases and 430 of 512 replication cases. The direction of the finding held across the two samples. The observed rates differed by 12.9 percentage points, which illustrates the sensitivity of the estimate to the sampled questions."
)
head("Change rates by question sample")
y += 6
xx = X + 137
ww = 280
for i in range(5):
    x = xx + i * ww / 4
    rect(x, y + 5, 0.65, 140, "#CEDDE5")
    txt(x, y, str(25 * i) + "%", 8.7, "L", STEEL, "center")
y += 19
for checkpoint, shade in [("mt0-base", BLUE), ("mt0-small", TEAL)]:
    for label in ("pilot", "replication", "pooled"):
        row = d[checkpoint][label]
        v = row["changed"] / row["n"]
        lo, hi = row["switch_interval_pct"]
        pos = y
        txt(
            X,
            y + 3,
            checkpoint.replace("mt0", "mT0") + "  /  " + label,
            9.3,
            "B" if label == "pooled" else "L",
        )
        rect(xx + lo * ww / 100, pos - 1.25, max((hi - lo) * ww / 100, 1), 2.5, shade)
        for k in (lo, hi):
            rect(xx + k * ww / 100 - 0.5, pos - 3.5, 1, 7, shade)
        pdf.setFillColor(color(shade))
        pdf.circle(xx + v * ww, H - pos, 3.8, stroke=0, fill=1)
        txt(R, y + 3, f"{v * 100:.1f}%", 10.4, "B", shade, "right")
        y += 21
    y += 5
cap(
    "Figure 2. Each dot is the observed switch rate. Lines show 95% stratified bootstrap intervals. The replication result for mT0-small is 512/512. Its collapsed interval reflects the lack of variation in this sample."
)
head("Accuracy and stability measure different outcomes")
table(
    [
        [
            "Model",
            "Correct first",
            "Correct in all four",
            "Any switch",
            "Same letter × 4",
        ],
        ["mT0-small", "277", "0", "1,023", "579"],
        ["mT0-base", "354", "125", "794", "157"],
    ],
    [98, 90, 120, 82, 110],
)
cap(
    "Table 3. Each row covers 1,024 cases. Columns overlap. Selecting the same letter in all four layouts means choosing four distinct answers."
)
para(
    "Of the 354 cases mT0-base originally got right, 229 failed in at least one other layout. Among its original errors, 363 became correct at least once. In 202 cases the selected text changed but every answer was wrong. mT0-small changed in 1,023 cases, including 124 that never became correct."
)
head("Uncertainty and sensitivity")
para(
    "We sampled question IDs with replacement inside eight strata defined by sample and original correct letter. Each draw retained all languages, models and rotations. Across 10,000 paired draws, the pooled switch rate was 77.5% for mT0-base (95% interval 71.4–83.3%) and 99.9% for mT0-small (99.7–100.0%). The paired difference was 22.4 percentage points (16.6–28.5). These intervals describe variation under this sampling design and fixed language panel."
)
para(
    "The Korean passage for B258 contained an unknown tokenizer unit. Omitting that question across all languages changed the mT0-base rate from 794/1,024 to 779/1,008 (77.3%).",
    10.6,
    14,
)
end()
page(4, "04    Interpretation")
title("Using the result in a model review")
head("A review workflow")
para(
    "PlotWitness stores aligned runs and presents an answer matrix. A reviewer can select two layouts, count gains and losses and follow the same ID across translations. In the accompanying same-score example, start with the 258 lost answers. Switch to changed labels to see all 967 answer changes. The first count captures the loss of a correct answer. The second includes changes that leave correctness unchanged."
)
para(
    "A team can use a separate maximum-loss rule alongside its accuracy target. The threshold should reflect the cost of the task. This study does not identify a safe threshold or demonstrate that reviewers make better decisions with the interface."
)
head("Limitations")
para(
    "Four cyclic rotations put every answer in every position once but cover only four of 24 permutations. They change position and neighboring context together. We cannot identify a causal mechanism for any particular switch. The English instruction, first-token scoring rule and tokenizer may all affect performance. Shared FLORES passages in benchmark and training resources make prior exposure possible. We did not audit pretraining overlap."
)
para(
    "The samples contain only 64 different questions. Their translations are dependent and the languages were selected in advance of this analysis. The results are specific to these checkpoints, prompts and data. A replication on fresh passages, other model families and independently varied prompts would test the limits of the finding."
)
head("A testable question for human–computer interaction")
para(
    "A future counterbalanced user study could ask reviewers to compare models with either a score table alone or a linked item matrix. The primary outcome would be the fraction who correctly identify a prespecified regression. Review time and false alarms would be secondary outcomes. No participant study has been conducted."
)
head("Reproducibility")
para(
    "The source archive contains both samples, model scores and the position key. Run research/analyze.py to regenerate the counts and intervals with seed 20261229. Run research/rotation_view.py with the SDK installed for the interactive comparison. The raw prompt and model revisions are recorded in integrations/order_run.py, qa_run.py and qa_models.json.",
    10.4,
    14,
)
head("References")
refs = [
    (
        "[1]  Ribeiro, M. T., Wu, T., Guestrin, C. & Singh, S. (2020). Beyond Accuracy: Behavioral Testing of NLP Models with CheckList. ACL.",
        "2020.acl-main.442",
    ),
    (
        "[2]  Pezeshkpour, P. & Hruschka, E. (2024). Large Language Models Sensitivity to The Order of Options in Multiple-Choice Questions. Findings of NAACL.",
        "2024.findings-naacl.130",
    ),
    (
        "[3]  Bandarkar, L. et al. (2024). The Belebele Benchmark: a Parallel Reading Comprehension Dataset in 122 Language Variants. ACL.",
        "2024.acl-long.44",
    ),
    (
        "[4]  Muennighoff, N. et al. (2023). Crosslingual Generalization through Multitask Finetuning. ACL.",
        "2023.acl-long.891",
    ),
]
for citation, doi in refs:
    para(
        citation.replace("&", "&amp;")
        + ' <link color="#006F68" href="https://aclanthology.org/'
        + doi
        + '/">doi:10.18653/v1/'
        + doi
        + "</link>",
        9.35,
        12.2,
        4,
        STEEL,
    )
end()
pdf.save()
