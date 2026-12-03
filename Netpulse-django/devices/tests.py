from django.contrib import admin
from django.core.management import call_command
from django.db import IntegrityError
from django.test import TestCase
from django.urls import reverse

from .models import Device


class DeviceModelAndAdminTests(TestCase):
    def setUp(self):
        self.device = Device.objects.create(
            device_id='NP-TEST-001',
            device_name='Test Router',
            device_type='Router',
            ip_address='10.10.10.1',
            location='Chennai',
        )

    def test_default_status_is_online(self):
        self.assertEqual(self.device.status, 'Online')

    def test_device_id_is_unique(self):
        with self.assertRaises(IntegrityError):
            Device.objects.create(
                device_id='NP-TEST-001', device_name='Duplicate',
                device_type='Switch', ip_address='10.10.10.2', location='Mumbai',
            )

    def test_str_is_readable(self):
        self.assertEqual(str(self.device), 'NP-TEST-001 - Test Router')

    def test_device_is_registered_in_admin(self):
        self.assertIn(Device, admin.site._registry)


class DashboardAndInventoryTests(TestCase):
    def setUp(self):
        Device.objects.create(device_id='NP-1', device_name='Core Router', device_type='Router', ip_address='10.0.0.1', status='Online', location='Chennai')
        Device.objects.create(device_id='NP-2', device_name='Backup Server', device_type='Server', ip_address='10.0.0.2', status='Offline', location='Bengaluru')

    def test_dashboard_counts(self):
        response = self.client.get(reverse('dashboard'))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.context['total_devices'], 2)
        self.assertEqual(response.context['online_devices'], 1)
        self.assertEqual(response.context['offline_devices'], 1)
        self.assertEqual(response.context['location_count'], 2)

    def test_inventory_lists_devices(self):
        response = self.client.get(reverse('device_list'))
        self.assertContains(response, 'Core Router')
        self.assertContains(response, 'Backup Server')

    def test_inventory_search(self):
        response = self.client.get(reverse('device_list'), {'search': 'router'})
        self.assertContains(response, 'Core Router')
        self.assertNotContains(response, 'Backup Server')

    def test_inventory_status_and_type_filters(self):
        response = self.client.get(reverse('device_list'), {'device_type': 'Server', 'status': 'Offline'})
        self.assertContains(response, 'Backup Server')
        self.assertNotContains(response, 'Core Router')

    def test_inventory_empty_state(self):
        response = self.client.get(reverse('device_list'), {'search': 'missing-device'})
        self.assertContains(response, 'No devices match')


class SeedDataTests(TestCase):
    def test_seed_is_idempotent_and_preserves_existing_record(self):
        existing = Device.objects.create(
            device_id='LEARNER-001', device_name='Learner Device',
            device_type='Switch', ip_address='192.168.10.10',
            status='Offline', location='Mumbai',
        )
        call_command('seed_devices')
        call_command('seed_devices')

        self.assertEqual(Device.objects.count(), 16)
        self.assertTrue(Device.objects.filter(pk=existing.pk).exists())
        self.assertEqual(Device.objects.filter(status='Online').count(), 11)
        self.assertEqual(Device.objects.filter(status='Offline').count(), 5)
