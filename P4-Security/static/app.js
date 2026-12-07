const byId = (id) => document.getElementById(id);
let authorization = null;
let registering = false;
let employees = [];
let editingId = null;

function showMessage(element, message) {
  element.textContent = message;
  element.hidden = !message;
}

const authFields = ['username', 'password', 'confirm-password'];
const employeeFields = ['employee-name', 'employee-email', 'employee-department'];

function fieldError(id) {
  const value = byId(id).value;
  if (id === 'username') {
    if (!value) return 'Enter your username.';
    if (registering && (value.length < 3 || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(value) || !/[a-zA-Z]/.test(value))) return 'Use 3-50 characters, start with a letter or number, include a letter, and use only letters, numbers, . _ or -.';
    if (!/^[\x20-\x7e]+$/.test(value)) return 'Use printable ASCII characters.';
  }
  if (id === 'password') {
    if (!value) return 'Enter your password.';
    if (registering && (value.length < 8 || !/^[!-~]+$/.test(value) || !/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/[0-9]/.test(value) || !/[^a-zA-Z0-9]/.test(value))) return 'Use at least 8 characters, including uppercase and lowercase letters, a number, and a symbol. No spaces.';
    if (!/^[\x20-\x7e]+$/.test(value)) return 'Use printable ASCII characters.';
  }
  if (id === 'confirm-password' && registering) {
    if (!value) return 'Confirm your password.';
    if (value !== byId('password').value) return 'Passwords do not match.';
  }
  const trimmed = value.trim();
  if (id === 'employee-name' && (trimmed.length < 2 || !/\p{L}/u.test(trimmed) || /[\x00-\x1f\x7f]/.test(trimmed))) return 'Enter at least 2 characters containing a letter and no control characters.';
  if (id === 'employee-email' && (!trimmed || !byId(id).checkValidity())) return 'Enter a valid email address.';
  if (id === 'employee-department' && (!trimmed || !/\p{L}/u.test(trimmed) || /[\x00-\x1f\x7f]/.test(trimmed))) return 'Enter a department containing a letter and no control characters.';
  return '';
}

function validateField(id) {
  const input = byId(id);
  const error = fieldError(id);
  showMessage(byId(`${id}-error`), error);
  input.setAttribute('aria-invalid', error ? 'true' : 'false');
  input.classList.toggle('is-invalid', Boolean(error));
  input.classList.toggle('is-valid', !error && Boolean(input.value));
  return !error;
}

function clearFieldValidation(ids) {
  for (const id of ids) {
    const input = byId(id);
    showMessage(byId(`${id}-error`), '');
    input.removeAttribute('aria-invalid');
    input.classList.remove('is-invalid', 'is-valid');
  }
}

for (const id of [...authFields, ...employeeFields]) {
  byId(id).addEventListener('input', () => {
    validateField(id);
    if (id === 'password' && registering && byId('confirm-password').value) validateField('confirm-password');
    showMessage(byId(id.startsWith('employee-') ? 'form-error' : 'auth-error'), '');
  });
}

function icons() {
  if (window.lucide) window.lucide.createIcons();
}

async function request(path, options = {}) {
  const headers = { ...options.headers };
  if (authorization) headers.Authorization = authorization;
  if (options.body) headers['Content-Type'] = 'application/json';
  let response;
  try {
    response = await fetch(path, { ...options, headers });
  } catch {
    throw new Error('Unable to connect to the server. Please try again.');
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const detail = data.detail;
    if (Array.isArray(detail) && detail.length) {
      const field = detail[0].loc?.at(-1) || 'Field';
      const message = detail[0].msg.replace(/^Value error, /, '');
      throw new Error(`${field.charAt(0).toUpperCase() + field.slice(1)}: ${message}`);
    }
    throw new Error(typeof detail === 'string' ? detail : 'Please check your information and try again.');
  }
  return response.status === 204 ? null : response.json();
}

function setAuthMode(mode) {
  registering = mode;
  byId('auth-title').textContent = mode ? 'Create your account' : 'Welcome back';
  byId('auth-description').textContent = mode ? 'Join Peopledesk to manage your employee directory.' : 'Sign in to manage your employee directory.';
  byId('auth-submit').firstChild.textContent = mode ? 'Create account ' : 'Sign in ';
  byId('switch-copy').textContent = mode ? 'Already have an account?' : 'New to Peopledesk?';
  byId('auth-switch').textContent = mode ? 'Sign in' : 'Create an account';
  byId('password').autocomplete = mode ? 'new-password' : 'current-password';
  byId('username-hint').hidden = !mode;
  byId('password-hint').hidden = !mode;
  byId('confirm-password-group').hidden = !mode;
  byId('confirm-password').value = '';
  clearFieldValidation(authFields);
  showMessage(byId('auth-error'), '');
}

byId('auth-switch').addEventListener('click', () => setAuthMode(!registering));
byId('auth-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const username = byId('username').value;
  const password = byId('password').value;
  const fields = registering ? authFields : authFields.slice(0, 2);
  if (!fields.map(validateField).every(Boolean)) return;
  const button = byId('auth-submit');
  button.disabled = true;
  showMessage(byId('auth-error'), '');
  try {
    if (registering) await request('/register', { method: 'POST', body: JSON.stringify({ username, password }) });
    authorization = `Basic ${btoa(`${username}:${password}`)}`;
    await request('/login');
    byId('current-user').textContent = username;
    byId('user-avatar').textContent = username.charAt(0).toUpperCase();
    byId('auth-view').hidden = true;
    byId('app-view').hidden = false;
    byId('auth-form').reset();
    await loadEmployees();
  } catch (error) {
    authorization = null;
    showMessage(byId('auth-error'), error.message);
  } finally {
    button.disabled = false;
  }
});

byId('logout').addEventListener('click', () => {
  authorization = null;
  employees = [];
  byId('app-view').hidden = true;
  byId('auth-view').hidden = false;
  byId('search').value = '';
  showMessage(byId('app-error'), '');
  setAuthMode(false);
});

async function loadEmployees() {
  try {
    employees = await request('/employees');
    showMessage(byId('app-error'), '');
    renderEmployees();
  } catch (error) {
    showMessage(byId('app-error'), error.message);
  }
}

function renderEmployees() {
  const query = byId('search').value.toLowerCase().trim();
  const filtered = employees.filter((employee) => [employee.name, employee.email, employee.department].some((value) => value.toLowerCase().includes(query)));
  const list = byId('employee-list');
  list.replaceChildren();
  for (const employee of filtered) {
    const row = document.createElement('tr');
    const nameCell = document.createElement('td');
    const person = document.createElement('div');
    person.className = 'person';
    const avatar = document.createElement('span');
    avatar.className = 'person-avatar';
    avatar.textContent = employee.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
    const name = document.createElement('strong');
    name.textContent = employee.name;
    person.append(avatar, name);
    nameCell.append(person);
    const email = document.createElement('td');
    email.textContent = employee.email;
    const departmentCell = document.createElement('td');
    const department = document.createElement('span');
    department.className = 'department';
    department.textContent = employee.department;
    departmentCell.append(department);
    const actions = document.createElement('td');
    actions.className = 'actions';
    for (const [label, icon, handler] of [['Edit', 'pencil', () => openDialog(employee)], ['Delete', 'trash-2', () => deleteEmployee(employee)]]) {
      const button = document.createElement('button');
      button.className = 'icon-button';
      button.title = `${label} ${employee.name}`;
      button.setAttribute('aria-label', button.title);
      const iconElement = document.createElement('i');
      iconElement.setAttribute('data-lucide', icon);
      button.append(iconElement);
      button.addEventListener('click', handler);
      actions.append(button);
    }
    row.append(nameCell, email, departmentCell, actions);
    list.append(row);
  }
  byId('employee-count').textContent = employees.length;
  byId('nav-count').textContent = employees.length;
  byId('directory-count').textContent = filtered.length;
  byId('empty-state').hidden = filtered.length > 0;
  byId('empty-state').querySelector('span').textContent = query ? 'Try another search.' : 'Your directory is ready for its first addition.';
  icons();
}

function openDialog(employee = null) {
  editingId = employee ? employee.id : null;
  byId('dialog-title').textContent = employee ? 'Edit employee' : 'Add employee';
  byId('employee-name').value = employee?.name || '';
  byId('employee-email').value = employee?.email || '';
  byId('employee-department').value = employee?.department || '';
  clearFieldValidation(employeeFields);
  showMessage(byId('form-error'), '');
  byId('employee-dialog').showModal();
}

byId('add-employee').addEventListener('click', () => openDialog());
byId('close-dialog').addEventListener('click', () => byId('employee-dialog').close());
byId('cancel-dialog').addEventListener('click', () => byId('employee-dialog').close());
byId('search').addEventListener('input', renderEmployees);
byId('employee-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!employeeFields.map(validateField).every(Boolean)) return;
  const button = event.submitter;
  button.disabled = true;
  try {
    const employee = { name: byId('employee-name').value.trim(), email: byId('employee-email').value.trim(), department: byId('employee-department').value.trim() };
    await request(editingId ? `/employees/${encodeURIComponent(editingId)}` : '/employees', { method: editingId ? 'PUT' : 'POST', body: JSON.stringify(employee) });
    byId('employee-dialog').close();
    await loadEmployees();
  } catch (error) {
    showMessage(byId('form-error'), error.message);
  } finally {
    button.disabled = false;
  }
});

async function deleteEmployee(employee) {
  if (!window.confirm(`Delete ${employee.name} from the directory?`)) return;
  try {
    await request(`/employees/${encodeURIComponent(employee.id)}`, { method: 'DELETE' });
    await loadEmployees();
  } catch (error) {
    showMessage(byId('app-error'), error.message);
  }
}

icons();