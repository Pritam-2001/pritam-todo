// script.js — improved, drag-drop, export/import, mood emojis, localStorage
const todoListEl = document.getElementById('todo-list');
const addButton = document.getElementById('add-button');
const newTodoInput = document.getElementById('new-todo');
const todoForm = document.getElementById('todo-form');
const leftCountEl = document.getElementById('left-count');
const clearCompletedBtn = document.getElementById('clear-completed');
const exportBtn = document.getElementById('export-btn');
const importFile = document.getElementById('import-file');
const moodButtons = Array.from(document.querySelectorAll('.mood-btn'));

const STORAGE_KEY = 'pritamx_todos_v1';

let todos = loadTodos();
let selectedMood = '✅'; // default mood

// init mood selector UI
moodButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    moodButtons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedMood = btn.dataset.emoji || '✅';
  });
});
// set first as active
if (moodButtons[0]) moodButtons[0].classList.add('active'), selectedMood = moodButtons[0].dataset.emoji;

// render on start
renderTodos();

// form submit
todoForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = newTodoInput.value.trim();
  if (!text) return;
  addTodo(text, selectedMood);
  newTodoInput.value = '';
});

// clear completed
clearCompletedBtn.addEventListener('click', () => {
  todos = todos.filter(t => !t.completed);
  saveAndRender();
});

// export
exportBtn.addEventListener('click', () => {
  const dataStr = JSON.stringify(todos, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'pritam_todos.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

// import
importFile.addEventListener('change', (ev) => {
  const f = ev.target.files?.[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!Array.isArray(parsed)) throw new Error('Invalid format');
      // normalize items
      todos = parsed.map(p => ({
        id: p.id || cryptoRandomId(),
        text: p.text || '',
        completed: !!p.completed,
        emoji: p.emoji || '✅',
        createdAt: p.createdAt || Date.now()
      }));
      saveAndRender();
    } catch (e) {
      alert('Could not import file: ' + e.message);
    }
  };
  reader.readAsText(f);
  // reset input
  ev.target.value = '';
});

// drag and drop setup (HTML5)
let dragSrcEl = null;
function handleDragStart(e) {
  dragSrcEl = this;
  this.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  try { e.dataTransfer.setData('text/plain', this.dataset.id); } catch (err) { /* some browsers require try */ }
}
function handleDragOver(e) {
  if (e.preventDefault) e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  return false;
}
function handleDrop(e) {
  if (e.stopPropagation) e.stopPropagation();
  const srcId = e.dataTransfer.getData('text/plain') || (dragSrcEl && dragSrcEl.dataset.id);
  const targetId = this.dataset.id;
  if (srcId && targetId && srcId !== targetId) {
    const srcIndex = todos.findIndex(t => t.id === srcId);
    const targetIndex = todos.findIndex(t => t.id === targetId);
    if (srcIndex > -1 && targetIndex > -1) {
      const [moved] = todos.splice(srcIndex, 1);
      todos.splice(targetIndex, 0, moved);
      saveAndRender();
    }
  }
  return false;
}
function handleDragEnd() {
  this.classList.remove('dragging');
}

// Core functions
function addTodo(text, emoji = '✅'){
  const item = { id: cryptoRandomId(), text, completed: false, createdAt: Date.now(), emoji };
  todos.unshift(item);
  saveAndRender();
}

function toggleTodo(id){
  todos = todos.map(t => t.id === id ? {...t, completed: !t.completed} : t);
  saveAndRender();
}

function editTodo(id, newText){
  todos = todos.map(t => t.id === id ? {...t, text: newText} : t);
  saveAndRender();
}

function deleteTodo(id){
  todos = todos.filter(t => t.id !== id);
  saveAndRender();
}

function changeEmoji(id, newEmoji){
  todos = todos.map(t => t.id === id ? {...t, emoji: newEmoji} : t);
  saveAndRender();
}

// render
function renderTodos(){
  todoListEl.innerHTML = '';
  if (todos.length === 0){
    todoListEl.innerHTML = `<li class="todo-item" style="justify-content:center;color:var(--muted)">No todos yet — add something cool ✨</li>`;
  } else {
    todos.forEach(t => {
      const li = document.createElement('li');
      li.className = 'todo-item' + (t.completed ? ' completed' : '');
      li.setAttribute('data-id', t.id);
      li.setAttribute('draggable', 'true');

      li.innerHTML = `
        <div class="todo-left">
          <div class="todo-emoji" title="Click to change mood">${escapeHtml(t.emoji || '')}</div>
          <div class="todo-text" contenteditable="false" spellcheck="false">${escapeHtml(t.text)}</div>
        </div>
        <div class="actions">
          <button class="icon-btn check" title="Toggle complete">${t.completed ? '✔️' : '◻️'}</button>
          <button class="icon-btn edit" title="Edit">✏️</button>
          <button class="icon-btn delete" title="Delete">🗑️</button>
        </div>
      `;
      attachListeners(li, t.id);
      // drag handlers
      li.addEventListener('dragstart', handleDragStart, false);
      li.addEventListener('dragover', handleDragOver, false);
      li.addEventListener('drop', handleDrop, false);
      li.addEventListener('dragend', handleDragEnd, false);

      todoListEl.appendChild(li);
    });
  }
  updateCounts();
}

// attach element listeners (per item)
function attachListeners(li, id){
  const deleteBtn = li.querySelector('.icon-btn.delete');
  const editBtn = li.querySelector('.icon-btn.edit');
  const checkBtn = li.querySelector('.icon-btn.check');
  const textEl = li.querySelector('.todo-text');
  const emojiEl = li.querySelector('.todo-emoji');

  checkBtn.addEventListener('click', () => toggleTodo(id));

  deleteBtn.addEventListener('click', () => {
    if (confirm('Delete this task?')) deleteTodo(id);
  });

  editBtn.addEventListener('click', () => {
    if (textEl.isContentEditable){
      textEl.contentEditable = 'false';
      editBtn.textContent = '✏️';
      const newText = textEl.innerText.trim();
      if (newText) editTodo(id, newText);
      else {
        const prev = todos.find(t => t.id === id)?.text || '';
        editTodo(id, prev);
      }
    } else {
      textEl.contentEditable = 'true';
      textEl.focus();
      placeCaretAtEnd(textEl);
      editBtn.textContent = '💾';
    }
  });

  // allow Enter to save editing
  textEl.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      textEl.blur();
      editBtn.click();
    }
  });

  // change mood on emoji click (cycle through available moods)
  emojiEl.addEventListener('click', () => {
    const moods = moodButtons.map(b => b.dataset.emoji);
    const current = todos.find(t => t.id === id)?.emoji || '✅';
    const idx = moods.indexOf(current);
    const next = moods[(idx + 1) % moods.length] || moods[0];
    changeEmoji(id, next);
  });
}

// counts
function updateCounts(){
  const left = todos.filter(t => !t.completed).length;
  leftCountEl.textContent = `${left} left`;
}

// persistence helpers
function saveAndRender(){
  saveTodos();
  renderTodos();
}

function saveTodos(){
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  } catch (e) {
    console.warn('Could not save todos', e);
  }
}

function loadTodos(){
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return sampleTodos();
    return JSON.parse(raw);
  } catch (e) {
    console.warn('Could not load todos', e);
    return sampleTodos();
  }
}

function sampleTodos(){
  return [
    { id: cryptoRandomId(), text: 'Buy groceries', completed:false, emoji:'🛒' },
    { id: cryptoRandomId(), text: 'Walk the dog', completed:true, emoji:'🐶' },
    { id: cryptoRandomId(), text: 'Finish Udemy Java course summary', completed:false, emoji:'🎓' }
  ];
}

// utilities
function cryptoRandomId(){
  return Math.random().toString(36).slice(2, 9);
}

function escapeHtml(str){
  return String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}

function placeCaretAtEnd(el){
  const range = document.createRange();
  const sel = window.getSelection();
  range.selectNodeContents(el);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
}
