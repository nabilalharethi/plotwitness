import { readFileSync as file } from 'node:fs'
const read = (name) => file(new URL('../lab/' + name, import.meta.url), 'utf8')
const json = (x) => JSON.stringify(x).replaceAll('<', '\\u003c')
const languageCodes = JSON.parse(
  file(new URL('./evaluation-languages.json', import.meta.url), 'utf8'),
)
const names = {
  en: 'English',
  sv: 'Svenska',
  ar: 'العربية',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  pt: 'Português',
  zh: '简体中文',
  hi: 'हिन्दी',
  bn: 'বাংলা',
  ru: 'Русский',
  ja: '日本語',
  ko: '한국어',
  id: 'Bahasa Indonesia',
  tr: 'Türkçe',
  it: 'Italiano',
}
function translations() {
  const groups = {}
  for (const line of read('strings.txt').trim().split(/\r?\n/)) {
    if (!line.trim()) continue
    const [key, ...parts] = line.split('|')
    ;(groups[key] ??= []).push(parts)
  }
  const { keys, ...languages } = groups
  const locales = {}
  for (const [code, lines] of Object.entries(languages)) {
    if (!names[code] || keys.length !== lines.length)
      throw Error('Incorrect language groups ' + code)
    const dict = {}
    lines.forEach((parts, i) => {
      if (parts.length !== keys[i].length || parts.some((x) => !x.trim()))
        throw Error(
          'Incorrect language group ' +
            code +
            ' ' +
            i +
            ' ' +
            parts.length +
            '/' +
            keys[i].length,
        )
      parts.forEach((v, j) => (dict[keys[i][j]] = v))
    })
    if (!dict.flip.includes('{a}') || !dict.flip.includes('{b}'))
      throw Error('Missing placeholders ' + code)
    locales[code] = { name: names[code], dict }
  }
  return locales
}
export function desktop({ data, worker = '', github = '', guide = '' }) {
  const js = read('app.js')
    .replace('/*DRAFT_STORE*/', () =>
      file(
        new URL('../python/plotwitness/draft-store.js', import.meta.url),
        'utf8',
      ),
    )
    .replace(
      '/*QUESTIONS*/',
      () => read('questions.js') + '\n' + read('order.js'),
    )
  if (/<\/script/i.test(js)) throw Error('Script terminator in desktop code')
  return read('page.html')
    .replace(
      '/*THEME*/',
      () =>
        read('lab.css') +
        '\n' +
        read('workspace.css') +
        '\n' +
        read('world.css'),
    )
    .replace('<!--ICONS-->', () => read('icons.svg'))
    .replace('<!--REPO-->', () => github)
    .replace('<!--GUIDE-->', () => guide)
    .replace('/*DATA*/', () =>
      json({ ...data, languageCodes, locales: translations() }),
    )
    .replace('/*WORKER*/', () => json(worker))
    .replace('/*MAIN*/', () => js)
}
