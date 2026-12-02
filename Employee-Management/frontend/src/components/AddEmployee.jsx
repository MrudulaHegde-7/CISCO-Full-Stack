import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

const emptyEmployee = { employeeId: "", name: "", age: "", department: "", salary: "" };

function validateEmployee(employee) {
    const errors = {};
    const isWholeNumber = (value) => /^\d+$/.test(value) && Number.isSafeInteger(Number(value));

    if (!employee.employeeId) {
        errors.employeeId = "Employee ID is required";
    } else if (!isWholeNumber(employee.employeeId) || Number(employee.employeeId) < 1) {
        errors.employeeId = "Enter a positive whole number";
    }
    if (!employee.name.trim()) {
        errors.name = "Name is required";
    }
    if (employee.age !== "" && !isWholeNumber(employee.age)) {
        errors.age = "Enter a non-negative whole number";
    }
    if (employee.department !== "" && !employee.department.trim()) {
        errors.department = "Department cannot contain only spaces";
    }
    if (employee.salary !== "" &&
        (!/^\d+(\.\d+)?$/.test(employee.salary) || !Number.isFinite(Number(employee.salary)))) {
        errors.salary = "Enter a non-negative number";
    }
    return errors;
}

function AddEmployee() {
    const navigate = useNavigate();
    const [employee, setEmployee] = useState(emptyEmployee);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [touched, setTouched] = useState({});
    const errors = validateEmployee(employee);

    const updateEmployee = (event) => {
        const { name, value } = event.target;
        setEmployee((current) => ({ ...current, [name]: value }));
        setTouched((current) => ({ ...current, [name]: true }));
        setMessage("");
        setError("");
    };

    const touchField = (event) => {
        setTouched((current) => ({ ...current, [event.target.name]: true }));
    };

    const addEmployee = async (event) => {
        event.preventDefault();
        setTouched(Object.fromEntries(Object.keys(emptyEmployee).map((field) => [field, true])));
        setMessage("");
        setError("");
        if (Object.keys(errors).length > 0) {
            return;
        }

        setSaving(true);
        const details = {
            employeeId: Number(employee.employeeId),
            name: employee.name.trim(),
            ...(employee.age !== "" && { age: Number(employee.age) }),
            ...(employee.department.trim() && { department: employee.department.trim() }),
            ...(employee.salary !== "" && { salary: Number(employee.salary) })
        };

        try {
            await axios.post("http://localhost:5000/api/employees", details);
            setEmployee(emptyEmployee);
            setTouched({});
            setMessage("Employee added successfully");
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to add employee");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="home-page">
            <h1>Employee Management System</h1>
            <button type="button" className="secondary-button" onClick={() => navigate("/")}>
                Back to Home
            </button>
            <section className="employee-form-section">
                <h2>Add Employee</h2>
                <form onSubmit={addEmployee} noValidate>
                    <div className="form-grid">
                        <label>
                            Employee ID <span>Required</span>
                            <input name="employeeId" type="text" inputMode="numeric" required value={employee.employeeId} onChange={updateEmployee} onBlur={touchField} aria-invalid={Boolean(touched.employeeId && errors.employeeId)} aria-describedby={touched.employeeId && errors.employeeId ? "employeeId-error" : undefined} />
                            {touched.employeeId && errors.employeeId && <span className="field-error" id="employeeId-error">{errors.employeeId}</span>}
                        </label>
                        <label>
                            Name <span>Required</span>
                            <input name="name" type="text" required value={employee.name} onChange={updateEmployee} onBlur={touchField} aria-invalid={Boolean(touched.name && errors.name)} aria-describedby={touched.name && errors.name ? "name-error" : undefined} />
                            {touched.name && errors.name && <span className="field-error" id="name-error">{errors.name}</span>}
                        </label>
                        <label>
                            Age
                            <input name="age" type="text" inputMode="numeric" value={employee.age} onChange={updateEmployee} onBlur={touchField} aria-invalid={Boolean(touched.age && errors.age)} aria-describedby={touched.age && errors.age ? "age-error" : undefined} />
                            {touched.age && errors.age && <span className="field-error" id="age-error">{errors.age}</span>}
                        </label>
                        <label>
                            Department
                            <input name="department" type="text" value={employee.department} onChange={updateEmployee} onBlur={touchField} aria-invalid={Boolean(touched.department && errors.department)} aria-describedby={touched.department && errors.department ? "department-error" : undefined} />
                            {touched.department && errors.department && <span className="field-error" id="department-error">{errors.department}</span>}
                        </label>
                        <label>
                            Salary
                            <input name="salary" type="text" inputMode="decimal" value={employee.salary} onChange={updateEmployee} onBlur={touchField} aria-invalid={Boolean(touched.salary && errors.salary)} aria-describedby={touched.salary && errors.salary ? "salary-error" : undefined} />
                            {touched.salary && errors.salary && <span className="field-error" id="salary-error">{errors.salary}</span>}
                        </label>
                    </div>
                    <button type="submit" disabled={saving}>{saving ? "Adding..." : "Add Employee"}</button>
                    {message && <p className="form-success" role="status">{message}</p>}
                    {error && <p className="form-error" role="alert">{error}</p>}
                </form>
            </section>
        </div>
    );
}

export default AddEmployee;