import { useEffect, useState } from 'react'

function App() {
  const [employees, setEmployees] = useState([])
  const [selected, setSelected] = useState(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [gateway, setGateway] = useState('checking')
  const [showAddForm, setShowAddForm] = useState(false)
  const [form, setForm] = useState({ emp_id: '', name: '', department: '', email: '' })
  const [formError, setFormError] = useState('')
  const [formSuccess, setFormSuccess] = useState('')
  const [adding, setAdding] = useState(false)

  async function loadEmployees() {
    setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/department/employees')
      if (!response.ok) throw new Error(`Request failed (${response.status})`)
      const data = await response.json()
      setEmployees(data)
      setSelected((current) => {
        if (!current) return data[0] ?? null
        return data.find((employee) => employee.emp_id === current.emp_id) ?? data[0] ?? null
      })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  async function checkGateway() {
    try {
      const response = await fetch('/api/health')
      setGateway(response.ok ? 'online' : 'degraded')
    } catch {
      setGateway('offline')
    }
  }

  useEffect(() => {
    loadEmployees()
    checkGateway()
  }, [])

  const filteredEmployees = employees.filter((employee) => {
    const query = search.trim().toLowerCase()
    if (!query) return true
    return [employee.name, employee.department, employee.email, String(employee.emp_id)]
      .some((value) => value?.toLowerCase().includes(query))
  })

  function refresh() {
    loadEmployees()
    checkGateway()
  }

  function openAddForm() {
    setFormError('')
    setFormSuccess('')
    setShowAddForm(true)
  }

  function closeAddForm() {
    if (adding) return
    setShowAddForm(false)
    setFormError('')
  }

  function updateForm(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function addEmployee(event) {
    event.preventDefault()
    setAdding(true)
    setFormError('')
    setFormSuccess('')

    try {
      const response = await fetch('/api/department/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emp_id: Number(form.emp_id),
          name: form.name.trim(),
          department: form.department.trim(),
          email: form.email.trim(),
        }),
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.detail || `Request failed (${response.status})`)

      setFormSuccess(`${data.name} added successfully`)
      setForm({ emp_id: '', name: '', department: '', email: '' })
      await loadEmployees()
    } catch (requestError) {
      setFormError(requestError.message)
    } finally {
      setAdding(false)
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Microservices</p>
          <h1>Employee Directory</h1>
        </div>
        <div className="topbar-actions">
          <span className={`status status-${gateway}`}>
            <span className="status-dot" aria-hidden="true" />
            Gateway {gateway}
          </span>
          <button className="refresh-button" type="button" onClick={refresh} disabled={loading}>
            Refresh
          </button>
        </div>
      </header>

      <section className="toolbar" aria-label="Employee controls">
        <label className="search-field">
          <span>Search</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Name, department, email, or ID"
          />
        </label>
        <div className="toolbar-actions">
          <p className="result-count">{filteredEmployees.length} employees</p>
          <button className="add-button" type="button" onClick={openAddForm}>Add Employee</button>
        </div>
      </section>

      {formSuccess && !showAddForm && (
        <div className="success-state" role="status">{formSuccess}</div>
      )}

      {error && (
        <div className="error-state" role="alert">
          <strong>Unable to load employees</strong>
          <span>{error}</span>
        </div>
      )}

      <section className="directory-layout">
        <div className="table-panel">
          {loading ? (
            <div className="loading-state">Loading employee records...</div>
          ) : filteredEmployees.length === 0 ? (
            <div className="empty-state">No employees match your search.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Department</th>
                  <th>Email</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.map((employee) => (
                  <tr
                    key={employee.emp_id}
                    className={selected?.emp_id === employee.emp_id ? 'selected-row' : ''}
                    onClick={() => setSelected(employee)}
                  >
                    <td>{employee.emp_id}</td>
                    <td><strong>{employee.name}</strong></td>
                    <td>{employee.department}</td>
                    <td>{employee.email}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <aside className="detail-panel" aria-label="Employee details">
          {selected ? (
            <>
              <div className="avatar" aria-hidden="true">
                {selected.name?.charAt(0).toUpperCase()}
              </div>
              <p className="eyebrow">Employee #{selected.emp_id}</p>
              <h2>{selected.name}</h2>
              <dl>
                <div>
                  <dt>Department</dt>
                  <dd>{selected.department}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{selected.email}</dd>
                </div>
              </dl>
            </>
          ) : (
            <div className="detail-empty">Select an employee</div>
          )}
        </aside>
      </section>

      {showAddForm && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeAddForm()
        }}>
          <section className="employee-dialog" role="dialog" aria-modal="true" aria-labelledby="add-title">
            <div className="dialog-header">
              <div>
                <p className="eyebrow">New record</p>
                <h2 id="add-title">Add Employee</h2>
              </div>
              <button className="icon-button" type="button" onClick={closeAddForm} aria-label="Close">×</button>
            </div>

            <form onSubmit={addEmployee}>
              <label>
                Employee ID
                <input name="emp_id" type="number" min="1" value={form.emp_id} onChange={updateForm} required />
              </label>
              <label>
                Name
                <input name="name" value={form.name} onChange={updateForm} maxLength="100" required />
              </label>
              <label>
                Department
                <input name="department" value={form.department} onChange={updateForm} maxLength="100" required />
              </label>
              <label>
                Email
                <input name="email" type="email" value={form.email} onChange={updateForm} maxLength="200" required />
              </label>

              {formError && <div className="form-error" role="alert">{formError}</div>}

              <div className="dialog-actions">
                <button className="secondary-button" type="button" onClick={closeAddForm} disabled={adding}>Cancel</button>
                <button className="add-button" type="submit" disabled={adding}>{adding ? 'Adding...' : 'Add Employee'}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}

export default App
