import argparse
from datetime import datetime, timedelta, timezone
from pathlib import Path
import sqlite3
import sys

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from sqlalchemy import delete, select
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.db.database import DATABASE_URL, create_database_engine, create_session_factory
from app.db.models import AlertRow, DeviceRow

DEMO_MESSAGES = (
    "[NetPulse Hands-on 7 DEMO 1/4] Repeated connectivity interruption.",
    "[NetPulse Hands-on 7 DEMO 2/4] Repeated connectivity interruption.",
    "[NetPulse Hands-on 7 DEMO 3/4] Device health check reported a warning.",
    "[NetPulse Hands-on 7 DEMO 4/4] Device health check reported a warning.",
)


def seed_demo_alerts(session: Session) -> tuple[list[int], list[int]]:
    devices = session.scalars(select(DeviceRow.device_id).order_by(DeviceRow.device_id)).all()
    if not devices:
        raise ValueError("No devices exist; register a device before seeding alerts.")
    existing = {
        row.message: row.id
        for row in session.scalars(select(AlertRow).where(AlertRow.message.in_(DEMO_MESSAGES)))
    }
    inserted: list[int] = []
    skipped: list[int] = []
    now = datetime.now(timezone.utc)
    for index, message in enumerate(DEMO_MESSAGES):
        if message in existing:
            skipped.append(existing[message])
            continue
        device_index = (0, 0, 1, 2)[index] % len(devices)
        alert = AlertRow(
            device_id=devices[device_index],
            message=message,
            timestamp=now - timedelta(minutes=len(DEMO_MESSAGES) - index),
        )
        session.add(alert)
        session.flush()
        inserted.append(alert.id)
    return inserted, skipped


def cleanup_demo_alerts(session: Session) -> list[int]:
    ids = list(session.scalars(select(AlertRow.id).where(AlertRow.message.in_(DEMO_MESSAGES))))
    session.execute(delete(AlertRow).where(AlertRow.message.in_(DEMO_MESSAGES)))
    return ids


def backup_database(database_path: Path) -> Path:
    if not database_path.is_file():
        raise FileNotFoundError(f"Database not found: {database_path}")
    backup_dir = database_path.parent / "backups"
    backup_dir.mkdir(exist_ok=True)
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    backup_path = backup_dir / f"netpulse-before-alert-demo-{timestamp}.db"
    with sqlite3.connect(database_path.as_uri() + "?mode=ro", uri=True) as source:
        with sqlite3.connect(backup_path) as destination:
            source.backup(destination)
    return backup_path


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed or remove only NetPulse Hands-on 7 demo alerts.")
    parser.add_argument("--cleanup", action="store_true", help="Remove only the marked demo alerts.")
    args = parser.parse_args()
    url = make_url(DATABASE_URL)
    if url.drivername != "sqlite" or not url.database or url.database == ":memory:":
        raise ValueError("A file-backed SQLite database is required.")
    database_path = Path(url.database).resolve()
    backup_path = backup_database(database_path)
    print(f"Backup: {backup_path}")
    engine = create_database_engine(DATABASE_URL)
    session = create_session_factory(engine)()
    try:
        session.connection().exec_driver_sql("BEGIN IMMEDIATE")
        if args.cleanup:
            ids = cleanup_demo_alerts(session)
            session.commit()
            print(f"Removed: {len(ids)}; IDs: {ids}")
        else:
            inserted, skipped = seed_demo_alerts(session)
            session.commit()
            print(f"Inserted: {len(inserted)}; skipped: {len(skipped)}")
            print(f"Inserted IDs: {inserted}; existing IDs: {skipped}")
    except BaseException:
        session.rollback()
        raise
    finally:
        session.close()
        engine.dispose()


if __name__ == "__main__":
    main()