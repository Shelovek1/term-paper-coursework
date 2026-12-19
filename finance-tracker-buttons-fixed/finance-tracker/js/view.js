import { CATEGORIES, formatDate, formatMoney } from './model.js';

const $ = (selector, root = document) => root.querySelector(selector);
const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

export class FinanceView {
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
