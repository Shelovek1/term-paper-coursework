function shiftDate(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDemoTransactions() {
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
