const STORAGE_KEY = 'stroy_material_requests';
const ROLE_KEY = 'stroy_current_role';
const GUEST_ID_KEY = 'stroy_guest_id';

const ROLE_PASSWORDS = {
  manager: 'manager123',
  warehouse: 'sklad123',
  admin: 'admin123'
};

const ROLE_LABELS = {
  guest: 'Гость',
  manager: 'Менеджер',
  warehouse: 'Кладовщик',
  admin: 'Администратор'
};

const ROLE_DESCRIPTIONS = {
  guest: 'Гость: создаёт заявки и видит только свои. Не может менять чужие и удалять.',
  manager: 'Менеджер: видит все заявки, создаёт, редактирует, меняет статус. Удаление недоступно.',
  warehouse: 'Кладовщик: видит все заявки, только меняет статус.',
  admin: 'Администратор: полный доступ — все заявки, редактирование, удаление, сброс демо.'
};

const PERMISSIONS = {
  guest:     { create: true,  edit: false, delete: false, changeStatus: false, resetDemo: false, seeAll: false },
  manager:   { create: true,  edit: true,  delete: false, changeStatus: true,  resetDemo: false, seeAll: true },
  warehouse: { create: false, edit: false, delete: false, changeStatus: true,  resetDemo: false, seeAll: true },
  admin:     { create: true,  edit: true,  delete: true,  changeStatus: true,  resetDemo: true,  seeAll: true }
};

function getGuestId() {
  let id = localStorage.getItem(GUEST_ID_KEY);
  if (!id) {
    id = 'G-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    localStorage.setItem(GUEST_ID_KEY, id);
  }
  return id;
}

function getRole() {
  return sessionStorage.getItem(ROLE_KEY) || 'guest';
}

function setRole(role) {
  sessionStorage.setItem(ROLE_KEY, role);
  updateRoleUI();
  renderTable();
}

function can(action) {
  return !!PERMISSIONS[getRole()][action];
}

function updateRoleUI() {
  const role = getRole();
  document.getElementById('current-role-label').textContent = ROLE_LABELS[role];
  document.getElementById('btn-logout').style.display = role === 'guest' ? 'none' : 'inline-block';
  document.getElementById('form-section').style.display =
    can('create') || document.getElementById('edit-id').value ? 'block' : 'none';
  document.getElementById('reset-demo').style.display = can('resetDemo') ? 'inline-block' : 'none';
  document.getElementById('auth-hint').textContent = ROLE_DESCRIPTIONS[role];
}

function loadRequests() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : getDemoData();
  } catch (e) {
    return getDemoData();
  }
}

function saveRequests(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

function getDemoData() {
  return [
    { id: 'Z-001', createdAt: '2026-11-20T09:15:00', materialName: 'ЛДСП 16 мм Белый', quantity: 25, unit: 'м2', orderRef: 'З-2026-041', priority: 'high', comment: 'Для шкафов в гостиную', status: 'processing', createdBy: 'demo' },
    { id: 'Z-002', createdAt: '2026-11-21T14:30:00', materialName: 'Кромка ПВХ 2 мм', quantity: 100, unit: 'м', orderRef: 'З-2026-042', priority: 'normal', comment: '', status: 'new', createdBy: 'demo' },
    { id: 'Z-003', createdAt: '2026-11-18T11:00:00', materialName: 'Петли мебельные', quantity: 40, unit: 'шт', orderRef: 'З-2026-038', priority: 'urgent', comment: 'С доводчиком', status: 'waiting', createdBy: 'demo' },
    { id: 'Z-004', createdAt: '2026-11-15T10:00:00', materialName: 'Ручки мебельные хром', quantity: 60, unit: 'шт', orderRef: 'З-2026-035', priority: 'normal', comment: '', status: 'done', createdBy: 'demo' }
  ];
}

function statusLabel(s) {
  return { new: 'Новая', processing: 'В обработке', waiting: 'Ожидает поставки', done: 'Завершена', rejected: 'Отклонена' }[s] || s;
}

function priorityLabel(p) {
  return { normal: 'Обычный', high: 'Высокий', urgent: 'Срочный' }[p] || p;
}

function nextStatus(s) {
  return { new: 'processing', processing: 'waiting', waiting: 'done' }[s] || null;
}

function getFilteredList() {
  let list = loadRequests();
  if (!can('seeAll')) list = list.filter(i => i.createdBy === getGuestId());

  const search = (document.getElementById('search').value || '').toLowerCase().trim();
  const status = document.getElementById('filter-status').value;

  if (search) {
    list = list.filter(i =>
      i.materialName.toLowerCase().includes(search) ||
      i.id.toLowerCase().includes(search) ||
      (i.orderRef || '').toLowerCase().includes(search)
    );
  }
  if (status) list = list.filter(i => i.status === status);
  return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function renderTable() {
  const list = getFilteredList();
  const tbody = document.getElementById('requests-body');

  if (!list.length) {
    const msg = can('seeAll') ? 'Заявок не найдено' : 'У вас пока нет заявок. Создайте первую.';
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#888;">${msg}</td></tr>`;
  } else {
    tbody.innerHTML = list.map(item => {
      const next = nextStatus(item.status);
      let btns = '';
      if (can('changeStatus') && next) btns += `<button class="btn-sm" onclick="changeStatus('${item.id}')">→ ${statusLabel(next)}</button> `;
      if (can('edit') && item.status !== 'done' && item.status !== 'rejected') btns += `<button class="btn-sm" onclick="editRequest('${item.id}')">Изменить</button> `;
      if (can('delete')) btns += `<button class="btn-sm btn-danger" onclick="deleteRequest('${item.id}')">Удалить</button>`;
      return `<tr>
        <td>${item.id}</td>
        <td>${new Date(item.createdAt).toLocaleDateString('ru-RU')}</td>
        <td>${item.materialName}${item.comment ? '<br><small style="color:#666">' + item.comment + '</small>' : ''}</td>
        <td>${item.quantity} ${item.unit}</td>
        <td><span class="status status-${item.status}">${statusLabel(item.status)}</span></td>
        <td>${priorityLabel(item.priority)}</td>
        <td class="actions">${btns || '<span style="color:#999;">—</span>'}</td>
      </tr>`;
    }).join('');
  }

  const forStats = can('seeAll') ? loadRequests() : loadRequests().filter(i => i.createdBy === getGuestId());
  const stats = { new: 0, processing: 0, waiting: 0, done: 0 };
  forStats.forEach(i => { if (stats[i.status] !== undefined) stats[i.status]++; });
  document.getElementById('stat-new').textContent = stats.new;
  document.getElementById('stat-process').textContent = stats.processing;
  document.getElementById('stat-wait').textContent = stats.waiting;
  document.getElementById('stat-done').textContent = stats.done;
}

function showMessage(text, isError) {
  const box = document.getElementById('form-message');
  box.textContent = text;
  box.className = 'form-message ' + (isError ? 'is-error' : 'is-success');
  setTimeout(() => { box.textContent = ''; }, 4000);
}

function showAuthMessage(text, isError) {
  const box = document.getElementById('auth-message');
  box.textContent = text;
  box.className = 'auth-message ' + (isError ? 'is-error' : 'is-success');
  setTimeout(() => { box.textContent = ''; }, 3000);
}

function changeStatus(id) {
  if (!can('changeStatus')) return showMessage('Недостаточно прав', true);
  const list = loadRequests();
  const item = list.find(i => i.id === id);
  if (!item || !nextStatus(item.status)) return;
  item.status = nextStatus(item.status);
  saveRequests(list);
  renderTable();
  showMessage('Заявка ' + id + ': статус → ' + statusLabel(item.status));
}

function deleteRequest(id) {
  if (!can('delete')) return showMessage('Недостаточно прав', true);
  if (!confirm('Удалить заявку ' + id + '?')) return;
  saveRequests(loadRequests().filter(i => i.id !== id));
  renderTable();
  showMessage('Заявка ' + id + ' удалена');
}

function editRequest(id) {
  if (!can('edit')) return showMessage('Недостаточно прав', true);
  const item = loadRequests().find(i => i.id === id);
  if (!item) return;
  document.getElementById('edit-id').value = item.id;
  document.getElementById('material-name').value = item.materialName;
  document.getElementById('quantity').value = item.quantity;
  document.getElementById('unit').value = item.unit;
  document.getElementById('order-ref').value = item.orderRef === '—' ? '' : item.orderRef;
  document.getElementById('priority').value = item.priority;
  document.getElementById('comment').value = item.comment || '';
  document.getElementById('consent').checked = true;
  document.getElementById('form-section').style.display = 'block';
  document.getElementById('form-title').textContent = 'Редактировать заявку ' + item.id;
  document.getElementById('submit-btn').textContent = 'Сохранить изменения';
  document.getElementById('cancel-edit').style.display = 'inline-block';
  document.getElementById('material-request-form').scrollIntoView({ behavior: 'smooth' });
}

function cancelEdit() {
  document.getElementById('edit-id').value = '';
  document.getElementById('material-request-form').reset();
  document.getElementById('form-title').textContent = 'Создать заявку на закупку';
  document.getElementById('submit-btn').textContent = 'Отправить заявку';
  document.getElementById('cancel-edit').style.display = 'none';
  updateRoleUI();
}

function resetDemo() {
  if (!can('resetDemo')) return showMessage('Недостаточно прав', true);
  if (!confirm('Заменить все заявки демо-данными?')) return;
  saveRequests(getDemoData());
  cancelEdit();
  renderTable();
  showMessage('Демо-данные восстановлены');
}

function tryLogin() {
  const role = document.getElementById('role-select').value;
  const pass = document.getElementById('role-password').value;

  if (role === 'guest') {
    setRole('guest');
    document.getElementById('role-password').value = '';
    showAuthMessage('Вы вошли как Гость');
    return;
  }
  if (!pass) return showAuthMessage('Введите пароль роли', true);
  if (ROLE_PASSWORDS[role] === pass) {
    setRole(role);
    document.getElementById('role-password').value = '';
    showAuthMessage('Успешный вход: ' + ROLE_LABELS[role]);
  } else {
    showAuthMessage('Неверный пароль', true);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  getGuestId();
  updateRoleUI();
  renderTable();

  document.getElementById('role-select').addEventListener('change', e => {
    const role = e.target.value;
    document.getElementById('role-password').style.display = role !== 'guest' ? 'inline-block' : 'none';
    if (role === 'guest') document.getElementById('role-password').value = '';
    document.getElementById('auth-hint').textContent = ROLE_DESCRIPTIONS[role];
  });

  document.getElementById('btn-login').addEventListener('click', tryLogin);
  document.getElementById('role-password').addEventListener('keydown', e => { if (e.key === 'Enter') tryLogin(); });
  document.getElementById('btn-logout').addEventListener('click', () => {
    setRole('guest');
    document.getElementById('role-select').value = 'guest';
    document.getElementById('role-password').style.display = 'none';
    document.getElementById('auth-hint').textContent = ROLE_DESCRIPTIONS.guest;
    showAuthMessage('Вы вышли в режим Гостя');
  });

  document.getElementById('search').addEventListener('input', renderTable);
  document.getElementById('filter-status').addEventListener('change', renderTable);
  document.getElementById('reset-demo').addEventListener('click', resetDemo);
  document.getElementById('cancel-edit').addEventListener('click', cancelEdit);

  document.getElementById('material-request-form').addEventListener('submit', e => {
    e.preventDefault();
    const form = e.target;
    const editId = document.getElementById('edit-id').value;

    if (editId && !can('edit')) return showMessage('Недостаточно прав', true);
    if (!editId && !can('create')) return showMessage('Недостаточно прав', true);

    const name = form.materialName.value.trim();
    const qty = parseInt(form.quantity.value, 10);
    if (!name) return showMessage('Укажите наименование материала.', true);
    if (!qty || qty < 1) return showMessage('Укажите корректное количество.', true);
    if (!form.consent.checked) return showMessage('Подтвердите корректность данных.', true);

    const list = loadRequests();

    if (editId) {
      const item = list.find(i => i.id === editId);
      if (item) {
        item.materialName = name;
        item.quantity = qty;
        item.unit = form.unit.value;
        item.orderRef = form.orderRef.value.trim() || '—';
        item.priority = form.priority.value;
        item.comment = form.comment.value.trim();
        saveRequests(list);
        showMessage('Заявка ' + editId + ' обновлена');
      }
      cancelEdit();
    } else {
      const maxNum = list.reduce((m, i) => Math.max(m, parseInt(i.id.replace('Z-', ''), 10) || 0), 0);
      const newReq = {
        id: 'Z-' + String(maxNum + 1).padStart(3, '0'),
        createdAt: new Date().toISOString(),
        materialName: name,
        quantity: qty,
        unit: form.unit.value,
        orderRef: form.orderRef.value.trim() || '—',
        priority: form.priority.value,
        comment: form.comment.value.trim(),
        status: 'new',
        createdBy: getRole() === 'guest' ? getGuestId() : getRole()
      };
      list.unshift(newReq);
      saveRequests(list);
      form.reset();
      showMessage('Заявка ' + newReq.id + ' создана');
    }
    renderTable();
  });
});
