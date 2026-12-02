from datetime import timezone

from sqlalchemy import and_, case, func, or_, select
from sqlalchemy.orm import Session

from app.db.models import AlertRow, DeviceRow
from app.models import (
    AnalyticsAlert,
    DeviceAlertCount,
    DeviceAnalytics,
    DeviceTypeAnalytics,
)


class AnalyticsRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def get_device_analytics(self) -> DeviceAnalytics:
        counts = self.session.execute(
            select(
                func.count(DeviceRow.device_id),
                func.count(case((DeviceRow.status == "online", 1))),
                func.count(case((DeviceRow.status == "offline", 1))),
            )
        ).one()
        grouped = self.session.execute(
            select(DeviceRow.device_type, DeviceRow.status, func.count())
            .where(or_(DeviceRow.status == "online", DeviceRow.status == "offline"))
            .group_by(DeviceRow.device_type, DeviceRow.status)
            .order_by(DeviceRow.device_type, DeviceRow.status)
        ).all()
        by_type: dict[str, dict[str, int]] = {}
        for device_type, status, count in grouped:
            by_type.setdefault(device_type, {"online": 0, "offline": 0})[status] = count

        alert_count = func.count(AlertRow.id)
        per_device = self.session.execute(
            select(DeviceRow.device_id, DeviceRow.name, alert_count.label("alert_count"))
            .outerjoin(AlertRow, DeviceRow.device_id == AlertRow.device_id)
            .group_by(DeviceRow.device_id, DeviceRow.name)
            .order_by(DeviceRow.device_id)
        ).all()
        repeated = self.session.execute(
            select(DeviceRow.device_id, DeviceRow.name, alert_count.label("alert_count"))
            .join(AlertRow, DeviceRow.device_id == AlertRow.device_id)
            .group_by(DeviceRow.device_id, DeviceRow.name)
            .having(alert_count > 1)
            .order_by(alert_count.desc(), DeviceRow.device_id)
        ).all()
        latest_ids = (
            select(AlertRow.id)
            .join(DeviceRow, and_(AlertRow.device_id == DeviceRow.device_id, AlertRow.timestamp.is_not(None)))
            .order_by(AlertRow.timestamp.desc(), AlertRow.id.desc())
            .limit(10)
        )
        latest = self.session.execute(
            select(AlertRow, DeviceRow.name)
            .join(DeviceRow, AlertRow.device_id == DeviceRow.device_id)
            .where(AlertRow.id.in_(latest_ids))
            .order_by(AlertRow.timestamp.desc(), AlertRow.id.desc())
        ).all()

        return DeviceAnalytics(
            total_devices=counts[0],
            online_devices=counts[1],
            offline_devices=counts[2],
            by_type=[DeviceTypeAnalytics(device_type=kind, **values) for kind, values in by_type.items()],
            total_alerts=self.session.scalar(select(func.count(AlertRow.id))) or 0,
            alerts_per_device=[DeviceAlertCount.model_validate(row._mapping) for row in per_device],
            repeated_alert_devices=[DeviceAlertCount.model_validate(row._mapping) for row in repeated],
            latest_alerts=[
                AnalyticsAlert(
                    id=alert.id,
                    device_id=alert.device_id,
                    name=name,
                    message=alert.message,
                    timestamp=alert.timestamp.replace(tzinfo=timezone.utc) if alert.timestamp.tzinfo is None else alert.timestamp,
                )
                for alert, name in latest
            ],
        )