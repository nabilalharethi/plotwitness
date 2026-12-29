import { gradeBenchmark } from '../src/grade.js'
import { readRuns } from '../src/runs.js'
import { readEvaluation } from '../src/scores.js'
import { compare } from '../src/engine.js'
import { normalize } from '../src/controls.js'

// One comparison per disposable worker. Only local JSON and CSV text are accepted.
self.onmessage = async ({ data }) => {
  try {
    if (data.csv?.grading === true) {
      const graded = gradeBenchmark(
        data.csv.text,
        data.csv.reference,
        data.csv.languageCodes,
      )
      const [a, b] = graded.sources.map((s) => JSON.parse(s))
      const result = await compare(a, b, {
        maxStates: 128,
        explain: false,
        strict: true,
        visuals: true,
        shrink: false,
      })
      result.audit = graded.audit
      self.postMessage({ ...graded, result })
      return
    }
    if (Array.isArray(data.csv)) {
      self.postMessage(readRuns(...data.csv))
      return
    }
    if (typeof data.csv === 'string') {
      self.postMessage(readEvaluation(data.csv))
      return
    }
    const { sources, strict } = data
    if (!Array.isArray(sources) || sources.length !== 2)
      throw Error('Choose a reference and a candidate.')
    const pair = sources.map((source, i) => {
      if (typeof source !== 'string' || !source.trim())
        throw Error('Both editors need a chart.')
      if (new TextEncoder().encode(source).length > 1_000_000)
        throw Error('Use the command line for a file larger than 1 MB.')
      try {
        return JSON.parse(source)
      } catch {
        throw Error(
          (i ? 'Candidate' : 'Reference') +
            ' is not valid JSON. Export a Vega-Lite JSON chart.',
        )
      }
    })
    const { rows } = normalize(...pair)
    if (rows.length > 5000)
      throw Error('Use the command line for more than 5,000 rows.')
    const r = await compare(...pair, {
      maxStates: 128,
      explain: !data.evaluation,
      strict,
      visuals: true,
      shrink: false,
    })
    if (JSON.stringify(r).length > 20_000_000)
      throw Error(
        'Result over 20 MB. Use the command line or smaller fixtures.',
      )
    self.postMessage({ result: r })
  } catch (err) {
    self.postMessage({ error: String(err.message || err).slice(0, 400) })
  }
}
