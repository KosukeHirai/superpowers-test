const STORAGE_KEY = 'todo-tasks';

function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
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

function addTask(text) {
  const trimmed = text.trim();
  if (!trimmed) return;
  const tasks = loadTasks();
  const id = crypto.randomUUID ? crypto.randomUUID() : `task-${Date.now()}`;
  tasks.push({ id, text: trimmed, done: false });
  saveTasks(tasks);
  renderTasks();
}

function renderTasks() {
  const tasks = loadTasks();
  const list = document.getElementById('task-list');
  const emptyMsg = document.getElementById('empty-message');
  list.innerHTML = '';
  emptyMsg.classList.toggle('hidden', tasks.length > 0);
  tasks.forEach(task => {
    const li = document.createElement('li');
    li.className = 'task-item' + (task.done ? ' done' : '');
    li.dataset.id = task.id;
    li.innerHTML = `
      <input type="checkbox" class="task-check" ${task.done ? 'checked' : ''}>
      <span class="task-text">${escapeHtml(task.text)}</span>
      <button type="button" class="delete-btn">削除</button>
    `;
    li.querySelector('.task-check').addEventListener('change', () => toggleTask(task.id));
    li.querySelector('.delete-btn').addEventListener('click', () => deleteTask(task.id));
    list.appendChild(li);
  });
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
  addTask(input.value);
  input.value = '';
  input.focus();
});

document.getElementById('task-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const input = document.getElementById('task-input');
    addTask(input.value);
    input.value = '';
  }
});

document.addEventListener('DOMContentLoaded', renderTasks);
