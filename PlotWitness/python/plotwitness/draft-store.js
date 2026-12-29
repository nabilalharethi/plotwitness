// Embedded in the top-level workspace and standalone reviews. The opaque
// sandboxed review frame delegates requests to its own host via MessagePort.
function draftStore() {
  let opened
  function database() {
    if (!opened)
      opened = new Promise((resolve, reject) => {
        const req = indexedDB.open('plotwitness-drafts', 1)
        req.onupgradeneeded = () => req.result.createObjectStore('drafts')
        req.onerror = req.onblocked = () =>
          reject(Error('Local drafts unavailable'))
        req.onsuccess = () => {
          req.result.onversionchange = () => req.result.close()
          resolve(req.result)
        }
      })
    return opened
  }
  return async function access({ op, key, revision, value }) {
    if (!/^(review:[0-9a-f]{64}|study:pw-citations-en-1)$/.test(key))
      throw Error('Invalid draft key')
    const db = await database()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(
        'drafts',
        op === 'get' ? 'readonly' : 'readwrite',
      )
      const table = tx.objectStore('drafts')
      const get = table.get(key)
      let result = null
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => reject(Error('Draft storage unavailable'))
      get.onsuccess = () => {
        const previous = get.result || null
        if (op === 'get') {
          result = previous
          return
        }
        // Check and write in the same transaction so two tabs cannot
        // silently replace one another's work.
        if (revision !== (previous?.revision || null)) {
          result = { conflict: true }
          return
        }
        if (op === 'delete') table.delete(key)
        else if (op === 'put') {
          result = {
            revision: Array.from(
              crypto.getRandomValues(new Uint32Array(4)),
            ).join('-'),
          }
          table.put({ ...result, value }, key)
        } else tx.abort()
      }
    })
  }
}
