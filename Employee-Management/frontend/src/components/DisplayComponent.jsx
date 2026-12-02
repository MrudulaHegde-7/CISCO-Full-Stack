import { useState } from "react";
import axios from "axios";
import EmployeeManager from "./EmployeeManager";

function DisplayComponent() {

    const [employee, setEmployee] = useState(null);
    const [employeeId, setEmployeeId] = useState("");
    const [error, setError] = useState("");

    // SEARCH EMPLOYEE BY ID
    const searchById = async () => {

        if (!employeeId.trim()) {
            setError("Please enter Employee ID");
            return;
        }

        try {
            setError("");

            const response = await axios.get(
                `http://localhost:5000/api/employees/${employeeId}`
            );

            setEmployee(response.data);

        } catch (error) {
            setEmployee(null);

            if (error.response?.status === 404) {
                setError("Employee not found");
            } else {
                setError("Unable to fetch employee");
            }
        }
    };

    return (
        <div className="display-page">
            <h1>Employee Details</h1>

            <EmployeeManager />

            <hr />
            <h2>Search Employee By ID</h2>

            <input
                type="number"
                placeholder="Enter Employee ID"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
            />

            <button onClick={searchById}>
                Search
            </button>

            {error && <p style={{ color: "red" }}>{error}</p>}

            {/* SINGLE EMPLOYEE */}
            {employee && (
                <div>
                    <h3>Employee Found</h3>

                    <p>ID: {employee.employeeId}</p>
                    <p>Name: {employee.name}</p>
                    <p>Age: {employee.age}</p>
                    <p>Department: {employee.department}</p>
                    <p>Salary: {employee.salary}</p>
                </div>
            )}

        </div>
    );
}

export default DisplayComponent;