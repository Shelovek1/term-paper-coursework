import { createTransaction, validateTransaction } from './model.js';

export class FinanceLedger {
  constructor(transactions = []) {
    this.transactions = Array.isArray(transactions) ? transactions.map(item => ({ ...item })) : [];
  }

  getAll() { return this.transactions.map(item => ({ ...item })); }
  getById(id) { const item = this.transactions.find(row => row.id === Number(id)); return item ? { ...item } : null; }
  nextId() { return this.transactions.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1; }

  add(data) {
    const check = validateTransaction(data);
    if (!check.valid) return { ok: false, errors: check.errors };
    const transaction = createTransaction(data, this.nextId());
    this.transactions.push(transaction);
    return { ok: true, transaction: { ...transaction } };
  }

  update(id, data) {
    const index = this.transactions.findIndex(row => row.id === Number(id));
    if (index < 0) return { ok: false, error: 'not-found' };
    const check = validateTransaction(data);
    if (!check.valid) return { ok: false, errors: check.errors };
    const transaction = createTransaction(data, Number(id));
    this.transactions[index] = transaction;
    return { ok: true, transaction: { ...transaction } };
  }

  remove(id) {
    const before = this.transactions.length;
    this.transactions = this.transactions.filter(row => row.id !== Number(id));
    return this.transactions.length < before;
  }
}

export function filterTransactions(list, filters = {}) {
  const query = String(filters.query ?? '').trim().toLocaleLowerCase('ru');
  return list.filter(item => {
    if (filters.month && item.date.slice(0, 7) !== filters.month) return false;
    if (filters.type && filters.type !== 'all' && item.type !== filters.type) return false;
    if (filters.category && filters.category !== 'all' && item.category !== filters.category) return false;
    if (query) {
      const haystack = `${item.title} ${item.category} ${item.note || ''}`.toLocaleLowerCase('ru');
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function sortTransactions(list, field = 'date', direction = 'desc') {
  const sign = direction === 'asc' ? 1 : -1;
  const collator = new Intl.Collator('ru', { sensitivity: 'base' });
  return list.slice().sort((a, b) => {
    let result = 0;
    if (field === 'amount') result = Number(a.amount) - Number(b.amount);
    else if (field === 'title' || field === 'category') result = collator.compare(a[field], b[field]);
    else result = String(a.date).localeCompare(String(b.date));
    if (result === 0) result = collator.compare(a.title, b.title);
    return result * sign;
  });
}

export function getSummary(transactions, month) {
  const balance = transactions.reduce((sum, item) => sum + (item.type === 'income' ? 1 : -1) * Number(item.amount), 0);
  const current = transactions.filter(item => !month || item.date.slice(0, 7) === month);
  const income = current.filter(item => item.type === 'income').reduce((sum, item) => sum + Number(item.amount), 0);
  const expense = current.filter(item => item.type === 'expense').reduce((sum, item) => sum + Number(item.amount), 0);
  return { balance, income, expense, result: income - expense, count: current.length };
}

export function getCategoryStats(transactions, month) {
  const totals = new Map();
  transactions.filter(item => item.type === 'expense' && (!month || item.date.slice(0, 7) === month))
    .forEach(item => totals.set(item.category, (totals.get(item.category) || 0) + Number(item.amount)));
  return [...totals.entries()].map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
}
