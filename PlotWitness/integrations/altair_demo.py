"""Exercise native Altair chart objects against PlotWitness using Palmer data."""

import csv
from pathlib import Path

import altair as alt

from altair_check import compare_charts, assert_same

data_path = Path(__file__).resolve().parents[1] / "examples/penguins/penguins.csv"
with data_path.open(encoding="utf-8", newline="") as stream:
    birds = [
        {"species": row["species"], "island": row["island"], "sex": row["sex"]}
        for row in csv.DictReader(stream)
    ]

island = alt.param(
    name="whereBird", value="All",
    bind=alt.binding_select(options=["All", "Biscoe", "Dream", "Torgersen"])
)
sex = alt.param(
    name="whichBird", value="All",
    bind=alt.binding_select(options=["All", "female", "male"])
)
base = (
    alt.Chart(alt.Data(values=birds))
    .mark_bar()
    .encode(x="species:N", y="count():Q")
    .add_params(island, sex)
)
a = (island == "All") | (alt.datum.island == island)
b = (sex == "All") | (alt.datum.sex == sex)
original = base.transform_filter(a).transform_filter(b)
refactor = base.transform_filter(a & b)

# The reference filters sequentially. A single conjunction has the same output.
assert_same(original, refactor, reduce_rows=False)
print("Two sequential filters and a conjunction agree in all 12 views.")

# A seeded regression moves the conjunction to a disjunction for joint filters.
wrong = base.transform_filter(
    alt.expr.if_((island == "All") | (sex == "All"), a & b, a | b)
)
result = compare_charts(original, wrong, reduce_rows=False)
assert result["status"] == "different"
assert result["different"] == 6 and result["first"] == 6
print("First differing controls", result["records"][result["first"]]["values"])

