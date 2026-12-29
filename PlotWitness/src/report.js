import { desktop } from './template.js'
export function html(
  result,
  { demo = null, names = ['Reference', 'Candidate'] } = {},
) {
  if (!result.records.every((r) => r.referenceSVG && r.candidateSVG))
    throw Error(
      'Generate charts with compare(..., {visuals:true}) before creating a report.',
    )
  return desktop({ data: { report: result, demo, names } })
}
