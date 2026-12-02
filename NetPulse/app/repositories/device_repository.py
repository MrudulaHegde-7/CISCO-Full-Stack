from app.models import (
    AlertResponse,
    DeviceCreate,
    DeviceResponse,
    DeviceStatus,
    DeviceType,
)
from app.repositories.contracts import DeviceRepository


class InMemoryDeviceRepository:
    def __init__(self) -> None:
        self._devices: dict[str, DeviceResponse] = {}
        self._alerts: list[AlertResponse] = []

    def add_device(self, device: DeviceCreate) -> DeviceResponse:
        saved_device = DeviceResponse.model_validate(device.model_dump())
        self._devices[saved_device.device_id] = saved_device
        return saved_device.model_copy(deep=True)

    def list_devices(
        self,
        status: DeviceStatus | None = None,
        device_type: DeviceType | None = None,
        search: str | None = None,
        limit: int | None = None,
        offset: int | None = None,
    ) -> list[DeviceResponse]:
        devices = sorted(self._devices.values(), key=lambda device: device.device_id)
        if status is not None:
            devices = [device for device in devices if device.status == status]
        if device_type is not None:
            devices = [device for device in devices if device.device_type == device_type]
        if search and search.strip():
            term = search.strip().casefold()
            devices = [
                device for device in devices
                if any(
                    term in value.casefold()
                    for value in (device.device_id, device.name, device.ip_address)
                )
            ]
        if limit is not None or offset is not None:
            start = offset or 0
            devices = devices[start:] if limit is None else devices[start:start + limit]
        return [device.model_copy(deep=True) for device in devices]

    def get_device(self, device_id: str) -> DeviceResponse | None:
        device = self._devices.get(device_id)
        return device.model_copy(deep=True) if device is not None else None

    def update_status(
        self, device_id: str, status: DeviceStatus
    ) -> DeviceResponse | None:
        device = self._devices.get(device_id)
        if device is None:
            return None

        updated_device = device.model_copy(update={"status": status}, deep=True)
        self._devices[device_id] = updated_device
        return updated_device.model_copy(deep=True)

    def save_alert(self, alert: AlertResponse) -> AlertResponse:
        saved_alert = alert.model_copy(deep=True)
        self._alerts.append(saved_alert)
        return saved_alert.model_copy(deep=True)

    def list_alerts(self) -> list[AlertResponse]:
        return [alert.model_copy(deep=True) for alert in self._alerts]