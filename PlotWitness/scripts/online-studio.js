// Convert only the hosted copy. Offline Studio and exported figures keep
// connect-src 'none'. The API must run on the same origin as the hosted copy.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export function onlineStudio(html) {
  const marker = '<html lang="en">'
  const policy = "connect-src 'none'"
  // The embedded report template also contains an HTML root.
  const head = html.split('</head>', 1)[0]
  if (
    !head.includes(marker) ||
    !head.includes(policy) ||
    !html.includes('id="localBar"')
  )
    throw Error('Run npm run build and select studio.html.')
  return html
    .replace(marker, '<html lang="en" data-planner="deepseek">')
    .replace(policy, "connect-src 'self'")
    .replace('Local only</span>', 'Calculations on device</span>')
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const dest = process.argv[2]
  if (!dest || resolve(dest) === resolve('site/studio.html'))
    throw Error('Provide a separate path for the hosted edition.')
  writeFileSync(dest, onlineStudio(readFileSync('site/studio.html', 'utf8')))
}
