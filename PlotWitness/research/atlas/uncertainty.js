import { readPairs, estimate, bounds, draws, seed } from './intervals.js'

const $ = (id) => document.getElementById(id)
const num = (x) => Number(x.toFixed(2)).toString().replace('-', '−')
const signed = (x) => (x > 0 ? '+' : '') + num(x)
const percent = (x) => num(x) + '%'
const barColor = ['#234f77', '#087369']

function distribution(samples, range, point, index) {
  const scale = index ? percent : signed
  const gap = Math.max(0.1, (samples.at(-1) - samples[0]) * 0.025)
  const lo = Math.max(index ? 0 : -100, Math.min(samples[0], point) - gap)
  const hi = Math.min(100, Math.max(samples.at(-1), point) + gap)
  const x = (n) => 32 + ((n - lo) * 476) / (hi - lo)
  const bins = Array(40).fill(0)
  for (const n of samples)
    bins[Math.min(39, Math.floor(((n - lo) / (hi - lo)) * 40))]++
  const max = Math.max(...bins)
  const fill = barColor[index]
  const [a, b] = range
  const bars = bins
    .map((n, i) => {
      const h = (120 * n) / max
      return `<rect x="${32 + i * 11.9}" y="${162 - h}" width="10.6" height="${h}" fill="${fill}"><title>${n} samples · ${scale(lo + ((hi - lo) * i) / 40)} to ${scale(lo + ((hi - lo) * (i + 1)) / 40)}</title></rect>`
    })
    .join('')
  const tick = (v, y, anchor = 'middle') =>
    `<text x="${x(v)}" y="${y}" text-anchor="${anchor}" fill="#3c5669" font-size="15">${scale(v)}</text>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 220" font-family="Arial,sans-serif" role="img" aria-label="Resampled distribution. Observed ${scale(point)}, interval ${scale(a)} to ${scale(b)}.">
  <rect x="${x(a)}" y="34" width="${x(b) - x(a)}" height="128" fill="${fill}" opacity=".085"/>
  <path d="M32 162H508" stroke="#93a7b2"/>${bars}
  <path d="M${x(point)} 30V166" stroke="#a3421c" stroke-width="2.5"/>
  ${tick(point, 22, x(point) > 455 ? 'end' : x(point) < 85 ? 'start' : 'middle')}
  <path d="M${x(a)} 171v9M${x(a)} 175H${x(b)}M${x(b)} 171v9" stroke="${fill}" stroke-width="2"/>
  ${tick(a, 201, x(b) - x(a) < 86 ? 'end' : 'middle')}${tick(b, 201, x(b) - x(a) < 86 ? 'start' : 'middle')}</svg>`
}

export function uncertainty(models, languages, saveAs) {
  const source = $('intervalSource'),
    lang = $('intervalLang'),
    pair = $('intervalPair'),
    level = $('level')
  for (const name of languages) lang.add(new Option(name, name))
  for (let a = 1; a < 4; a++)
    for (let b = a + 1; b <= 4; b++)
      pair.add(new Option('Layout ' + a + ' → ' + b, a + ',' + b))
  pair.value = '1,4'
  let imported, result, summary, figure, original
  function update() {
    const custom = source.value === 'csv'
    lang.parentElement.hidden = pair.parentElement.hidden = custom
    const [a, b] = pair.value.split(',').map(Number)
    const pairs = custom
      ? imported
      : models[source.value]
          .filter((r) => !lang.value || r[0] === lang.value)
          .map((row) => ({
            id: row[1],
            a: +(row[2] === row[a + 2]),
            b: +(row[2] === row[b + 2]),
          }))
    result = estimate(pairs)
    $('sampleLabel').textContent = custom
      ? 'Imported pairs · Before and after'
      : 'Recorded predictions · Belebele'
    $('intervalError').textContent = ''
    render()
  }
  function render() {
    const { n, k, gain, loss, both, delta, flips, change, rate } = result
    const confidence = parseInt(level.value)
    const label =
      source.value === 'csv'
        ? 'Imported pairs · Before → after'
        : source.value +
          ' · ' +
          (lang.value || '16 languages') +
          ' · ' +
          pair.selectedOptions[0].text
    const scope =
      label +
      ' · ' +
      n.toLocaleString('en-US') +
      ' cases · ' +
      k +
      ' source questions'
    const metrics = [
      ['Accuracy change', change, delta],
      ['Correctness switch rate', rate, flips],
    ]
    const sections = []
    summary = [
      [
        'data',
        'language',
        'comparison',
        'metric',
        'unit',
        'observed',
        'confidence_percent',
        'lower',
        'upper',
        'cases',
        'questions',
        'gains',
        'losses',
        'both_correct',
        'both_wrong',
        'draws',
        'seed',
      ],
    ]
    const figures = metrics.map(([title, value, sorted], i) => {
      const range = bounds(sorted, confidence)
      const unit = i ? '%' : ' pp'
      const metric = (i ? num : signed)(value) + unit
      const desc = range
        ? confidence +
          '% interval · ' +
          num(range[0]) +
          ' to ' +
          num(range[1]) +
          unit
        : 'Interval unavailable'
      const chart = range ? distribution(sorted, range, value, i) : ''
      sections.push(
        `<article><h2>${title}</h2><strong style="color:${barColor[i]}">${metric}</strong><p>${desc}</p>${chart}</article>`,
      )
      summary.push([
        source.value,
        source.value === 'csv' ? '' : lang.value || 'all',
        source.value === 'csv'
          ? 'before to after'
          : pair.value.replace(',', ' to '),
        title,
        i ? 'percent' : 'percentage points',
        value,
        confidence,
        range?.[0] ?? '',
        range?.[1] ?? '',
        n,
        k,
        gain,
        loss,
        both,
        n - both - gain - loss,
        sorted.length,
        seed,
      ])
      return `<g transform="translate(${i * 558 + 23} 96)"><text font-size="21" font-weight="600">${title} · ${metric}</text><text y="29" font-size="17">${desc}</text>${chart.replace('<svg ', '<svg x="0" y="43" width="530" height="220" ')}</g>`
    })
    $('intervalStory').textContent = scope
    $('intervalPlot').innerHTML = sections.join('')
    const changeBounds = bounds(delta, confidence)
    const note =
      k < 10
        ? 'Too few questions. Intervals require at least ten source questions here.'
        : !changeBounds
          ? 'No variation in the resampled change. An interval would suggest false precision.'
          : changeBounds[0] <= 0 && changeBounds[1] >= 0
            ? 'The accuracy interval includes zero. The data are compatible with no net change.'
            : 'The accuracy interval is ' +
              (change > 0 ? 'above' : 'below') +
              ' zero for this sample and resampling method.'
    const counts =
      gain +
      ' gained · ' +
      loss +
      ' lost · ' +
      both +
      ' right both times · ' +
      (n - both - gain - loss) +
      ' wrong both times'
    $('intervalCounts').textContent = counts
    $('intervalNote').textContent =
      note +
      ' ' +
      (k < 10
        ? ''
        : 'Bars show 5,000 resampled estimates. The orange line marks the observed value. Brackets show the interval. ') +
      (bounds(flips, confidence) || k < 10
        ? ''
        : 'The switch rate had no resampled variation. ') +
      'Accuracy uses percentage points (pp).'
    figure = `<svg xmlns="http://www.w3.org/2000/svg" width="1140" height="480" viewBox="0 0 1140 480" font-family="Arial,sans-serif" fill="#1e3042"><title>PlotWitness · Paired uncertainty</title><rect width="1140" height="480" fill="white"/><text x="23" y="36" font-size="18">PlotWitness · ${scope}</text>${figures.join('')}<text x="23" y="381" font-size="17">${counts}</text><text x="23" y="417" font-size="16">${note}</text><text x="23" y="452" font-size="15">Exploratory paired question bootstrap · ${delta.length} draws · Seed ${seed} · Central percentile intervals · pp = percentage points</text></svg>`
  }
  source.onchange = lang.onchange = pair.onchange = update
  level.onchange = render
  $('intervalCsv').onclick = () =>
    saveAs(
      'PlotWitness-intervals.csv',
      summary.map((r) => r.join(',')).join('\n') + '\n',
      'text/csv',
    )
  $('pairsTemplate').onclick = () =>
    saveAs(
      'PlotWitness-pairs.csv',
      'case,question,before,after\n' +
        models['mT0-small']
          .map(([l, id, key, a, , , b]) =>
            [l + '-' + id, id, +(a === key), +(b === key)].join(','),
          )
          .join('\n') +
        '\n',
      'text/csv',
    )
  $('pairsOpen').onclick = () => $('pairsFile').click()
  $('pairsFile').onchange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    try {
      if (file.size > 1000000) throw Error('Use a CSV up to 1 MB.')
      const pairs = readPairs(await file.text())
      if (new Set(pairs.map((r) => r.id)).size > 2000)
        throw Error('Use up to 2,000 source questions.')
      if (!imported) source.add(new Option('Imported pairs', 'csv'))
      imported = pairs
      source.value = 'csv'
      update()
    } catch (err) {
      $('intervalError').textContent =
        'Import failed. ' + err.message + ' Previous results are still shown.'
    }
  }
  return {
    open(model, language) {
      if (original !== model + '/' + language && source.value !== 'csv') {
        source.value = model
        lang.value = language
      }
      original = model + '/' + language
      update()
    },
    save: () => saveAs('PlotWitness-intervals.svg', figure, 'image/svg+xml'),
  }
}
