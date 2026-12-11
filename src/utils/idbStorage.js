const DEFAULT_STORE_NAME = 'keyvaluepairs'

/**
 * Creates a lightweight IndexedDB key-value store compatible with existing localforage databases
 * (same database name and default 'keyvaluepairs' object store).
 *
 * @param {string} dbName
 * @param {string} [storeName='keyvaluepairs']
 * @returns {{
 *   getItem: <T = any>(key: string) => Promise<T | null>,
 *   setItem: <T = any>(key: string, value: T) => Promise<T>,
 *   removeItem: (key: string) => Promise<void>,
 * }}
 */
export const createIdbStorage = (dbName, storeName = DEFAULT_STORE_NAME) => {
  let dbPromise = null

  const openDb = () => {
    if (dbPromise) return dbPromise
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB is not available'))
        return
      }
      const req = indexedDB.open(dbName)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName)
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => {
        dbPromise = null
        reject(req.error)
      }
    })
    return dbPromise
  }

  const runTx = async (mode, executor) => {
    const db = await openDb()
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode)
      const req = executor(tx.objectStore(storeName))
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }

  return {
    getItem: async (key) => {
      try {
        const result = await runTx('readonly', (store) => store.get(key))
        return result === undefined ? null : result
      } catch {
        return null
      }
    },
    setItem: async (key, value) => {
      await runTx('readwrite', (store) => store.put(value, key))
      return value
    },
    removeItem: async (key) => {
      await runTx('readwrite', (store) => store.delete(key))
    },
  }
}
