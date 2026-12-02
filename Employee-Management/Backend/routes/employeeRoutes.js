const express = require("express");
const router = express.Router();

const Employee = require("../models/Employee");

router.post("/", async (req, res) => {
    const { employeeId, name, age, department, salary } = req.body || {};

    if (!Number.isInteger(employeeId) || employeeId < 1 ||
        typeof name !== "string" || !name.trim() ||
        (age !== undefined && (!Number.isInteger(age) || age < 0)) ||
        (salary !== undefined && (typeof salary !== "number" || !Number.isFinite(salary) || salary < 0)) ||
        (department !== undefined && typeof department !== "string")) {
        return res.status(400).json({ message: "Please provide valid employee details" });
    }

    try {
        const employee = await Employee.create({
            employeeId,
            name: name.trim(),
            age,
            department: department?.trim(),
            salary
        });
        res.status(201).json(employee);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: "Employee ID already exists" });
        }
        if (error.name === "ValidationError") {
            return res.status(400).json({ message: error.message });
        }
        res.status(500).json({ message: "Unable to add employee" });
    }
});

// GET ALL EMPLOYEES
router.get("/", async (req, res) => {
    try {
        const employees = await Employee.find();
        res.status(200).json(employees);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// GET EMPLOYEE BY ID
router.get("/:id", async (req, res) => {
    try {
        const employee = await Employee.findOne({
            employeeId: Number(req.params.id)
        });

        if (!employee) {
            return res.status(404).json({
                message: "Employee not found"
            });
        }

        res.status(200).json(employee);

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// UPDATE EMPLOYEE BY ID
router.put("/:id", async (req, res) => {
    const employeeId = Number(req.params.id);
    const { name, age, department, salary } = req.body || {};

    if (!Number.isInteger(employeeId) || employeeId < 1 ||
        typeof name !== "string" || !name.trim() ||
        (age !== undefined && age !== null && (!Number.isInteger(age) || age < 0)) ||
        (salary !== undefined && salary !== null && (typeof salary !== "number" || !Number.isFinite(salary) || salary < 0)) ||
        (department !== undefined && department !== null && typeof department !== "string")) {
        return res.status(400).json({ message: "Please provide valid employee details" });
    }

    try {
        const employee = await Employee.findOneAndUpdate(
            { employeeId },
            {
                name: name.trim(),
                age,
                department: department === null ? null : department?.trim(),
                salary
            },
            { new: true, runValidators: true }
        );

        if (!employee) {
            return res.status(404).json({ message: "Employee not found" });
        }

        res.status(200).json(employee);
    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({ message: error.message });
        }
        res.status(500).json({ message: "Unable to update employee" });
    }
});

// DELETE EMPLOYEE BY ID
router.delete("/:id", async (req, res) => {
    const employeeId = Number(req.params.id);
    if (!Number.isInteger(employeeId) || employeeId < 1) {
        return res.status(400).json({ message: "Please provide a valid employee ID" });
    }

    try {
        const employee = await Employee.findOneAndDelete({ employeeId });
        if (!employee) {
            return res.status(404).json({ message: "Employee not found" });
        }

        res.status(200).json({ message: "Employee deleted successfully" });
    } catch (error) {
        res.status(500).json({ message: "Unable to delete employee" });
    }
});

module.exports = router;