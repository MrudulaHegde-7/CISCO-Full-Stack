from datetime import datetime, timezone

import pytest
from sqlalchemy import func, select

from app.db.database import (
    create_database_engine,
    create_session_factory,
    initialize_database,
)
from app.db.models import AlertRow, DeviceRow
from app.models import DeviceCreate
from app.repositories.sqlalchemy_device_repository import SQLAlchemyDeviceRepository
from app.services.device_service import DeviceService
from scripts.seed_devices import seed_demo_devices
from scripts.seed_alerts import backup_database, cleanup_demo_alerts, seed_demo_alerts


def test_seed_is_idempotent_and_preserves_unrelated_devices(tmp_path) -> None:
    engine = create_database_engine(f"sqlite:///{tmp_path / 'seed.db'}")
    initialize_database(engine)
    session = create_session_factory(engine)()
    try:
        DeviceService(SQLAlchemyDeviceRepository(session)).register(
            DeviceCreate(
                device_id="ORIGINAL-1",
                name="Original device",
                device_type="router",
                ip_address="192.168.60.99",
                status="online",
            )
        )
        session.commit()

        assert seed_demo_devices(session) == (15, 0)
        session.commit()
        assert seed_demo_devices(session) == (0, 15)
        session.commit()

        assert session.get(DeviceRow, "ORIGINAL-1").name == "Original device"
        assert session.scalar(select(func.count()).select_from(DeviceRow)) == 16
    finally:
        session.close()
        engine.dispose()


def test_alert_seed_backup_repeat_and_cleanup_preserve_data(tmp_path) -> None:
    database_path = tmp_path / "seed.db"
    engine = create_database_engine(f"sqlite:///{database_path}")
    initialize_database(engine)
    session = create_session_factory(engine)()
    try:
        with pytest.raises(ValueError, match="No devices"):
            seed_demo_alerts(session)
        session.add(DeviceRow(device_id="ORIGINAL", name="Original", device_type="router", ip_address="192.168.1.1", status="offline"))
        session.add(AlertRow(device_id="ORIGINAL", message="Existing alert", timestamp=datetime.now(timezone.utc)))
        session.commit()
        backup_path = backup_database(database_path)

        inserted, skipped = seed_demo_alerts(session)
        session.commit()
        assert len(inserted) == 4 and skipped == []
        inserted_again, skipped_again = seed_demo_alerts(session)
        session.commit()
        assert inserted_again == [] and skipped_again == inserted
        assert session.scalar(select(func.count()).select_from(AlertRow)) == 5
        assert set(cleanup_demo_alerts(session)) == set(inserted)
        session.commit()
        assert session.scalar(select(func.count()).select_from(AlertRow)) == 1
        assert session.scalar(select(AlertRow.message)) == "Existing alert"
        assert session.get(DeviceRow, "ORIGINAL").status == "offline"

        backup_engine = create_database_engine(f"sqlite:///{backup_path}")
        with create_session_factory(backup_engine)() as backup_session:
            assert backup_session.scalar(select(func.count()).select_from(AlertRow)) == 1
            assert backup_session.get(DeviceRow, "ORIGINAL").status == "offline"
        backup_engine.dispose()
    finally:
        session.close()
        engine.dispose()