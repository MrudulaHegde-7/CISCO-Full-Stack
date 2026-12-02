import { BrowserRouter, Routes, Route } from "react-router-dom";

import Home from "./components/Home";
import AddEmployee from "./components/AddEmployee";
import DisplayComponent from "./components/DisplayComponent";

function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/add" element={<AddEmployee />} />
                <Route
                    path="/display"
                    element={<DisplayComponent />}
                />
            </Routes>
        </BrowserRouter>
    );
}

export default App;