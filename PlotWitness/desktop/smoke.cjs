// Run only in a temporary development copy with main.cjs and site/index.html.
const { app } = require('electron')
const assert = require('node:assert/strict')
const timeout = setTimeout(() => {
  console.error('Timed out loading PlotWitness')
  app.exit(1)
}, 30000)
app.on('browser-window-created', (_, win) => {
  win.webContents.once('did-finish-load', async () => {
    try {
      const result = await win.webContents.executeJavaScript(`(() => {
        const get = id=> document.getElementById(id)
        const dataset=get('datasets').value
        get('facts').click()
        const evidence=get('runViewer')?.querySelector('iframe').srcdoc.includes('SmolLM2')
        get('runViewer').close()
        const first=get('qID').textContent
        const count=get('qRows').rows.length
        get('qLocale').value='Arabic'
        get('qLocale').dispatchEvent(new Event('change'))
        const languages=get('qLocale').options.length
        const hasOrder=!get('orderTab').hidden
        const direction=get('qDetail').querySelector('h3').dir
        get('orderTab').click()
        const rotations=get('orderContent').querySelectorAll('.layoutStrip button').length
        const firstOrder=get('orderQuestion').value
        get('questionTab').click()
        const recovered=get('qID').textContent
        get('datasets').value='belebele'
        get('datasets').dispatchEvent(new Event('change'))
        return {dataset,evidence,languages,hasOrder, rotations,firstOrder,recovered,first, count, direction, next:get('qID').textContent,
                after:get('studyA').textContent,requireType:typeof require,processType:typeof process}
      })()`)
      assert.equal(result.dataset, 'world')
      assert.equal(result.evidence, true)
      assert.equal(result.languages, 16)
      assert.equal(result.hasOrder, true)
      assert.equal(result.after, 'MiniLM')
      assert.match(result.first, /^B[0-9]{3}$/)
      assert.ok(result.count > 0)
      assert.equal(result.rotations, 4)
      assert.equal(result.firstOrder, result.recovered)
      assert.equal(result.recovered, result.next)
      assert.equal(result.direction, 'rtl')
      assert.equal(result.requireType, 'undefined')
      assert.equal(result.processType, 'undefined')
      console.log('PlotWitness smoke test passed', JSON.stringify(result))
      clearTimeout(timeout)
      app.exit(0)
    } catch (error) {
      console.error(error)
      app.exit(1)
    }
  })
})
require('./main.cjs')
