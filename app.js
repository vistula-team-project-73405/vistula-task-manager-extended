
'use strict';

let config;
let apiBaseUrl;
let apiHeaders;
let categories = [];
let tasks = [];
let editingTaskId = null;
let searchText = '';

const DEFAULT_TASK_COLOR = '#6366F1';
const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

const taskForm = document.getElementById('task-form');
const taskTitleInput = document.getElementById('task-title');
const taskDescriptionInput = document.getElementById('task-description');
const taskCategorySelect = document.getElementById('task-category');
const taskColorSelect = document.getElementById('task-color');
const taskColorPreview = document.getElementById('task-color-preview');
const taskSubmitButton = document.getElementById('task-submit');
const cancelEditButton = document.getElementById('cancel-edit');

const categoryForm = document.getElementById('category-form');
const categoryNameInput = document.getElementById('category-name');
const categoryList = document.getElementById('category-list');
const categoryFilter = document.getElementById('category-filter');
const statusFilter = document.getElementById('status-filter');
const searchInput = document.getElementById('task-search');
const taskList = document.getElementById('task-list');
const statusMessage = document.getElementById('status-message');
const refreshTasksButton = document.getElementById('refresh-tasks');

const totalCount = document.getElementById('total-count');
const incompleteCount = document.getElementById('active-count');
const completedCount = document.getElementById('completed-count');
const visibleCount = document.getElementById('visible-count');

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle('error', isError);
}

function setBusy(button, busy, busyText = 'Working...') {
  if (!button) return;

  if (busy) {
    if (!button.dataset.originalText) {
      button.dataset.originalText = button.textContent;
    }
    button.textContent = busyText;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.originalText || button.textContent;
    button.disabled = false;
    delete button.dataset.originalText;
  }
}

async function api(tableName, query = '', options = {}) {
  const normalizedQuery = query
    ? (query.startsWith('?') ? query : `?${query}`)
    : '';

  const response = await fetch(
    `${apiBaseUrl}/${encodeURIComponent(tableName)}${normalizedQuery}`,
    {
      ...options,
      headers: {
        ...apiHeaders,
        ...(options.headers || {})
      }
    }
  );

  const responseText = await response.text();
  let responseData = null;

  if (responseText) {
    try {
      responseData = JSON.parse(responseText);
    } catch {
      responseData = responseText;
    }
  }

  if (!response.ok) {
    const message = responseData && typeof responseData === 'object'
      ? (
        responseData.message ||
        responseData.details ||
        responseData.hint ||
        responseData.error ||
        responseText
      )
      : responseText;

    throw new Error(`Request failed (${response.status}): ${message || response.statusText}`);
  }

  return responseData;
}

function getSelectedColor() {
  const selectedColor = taskColorSelect.value;
  return HEX_COLOR_PATTERN.test(selectedColor)
    ? selectedColor.toUpperCase()
    : DEFAULT_TASK_COLOR;
}

function getSafeTaskColor(color) {
  return typeof color === 'string' && HEX_COLOR_PATTERN.test(color)
    ? color.toUpperCase()
    : DEFAULT_TASK_COLOR;
}

function getColorLabel(color) {
  const safeColor = getSafeTaskColor(color);
  const matchingOption = Array.from(taskColorSelect.options).find(
    option => option.value.toUpperCase() === safeColor
  );

  return matchingOption ? matchingOption.textContent : safeColor;
}

function updateColorPreview() {
  if (!taskColorPreview) return;
  taskColorPreview.style.setProperty('--selected-task-color', getSelectedColor());
}

function populateCategoryControls() {
  const selectedTaskCategory = taskCategorySelect.value;
  const selectedFilterCategory = categoryFilter.value || 'all';

  taskCategorySelect.replaceChildren();

  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = categories.length
    ? 'Select a category'
    : 'Create a category first';
  placeholder.disabled = true;
  placeholder.selected = true;
  taskCategorySelect.appendChild(placeholder);

  categories.forEach(category => {
    const option = document.createElement('option');
    option.value = String(category.id);
    option.textContent = category.name;
    taskCategorySelect.appendChild(option);
  });

  if (categories.some(category => String(category.id) === selectedTaskCategory)) {
    taskCategorySelect.value = selectedTaskCategory;
  }

  taskCategorySelect.disabled = categories.length === 0;
  taskSubmitButton.disabled = categories.length === 0;

  categoryFilter.replaceChildren();

  const allOption = document.createElement('option');
  allOption.value = 'all';
  allOption.textContent = 'All categories';
  categoryFilter.appendChild(allOption);

  categories.forEach(category => {
    const option = document.createElement('option');
    option.value = String(category.id);
    option.textContent = category.name;
    categoryFilter.appendChild(option);
  });

  categoryFilter.value = categories.some(
    category => String(category.id) === selectedFilterCategory
  ) ? selectedFilterCategory : 'all';
}

function renderCategories() {
  categoryList.replaceChildren();

  if (!categories.length) {
    const item = document.createElement('li');
    item.className = 'muted-item';
    item.textContent = 'No categories yet. Add one above.';
    categoryList.appendChild(item);
    return;
  }

  categories.forEach(category => {
    const item = document.createElement('li');
    item.className = 'category-chip';

    const dot = document.createElement('span');
    dot.className = 'category-dot';
    dot.setAttribute('aria-hidden', 'true');

    const name = document.createElement('span');
    name.textContent = category.name;

    item.append(dot, name);
    categoryList.appendChild(item);
  });
}

async function loadCategories() {
  const params = new URLSearchParams({
    select: 'id,name',
    order: 'name.asc'
  });

  const data = await api(config.categoriesTable, params.toString());
  categories = Array.isArray(data) ? data : [];

  populateCategoryControls();
  renderCategories();
}

function buildTaskQuery() {
  const params = new URLSearchParams({
    select: '*,categories(name)',
    order: 'id.asc'
  });

  const categoryId = categoryFilter.value;
  if (categoryId && categoryId !== 'all') {
    params.set('category_id', `eq.${categoryId}`);
  }

  const completedValue = statusFilter.value;
  if (completedValue === 'true' || completedValue === 'false') {
    params.set('completed', `eq.${completedValue}`);
  }

  return params.toString();
}

function getVisibleTasks() {
  if (!searchText) return tasks;

  return tasks.filter(task => {
    const categoryName = task.categories?.name || '';
    const combined = `${task.title || ''} ${task.description || ''} ${categoryName}`.toLowerCase();
    return combined.includes(searchText);
  });
}

function updateStats(visibleTasks) {
  const completed = visibleTasks.filter(task => task.completed).length;

  totalCount.textContent = visibleTasks.length;
  completedCount.textContent = completed;
  incompleteCount.textContent = visibleTasks.length - completed;
  visibleCount.textContent = visibleTasks.length;
}

function createActionButton(label, className, handler) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `action-button ${className || ''}`.trim();
  button.textContent = label;
  button.addEventListener('click', handler);
  return button;
}

function createTaskColorBadge(color) {
  const safeColor = getSafeTaskColor(color);
  const badge = document.createElement('span');
  badge.className = 'task-color-badge';

  const swatch = document.createElement('span');
  swatch.className = 'task-color-swatch';
  swatch.setAttribute('aria-hidden', 'true');
  swatch.style.setProperty('--task-color', safeColor);

  const label = document.createElement('span');
  label.textContent = getColorLabel(safeColor);

  badge.append(swatch, label);
  return badge;
}

function renderTasks() {
  taskList.replaceChildren();

  const visibleTasks = getVisibleTasks();
  updateStats(visibleTasks);

  if (!visibleTasks.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';

    const title = document.createElement('strong');
    const message = document.createElement('p');

    if (!tasks.length) {
      title.textContent = 'No tasks yet';
      message.textContent = categories.length
        ? 'Add your first task using the form.'
        : 'Create a category first, then add a task.';
    } else if (searchText) {
      title.textContent = 'No matching tasks';
      message.textContent = 'Try another search phrase or change the filters.';
    } else {
      title.textContent = 'Nothing in this view';
      message.textContent = 'Try changing the category or completion filter.';
    }

    empty.append(title, message);
    taskList.appendChild(empty);
    return;
  }

  visibleTasks.forEach(task => {
    const card = document.createElement('article');
    card.className = `task-item${task.completed ? ' done' : ''}`;
    card.dataset.id = task.id;

    const topLine = document.createElement('div');
    topLine.className = 'task-topline';

    const title = document.createElement('h3');
    title.className = 'task-title';
    title.textContent = task.title;

    const description = document.createElement('p');
    description.className = 'task-description';
    description.textContent = task.description || 'No description provided.';

    topLine.appendChild(title);

    const meta = document.createElement('div');
    meta.className = 'task-meta';

    const categoryBadge = document.createElement('span');
    categoryBadge.className = 'task-category';
    categoryBadge.textContent = task.categories?.name || 'Unassigned category';

    const colorBadge = createTaskColorBadge(task.color);

    const statusBadge = document.createElement('span');
    statusBadge.className = 'task-status';
    statusBadge.textContent = task.completed ? 'Completed' : 'Incomplete';

    meta.append(categoryBadge, colorBadge, statusBadge);

    const actions = document.createElement('div');
    actions.className = 'task-actions';
    actions.append(
      createActionButton(
        task.completed ? 'Mark incomplete' : 'Mark complete',
        '',
        () => toggleTask(task)
      ),
      createActionButton('Edit', '', () => startEdit(task)),
      createActionButton('Delete', 'delete', () => deleteTask(task.id))
    );

    card.append(topLine, description, meta, actions);
    taskList.appendChild(card);
  });
}

async function loadTasks({ showMessage = false } = {}) {
  setBusy(refreshTasksButton, true, 'Loading...');
  taskList.innerHTML = '<div class="loading-state"><span class="spinner" aria-hidden="true"></span>Loading tasks...</div>';

  try {
    const data = await api(config.tasksTable, buildTaskQuery());
    tasks = Array.isArray(data) ? data : [];
    renderTasks();

    if (showMessage) {
      setStatus('Tasks refreshed from Supabase.');
    } else if (!tasks.length) {
      setStatus('No tasks match the selected filters.');
    } else {
      setStatus('');
    }
  } catch (error) {
    taskList.replaceChildren();
    setStatus(`Could not load tasks: ${error.message}`, true);
    console.error('Loading tasks failed:', error);
  } finally {
    setBusy(refreshTasksButton, false);
  }
}

function resetTaskForm() {
  editingTaskId = null;
  taskForm.reset();
  taskSubmitButton.innerHTML = '<span class="button-plus" aria-hidden="true">＋</span><span>Add task</span>';
  cancelEditButton.hidden = true;
  updateColorPreview();
}

function startEdit(task) {
  editingTaskId = task.id;
  taskTitleInput.value = task.title || '';
  taskDescriptionInput.value = task.description || '';
  taskCategorySelect.value = String(task.category_id);

  const savedColor = getSafeTaskColor(task.color);
  const hasSavedColor = Array.from(taskColorSelect.options).some(
    option => option.value.toUpperCase() === savedColor
  );
  taskColorSelect.value = hasSavedColor ? savedColor : DEFAULT_TASK_COLOR;
  updateColorPreview();

  taskSubmitButton.textContent = 'Save changes';
  cancelEditButton.hidden = false;
  taskTitleInput.focus();
  setStatus(`Editing task #${task.id}.`);
}

async function saveTask(event) {
  event.preventDefault();

  const title = taskTitleInput.value.trim();
  const description = taskDescriptionInput.value.trim();
  const categoryId = Number(taskCategorySelect.value);
  const color = getSelectedColor();

  if (!title) {
    setStatus('Task title is required.', true);
    taskTitleInput.focus();
    return;
  }

  if (!Number.isSafeInteger(categoryId) || categoryId <= 0) {
    setStatus('Please select a category for this task.', true);
    taskCategorySelect.focus();
    return;
  }

  if (!HEX_COLOR_PATTERN.test(taskColorSelect.value)) {
    setStatus('Please select a valid task color.', true);
    taskColorSelect.focus();
    return;
  }

  const payload = {
    title,
    description: description || null,
    category_id: categoryId,
    color
  };

  const isNewTask = editingTaskId === null;
  const taskId = editingTaskId;
  setBusy(taskSubmitButton, true, isNewTask ? 'Adding...' : 'Saving...');

  try {
    if (isNewTask) {
      await api(config.tasksTable, '', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        },
        body: JSON.stringify(payload)
      });

      resetTaskForm();
      await loadTasks();
      setStatus('Task added successfully.');
    } else {
      await api(config.tasksTable, `id=eq.${encodeURIComponent(taskId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        },
        body: JSON.stringify(payload)
      });

      resetTaskForm();
      await loadTasks();
      setStatus('Task updated successfully.');
    }
  } catch (error) {
    setStatus(`Could not save task: ${error.message}`, true);
    console.error('Saving task failed:', error);
  } finally {
    setBusy(taskSubmitButton, false);
    if (editingTaskId === null) {
      taskSubmitButton.innerHTML = '<span class="button-plus" aria-hidden="true">＋</span><span>Add task</span>';
    } else {
      taskSubmitButton.textContent = 'Save changes';
    }
  }
}

async function toggleTask(task) {
  try {
    await api(config.tasksTable, `id=eq.${encodeURIComponent(task.id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({ completed: !task.completed })
    });

    await loadTasks();
    setStatus('Task completion status updated.');
  } catch (error) {
    setStatus(`Could not update task: ${error.message}`, true);
    console.error('Updating task failed:', error);
  }
}

async function deleteTask(taskId) {
  if (!window.confirm('Are you sure you want to delete this task?')) return;

  try {
    await api(config.tasksTable, `id=eq.${encodeURIComponent(taskId)}`, {
      method: 'DELETE'
    });

    if (editingTaskId === taskId) resetTaskForm();
    await loadTasks();
    setStatus('Task deleted successfully.');
  } catch (error) {
    setStatus(`Could not delete task: ${error.message}`, true);
    console.error('Deleting task failed:', error);
  }
}

async function createCategory(event) {
  event.preventDefault();

  const name = categoryNameInput.value.trim();
  if (!name) {
    setStatus('Category name is required.', true);
    categoryNameInput.focus();
    return;
  }

  const submitButton = categoryForm.querySelector('button[type="submit"]');
  setBusy(submitButton, true, '...');

  try {
    await api(config.categoriesTable, '', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({ name })
    });

    categoryForm.reset();
    await loadCategories();

    const created = categories.find(
      category => category.name.toLowerCase() === name.toLowerCase()
    );
    if (created) taskCategorySelect.value = String(created.id);

    setStatus(`Category "${name}" created successfully.`);
  } catch (error) {
    setStatus(`Could not create category: ${error.message}`, true);
    console.error('Creating category failed:', error);
  } finally {
    setBusy(submitButton, false);
    submitButton.textContent = '＋';
  }
}

function installEventListeners() {
  taskForm.addEventListener('submit', saveTask);

  cancelEditButton.addEventListener('click', () => {
    resetTaskForm();
    setStatus('Editing cancelled.');
  });

  categoryForm.addEventListener('submit', createCategory);
  categoryFilter.addEventListener('change', () => loadTasks());
  statusFilter.addEventListener('change', () => loadTasks());
  refreshTasksButton.addEventListener('click', () => loadTasks({ showMessage: true }));
  taskColorSelect.addEventListener('change', updateColorPreview);

  searchInput.addEventListener('input', () => {
    searchText = searchInput.value.trim().toLowerCase();
    renderTasks();
  });

  document.addEventListener('keydown', event => {
    const target = event.target;
    const typing = target instanceof HTMLElement && (
      target.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
    );

    if (
      event.key === '/' &&
      !typing &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      event.preventDefault();
      searchInput.focus();
    }

    if (
      event.key === 'Escape' &&
      (searchInput.value || document.activeElement === searchInput)
    ) {
      searchInput.value = '';
      searchText = '';
      searchInput.blur();
      renderTasks();
    }
  });
}

async function initialize() {
  try {
    const configResponse = await fetch('config.json', { cache: 'no-store' });
    if (!configResponse.ok) {
      throw new Error(`Could not load config.json (${configResponse.status}).`);
    }

    config = await configResponse.json();

    if (
      !config.supabaseUrl ||
      !config.supabasePublishableKey ||
      !config.tasksTable ||
      !config.categoriesTable
    ) {
      throw new Error(
        'config.json must contain supabaseUrl, supabasePublishableKey, tasksTable and categoriesTable.'
      );
    }

    const projectUrl = config.supabaseUrl
      .trim()
      .replace(/\/+$/, '')
      .replace(/\/rest\/v1$/, '');

    apiBaseUrl = `${projectUrl}/rest/v1`;

    apiHeaders = { apikey: config.supabasePublishableKey };

    updateColorPreview();
    installEventListeners();
    await loadCategories();
    await loadTasks();
  } catch (error) {
    setStatus(`Could not initialize Taskflow: ${error.message}`, true);
    console.error('Initialization failed:', error);
  }
}

initialize();
