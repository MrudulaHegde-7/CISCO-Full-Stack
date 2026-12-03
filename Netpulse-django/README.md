# NetPulse Django

Independent Django implementation of the NetPulse network-monitoring scenario. It uses Django ORM, SQLite, Django Admin and server-rendered templates. It does not use React, FastAPI, DRF or any previous NetPulse database.

## Setup

Linux/macOS:

```bash
cd Netpulse-django
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 127.0.0.1:8085
```

Windows PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 127.0.0.1:8085
```

Do not commit credentials or share passwords.

## URLs

- Dashboard: http://127.0.0.1:8085/
- Inventory: http://127.0.0.1:8085/devices/
- Admin: http://127.0.0.1:8085/admin/

## Seed data

Run once or repeatedly:

```bash
python manage.py seed_devices
python manage.py seed_devices
```

The command inserts 15 predefined devices using `get_or_create(device_id=..., defaults=...)`; it never overwrites or deletes existing learner records. Fresh-database totals are 15 devices, 11 online, 4 offline and 5 locations. The second run inserts 0 additional records.

## Django ORM examples

```python
from devices.models import Device

Device.objects.all()
Device.objects.count()
Device.objects.filter(status='Online')
Device.objects.filter(device_type='Router')
Device.objects.filter(location='Chennai')
Device.objects.filter(device_name__icontains='server')
```

These ORM queries translate into SQL SELECT statements against `db.sqlite3`.

## MTV request flow

Browser -> URL route -> Django view -> Device model/ORM -> SQLite -> Django template -> browser.

## Verification

```bash
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py test
python manage.py showmigrations devices
```

## Screenshot checklist

- Django Admin Devices list and Add/Change controls
- Dashboard totals
- Inventory with search and device type/status filters
- Empty inventory state before seeding
- First and second seed command output
- Passing test output
