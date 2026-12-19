import { CATEGORIES, formatMoney } from './model.js';
import { FinanceLedger, filterTransactions, getCategoryStats, getSummary, sortTransactions } from './ledger.js';
import { createStorage } from './storage.js';
import { createDemoTransactions } from './seed.js';
import { FinanceView } from './view.js';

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
