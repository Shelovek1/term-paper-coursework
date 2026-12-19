export const STORAGE_KEY = 'personalFinance.v1';
const FORMAT_VERSION = 1;

export function createStorage(store, key = STORAGE_KEY) {
  // Access to localStorage may throw in restricted browser contexts.
  if (arguments.length === 0) {
    try { store = globalThis.localStorage; } catch { store = null; }
  }
  let memory = null;

  function load() {
    if (!store) return { transactions: memory ? memory.map(item => ({ ...item })) : null, source: 'memory', error: 'unavailable' };
    let raw;
    try { raw = store.getItem(key); }
    catch (error) { return { transactions: memory ? memory.map(item => ({ ...item })) : null, source: 'memory', error: 'read-failed' }; }
    if (raw === null) return { transactions: null, source: 'localStorage', error: null };
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === FORMAT_VERSION && Array.isArray(parsed.transactions)) {
        memory = parsed.transactions.map(item => ({ ...item }));
        return { transactions: memory.map(item => ({ ...item })), source: 'localStorage', error: null };
      }
      return { transactions: null, source: 'localStorage', error: 'bad-format' };
    } catch (error) {
      return { transactions: null, source: 'localStorage', error: 'bad-json' };
    }
  }

  function save(transactions) {
    memory = transactions.map(item => ({ ...item }));
    if (!store) return { ok: false, error: 'unavailable' };
    try {
      store.setItem(key, JSON.stringify({ version: FORMAT_VERSION, transactions: memory }));
      return { ok: true, error: null };
    } catch (error) {
      return { ok: false, error: error && error.name === 'QuotaExceededError' ? 'quota' : 'write-failed' };
    }
  }

  return { load, save, getMemory: () => memory ? memory.map(item => ({ ...item })) : null };
}
