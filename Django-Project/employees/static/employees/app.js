const rows = document.querySelector('#employee-rows');
const form = document.querySelector('#employee-form');
const employeeDialog = document.querySelector('#employee-dialog');
const deleteDialog = document.querySelector('#delete-dialog');
const search = document.querySelector('#search');
const filter = document.querySelector('#designation-filter');
const sort = document.querySelector('#sort');
let employees = [];
let editingId = null;
let deletingEmployee = null;
let busy = false;
const numberFormat = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function icons() {
  if (globalThis.lucide) globalThis.lucide.createIcons();
}

function setBusy(value) {
  busy = value;
  document.querySelectorAll('button').forEach(button => { button.disabled = value; });
  form.querySelectorAll('input').forEach(input => { input.disabled = value || (input.name === 'id' && editingId !== null); });
}

function message(text, error = false) {
  const notice = document.querySelector('#notice');
  notice.textContent = text;
  notice.classList.toggle('error', error);
  notice.hidden = !text;
}

function dialogError(selector, text = '') {
  const element = document.querySelector(selector);
  element.textContent = text;
  element.hidden = !text;
}

async function api(path, method = 'GET', data) {
  const response = await fetch(path, {
    method,
    headers: data === undefined ? {} : { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  if (response.status === 204) return null;
  const result = await response.json();
  if (!response.ok) {
    const fields = Object.entries(result.fields || {}).map(([field, errors]) => `${field}: ${[].concat(errors).join(' ')}`).join(' ');
    throw new Error(fields || result.error || result.detail || `Request failed (${response.status}).`);
  }
  return result;
}

function cell(text, className = '') {
  const element = document.createElement('td');
  element.textContent = text;
  element.className = className;
  return element;
}

function actionButton(icon, label, handler, className = '') {
  const button = document.createElement('button');
  button.className = `icon-button ${className}`;
  button.title = label;
  button.setAttribute('aria-label', label);
  const image = document.createElement('i');
  image.dataset.lucide = icon;
  button.append(image);
  button.disabled = busy;
  button.addEventListener('click', handler);
  return button;
}

function render() {
  const query = search.value.trim().toLowerCase();
  const visible = employees.filter(employee =>
    (!filter.value || employee.designation === filter.value) &&
    [employee.id, employee.name, employee.designation].some(value => String(value).toLowerCase().includes(query))
  ).sort((first, second) => {
    if (sort.value === 'name') return first.name.localeCompare(second.name);
    if (sort.value === 'salary') return second.salary - first.salary;
    return first.id - second.id;
  });
  rows.replaceChildren();
  visible.forEach(employee => {
    const row = document.createElement('tr');
    const nameCell = cell('');
    const person = document.createElement('div');
    person.className = 'person';
    const avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = employee.name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase();
    const name = document.createElement('span');
    name.className = 'person-name';
    name.textContent = employee.name;
    person.append(avatar, name);
    nameCell.append(person);
    const actionsCell = cell('');
    const actions = document.createElement('div');
    actions.className = 'row-actions';
    actions.append(
      actionButton('pencil', `Edit ${employee.name}`, () => editEmployee(employee.id)),
      actionButton('trash-2', `Delete ${employee.name}`, () => confirmDelete(employee), 'delete-button')
    );
    actionsCell.append(actions);
    row.append(cell(`#${employee.id}`, 'id-cell'), nameCell, cell(employee.age), cell(employee.designation, 'role-label'), cell(numberFormat.format(employee.salary), 'number'), actionsCell);
    rows.append(row);
  });
  document.querySelector('#empty-state').hidden = visible.length > 0;
  document.querySelector('#empty-title').textContent = employees.length ? 'No matching employees' : 'No employees yet';
  document.querySelector('#visible-count').textContent = `${visible.length} of ${employees.length} employees`;
  document.querySelector('#total-count').textContent = employees.length;
  document.querySelector('#role-count').textContent = new Set(employees.map(employee => employee.designation)).size;
  document.querySelector('#salary-total').textContent = numberFormat.format(employees.reduce((total, employee) => total + employee.salary, 0));
  icons();
}

function updateFilters() {
  const previous = filter.value;
  filter.replaceChildren(new Option('All designations', ''));
  [...new Set(employees.map(employee => employee.designation))].sort().forEach(role => filter.add(new Option(role, role)));
  filter.value = previous;
  if (filter.selectedIndex === -1) filter.value = '';
}

async function loadEmployees() {
  setBusy(true);
  try {
    employees = await api('/employees/');
    updateFilters();
    render();
    message('');
  } catch (error) {
    message(`Could not load employees. ${error.message}`, true);
    document.querySelector('#visible-count').textContent = 'Unable to refresh';
  } finally {
    setBusy(false);
  }
}

function openForm(employee = null) {
  form.reset();
  editingId = employee ? employee.id : null;
  dialogError('#form-error');
  document.querySelector('#form-title').textContent = employee ? 'Edit employee' : 'Add employee';
  document.querySelector('#save-button span').textContent = employee ? 'Save changes' : 'Save employee';
  form.elements.id.disabled = employee !== null;
  if (employee) {
    Object.keys(employee).forEach(key => { if (form.elements.namedItem(key)) form.elements.namedItem(key).value = employee[key]; });
  }
  employeeDialog.showModal();
}

async function editEmployee(id) {
  setBusy(true);
  try {
    openForm(await api(`/employees/${id}/`));
  } catch (error) {
    message(error.message, true);
  } finally {
    setBusy(false);
  }
}

function confirmDelete(employee) {
  deletingEmployee = employee;
  document.querySelector('#delete-description').textContent = `Delete ${employee.name} (ID ${employee.id})? This cannot be undone.`;
  dialogError('#delete-error');
  deleteDialog.showModal();
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  const employee = {
    id: Number(form.elements.id.value),
    name: form.elements.name.value.trim(),
    age: Number(form.elements.age.value),
    salary: Number(form.elements.salary.value),
    designation: form.elements.designation.value.trim(),
  };
  if (!employee.name || !employee.designation || !Number.isSafeInteger(employee.id) || !Number.isSafeInteger(employee.age) || !Number.isFinite(employee.salary)) {
    dialogError('#form-error', 'Enter valid employee details.');
    return;
  }
  setBusy(true);
  dialogError('#form-error');
  try {
    const saved = await api(editingId === null ? '/employees/' : `/employees/${editingId}/`, editingId === null ? 'POST' : 'PUT', employee);
    const wasEditing = editingId !== null;
    if (wasEditing) employees = employees.map(existing => existing.id === saved.id ? saved : existing);
    else employees.push(saved);
    employeeDialog.close();
    updateFilters();
    render();
    message(`${saved.name} ${wasEditing ? 'updated' : 'added'}.`);
  } catch (error) {
    dialogError('#form-error', error.message);
  } finally {
    setBusy(false);
  }
});

document.querySelector('#confirm-delete').addEventListener('click', async () => {
  if (busy || !deletingEmployee) return;
  setBusy(true);
  dialogError('#delete-error');
  try {
    await api(`/employees/${deletingEmployee.id}/`, 'DELETE');
    employees = employees.filter(employee => employee.id !== deletingEmployee.id);
    deleteDialog.close();
    updateFilters();
    render();
    message(`${deletingEmployee.name} deleted.`);
    deletingEmployee = null;
  } catch (error) {
    dialogError('#delete-error', error.message);
  } finally {
    setBusy(false);
  }
});

document.querySelector('#add-button').addEventListener('click', () => openForm());
document.querySelector('#refresh-button').addEventListener('click', loadEmployees);
document.querySelectorAll('.close-dialog').forEach(button => button.addEventListener('click', () => employeeDialog.close()));
document.querySelectorAll('.cancel-delete').forEach(button => button.addEventListener('click', () => deleteDialog.close()));
[employeeDialog, deleteDialog].forEach(dialog => dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); }));
search.addEventListener('input', render);
filter.addEventListener('change', render);
sort.addEventListener('change', render);
icons();
loadEmployees();