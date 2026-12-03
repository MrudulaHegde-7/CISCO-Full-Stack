from django.core.management.base import BaseCommand

from devices.models import Device


DEVICES = [
    ('NP-RTR-001', 'Chennai Core Router', 'Router', '10.10.1.1', 'Online', 'Chennai'),
    ('NP-RTR-002', 'Bengaluru Edge Router', 'Router', '10.10.2.1', 'Online', 'Bengaluru'),
    ('NP-RTR-003', 'Hyderabad Branch Router', 'Router', '10.10.3.1', 'Offline', 'Hyderabad'),
    ('NP-RTR-004', 'Coimbatore Access Router', 'Router', '10.10.4.1', 'Online', 'Coimbatore'),
    ('NP-RTR-005', 'Mumbai Distribution Router', 'Router', '10.10.5.1', 'Online', 'Mumbai'),
    ('NP-SW-001', 'Chennai Floor Switch', 'Switch', '10.20.1.10', 'Online', 'Chennai'),
    ('NP-SW-002', 'Bengaluru Floor Switch', 'Switch', '10.20.2.10', 'Offline', 'Bengaluru'),
    ('NP-SW-003', 'Hyderabad Floor Switch', 'Switch', '10.20.3.10', 'Online', 'Hyderabad'),
    ('NP-SW-004', 'Coimbatore Floor Switch', 'Switch', '10.20.4.10', 'Online', 'Coimbatore'),
    ('NP-SW-005', 'Mumbai Floor Switch', 'Switch', '10.20.5.10', 'Offline', 'Mumbai'),
    ('NP-SRV-001', 'Chennai Monitoring Server', 'Server', '10.30.1.20', 'Online', 'Chennai'),
    ('NP-SRV-002', 'Bengaluru Database Server', 'Server', '10.30.2.20', 'Online', 'Bengaluru'),
    ('NP-SRV-003', 'Hyderabad Application Server', 'Server', '10.30.3.20', 'Offline', 'Hyderabad'),
    ('NP-SRV-004', 'Coimbatore Backup Server', 'Server', '10.30.4.20', 'Online', 'Coimbatore'),
    ('NP-SRV-005', 'Mumbai Virtualization Server', 'Server', '10.30.5.20', 'Online', 'Mumbai'),
]


class Command(BaseCommand):
    help = 'Seed 15 predefined NetPulse devices without overwriting existing records.'

    def handle(self, *args, **options):
        created_count = 0
        existing_count = 0

        for device_id, name, device_type, ip_address, status, location in DEVICES:
            _, created = Device.objects.get_or_create(
                device_id=device_id,
                defaults={
                    'device_name': name,
                    'device_type': device_type,
                    'ip_address': ip_address,
                    'status': status,
                    'location': location,
                },
            )
            if created:
                created_count += 1
            else:
                existing_count += 1

        current_total = Device.objects.count()
        self.stdout.write(self.style.SUCCESS(
            f'Created: {created_count}; Existing: {existing_count}; Current total: {current_total}'
        ))
