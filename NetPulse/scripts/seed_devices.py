from pathlib import Path
import sys

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.db.database import (
    DATABASE_URL,
    create_database_engine,
    create_session_factory,
    initialize_database,
)
from app.db.models import DeviceRow
from app.models import DeviceCreate
from app.repositories.sqlalchemy_device_repository import SQLAlchemyDeviceRepository
from app.services.device_service import DeviceService

DEMO_DEVICES = (
    ("Cisco-Core-Router-01", "router", "192.168.60.11", "online"),
    ("Branch-Router-02", "router", "192.168.60.12", "offline"),
    ("Office-Router-03", "router", "192.168.60.13", "online"),
    ("Edge-Router-04", "router", "192.168.60.14", "online"),
    ("Lab-Router-05", "router", "192.168.60.15", "offline"),
    ("Cisco-Edge-Switch-01", "switch", "10.20.60.21", "online"),
    ("Floor-Switch-02", "switch", "10.20.60.22", "online"),
    ("Branch-Switch-03", "switch", "10.20.60.23", "offline"),
    ("Lab-Switch-04", "switch", "10.20.60.24", "online"),
    ("Access-Switch-05", "switch", "10.20.60.25", "online"),
    ("App-Server-01", "server", "172.16.60.31", "online"),
    ("Database-Server-02", "server", "172.16.60.32", "online"),
    ("Backup-Server-03", "server", "172.16.60.33", "offline"),
    ("File-Server-04", "server", "172.16.60.34", "online"),
    ("Monitoring-Server-05", "server", "172.16.60.35", "online"),
)


def _available_device_id(session: Session, ip_address: str) -> str:
    base_id = f"DEMO-{ip_address.replace('.', '-')}"
    device_id = base_id
    suffix = 2
    while session.get(DeviceRow, device_id) is not None:
        device_id = f"{base_id}-{suffix}"
        suffix += 1
    return device_id


def seed_demo_devices(session: Session) -> tuple[int, int]:
    existing_rows = session.scalars(
        select(DeviceRow).where(
            or_(
                DeviceRow.name.in_([device[0] for device in DEMO_DEVICES]),
                DeviceRow.ip_address.in_([device[2] for device in DEMO_DEVICES]),
            )
        )
    ).all()
    existing_names = {row.name.casefold() for row in existing_rows}
    existing_addresses = {row.ip_address for row in existing_rows}
    service = DeviceService(SQLAlchemyDeviceRepository(session))
    inserted = 0
    skipped = 0

    for name, device_type, ip_address, status in DEMO_DEVICES:
        if name.casefold() in existing_names or ip_address in existing_addresses:
            skipped += 1
            continue

        service.register(
            DeviceCreate(
                device_id=_available_device_id(session, ip_address),
                name=name,
                device_type=device_type,
                ip_address=ip_address,
                status=status,
            )
        )
        existing_names.add(name.casefold())
        existing_addresses.add(ip_address)
        inserted += 1

    return inserted, skipped


def main() -> None:
    engine = create_database_engine(DATABASE_URL)
    initialize_database(engine)
    session = create_session_factory(engine)()
    try:
        inserted, skipped = seed_demo_devices(session)
        session.commit()
        print(f"Inserted: {inserted}; skipped: {skipped}")
    except BaseException:
        session.rollback()
        raise
    finally:
        session.close()
        engine.dispose()


if __name__ == "__main__":
    main()