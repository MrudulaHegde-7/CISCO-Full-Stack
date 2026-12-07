# P4 Security Employee API

A FastAPI employee directory with a browser interface and MongoDB storage. Users register an account and sign in before accessing employee records. Passwords are stored as salted PBKDF2 hashes.

## Configure and run

Install MongoDB locally and start its service, or set `MONGODB_URI` to a MongoDB connection string. Then, from this directory:

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
```

Edit `.env` if your MongoDB connection differs from the defaults. Never commit `.env`. Start the API:

```bash
python -m uvicorn main:app --reload
```

Open http://127.0.0.1:8000/ and create an account to sign in. Usernames must be 3 to 50 characters, start with a letter or number, contain at least one letter, and use only letters, numbers, underscores, periods and hyphens. Passwords must be 8 to 128 printable ASCII characters with no spaces, and include an uppercase letter, a lowercase letter, a number and a symbol. Existing accounts can continue to sign in with their existing passwords. The browser keeps credentials in memory until sign-out or refresh.

Employee names must contain at least two characters and a letter, departments must contain a letter, and email addresses must have a valid format. Leading and trailing whitespace is removed from names and departments.

For API access, register with `POST /register`, then use the registered username and password with HTTP Basic authentication. `GET /login` verifies credentials. All employee routes require authentication: `POST /employees`, `GET /employees`, `GET /employees/{employee_id}`, `PUT /employees/{employee_id}`, and `DELETE /employees/{employee_id}`. You can also use http://127.0.0.1:8000/docs. Employee documents are stored in the `employees` collection and accounts in `users`.

Registration is open: anyone who can reach the app can create an account, and all registered users can view and modify the same employee records. This is not an approval or role-based access system.

HTTP Basic credentials are only base64-encoded, not encrypted. Use HTTPS outside local development. If MongoDB is unavailable, registration, login and employee routes return HTTP 503. Existing `API_USERNAME` and `API_PASSWORD` settings no longer grant access; create an account instead.

Run the API tests with `python -m pytest -q`.