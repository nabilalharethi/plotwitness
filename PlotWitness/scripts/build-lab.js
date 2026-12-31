import { atlasData } from './atlas.js'
import { attachStudy } from '../src/study.js'
import { desktop } from '../src/template.js'
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import {
  readFileSync as file,
  writeFileSync as save,
  existsSync,
  mkdirSync,
  readdirSync,
  copyFileSync,
} from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseRun } from '../src/runs.js'
import { compare, readEvaluation, readRuns } from '../src/index.js'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const read = (p) => file(p, 'utf8')

const repo = process.env.PW_REPOSITORY || ''
if (repo && !/^[\w-]+\/[\w.-]+$/.test(repo))
  throw Error('Use owner/repository for PW_REPOSITORY.')
const base = process.env.PW_BASE_URL?.replace(/\/?$/, '/') || ''
if (base && !/^https:\/\/[a-zA-Z0-9.-]+(\/[a-zA-Z0-9_.-]+)*\/$/.test(base))
  throw Error('Use a clean public HTTPS base URL for PW_BASE_URL.')
const hosted = !!base
const output = hosted ? '_site' : 'site'
mkdirSync(output, { recursive: true })
const bundle = async (entry) =>
  build({
    entryPoints: [entry],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    write: false,
    metafile: true,
    minify: true,
    legalComments: 'inline',
    target: 'es2022',
    supported: { 'inline-script': true },
  })
const worker = await bundle('lab/worker.js')
const packages = new Set()
for (const x of Object.keys(worker.metafile.inputs)) {
  const match = x.match(/^(.*?node_modules\/(?:@[^/]+\/)?[^/]+)\//)
  if (match) packages.add(match[1])
}
const credits = Array.from(packages)
  .sort()
  .map((p) => {
    const license = readdirSync(p).find((x) =>
      /^(license|licence|copying)(\.md|\.txt)?$/i.test(x),
    )
    if (!license) throw Error('License not found in ' + p)
    const meta = JSON.parse(read(p + '/package.json'))
    return (
      meta.name + ' ' + meta.version + '\n\n' + read(p + '/' + license).trim()
    )
  })
  .join('\n\n--------------------------------\n\n')
save('THIRD-PARTY-NOTICES.txt', credits + '\n')
const samples = {}
for (const id of [
  'world',
  'qa',
  'belebele',
  'evals',
  'answers',
  'penguins',
  'axis',
  'precision',
]) {
  const sources = ['reference', 'candidate'].map((t) =>
    read('examples/' + id + '/' + t + '.vl.json'),
  )
  const result = await compare(...sources.map((s) => JSON.parse(s)), {
    strict: true,
    visuals: true,
    shrink: false,
    explain: !['qa', 'belebele', 'world'].includes(id),
  })
  if (
    result.first !==
    {
      world: 0,
      qa: 0,
      belebele: 0,
      evals: 35,
      answers: -1,
      penguins: 6,
      axis: 0,
      precision: 0,
    }[id]
  )
    throw Error('Unexpected first difference for ' + id)
  // Keep editable JSON readable while keeping repetitive rows compact.
  const editable = sources.map((s) => {
    const { datasets, ...body } = JSON.parse(s)
    return (
      JSON.stringify(body, null, 2).slice(0, -2) +
      ',\n  "datasets": {"sample": [\n    ' +
      datasets.sample.map((x) => JSON.stringify(x)).join(',\n    ') +
      '\n  ]}\n}'
    )
  })
  editable.forEach((x) => JSON.parse(x))
  samples[id] = { result, sources: editable }
  if (['belebele', 'qa', 'world'].includes(id)) {
    const dir = 'examples/' + id + '/'
    const inputs = (
      id === 'qa' ? ['mt0-small', 'mt0-base'] : ['mini', 'e5']
    ).map((m) => read(dir + m + '.csv'))
    const data = readRuns(...inputs)
    if (data.sources.some((source, i) => source !== sources[i].trim()))
      throw Error('Refresh the chart specifications with npm run examples.')
    const [left, right] = inputs.map((csv, i) => parseRun(csv, String(i)))
    const evidence = JSON.parse(
      read(
        id === 'world'
          ? 'examples/world/questions.json'
          : 'examples/belebele/questions.json',
      ),
    )
    const study = JSON.parse(read(dir + 'study.json'))
    for (const g of data.audit.groups) {
      const stats = study.languages[g.language]
      if (
        stats.pairs !== g.n ||
        stats.a !== g.passesA ||
        stats.b !== g.passesB ||
        stats.losses !== g.losses ||
        stats.gains !== g.gains
      )
        throw Error('Recompute study.json')
      const items = evidence[g.language]
      items.results = items.questions.map((q, i) => {
        const id = 'B' + String(i + 1).padStart(3, '0')
        const key = JSON.stringify([g.language, 'Evaluation', id])
        const a = left.get(key),
          b = right.get(key)
        if (!a || !b) throw Error('Missing Belebele run data')
        return [
          Number(a.expected),
          Number(a.prediction),
          Number(b.prediction),
          ...a.values,
          ...b.values,
        ]
      })
    }
    if (id === 'world') {
      if (data.audit.tests !== 14400 || Object.keys(evidence).length !== 16)
        throw Error('World run incomplete')
      const order = JSON.parse(read('examples/order/study.json'))
      const paired = JSON.parse(read('examples/world/paired.json'))
      const { ids, memberships } = attachStudy(study, paired, order)
      if (
        JSON.stringify(order.languages) !==
        JSON.stringify(Object.keys(evidence))
      )
        throw Error('Order study coverage differs')
      samples[id].order = {
        ids,
        memberships,
        runs: ['mt0-small', 'mt0-base'].map((stem) =>
          read('examples/order/' + stem + '.csv'),
        ),
      }
    }
    result.audit = { ...data.audit, study }
    samples[id].details = data.details
    samples[id].evidence =
      id !== 'world'
        ? Object.fromEntries(
            Object.entries(evidence).map(([k, d]) => [
              k,
              { results: d.results },
            ]),
          )
        : evidence
    samples[id].runs = inputs
  }
  if (id === 'evals' || id === 'answers') {
    const csv = read(
      id === 'evals'
        ? 'examples/evals/scores.csv'
        : 'examples/answers/labels.csv',
    )
    const data = readEvaluation(csv)
    result.audit = data.audit
    samples[id].details = data.details
    if (id === 'answers') {
      samples[id].exampleCsv = csv
      if (
        data.audit.losses !== 8 ||
        data.audit.gains !== 8 ||
        result.different !== 0
      )
        throw Error('Unexpected answer fixture')
    }
  }
}
const social = base
  ? '<meta property="og:url" content="' +
    base +
    '"><link rel="canonical" href="' +
    base +
    '"><meta property="og:image" content="' +
    base +
    'preview.png"><meta name="twitter:card" content="summary_large_image">'
  : ''
const github = repo
  ? '<a href="https://github.com/' + repo + '">GitHub ↗</a>'
  : ''
const guide = hosted
  ? '<a href="guide.html">Documentation</a> · <a href="how-to-test-altair-charts.html">Altair / Python</a>'
  : ''
const historyViewer = read('python/plotwitness/history.html').replace(
  '%%HISTORY%%',
  () => read('examples/order/history.json'),
)
save(output + '/runs.html', historyViewer)
const factsViewer = read('python/plotwitness/facts.html')
  .replace('/*DRAFT_STORE*/', () => read('python/plotwitness/draft-store.js'))
  .replace('%%STUDY%%', () =>
    read('python/plotwitness/study.json').replaceAll('<', '\\u003c'),
  )
  .replace('%%FACTS%%', () =>
    JSON.stringify({
      demo: true,
      rows: JSON.parse(read('examples/facts/responses.json')),
    }).replaceAll('<', '\\u003c'),
  )
save(output + '/evidence.html', factsViewer)
copyFileSync('research/same-score.html', output + '/same-score.html')
copyFileSync(
  'research/PlotWitness-Answer-Order-Study.pdf',
  output + '/study.pdf',
)
copyFileSync('lab/manual.html', output + '/guide.html')
const atlasDataSet = atlasData(read)
const draw = await bundle('research/atlas/draw.js')
const atlasViewer = read('research/atlas/page.html')
  .replace('/*STYLE*/', () => read('research/atlas/style.css'))
  .replace('/*PAYLOAD*/', () =>
    JSON.stringify(atlasDataSet).replaceAll('<', '\\u003c'),
  )
  .replace('/*DRAW*/', () => draw.outputFiles[0].text)
save(output + '/atlas.html', atlasViewer)
const participantJS = await bundle('research/studio/participant.js')
const studioJS = await bundle('research/studio/app.js')
const shareJS = await bundle('research/studio/interactive.js')
const explorerUI =
  read('research/studio/explorer.html') + read('research/studio/ask.html')
const studioCSS =
  read('research/studio/style.css') + read('research/studio/ask.css')
const share = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline';style-src 'unsafe-inline';connect-src 'none';base-uri 'none';form-action 'none'"><title>PlotWitness figure</title>
<style>${studioCSS}
body{max-width:1120px;margin:12px auto}nav{display:flex;flex-wrap:wrap;gap:6px;padding:12px;height:auto}
nav button,nav button[aria-pressed=true]{height:auto;border-radius:3px;padding:6px 10px}
nav button{background:white;border:1px solid #87969a;color:var(--ink)}nav button[aria-pressed=true]{background:var(--accent);color:white;border:1px solid var(--accent)}
main{display:block;overflow:auto}main svg{width:100%;height:auto;min-width:680px}g[data-row]{cursor:pointer}
#shareTools{display:flex;gap:8px;margin:0 12px 12px}</style></head>
<body><nav aria-label="Figure views"></nav><div id="shareTools"><button id="askData" aria-haspopup="dialog">Ask the data</button><button id="findPatterns" aria-haspopup="dialog">Find patterns</button><button id="resetShare">Reset figure</button></div><main></main>${explorerUI}<script type="application/json" id="payload">/*FIGURE*/</script><script>${shareJS.outputFiles[0].text}</script></body></html>`
const models = {}
for (const [name, rows] of Object.entries(atlasDataSet.models)) {
  models[name] = atlasDataSet.languages.map((lang) => {
    const group = rows.filter((row) => row[0] === lang)
    return {
      name: lang,
      v: [3, 4, 5, 6].map(
        (j) => group.filter((row) => row[j] === row[2]).length,
      ),
    }
  })
}
const studioViewer = read('research/studio/page.html')
  .replace('/*STYLE*/', () => studioCSS)
  .replace('<!--EXPLORER-->', () => explorerUI)
  .replace('/*PAYLOAD*/', () =>
    JSON.stringify({
      models,
      counts: atlasDataSet.example,
      bank: JSON.parse(read('python/plotwitness/study.json')),
      runner: read('research/studio/runner.html').replace(
        '/*REVIEWER*/',
        () => participantJS.outputFiles[0].text,
      ),
      share,
    }).replaceAll('<', '\\u003c'),
  )
  .replace('/*MAIN*/', () => studioJS.outputFiles[0].text)
save(output + '/studio.html', studioViewer)
const page = desktop({
  data: {
    samples,
    credits,
    historyViewer,
    factsViewer,
    atlasViewer,
    studioViewer,
  },
  worker: worker.outputFiles[0].text,
  github,
  guide,
}).replace('<!--SOCIAL-->', () => social)
save(output + '/index.html', page)
copyFileSync('docs/preview.png', output + '/preview.png')
const name = 'how-to-test-altair-charts.html'
const article = read('lab/tutorial.html')
  .replace('<!--CANONICAL-->', () =>
    base ? '<link rel="canonical" href="' + base + name + '">' : '',
  )
  .replace('<!--REPO-->', () => github)
save(output + '/' + name, article)
if (hosted) {
  // Package the exact same Studio HTML. No model weights or Python dependencies.
  const python = process.platform === 'win32' ? 'python' : 'python3'
  const archive = output + '/PlotWitness-Local.zip'
  execFileSync(python, [
    '-m',
    'zipfile',
    '-c',
    archive,
    output + '/studio.html',
    'research/local/plotwitness_local.py',
    'research/local/START.txt',
    'NOTICE',
  ])
  execFileSync(python, ['-m', 'zipfile', '-t', archive])
  console.log('Verified ' + archive)
  const sample =
    'case,question,before,after,segment\n' +
    atlasDataSet.models['mT0-small']
      .map(([language, id, key, a, , , b], i) =>
        [i + 1, id, +(key === a), +(key === b), language].join(','),
      )
      .join('\n') +
    '\n'
  save(output + '/sample.csv', sample)
  const dataArchive = output + '/PlotWitness-Data.zip'
  execFileSync(python, [
    '-m',
    'zipfile',
    '-c',
    dataArchive,
    output + '/atlas.html',
    output + '/sample.csv',
    'research/data/pairs.py',
    'research/data/DATA.md',
    'NOTICE',
  ])
  execFileSync(python, ['-m', 'zipfile', '-t', dataArchive])
  const urls = [
    '',
    name,
    'runs.html',
    'evidence.html',
    'guide.html',
    'same-score.html',
    'atlas.html',
    'studio.html',
  ]
    .map((t) => '<url><loc>' + base + t + '</loc></url>')
    .join('')
  save(
    output + '/sitemap.xml',
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      urls +
      '</urlset>\n',
  )
}
console.log(
  'Built ' +
    output +
    '/index.html with ' +
    packages.size +
    ' dependency notices and eight comparisons.',
)
