// Standalone browser build. This classic script works from file:// and from a local HTTP server.

const FinanceModel = (() => {
const TRANSACTION_TYPES = ['income', 'expense'];
const CATEGORIES = {
  income: ['Зарплата', 'Подработка', 'Подарки', 'Проценты', 'Продажи', 'Другое'],
  expense: ['Продукты', 'Транспорт', 'Жильё', 'Покупки', 'Здоровье', 'Развлечения', 'Кафе', 'Связь', 'Образование', 'Другое']
};

function validateTransaction(data = {}) {
  const errors = {};
  const title = String(data.title ?? '').trim();
  const type = String(data.type ?? '');
  const category = String(data.category ?? '');
  const amount = Number(data.amount);
  const date = String(data.date ?? '');
  const note = String(data.note ?? '').trim();

  if (!title) errors.title = 'Введите название операции';
  else if (title.length > 80) errors.title = 'Не более 80 символов';
  if (!TRANSACTION_TYPES.includes(type)) errors.type = 'Выберите тип операции';
  if (!Number.isFinite(amount) || amount <= 0) errors.amount = 'Сумма должна быть больше нуля';
  else if (amount > 1_000_000_000) errors.amount = 'Сумма превышает допустимый предел';
  else if (Math.round(amount * 100) !== amount * 100) errors.amount = 'Допускается не более двух знаков после запятой';
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00`))) {
    errors.date = 'Укажите корректную дату';
  } else {
    const [y, m, d] = date.split('-').map(Number);
    const parsed = new Date(y, m - 1, d);
    if (parsed.getFullYear() !== y || parsed.getMonth() !== m - 1 || parsed.getDate() !== d) errors.date = 'Такой даты не существует';
  }
  if (TRANSACTION_TYPES.includes(type) && !CATEGORIES[type].includes(category)) errors.category = 'Выберите категорию из списка';
  if (note.length > 250) errors.note = 'Не более 250 символов';
  return { valid: Object.keys(errors).length === 0, errors };
}

function createTransaction(data, id) {
  return {
    id: Number(id),
    type: String(data.type),
    title: String(data.title).trim(),
    amount: Math.round(Number(data.amount) * 100) / 100,
    category: String(data.category),
    date: String(data.date),
    note: String(data.note ?? '').trim()
  };
}

function formatMoney(value, options = {}) {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency', currency: 'RUB', maximumFractionDigits: 2,
    minimumFractionDigits: 0, ...options
  }).format(Number(value) || 0);
}

function formatDate(value) {
  const [year, month, day] = String(value).split('-').map(Number);
  return new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: 'short', year: 'numeric' })
    .format(new Date(year, month - 1, day));
}

return { TRANSACTION_TYPES, CATEGORIES, validateTransaction, createTransaction, formatMoney, formatDate };
})();

const FinanceLedgerModule = ((FinanceModel) => {
const { createTransaction, validateTransaction } = FinanceModel;
class FinanceLedger {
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

function filterTransactions(list, filters = {}) {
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

function sortTransactions(list, field = 'date', direction = 'desc') {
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

function getSummary(transactions, month) {
  const balance = transactions.reduce((sum, item) => sum + (item.type === 'income' ? 1 : -1) * Number(item.amount), 0);
  const current = transactions.filter(item => !month || item.date.slice(0, 7) === month);
  const income = current.filter(item => item.type === 'income').reduce((sum, item) => sum + Number(item.amount), 0);
  const expense = current.filter(item => item.type === 'expense').reduce((sum, item) => sum + Number(item.amount), 0);
  return { balance, income, expense, result: income - expense, count: current.length };
}

function getCategoryStats(transactions, month) {
  const totals = new Map();
  transactions.filter(item => item.type === 'expense' && (!month || item.date.slice(0, 7) === month))
    .forEach(item => totals.set(item.category, (totals.get(item.category) || 0) + Number(item.amount)));
  return [...totals.entries()].map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
}

return { FinanceLedger, filterTransactions, sortTransactions, getSummary, getCategoryStats };
})(FinanceModel);

const FinanceStorageModule = (() => {
const STORAGE_KEY = 'personalFinance.v1';
const FORMAT_VERSION = 1;

function createStorage(store, key = STORAGE_KEY) {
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

return { STORAGE_KEY, createStorage };
})();

const FinanceSeedModule = (() => {
function shiftDate(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createDemoTransactions() {
  return [
    { id: 1, type: 'income', title: 'Заработная плата', amount: 65000, category: 'Зарплата', date: shiftDate(-1), note: 'Основной доход' },
    { id: 2, type: 'expense', title: 'Покупка продуктов', amount: 2840.5, category: 'Продукты', date: shiftDate(-1), note: 'Супермаркет' },
    { id: 3, type: 'expense', title: 'Проездной билет', amount: 1950, category: 'Транспорт', date: shiftDate(-2), note: '' },
    { id: 4, type: 'expense', title: 'Кофейня', amount: 620, category: 'Кафе', date: shiftDate(-3), note: 'Встреча с друзьями' },
    { id: 5, type: 'income', title: 'Подработка', amount: 8500, category: 'Подработка', date: shiftDate(-5), note: 'Выплата за проект' },
    { id: 6, type: 'expense', title: 'Мобильная связь', amount: 590, category: 'Связь', date: shiftDate(-7), note: '' },
    { id: 7, type: 'expense', title: 'Покупка одежды', amount: 4300, category: 'Покупки', date: shiftDate(-9), note: '' },
    { id: 8, type: 'expense', title: 'Онлайн-обучение', amount: 1200, category: 'Образование', date: shiftDate(-12), note: 'Учебный курс' },
    { id: 9, type: 'income', title: 'Возврат средств', amount: 750, category: 'Другое', date: shiftDate(-14), note: '' },
    { id: 10, type: 'expense', title: 'Оплата интернета', amount: 700, category: 'Связь', date: shiftDate(-16), note: '' }
  ];
}

return { createDemoTransactions };
})();

const FinanceViewModule = ((FinanceModel) => {
const { CATEGORIES, formatDate, formatMoney } = FinanceModel;
const $ = (selector, root = document) => root.querySelector(selector);
const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

class FinanceView {
  constructor() {
    this.body = $('#transactionsBody');
    this.empty = $('#emptyState');
    this.dialog = $('#transactionDialog');
    this.form = $('#transactionForm');
  }

  readForm() {
    return {
      type: $('#transactionType').value,
      title: $('#transactionTitle').value,
      amount: $('#transactionAmount').value,
      category: $('#transactionCategory').value,
      date: $('#transactionDate').value,
      note: $('#transactionNote').value
    };
  }

  fillForm(transaction = null) {
    const type = transaction?.type || 'expense';
    $('#transactionId').value = transaction?.id ?? '';
    $('#transactionTitle').value = transaction?.title ?? '';
    $('#transactionAmount').value = transaction?.amount ?? '';
    $('#transactionDate').value = transaction?.date ?? new Date().toISOString().slice(0, 10);
    $('#transactionNote').value = transaction?.note ?? '';
    this.setType(type, transaction?.category);
    $('#dialogTitle').textContent = transaction ? 'Изменить операцию' : 'Добавить операцию';
    this.clearErrors();
  }

  setType(type, selectedCategory = '') {
    $('#transactionType').value = type;
    document.querySelectorAll('.type-option').forEach(button => button.classList.toggle('active', button.dataset.type === type));
    const select = $('#transactionCategory');
    select.innerHTML = CATEGORIES[type].map(category => `<option value="${safe(category)}">${safe(category)}</option>`).join('');
    if (selectedCategory && CATEGORIES[type].includes(selectedCategory)) select.value = selectedCategory;
  }

  clearErrors() {
    ['title', 'amount', 'date', 'category'].forEach(field => $(`#${field}Error`).textContent = '');
  }

  showErrors(errors = {}) {
    this.clearErrors();
    Object.entries(errors).forEach(([field, message]) => {
      const target = $(`#${field}Error`);
      if (target) target.textContent = message;
    });
  }

  renderSummary(summary, monthLabel) {
    $('#totalBalance').textContent = formatMoney(summary.balance);
    $('#monthIncome').textContent = formatMoney(summary.income);
    $('#monthExpense').textContent = formatMoney(summary.expense);
    $('#monthResult').textContent = formatMoney(summary.result);
    $('#monthResult').classList.toggle('positive', summary.result >= 0);
    $('#monthResult').classList.toggle('negative', summary.result < 0);
    $('#monthResultLabel').textContent = monthLabel;
    $('#monthResultHint').textContent = summary.result >= 0 ? 'Положительный итог' : 'Расходы выше доходов';
  }

  renderCategoryStats(stats) {
    const total = stats.reduce((sum, row) => sum + row.amount, 0);
    $('#categoryExpenseTotal').textContent = formatMoney(total);
    const host = $('#categoryBars');
    if (!stats.length) {
      host.innerHTML = '<div class="empty-category">Нет расходов за этот период</div>';
      $('#categoryLegend').innerHTML = '';
      return;
    }
    const top = stats.slice(0, 6);
    host.innerHTML = top.map(row => {
      const percent = total ? (row.amount / total) * 100 : 0;
      return `<button type="button" class="category-item" data-category="${safe(row.category)}" title="Показать операции категории «${safe(row.category)}»"><span>${safe(row.category)}</span><span class="bar-track"><span class="bar-fill" style="width:${percent.toFixed(1)}%"></span></span><b>${Math.round(percent)}%</b></button>`;
    }).join('');
    $('#categoryLegend').innerHTML = `<span>${top.length} категорий</span><span>${formatMoney(total)}</span>`;
  }

  renderTransactions(transactions, total) {
    this.body.innerHTML = transactions.map(item => {
      const sign = item.type === 'income' ? '+' : '−';
      const icon = item.type === 'income' ? '↗' : '↘';
      return `<tr>
        <td><div class="transaction-name"><span class="transaction-symbol ${item.type}">${icon}</span><div><b>${safe(item.title)}</b><small>${safe(item.note || (item.type === 'income' ? 'Поступление' : 'Списание'))}</small></div></div></td>
        <td>${safe(formatDate(item.date))}</td>
        <td><span class="category-tag">${safe(item.category)}</span></td>
        <td><span class="amount ${item.type}">${sign} ${safe(formatMoney(item.amount))}</span></td>
        <td><div class="row-actions"><button class="mini-action" data-action="edit" data-id="${item.id}" aria-label="Изменить операцию">✎</button><button class="mini-action" data-action="delete" data-id="${item.id}" aria-label="Удалить операцию">×</button></div></td>
      </tr>`;
    }).join('');
    this.empty.hidden = transactions.length > 0;
    $('.table-wrap').hidden = transactions.length === 0;
    $('.table-footer').hidden = transactions.length === 0;
    $('#resultsCount').textContent = `Показано ${transactions.length} из ${total} операций`;
  }

  populateFilterCategories(selectedType = 'all') {
    const options = [...new Set(Object.values(CATEGORIES).flat())];
    $('#categoryFilter').innerHTML = '<option value="all">Все категории</option>' + options.map(category => `<option value="${safe(category)}">${safe(category)}</option>`).join('');
  }

  showToast(message, warning = false) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.toggle('warning', warning);
    toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }
}

return { FinanceView };
})(FinanceModel);

(() => {
const { CATEGORIES, formatMoney } = FinanceModel;
const { FinanceLedger, filterTransactions, getCategoryStats, getSummary, sortTransactions } = FinanceLedgerModule;
const { createStorage } = FinanceStorageModule;
const { createDemoTransactions } = FinanceSeedModule;
const { FinanceView } = FinanceViewModule;
const $ = selector => document.querySelector(selector);
const storage = createStorage();
const view = new FinanceView();
let ledger;
const today = new Date();
let selectedMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
function todayString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function monthName(value) {
  const [year, month] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1));
}

function persist() {
  const result = storage.save(ledger.getAll());
  if (!result.ok) {
    const messages = { quota: 'Хранилище браузера заполнено. Изменения доступны до закрытия страницы.', unavailable: 'Локальное хранилище недоступно. Данные останутся в памяти до закрытия страницы.', 'write-failed': 'Не удалось сохранить данные в браузере.' };
    view.showToast(messages[result.error] || 'Ошибка сохранения данных.', true);
  }
  return result.ok;
}

function render() {
  const all = ledger.getAll();
  const summary = getSummary(all, selectedMonth);
  view.renderSummary(summary, 'Итог месяца');
  const filtered = filterTransactions(all, {
    month: selectedMonth,
    type: $('#typeFilter').value,
    category: $('#categoryFilter').value,
    query: $('#searchInput').value
  });
  const [field, direction] = $('#sortSelect').value.split('-');
  const sorted = sortTransactions(filtered, field, direction);
  view.renderTransactions(sorted, filtered.length);
  view.renderCategoryStats(getCategoryStats(all, selectedMonth));
  $('#categoryPeriodText').textContent = `За ${monthName(selectedMonth)}`;
}

function openDialog(transaction = null) {
  view.fillForm(transaction);
  view.dialog.showModal();
  $('#transactionTitle').focus();
}

function closeDialog() { view.dialog.close(); }

function saveTransaction(event) {
  event.preventDefault();
  const data = view.readForm();
  const id = $('#transactionId').value;
  const result = id ? ledger.update(id, data) : ledger.add(data);
  if (!result.ok) {
    view.showErrors(result.errors || {});
    if (result.error === 'not-found') view.showToast('Операция не найдена.', true);
    return;
  }
  persist();
  closeDialog();
  render();
  view.showToast(id ? 'Операция обновлена' : 'Операция добавлена');
}

function handleTableAction(event) {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const transaction = ledger.getById(button.dataset.id);
  if (!transaction) return;
  if (button.dataset.action === 'edit') openDialog(transaction);
  if (button.dataset.action === 'delete' && confirm(`Удалить операцию «${transaction.title}»?`)) {
    ledger.remove(transaction.id);
    persist();
    render();
    view.showToast('Операция удалена');
  }
}

function exportCsv() {
  const rows = [['Дата', 'Тип', 'Название', 'Категория', 'Сумма', 'Комментарий'], ...ledger.getAll().map(item => [item.date, item.type === 'income' ? 'Доход' : 'Расход', item.title, item.category, item.amount, item.note])];
  const csv = '\uFEFF' + rows.map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `personal-finance-${todayString()}.csv`;
  link.style.display = 'none';
  document.body.append(link);
  link.click();
  link.remove();
  // Revoke only after the browser has started processing the download.
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  view.showToast('Файл CSV подготовлен');
}

function resetFilters() {
  $('#monthFilter').value = selectedMonth;
  $('#searchInput').value = '';
  $('#typeFilter').value = 'all';
  $('#categoryFilter').value = 'all';
  $('#sortSelect').value = 'date-desc';
  render();
}

function closeCategoryMenu() {
  const menu = $('#categoryMenu');
  const button = $('#categoryMenuBtn');
  menu.hidden = true;
  button.setAttribute('aria-expanded', 'false');
}

function clearAllTransactions() {
  const count = ledger.getAll().length;
  if (!count) {
    view.showToast('Список операций уже пуст.');
    closeCategoryMenu();
    return;
  }
  if (!confirm(`Удалить все операции (${count})? Это действие нельзя отменить.`)) return;
  ledger = new FinanceLedger([]);
  persist();
  render();
  closeCategoryMenu();
  view.showToast('Все операции удалены');
}

function bindNavigation() {
  const links = [...document.querySelectorAll('.nav-link')];
  const names = new Map([['#overview', 'Обзор'], ['#transactions', 'Операции'], ['#categories', 'Категории']]);
  function activate(link) {
    links.forEach(item => {
      const active = item === link;
      item.classList.toggle('active', active);
      if (active) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
    const label = names.get(link.getAttribute('href')) || 'Обзор';
    $('.breadcrumbs b').textContent = label;
  }
  links.forEach(link => link.addEventListener('click', () => activate(link)));
  $('.brand').addEventListener('click', () => {
    const overview = links.find(link => link.getAttribute('href') === '#overview');
    if (overview) activate(overview);
  });
}

function bindEvents() {
  $('#addTransactionBtn').addEventListener('click', () => openDialog());
  $('#emptyAddBtn').addEventListener('click', () => openDialog());
  $('#closeDialogBtn').addEventListener('click', closeDialog);
  $('#cancelDialogBtn').addEventListener('click', closeDialog);
  $('#transactionForm').addEventListener('submit', saveTransaction);
  $('#transactionsBody').addEventListener('click', handleTableAction);
  $('#monthFilter').addEventListener('change', event => { selectedMonth = event.target.value || selectedMonth; render(); });
  ['searchInput', 'categoryFilter', 'sortSelect'].forEach(id => $(`#${id}`).addEventListener(id === 'searchInput' ? 'input' : 'change', render));
  $('#typeFilter').addEventListener('change', () => { $('#categoryFilter').value = 'all'; render(); });
  $('#clearFiltersBtn').addEventListener('click', resetFilters);
  $('#exportBtn').addEventListener('click', exportCsv);
  $('#menuExportBtn').addEventListener('click', () => { exportCsv(); closeCategoryMenu(); });
  $('#menuAddBtn').addEventListener('click', () => { closeCategoryMenu(); openDialog(); });
  $('#clearAllBtn').addEventListener('click', clearAllTransactions);
  $('#categoryMenuBtn').addEventListener('click', () => {
    const menu = $('#categoryMenu');
    const opening = menu.hidden;
    menu.hidden = !opening;
    $('#categoryMenuBtn').setAttribute('aria-expanded', String(opening));
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.menu-wrap')) closeCategoryMenu();
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeCategoryMenu(); });
  $('#categoryBars').addEventListener('click', event => {
    const categoryButton = event.target.closest('[data-category]');
    if (!categoryButton) return;
    $('#categoryFilter').value = categoryButton.dataset.category;
    $('#typeFilter').value = 'expense';
    render();
    $('#transactions').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.querySelectorAll('.type-option').forEach(button => button.addEventListener('click', () => view.setType(button.dataset.type)));
  $('#transactionType').addEventListener('change', event => view.setType(event.target.value));
  $('#transactionDialog').addEventListener('click', event => { if (event.target === view.dialog) closeDialog(); });
  bindNavigation();

}

function init() {
  $('#monthFilter').value = selectedMonth;
  view.populateFilterCategories();
  const loaded = storage.load();
  const initial = loaded.transactions ?? createDemoTransactions();
  ledger = new FinanceLedger(initial);
  if (!loaded.transactions) persist();
  if (loaded.error === 'bad-json' || loaded.error === 'bad-format') view.showToast('Повреждённые данные заменены демонстрационным набором.', true);
  bindEvents();
  render();
}

init();

})();
