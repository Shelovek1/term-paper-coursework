export const TRANSACTION_TYPES = ['income', 'expense'];
export const CATEGORIES = {
  income: ['Зарплата', 'Подработка', 'Подарки', 'Проценты', 'Продажи', 'Другое'],
  expense: ['Продукты', 'Транспорт', 'Жильё', 'Покупки', 'Здоровье', 'Развлечения', 'Кафе', 'Связь', 'Образование', 'Другое']
};

export function validateTransaction(data = {}) {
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

export function createTransaction(data, id) {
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

export function formatMoney(value, options = {}) {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency', currency: 'RUB', maximumFractionDigits: 2,
    minimumFractionDigits: 0, ...options
  }).format(Number(value) || 0);
}

export function formatDate(value) {
  const [year, month, day] = String(value).split('-').map(Number);
  return new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: 'short', year: 'numeric' })
    .format(new Date(year, month - 1, day));
}
