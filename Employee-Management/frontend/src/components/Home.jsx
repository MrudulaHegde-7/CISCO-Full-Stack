import { useNavigate } from "react-router-dom";

function Home() {

    const navigate = useNavigate();

    return (
        <div className="home-page">
            <h1>Employee Management System</h1>

            <div className="home-actions">
                <button type="button" onClick={() => navigate("/add")}>
                    Add Employee
                </button>
                <button type="button" className="secondary-button" onClick={() => navigate("/display")}>
                    Display Employees
                </button>
            </div>
        </div>
    );
}

export default Home;