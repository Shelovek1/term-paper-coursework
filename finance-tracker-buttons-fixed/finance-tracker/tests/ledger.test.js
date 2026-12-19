import test from 'node:test';
import assert from 'node:assert/strict';
import { validateTransaction, createTransaction, CATEGORIES } from '../js/model.js';
import { FinanceLedger, filterTransactions, sortTransactions, getSummary, getCategoryStats } from '../js/ledger.js';
import { createStorage } from '../js/storage.js';

const valid = { type: 'expense', title: 'Продукты', amount: 1200.5, category: 'Продукты', date: '2026-12-10', note: 'Магазин' };
const sample = [
  { id: 1, type: 'income', title: 'Зарплата', amount: 50000, category: 'Зарплата', date: '2026-12-01', note: '' },
  { id: 2, type: 'expense', title: 'Продукты', amount: 5000, category: 'Продукты', date: '2026-12-03', note: 'Рынок' },
  { id: 3, type: 'expense', title: 'Транспорт', amount: 1000, category: 'Транспорт', date: '2026-11-15', note: '' },
  { id: 4, type: 'income', title: 'Подработка', amount: 7000, category: 'Подработка', date: '2026-12-08', note: '' }
];

test('valid transaction passes validation', () => assert.equal(validateTransaction(valid).valid, true));
test('empty title is rejected', () => assert.equal(validateTransaction({ ...valid, title: ' ' }).errors.title, 'Введите название операции'));
test('title over 80 characters is rejected', () => assert.ok(validateTransaction({ ...valid, title: 'x'.repeat(81) }).errors.title));
test('unknown transaction type is rejected', () => assert.ok(validateTransaction({ ...valid, type: 'transfer' }).errors.type));
test('zero amount is rejected', () => assert.ok(validateTransaction({ ...valid, amount: 0 }).errors.amount));
test('negative amount is rejected', () => assert.ok(validateTransaction({ ...valid, amount: -1 }).errors.amount));
test('amount above limit is rejected', () => assert.ok(validateTransaction({ ...valid, amount: 1_000_000_001 }).errors.amount));
test('more than two decimals are rejected', () => assert.ok(validateTransaction({ ...valid, amount: 1.234 }).errors.amount));
test('invalid calendar date is rejected', () => assert.ok(validateTransaction({ ...valid, date: '2026-02-31' }).errors.date));
test('invalid category for type is rejected', () => assert.ok(validateTransaction({ ...valid, category: 'Зарплата' }).errors.category));
test('note over 250 characters is rejected', () => assert.ok(validateTransaction({ ...valid, note: 'x'.repeat(251) }).errors.note));
test('category dictionaries contain both transaction types', () => assert.ok(CATEGORIES.income.length > 0 && CATEGORIES.expense.length > 0));
test('createTransaction normalizes title and amount', () => { const item = createTransaction({ ...valid, title: '  Продукты  ', amount: '12.349' }, 9); assert.equal(item.title, 'Продукты'); assert.equal(item.amount, 12.35); assert.equal(item.id, 9); });
test('ledger adds a valid transaction', () => { const ledger = new FinanceLedger(); const result = ledger.add(valid); assert.equal(result.ok, true); assert.equal(ledger.getAll().length, 1); });
test('ledger rejects invalid transaction', () => { const ledger = new FinanceLedger(); assert.equal(ledger.add({ ...valid, amount: 0 }).ok, false); assert.equal(ledger.getAll().length, 0); });
test('ledger creates incremental identifiers', () => { const ledger = new FinanceLedger(sample); const result = ledger.add(valid); assert.equal(result.transaction.id, 5); });
test('ledger updates an existing transaction', () => { const ledger = new FinanceLedger(sample); const result = ledger.update(2, { ...valid, title: 'Покупки' }); assert.equal(result.ok, true); assert.equal(ledger.getById(2).title, 'Покупки'); });
test('ledger rejects update for missing identifier', () => { const ledger = new FinanceLedger(sample); assert.equal(ledger.update(99, valid).error, 'not-found'); });
test('ledger removes an existing transaction', () => { const ledger = new FinanceLedger(sample); assert.equal(ledger.remove(2), true); assert.equal(ledger.getById(2), null); });
test('ledger returns false when removing missing transaction', () => { const ledger = new FinanceLedger(sample); assert.equal(ledger.remove(99), false); });
test('month filter returns only the selected month', () => assert.equal(filterTransactions(sample, { month: '2026-12' }).length, 3));
test('type and category filters can be combined', () => assert.equal(filterTransactions(sample, { type: 'expense', category: 'Продукты' }).length, 1));
test('search is case-insensitive and searches notes', () => assert.equal(filterTransactions(sample, { query: 'РЫНОК' }).length, 1));
test('sorting returns a new array without mutating input', () => { const copy = sample.slice(); const sorted = sortTransactions(sample, 'amount', 'asc'); assert.notEqual(sorted, sample); assert.deepEqual(sample, copy); assert.equal(sorted[0].amount, 1000); });
test('date sorting works in ascending order', () => { const sorted = sortTransactions(sample, 'date', 'asc'); assert.equal(sorted[0].date, '2026-11-15'); });
test('summary calculates balance and monthly totals', () => { const result = getSummary(sample, '2026-12'); assert.equal(result.balance, 51000); assert.equal(result.income, 57000); assert.equal(result.expense, 5000); assert.equal(result.result, 52000); });
test('category statistics include only expenses in month', () => { const result = getCategoryStats(sample, '2026-12'); assert.equal(result.length, 1); assert.equal(result[0].category, 'Продукты'); assert.equal(result[0].amount, 5000); });
test('storage saves and reloads versioned data', () => { const data = new Map(); const store = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }; const storage = createStorage(store, 'test'); assert.equal(storage.save(sample).ok, true); assert.equal(storage.load().transactions.length, 4); });
test('storage reports invalid JSON', () => { const storage = createStorage({ getItem: () => '{bad', setItem: () => {} }, 'test'); assert.equal(storage.load().error, 'bad-json'); });
test('storage reports invalid format', () => { const storage = createStorage({ getItem: () => JSON.stringify({ version: 2, transactions: [] }), setItem: () => {} }, 'test'); assert.equal(storage.load().error, 'bad-format'); });
test('storage keeps a memory copy when persistent storage is unavailable', () => { const storage = createStorage(null, 'test'); const result = storage.save(sample); assert.equal(result.error, 'unavailable'); assert.equal(storage.getMemory().length, 4); assert.equal(storage.load().transactions.length, 4); });
