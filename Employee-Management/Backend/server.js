const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");

const connectDB = require("./config/db");

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

// Connect MongoDB
connectDB();

// Employee routes
app.use("/api/employees", require("./routes/employeeRoutes"));

const PORT = process.env.PORT || 5000;
const swaggerUi = require("swagger-ui-express");

const swaggerDocument = {
    openapi: "3.0.0",
    info: {
        title: "Employee Management API",
        version: "1.0.0"
    },
    paths: {
        "/api/employees": {
            get: {
                summary: "Get all employees",
                responses: {
                    200: { description: "List of employees" }
                }
            },
            post: {
                summary: "Add an employee",
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                required: ["employeeId", "name"],
                                properties: {
                                    employeeId: { type: "integer", minimum: 1 },
                                    name: { type: "string" },
                                    age: { type: "integer", minimum: 0, nullable: true },
                                    department: { type: "string", nullable: true },
                                    salary: { type: "number", minimum: 0, nullable: true }
                                }
                            }
                        }
                    }
                },
                responses: {
                    201: { description: "Employee created" },
                    400: { description: "Invalid employee details" },
                    409: { description: "Employee ID already exists" }
                }
            }
        },
        "/api/employees/{id}": {
            get: {
                summary: "Get an employee by employeeId",
                parameters: [{
                    name: "id",
                    in: "path",
                    required: true,
                    schema: { type: "integer" }
                }],
                responses: {
                    200: { description: "Employee found" },
                    404: { description: "Employee not found" }
                }
            },
            put: {
                summary: "Update an employee by employeeId",
                parameters: [{
                    name: "id",
                    in: "path",
                    required: true,
                    schema: { type: "integer" }
                }],
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                required: ["name"],
                                properties: {
                                    name: { type: "string" },
                                    age: { type: "integer", minimum: 0 },
                                    department: { type: "string" },
                                    salary: { type: "number", minimum: 0 }
                                }
                            }
                        }
                    }
                },
                responses: {
                    200: { description: "Employee updated" },
                    400: { description: "Invalid employee details" },
                    404: { description: "Employee not found" }
                }
            },
            delete: {
                summary: "Delete an employee by employeeId",
                parameters: [{
                    name: "id",
                    in: "path",
                    required: true,
                    schema: { type: "integer" }
                }],
                responses: {
                    200: { description: "Employee deleted" },
                    400: { description: "Invalid employee ID" },
                    404: { description: "Employee not found" }
                }
            }
        }
    }
};

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});