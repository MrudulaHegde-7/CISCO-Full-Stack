const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const Employee = require("../models/Employee");
const employeeRoutes = require("./employeeRoutes");

test("POST employees validates input and handles creation and duplicates", async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/employees", employeeRoutes);
    const server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const url = `http://127.0.0.1:${server.address().port}/api/employees`;
    const originalCreate = Employee.create;

    try {
        let created;
        Employee.create = async (employee) => {
            created = employee;
            return employee;
        };
        const post = (body) => fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });

        const invalid = await post({ employeeId: 1, name: " " });
        assert.equal(invalid.status, 400);
        assert.equal(created, undefined);

        const response = await post({ employeeId: 1, name: "  Alex  ", age: 30, department: " IT ", salary: 50000 });
        assert.equal(response.status, 201);
        assert.equal((await response.json()).name, "Alex");
        assert.equal(created.department, "IT");

        Employee.create = async () => { throw Object.assign(new Error(), { code: 11000 }); };
        const duplicate = await post({ employeeId: 1, name: "Alex" });
        assert.equal(duplicate.status, 409);
        assert.equal((await duplicate.json()).message, "Employee ID already exists");
    } finally {
        Employee.create = originalCreate;
        await new Promise((resolve) => server.close(resolve));
    }
});

test("PUT and DELETE employees update or remove an employee by employeeId", async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/employees", employeeRoutes);
    const server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const url = `http://127.0.0.1:${server.address().port}/api/employees`;
    const originalUpdate = Employee.findOneAndUpdate;
    const originalDelete = Employee.findOneAndDelete;

    try {
        let updateQuery;
        Employee.findOneAndUpdate = async (query, update, options) => {
            updateQuery = { query, update, options };
            return { employeeId: query.employeeId, ...update };
        };
        const updated = await fetch(`${url}/12`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "  Morgan  ", age: 28, department: " Design ", salary: 62000 })
        });
        assert.equal(updated.status, 200);
        assert.equal((await updated.json()).name, "Morgan");
        assert.equal(updateQuery.query.employeeId, 12);
        assert.equal(updateQuery.update.department, "Design");
        assert.equal(updateQuery.options.runValidators, true);

        const cleared = await fetch(`${url}/12`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "Morgan", age: null, department: null, salary: null })
        });
        assert.equal(cleared.status, 200);
        assert.equal(updateQuery.update.age, null);
        assert.equal(updateQuery.update.department, null);
        assert.equal(updateQuery.update.salary, null);

        Employee.findOneAndUpdate = async () => null;
        const missing = await fetch(`${url}/12`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "Morgan" })
        });
        assert.equal(missing.status, 404);

        let deletedQuery;
        Employee.findOneAndDelete = async (query) => {
            deletedQuery = query;
            return { employeeId: query.employeeId };
        };
        const deleted = await fetch(`${url}/12`, { method: "DELETE" });
        assert.equal(deleted.status, 200);
        assert.equal(deletedQuery.employeeId, 12);

        const invalidId = await fetch(`${url}/0`, { method: "DELETE" });
        assert.equal(invalidId.status, 400);
    } finally {
        Employee.findOneAndUpdate = originalUpdate;
        Employee.findOneAndDelete = originalDelete;
        await new Promise((resolve) => server.close(resolve));
    }
});