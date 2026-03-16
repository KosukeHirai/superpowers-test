const STORAGE_KEY = 'todo-tasks';
const DEFAULT_PRIORITY = 'medium';
const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

let currentFilter = 'all';
let editingTaskId = null;

function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const tasks = JSON.parse(raw);
    return tasks.map(normalizeTask);
  } catch {
    return [];
  }
}

function normalizeTask(t) {
  return {
    id: t.id,
    text: t.text,
    done: !!t.done,
    dueDate: t.dueDate || null,
    priority: ['high', 'medium', 'low'].includes(t.priority) ? t.priority : DEFAULT_PRIORITY,
  };
}

function saveTasks(tasks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    return true;
  } catch {
    alert('データを保存できません。プライベートモード等ではリロード時に消えます。');
    return false;
  }
}

function getFilteredTasks() {
  const tasks = loadTasks();
  switch (currentFilter) {
    case 'active':
      return tasks.filter(t => !t.done);
    case 'completed':
      return tasks.filter(t => t.done);
    default:
      return tasks;
  }
}

function getSortedTasks(tasks) {
  return [...tasks].sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
}

function addTask(text, dueDate, priority) {
  const trimmed = text.trim();
  if (!trimmed) return;
  const tasks = loadTasks();
  const id = crypto.randomUUID ? crypto.randomUUID() : `task-${Date.now()}`;
  tasks.push({
    id,
    text: trimmed,
    done: false,
    dueDate: dueDate || null,
    priority: ['high', 'medium', 'low'].includes(priority) ? priority : DEFAULT_PRIORITY,
  });
  saveTasks(tasks);
  renderTasks();
}

function updateTask(id, updates) {
  const tasks = loadTasks();
  const task = tasks.find(t => t.id === id);
  if (task) {
    if (updates.text !== undefined) task.text = updates.text.trim() || task.text;
    if (updates.dueDate !== undefined) task.dueDate = updates.dueDate || null;
    if (updates.priority !== undefined) task.priority = updates.priority;
    saveTasks(tasks);
    renderTasks();
  }
}

function renderTasks() {
  const tasks = getSortedTasks(getFilteredTasks());
  const list = document.getElementById('task-list');
  const emptyMsg = document.getElementById('empty-message');
  const allTasks = loadTasks();
  list.innerHTML = '';
  emptyMsg.classList.toggle('hidden', allTasks.length > 0);
  emptyMsg.textContent = currentFilter === 'all'
    ? 'タスクを追加してください'
    : currentFilter === 'active'
      ? '未完了のタスクはありません'
      : '完了したタスクはありません';

  tasks.forEach(task => {
    const li = document.createElement('li');
    li.className = 'task-item' + (task.done ? ' done' : '') + (editingTaskId === task.id ? ' editing' : '');
    li.dataset.id = task.id;

    const isOverdue = task.dueDate && !task.done && task.dueDate < formatDate(new Date());

    li.innerHTML = `
      <input type="checkbox" class="task-check" ${task.done ? 'checked' : ''}>
      <span class="priority-badge priority-${task.priority}">${priorityLabel(task.priority)}</span>
      <span class="task-text">${escapeHtml(task.text)}</span>
      <input type="text" class="task-edit-input" value="${escapeHtml(task.text)}" data-id="${task.id}">
      ${task.dueDate ? `<span class="task-due ${isOverdue ? 'overdue' : ''}">${formatDisplayDate(task.dueDate)}</span>` : ''}
      <button type="button" class="delete-btn">削除</button>
    `;

    li.querySelector('.task-check').addEventListener('change', () => toggleTask(task.id));
    li.querySelector('.delete-btn').addEventListener('click', () => deleteTask(task.id));
    li.querySelector('.task-text').addEventListener('click', () => startEdit(task.id));

    const editInput = li.querySelector('.task-edit-input');
    editInput.addEventListener('blur', () => finishEdit(task.id, editInput.value));
    editInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        finishEdit(task.id, editInput.value);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancelEdit();
      }
    });

    list.appendChild(li);
  });

  if (editingTaskId) {
    const input = document.querySelector(`.task-edit-input[data-id="${editingTaskId}"]`);
    if (input) {
      input.focus();
      input.select();
    }
  }
}

function priorityLabel(p) {
  const labels = { high: '高', medium: '中', low: '低' };
  return labels[p] || p;
}

function formatDate(d) {
  return d.toISOString().slice(0, 10);
}

function formatDisplayDate(iso) {
  const d = new Date(iso + 'T00:00:00');
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function startEdit(id) {
  editingTaskId = id;
  renderTasks();
  const input = document.querySelector(`.task-edit-input[data-id="${id}"]`);
  if (input) {
    input.focus();
    input.select();
  }
}

function finishEdit(id, value) {
  if (editingTaskId !== id) return;
  editingTaskId = null;
  updateTask(id, { text: value });
}

function cancelEdit() {
  editingTaskId = null;
  renderTasks();
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function toggleTask(id) {
  const tasks = loadTasks();
  const task = tasks.find(t => t.id === id);
  if (task) {
    task.done = !task.done;
    saveTasks(tasks);
    renderTasks();
  }
}

function deleteTask(id) {
  const tasks = loadTasks().filter(t => t.id !== id);
  saveTasks(tasks);
  renderTasks();
}

document.getElementById('add-btn').addEventListener('click', () => {
  const input = document.getElementById('task-input');
  const dueInput = document.getElementById('task-due');
  const prioritySelect = document.getElementById('task-priority');
  addTask(input.value, dueInput.value || null, prioritySelect.value);
  input.value = '';
  dueInput.value = '';
  prioritySelect.value = 'medium';
  input.focus();
});

document.getElementById('task-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const input = document.getElementById('task-input');
    const dueInput = document.getElementById('task-due');
    const prioritySelect = document.getElementById('task-priority');
    addTask(input.value, dueInput.value || null, prioritySelect.value);
    input.value = '';
    dueInput.value = '';
    prioritySelect.value = 'medium';
  }
});

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    currentFilter = btn.dataset.filter;
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderTasks();
  });
});

document.addEventListener('DOMContentLoaded', () => {
  renderTasks();
});
