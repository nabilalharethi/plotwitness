# How to add a useful chart pair

The most useful example is a real change someone had trouble reviewing. Obtain permission to redistribute both charts and use synthetic or approved public records.

1. Add two Vega-Lite unit specifications under a new example folder. Use identical input rows, variable names, defaults and ordered domains.
2. Write down what the chart should calculate and how you checked it independently. Say whether the changed behavior was intended.
3. Include the opening view, the smallest filter combination you know that exposes the issue, and one view that should agree. Document unsupported features even if those cause an error.
4. Add a regression test with `node:test`. Use the bounded options if checking an unusually expensive fixture.
5. Run `npm test` and `npm run bench`. Never upload raw client records, private logs, credentials or sensitive report exports.

## Triage labels

- **Unsupported input** means the tool rejected a chart or interaction.
- **Missed change** means the charts differ in a meaningful way and the chosen comparison did not flag it.
- **Intended change** means a flagged change is expected by the chart author.
- **Reproduction failure** means the reduced pair does not replay the reported discrepancy.

A good issue contains the tool and Node versions, comparison options, expected and actual output, and a minimal shareable example. For a disputed result, include the independent calculation.
