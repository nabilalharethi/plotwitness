#!/usr/bin/env node
import { attachStudy } from '../src/study.js'
import { parseArgs } from 'node:util'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  compare,
  fixture,
  html,
  readEvaluation,
  readRuns,
  gradeBenchmark,
  summarizeScores,
} from '../src/index.js'

const help = [
  'PlotWitness 1.0.0   |   Interactive Vega-Lite comparisons',
  '',
  'plotwitness reference.vl.json candidate.vl.json [options]',
  'plotwitness demo [world|qa|belebele|evals|answers|penguins] [options]',
  'plotwitness grade predictions.csv [--fail-on-loss] [--json] [--out DIR]',
  'plotwitness pair before.csv after.csv [--fail-on-loss] [--json] [--out DIR]',
  'plotwitness scores evaluations.csv [--fail-on-loss] [--json] [--out DIR]',
  '  --fail-on-loss     In scores, grade or pair mode, exit 1 if any pass became a failure',
  '',
  '  --out DIR          Write an offline report and replay files into a NEW directory',
  '  --max-states N     Limit visited states (default 128, maximum 4096)',
  '  --max-probes N     Limit subset checks (default 512, maximum 5000)',
  '  --fields a,b       Compare primitive mark datum fields instead of descriptions',
  '  --strict           Also check direct numeric x/y values and scale directions',
  '  --no-reduce        Skip row reduction',
  '  --no-explain       Skip single-edit checks',
  '  --json             Print the result as JSON',
  '  --help             Show this help',
  '',
  'Exit 0 = observed match, 1 = difference, 2 = inconclusive or error.',
  'Built-in demos exit 0 on their expected results. Use only trusted JSON and CSV files.',
].join('\n')
const json = (x) => JSON.stringify(x, null, 2) + '\n'
const autoFolder = async () => {
  for (let i = 1; i <= 2000; i++) {
    const name = path.resolve('plotwitness-demo' + (i === 1 ? '' : '-' + i))
    try {
      await mkdir(name)
      return name
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
    }
  }
  throw Error('Give the demo a new directory with --out.')
}
async function main() {
  const { values: v, positionals: args } = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: 'string' },
      fields: { type: 'string' },
      strict: { type: 'boolean' },
      'max-states': { type: 'string' },
      'max-probes': { type: 'string' },
      'fail-on-loss': { type: 'boolean' },
      'no-reduce': { type: 'boolean' },
      'no-explain': { type: 'boolean' },
      json: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  })
  if (v.help) {
    console.log(help)
    return 0
  }
  const demo = args[0] === 'demo' ? (args[1] ?? 'evals') : null
  const pairing = args[0] === 'pair'
  const grading = args[0] === 'grade'
  const scoring = args[0] === 'scores' || pairing || grading
  const benchmark = ['world', 'belebele', 'qa'].includes(demo)
  if (v['fail-on-loss'] && !scoring)
    throw Error('--fail-on-loss requires scores, grade or pair mode.')
  if (
    scoring &&
    (v.fields !== undefined ||
      v['max-states'] !== undefined ||
      v['max-probes'] !== undefined)
  )
    throw Error(
      'Scores mode checks all supported views and accepts no custom fields or budgets.',
    )
  if (
    demo !== null
      ? !['evals', 'answers', 'penguins', 'qa', 'belebele', 'world'].includes(
          demo,
        ) || args.length > 2
      : args.length !== (pairing ? 3 : 2)
  )
    throw Error(help)
  if (v.out === '') throw Error('Provide a new folder name.')
  const emit = demo !== null || !!v.out
  const files = demo
    ? ['reference', 'candidate'].map((t) =>
        fileURLToPath(
          new URL(
            '../examples/' + demo + '/' + t + '.vl.json',
            import.meta.url,
          ),
        ),
      )
    : args
  const evaluation = grading
    ? gradeBenchmark(
        await readFile(args[1], 'utf8'),
        await readFile(
          new URL('../examples/world/e5.csv', import.meta.url),
          'utf8',
        ),
        JSON.parse(
          await readFile(
            new URL('../src/evaluation-languages.json', import.meta.url),
            'utf8',
          ),
        ),
      )
    : pairing || benchmark
      ? readRuns(
          ...(await Promise.all(
            (benchmark
              ? (demo === 'qa'
                  ? ['mt0-small', 'mt0-base']
                  : ['mini', 'e5']
                ).map(
                  (m) =>
                    new URL(
                      '../examples/' + demo + '/' + m + '.csv',
                      import.meta.url,
                    ),
                )
              : args.slice(1)
            ).map((f) => readFile(f, 'utf8')),
          )),
        )
      : scoring
        ? readEvaluation(await readFile(args[1], 'utf8'))
        : null
  const specs = evaluation
    ? evaluation.sources.map((s) => JSON.parse(s))
    : await Promise.all(
        files.map(async (f) => JSON.parse(await readFile(f, 'utf8'))),
      )
  const result = await compare(...specs, {
    maxStates:
      v['max-states'] === undefined ? undefined : Number(v['max-states']),
    maxProbes:
      v['max-probes'] === undefined ? undefined : Number(v['max-probes']),
    fields: v.fields?.split(',').map((k) => k.trim()),
    strict: !!evaluation || v.strict,
    shrink: !evaluation && !v['no-reduce'],
    explain: !evaluation && !v['no-explain'],
    visuals: emit,
  })
  if (evaluation) result.audit = evaluation.audit
  if (benchmark) {
    result.audit.study = JSON.parse(
      await readFile(
        new URL('../examples/' + demo + '/study.json', import.meta.url),
        'utf8',
      ),
    )
  }
  if (demo === 'world') {
    const order = JSON.parse(
      await readFile(
        new URL('../examples/order/study.json', import.meta.url),
        'utf8',
      ),
    )
    const paired = JSON.parse(
      await readFile(
        new URL('../examples/world/paired.json', import.meta.url),
        'utf8',
      ),
    )
    attachStudy(result.audit.study, paired, order)
  }
  if (result.complete && (demo === 'evals' || demo === 'answers'))
    result.audit = summarizeScores(
      specs[0].datasets.sample,
      demo === 'answers' ? 'answers' : 'scores',
    )
  const gate = v['fail-on-loss']
    ? { policy: 'fail-on-loss', failed: result.audit.losses > 0 }
    : null
  const machine = {
    ...(gate ? { gate } : {}),
    ...result,
    records: result.records.map(({ referenceSVG, candidateSVG, ...r }) => r),
  }
  let out
  if (emit) {
    if (v.out) {
      out = path.resolve(v.out)
      await mkdir(path.dirname(out), { recursive: true })
      await mkdir(out)
    } else out = await autoFolder()
    const save = (file, data) =>
      writeFile(path.join(out, file), data, { flag: 'wx' })
    await save(
      'report.html',
      html(result, {
        demo,
        names: scoring ? [] : files.map((f) => path.basename(f)),
      }),
    )
    await save('result.json', json(machine))
    if (result.audit) await save('audit.json', json(result.audit))
    if (result.first >= 0) {
      const { first, originalRows, reduction } = result
      const { values, changes, left, right } = result.records[first]
      await save(
        'witness.json',
        json({
          index: first,
          values,
          changes,
          expected: { left, right },
          fields: result.fields,
          strict: result.strict,
          originalRows,
          originalRowIndices: reduction?.rowIndices,
        }),
      )
      if (reduction) {
        for (const [i, t] of ['reference', 'candidate'].entries())
          await save(
            t + '.min.vl.json',
            json(fixture(specs[i], reduction.rows)),
          )
      }
    }
  }
  if (v.json)
    console.log(
      JSON.stringify({ ...machine, ...(out ? { directory: out } : {}) }),
    )
  else {
    console.log(
      'PlotWitness  |  ' +
        result.status.toUpperCase() +
        '  |  ' +
        result.different +
        ' differing  |  ' +
        result.checked +
        '/' +
        result.total +
        ' states checked',
    )
    if (result.audit) {
      const a = result.audit
      console.log(
        'Paired trials: ' +
          a.tests +
          ' | pass to fail: ' +
          a.losses +
          ' | fail to pass: ' +
          a.gains +
          ' | offsetting groups: ' +
          a.balancedGroups,
      )
      if (gate)
        console.log('Fail on loss: ' + (gate.failed ? 'FAILED' : 'PASSED'))
    }
    if (!result.complete)
      console.log(
        'Coverage is partial. Increase --max-states to check more states.',
      )
    if (!result.nonempty)
      console.log('No data marks observed. Check your filters.')
    if (result.first !== -1) {
      const w = result.records[result.first]
      console.log('First difference at ' + JSON.stringify(w.values))
      for (const change of w.diff.slice(0, 8))
        console.log(
          '  ' +
            (change.removed ? '-' + change.removed : '+' + change.added) +
            '  ' +
            JSON.stringify(change.label),
        )
      if (w.diff.length > 8)
        console.log('  ... ' + (w.diff.length - 8) + ' more')
      for (const edit of result.diagnosis?.trials ?? [])
        if (edit.remaining === 0)
          console.log(
            'Restored agreement on checked states by reverting ' +
              JSON.stringify(edit.path.join('.')) +
              ' to ' +
              JSON.stringify(edit.reference),
          )
      const red = result.reduction
      if (red)
        console.log(
          'Replay rows ' +
            result.originalRows +
            ' -> ' +
            red.rows.length +
            '  |  ' +
            (red.verified ? 'one-deletion minimal' : 'probe budget reached'),
        )
    }
    if (out) console.log('Open ' + path.join(out, 'report.html'))
  }
  if (gate)
    return !result.complete || !result.nonempty ? 2 : gate.failed ? 1 : 0
  return result.status === 'inconclusive'
    ? 2
    : result.status === 'different' && !demo && !grading
      ? 1
      : 0
}
main()
  .then((status) => {
    process.exitCode = status
  })
  .catch((e) => {
    console.error('PlotWitness: ' + e.message)
    process.exitCode = 2
  })
