from database import employees

seed_employees = [
    {"emp_id": 1, "name": "Alice", "department": "Engineering", "email": "alice@example.com"},
    {"emp_id": 2, "name": "Bob", "department": "Finance", "email": "bob@example.com"},
    {"emp_id": 3, "name": "Charlie", "department": "Sales", "email": "charlie@example.com"},
]

for employee in seed_employees:
    employees.update_one(
        {"emp_id": employee["emp_id"]},
        {"$set": employee},
        upsert=True,
    )

print("Seeded 3 employees")
