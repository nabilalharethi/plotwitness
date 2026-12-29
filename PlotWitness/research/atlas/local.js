// Activated only by the optional loopback service. Never persist access keys.
export function connectConsole(render) {
  const $ = (id) => document.getElementById(id)
  let token = ''
  $('local').hidden = false
  const notice = (s) => {
    $('notice').textContent = s
  }
  const buttons = ['unlock', 'lock', 'withdraw', 'import']
  async function request(url, body) {
    const res = await fetch('/api/' + url, {
      method: body ? 'POST' : 'GET',
      cache: 'no-store',
      redirect: 'error',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
      },
      body,
    })
    if (!res.ok) {
      const reason = await res.json().catch(() => ({}))
      throw Error(
        reason.detail ||
          'Request failed. Reopen the collection to confirm its state.',
      )
    }
    return await res.json()
  }
  function cleanup() {
    for (const id of ['key', 'files', 'sid']) $(id).value = ''
    for (const id of ['approval', 'confirm']) $(id).checked = false
  }
  function lock() {
    token = ''
    cleanup()
    $('management').hidden = $('lock').hidden = true
    $('unlock').hidden = $('key').parentElement.hidden = false
    render(null)
    notice('')
  }
  async function run(action) {
    buttons.forEach((id) => ($(id).disabled = true))
    notice('Checking the local collection…')
    try {
      const message = await action()
      const result = await request('summary')
      if (!token) return
      render(result)
      $('management').hidden = $('lock').hidden = false
      $('unlock').hidden = $('key').parentElement.hidden = true
      cleanup()
      notice(message)
    } catch (error) {
      if ($('management').hidden || error instanceof TypeError) lock()
      notice(
        error instanceof TypeError
          ? 'Connection lost. Reopen the collection to check whether changes were saved.'
          : error.message,
      )
    } finally {
      buttons.forEach((id) => ($(id).disabled = false))
    }
  }
  $('unlock').onclick = () =>
    run(async () => {
      token = $('key').value.trim()
      return 'Connected to the local collection.'
    })
  $('lock').onclick = lock
  $('import').onclick = () =>
    run(async () => {
      const files = [...$('files').files]
      if (!$('approval').checked || !files.length || files.length > 100)
        throw Error('Confirm permission and select 1 to 100 files.')
      if (files.reduce((a, f) => a + f.size, 0) > 512 * 1024)
        throw Error('Import at most 512 KiB at a time.')
      const records = await Promise.all(
        files.map(async (f) => {
          const raw = await f.text()
          try {
            JSON.parse(raw)
          } catch {
            throw Error('One file has invalid JSON. No files imported.')
          }
          return raw
        }),
      )
      // Preserve duplicate JSON keys for server-side rejection.
      const result = await request(
        'sessions',
        '{"authorized":true,"sessions":[' + records.join(',') + ']}',
      )
      return 'Sessions added: ' + result.added + '.'
    })
  $('withdraw').onclick = () =>
    run(async () => {
      if (!$('confirm').checked) throw Error('Confirm this withdrawal first.')
      await request(
        'withdraw',
        JSON.stringify({ session_id: $('sid').value.trim(), confirm: true }),
      )
      return 'One session removed from this collection.'
    })
  window.addEventListener('pagehide', lock)
  lock()
}
