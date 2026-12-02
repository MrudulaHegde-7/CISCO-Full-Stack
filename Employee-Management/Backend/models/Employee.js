const mongoose = require("mongoose");

const employeeSchema = new mongoose.Schema({
    employeeId: {
        type: Number,
        required: true,
        unique: true
    },
    name: {
        type: String,
        required: true
    },
    age: Number,
    department: String,
    salary: Number
});

module.exports = mongoose.model("Employee", employeeSchema);