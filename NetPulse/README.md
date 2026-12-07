# NetPulse

NetPulse is a small modular FastAPI network-device monitoring API. It stores devices and offline-transition alerts in a local SQLite database at `netpulse.db` in the project working directory. Data persists when the server restarts. The simulated probe does not contact devices.

Activate the project's existing virtual environment and install the dependencies, then run these commands from this directory:

```bash
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
python -m pytest -q
```

Open http://127.0.0.1:8000/docs for the API documentation.

## Hands-on 2: Python Backend Fundamentals

This is the in-memory stage of the capstone. It introduces the `DeviceRepository` protocol, `DeviceService`, device summaries, centralized 404/409 errors, and the simulated asynchronous probe. In this stage, data resets when the process restarts; the current application has since advanced to persistent SQLite storage in Hands-on 3.

The original API workflow uses `POST /devices`, `GET /devices`, `GET /devices/{device_id}`, `PATCH /devices/{device_id}/status`, `GET /devices/summary`, `GET /devices/{device_id}/probe`, `GET /alerts`, and `GET /health`. A device changing from online to offline creates one alert; repeating the offline update does not create another. The probe is simulated and does not change device state.

Run the tests from this directory with `python -m pytest -q`. The historical in-memory implementation should be tested with fresh repositories; current database-backed tests use isolated temporary SQLite files.

## Hands-on 3: Database Integration and Python Runtime

The current application replaces the in-memory repository with a SQLAlchemy repository backed by `netpulse.db`. The existing repository contract, service rules, response schemas, and API error behavior remain in place. Request-scoped `get_session()` commits successful work, rolls back failures, and closes the session. A status transition and its offline alert are persisted in the same transaction.

The app creates missing tables on startup and keeps data across restarts. Do not delete `netpulse.db` to reset the walkthrough unless its contents are disposable. Database tests use temporary SQLite files, so they do not mutate the running application's records.

Verify persistence and behavior with `python -m pytest -q`, then use `/docs` to register a fresh device, retrieve it, update it to offline, and check `/alerts` for exactly one alert. `GET /devices/{device_id}/probe` remains simulated and non-mutating. The isolated CRUD example, `python -m examples.sqlite_crud_demo`, demonstrates deletion using a temporary database; the public API has no DELETE endpoint.

Uvicorn serves the FastAPI ASGI application. ASGI supports async endpoints such as the simulated probe. Database routes use synchronous SQLAlchemy sessions and synchronous route handlers, so FastAPI can run those database operations in its thread pool instead of blocking the async event loop. This differs from the older synchronous WSGI request model.

## Hands-on 4: Structured Logging and Request Tracing

NetPulse emits one JSON object per application event to `logs/netpulse.jsonl`; Uvicorn startup and access output remain plain text. INFO events record successful workflow activity, WARNING events record handled 404/409 domain errors, and ERROR events record unexpected failures with a stack trace. Request completion records include the method, route path, status code, duration, and request ID.

Each request accepts a validated `X-Request-ID` containing 1–64 letters, digits, underscores, or hyphens, or receives a generated ID. The same ID is returned in the response header and included in request-scoped events. `request_id` correlates one HTTP request; `device_id` identifies the affected inventory record. Do not log request bodies, credentials, personal data, or whole exception messages. The redaction processor masks exact top-level fields named `password`, `token`, `api_key`, `authorization`, and `secret` (case-insensitive); it is a last-resort safety net, not permission to log sensitive data.

Try a request with an explicit ID and inspect its response header and JSON log events:

```bash
curl -i http://127.0.0.1:8000/devices/RTR-201 \
	-H "X-Request-ID: lab-trace-201"
```

For a status transition, use a fresh device ID and send `PATCH /devices/{device_id}/status` with `{"status":"offline"}` and the same request ID. Confirm that `device_status_changed`, `offline_alert_created`, and `request_completed` share the ID, and that repeating the offline update creates no second alert. Run `python -m pytest -q` to verify middleware, redaction, and business behavior against isolated test data.

## Hands-on 5

`GET /devices` accepts optional `status`, `device_type`, `search`, `limit`, and `offset` query parameters. Search matches device IDs, names, and IP addresses. Results are ordered by `device_id`; without pagination parameters, all matches are returned. `limit` must be between 1 and 100. Supplying `offset` without `limit` uses the default page size of 20.

Seed the 15 repeatable demo devices from the NetPulse project directory:

```bash
../.venv/bin/python scripts/seed_devices.py
```

The seed script skips rows that already match a demo name or IP address, generates stable string IDs from IP addresses, and reports inserted/skipped totals. It does not update or delete existing devices.

Run the React dashboard in a second terminal from the project directory:

```bash
cd frontend
npm install
npm run build
npm run dev
```

The Vite development server proxies `/devices` to `http://127.0.0.1:8000`; keep the FastAPI server running while using the dashboard.

## Hands-on 6

Use **Add Device** on the dashboard to register a device. The API requires a unique `device_id`, a nonempty `name`, a `device_type` of `router`, `switch`, or `server`, and a valid IPv4 `ip_address`. `status` is optional and defaults to `online`. Duplicate device IDs return HTTP 409; invalid input returns HTTP 422.

The dashboard sends its search, status, and device-type filters to `GET /devices`. For example, `/devices?search=Cisco&status=online&device_type=router` returns matching online routers. Clear Filters restores the full table; summary cards always show counts for the full inventory.

## Hands-on 7

`GET /analytics/devices` uses SQLite aggregations and joins to return device totals, online/offline counts by type, alert counts per device, devices with more than one alert, and the ten latest alerts. The alert total includes all alert rows; device counts and latest alerts join to existing devices, so unmatched alert rows are excluded from those lists. The schema links `alerts.device_id` to `devices.device_id` without a declared foreign key. Results are ordered deterministically by device ID or by timestamp and alert ID.

The dashboard fetches these analytics independently of inventory filters and refreshes them after registration or when Refresh is selected. SQLite's query planner uses the device primary-key index and an automatic index for the outer join; the small alerts table is scanned and SQLite uses temporary B-trees for grouping and ordering. No permanent index is added for this demo-sized dataset.

From the NetPulse project directory, seed or remove only the four explicitly marked demo alerts:

```bash
../.venv/bin/python scripts/seed_alerts.py
../.venv/bin/python scripts/seed_alerts.py
../.venv/bin/python scripts/seed_alerts.py --cleanup
```

The first two commands seed missing demo alerts and demonstrate idempotence; the last removes only those marked rows. Each command creates a consistent SQLite backup under `backups/` before writing. Existing devices and unmarked alerts are never modified. Keep backups private and out of source archives.

Run the isolated CRUD demonstration with `python -m examples.sqlite_crud_demo`. It creates a temporary SQLite database, demonstrates Create, Read, Update, and Delete, and removes that database when it exits. It does not modify `netpulse.db` or add a public DELETE endpoint.

FastAPI generates `/openapi.json` from the declared routes, request and response models, status codes, and documentation metadata. Swagger UI at `/docs` reads that schema to display the interactive API reference.

The routes handle HTTP requests and translate service errors to HTTP responses. The service applies registration and status-transition rules. The repository owns database reads and writes, and the event function records an alert when an existing device first changes from online to offline. The request-scoped SQLAlchemy session commits once after a successful request and rolls back if an exception occurs, so the status change and its alert are atomic.

Uvicorn is the ASGI server that runs the FastAPI ASGI application. ASGI supports asynchronous endpoints such as the simulated probe. The database routes use synchronous SQLAlchemy sessions and synchronous route handlers, allowing FastAPI to run those database operations in its thread pool rather than blocking the async event loop. This differs from the older synchronous WSGI interface, which does not provide ASGI's native async request model.

Application events are appended as one JSON object per line to `logs/netpulse.jsonl`; Uvicorn startup and access messages remain plain text in the server terminal. The request ID correlates events from one HTTP request, while the device ID identifies the affected network device. INFO records successful workflow events, WARNING records handled 404/409 domain errors, and ERROR records unexpected failures with a stack trace that omits exception messages. The log rotates at 5 MB and retains three backups.

Do not log request bodies, credentials, personal data, or whole exception messages. A final redaction processor masks exact top-level fields named `password`, `token`, `api_key`, `authorization`, and `secret` (case-insensitive); it is only a safety net and does not inspect nested objects. Clients may supply a 1-64 character request ID using letters, numbers, `_`, or `-`; invalid values are replaced with a generated ID.