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
    if (!Array.isArray(tasks)) return [];
    return tasks
      .filter(t => t != null && typeof t === 'object')
      .map(normalizeTask);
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
      <input type="text" class="task-edit-input" value="${escapeHtml(task.text)}">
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
    const input = document.querySelector('.task-item.editing .task-edit-input');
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

function exportTasks() {
  const tasks = loadTasks();
  const json = JSON.stringify(tasks, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  a.download = `todo-backup-${yyyy}${mm}${dd}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function parseAndValidateImportJson(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'JSON形式が不正です。' };
  }
  if (!Array.isArray(data)) {
    return { ok: false, error: 'データ形式が不正です（配列である必要があります）。' };
  }
  const valid = [];
  for (let i = 0; i < data.length; i++) {
    const item = data[i];
    if (!item || typeof item !== 'object') continue;
    if (typeof item.text !== 'string' || !item.text.trim()) continue;
    const normalized = normalizeTask(item);
    if (!normalized.id) {
      normalized.id = crypto.randomUUID ? crypto.randomUUID() : `task-${Date.now()}-${i}`;
    }
    valid.push(normalized);
  }
  if (valid.length === 0) {
    return { ok: false, error: '有効なタスクがありません。' };
  }
  return { ok: true, tasks: valid };
}

function importTasks() {
  const fileInput = document.getElementById('import-file');
  fileInput.value = '';
  fileInput.click();
}

function handleImportFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const result = parseAndValidateImportJson(reader.result);
    if (!result.ok) {
      alert(result.error);
      return;
    }
    const imported = result.tasks;
    const existing = loadTasks();
    const mergeCount = imported.filter(t => existing.some(e => e.id === t.id)).length;
    const doMerge = confirm(
      `インポート: ${imported.length} 件 / 既存: ${existing.length} 件\n\n` +
      `OK → マージ（既存に追加、ID重複 ${mergeCount} 件はインポート側で上書き）\n` +
      `キャンセル → 上書きの確認へ`
    );
    const doOverwrite = !doMerge && confirm(
      `既存の ${existing.length} 件を削除し、${imported.length} 件で置き換えます。よろしいですか？\n\nキャンセルでインポートを中止します。`
    );
    if (!doMerge && !doOverwrite) return;
    const isOverwrite = doOverwrite;
    let final;
    if (isOverwrite) {
      final = imported;
    } else {
      const byId = new Map(existing.map(t => [t.id, t]));
      for (const t of imported) {
        byId.set(t.id, t);
      }
      final = Array.from(byId.values());
    }
    if (saveTasks(final)) {
      renderTasks();
      alert(`インポート完了: ${final.length} 件`);
    }
  };
  reader.onerror = () => {
    alert('ファイルの読み込みに失敗しました。');
  };
  reader.readAsText(file, 'UTF-8');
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

document.getElementById('export-btn').addEventListener('click', exportTasks);
document.getElementById('import-btn').addEventListener('click', importTasks);
document.getElementById('import-file').addEventListener('change', handleImportFileSelect);

document.addEventListener('DOMContentLoaded', () => {
  renderTasks();
});
