"""Train two small text classifiers on synthetic examples and inspect their errors."""

import math
import re
from collections import Counter

from plotwitness import Case, Policy, compare, evaluate


def train(samples):
    # Multinomial naive Bayes, uniform class prior, Laplace smoothing.
    def tokenize(text):
        return re.findall(r"\w+", text.casefold())

    counts = {label: Counter(tokenize(text)) for label, text in samples.items()}
    vocab = set().union(*counts.values())

    def predict(item):
        def score(label):
            row = counts[label]
            return sum(
                math.log((row[t] + 1) / (row.total() + len(vocab)))
                for t in tokenize(item.text)
                if t in vocab
            )

        return max(sorted(counts), key=score)

    return predict


original = {
    "billing": "bill price card payment pay faktura betalning kort سعر دفع فاتورة",
    "delivery": "box shipping address track parcel order leverans paket spåra عنوان شحن طرد",
    "access": "password login locked account reset lösenord konto logga حساب كلمة مرور",
}
revised = {
    **original,
    "billing": original["billing"] + " refund charged återbetalning استرجاع",
    "delivery": "box shipping address track parcel order delayed delayed status delivery عنوان شحن طرد",
}
# Same IDs across three languages keep the translations together.
examples = [
    ("delivery", "Track my parcel", "Spåra mitt paket", "تتبع طرد"),
    ("billing", "Payment by card", "Betalning med kort", "دفع فاتورة"),
    ("access", "Reset my password", "Byt lösenord", "كلمة مرور"),
    ("delivery", "Delayed delivery", "Försenad leverans", "تأخر شحن طلبي"),
    (
        "billing",
        "I was charged for an order",
        "Återbetalning för en order",
        "استرجاع المبلغ",
    ),
    ("access", "Account is locked", "Låst konto", "حساب مغلق"),
    (
        "delivery",
        "Change shipping address",
        "Byt leveransadress för paket",
        "تغيير عنوان الشحن",
    ),
    ("billing", "Request a refund", "Begär återbetalning", "أريد استرجاع المبلغ"),
]
cases = [
    Case(f"T{i:02}", lang, text, label, task="Routing")
    for i, (label, *texts) in enumerate(examples, 1)
    for lang, text in zip(["English", "Swedish", "Arabic"], texts)
]
if __name__ == "__main__":
    a = evaluate(cases, train(original), "Current (synthetic)")
    b = evaluate(cases, train(revised), "Proposed (synthetic)")
    report = compare(a, b, policy=Policy(max_slice_drop_pp=5))
    a.write("before.csv", desktop=True)
    b.write("after.csv", desktop=True)
    report.write_json("support.json")
    report.write_html("support.html", include_text=True)
    print("Synthetic classifier demo", report.overall)
    print("Policy violations", report.failures)
