import { useEffect, useState } from "react";
import axios from "axios";

const employeesUrl = "http://localhost:5000/api/employees";
const emptyDetails = { name: "", age: "", department: "", salary: "" };

function EmployeeManager() {
    const [employees, setEmployees] = useState([]);
    const [editingId, setEditingId] = useState(null);
    const [details, setDetails] = useState(emptyDetails);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const loadEmployees = async () => {
        try {
            setError("");
            const response = await axios.get(employeesUrl);
            setEmployees(response.data);
        } catch {
            setError("Unable to load employees. Check that the API is running.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        axios.get(employeesUrl)
            .then((response) => {
                if (active) setEmployees(response.data);
            })
            .catch(() => {
                if (active) setError("Unable to load employees. Check that the API is running.");
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => { active = false; };
    }, []);

    const startEditing = (employee) => {
        setEditingId(employee.employeeId);
        setDetails({
            name: employee.name || "",
            age: employee.age ?? "",
            department: employee.department || "",
            salary: employee.salary ?? ""
        });
        setError("");
        setMessage("");
    };

    const updateDetails = (event) => {
        const { name, value } = event.target;
        setDetails((current) => ({ ...current, [name]: value }));
    };

    const saveEmployee = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError("");
        setMessage("");

        const employeeDetails = {
            name: details.name.trim(),
            age: details.age === "" ? null : Number(details.age),
            department: details.department.trim() || null,
            salary: details.salary === "" ? null : Number(details.salary)
        };

        try {
            const response = await axios.put(`${employeesUrl}/${editingId}`, employeeDetails);
            setEmployees((current) => current.map((employee) =>
                employee.employeeId === editingId ? response.data : employee
            ));
            setEditingId(null);
            setMessage(`Employee ${editingId} updated.`);
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to update employee");
        } finally {
            setSaving(false);
        }
    };

    const deleteEmployee = async (employeeId) => {
        if (!window.confirm(`Delete employee ${employeeId}?`)) return;

        setError("");
        setMessage("");
        try {
            await axios.delete(`${employeesUrl}/${employeeId}`);
            setEmployees((current) => current.filter((employee) => employee.employeeId !== employeeId));
            if (editingId === employeeId) setEditingId(null);
            setMessage(`Employee ${employeeId} deleted.`);
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to delete employee");
        }
    };

    return (
        <section className="employee-manager" aria-labelledby="employee-manager-title">
            <div className="employee-manager-heading">
                <div>
                    <p className="section-kicker">DIRECTORY</p>
                    <h2 id="employee-manager-title">Manage employees</h2>
                </div>
                <button type="button" className="refresh-button" onClick={loadEmployees} disabled={loading}>
                    Refresh
                </button>
            </div>

            {error && <p className="manager-message manager-error" role="alert">{error}</p>}
            {message && <p className="manager-message manager-success" role="status">{message}</p>}
            {loading ? <p className="manager-empty">Loading employees...</p> : employees.length === 0 ? (
                <p className="manager-empty">No employees yet. Add one to get started.</p>
            ) : (
                <div className="employee-table-wrap">
                    <table className="employee-manager-table">
                        <thead>
                            <tr>
                                <th scope="col">ID</th>
                                <th scope="col">Name</th>
                                <th scope="col">Age</th>
                                <th scope="col">Department</th>
                                <th scope="col">Salary</th>
                                <th scope="col">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {employees.map((employee) => (
                                <tr key={employee._id || employee.employeeId}>
                                    {editingId === employee.employeeId ? (
                                        <>
                                            <td>{employee.employeeId}</td>
                                            <td><input aria-label="Name" name="name" value={details.name} onChange={updateDetails} required /></td>
                                            <td><input aria-label="Age" name="age" type="number" min="0" step="1" value={details.age} onChange={updateDetails} /></td>
                                            <td><input aria-label="Department" name="department" value={details.department} onChange={updateDetails} /></td>
                                            <td><input aria-label="Salary" name="salary" type="number" min="0" step="0.01" value={details.salary} onChange={updateDetails} /></td>
                                            <td className="manager-actions">
                                                <form onSubmit={saveEmployee}>
                                                    <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</button>
                                                </form>
                                                <button type="button" className="text-button" onClick={() => setEditingId(null)}>Cancel</button>
                                            </td>
                                        </>
                                    ) : (
                                        <>
                                            <td>{employee.employeeId}</td>
                                            <td>{employee.name}</td>
                                            <td>{employee.age ?? "-"}</td>
                                            <td>{employee.department || "-"}</td>
                                            <td>{employee.salary ?? "-"}</td>
                                            <td className="manager-actions">
                                                <button type="button" className="text-button" onClick={() => startEditing(employee)}>Edit</button>
                                                <button type="button" className="text-button delete-button" onClick={() => deleteEmployee(employee.employeeId)}>Delete</button>
                                            </td>
                                        </>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}

export default EmployeeManager;