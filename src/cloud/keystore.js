// Keeps the data key on this device between launches, in IndexedDB (a
// CryptoKey object, never written out as text and never in the data file or
// backups). If the browser or iOS clears it, signing in again restores it.
const DB = 'gild-cloud'
const STORE = 'keys'
const ID = 'dataKey'

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run(mode, fn) {
  const db = await open()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const req = fn(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(req?.result)
      tx.onerror = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export const loadKey = () => run('readonly', (s) => s.get(ID)).catch(() => null)
export const saveKey = (key) => run('readwrite', (s) => s.put(key, ID))
export const clearKey = () => run('readwrite', (s) => s.delete(ID)).catch(() => {})
