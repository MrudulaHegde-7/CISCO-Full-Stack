from django.db.models import Count, Q
from django.shortcuts import render

from .models import Device


def dashboard(request):
    total = Device.objects.count()
    online = Device.objects.filter(status=Device.Status.ONLINE).count()
    offline = Device.objects.filter(status=Device.Status.OFFLINE).count()
    locations = Device.objects.values('location').distinct().count()

    return render(request, 'devices/dashboard.html', {
        'total_devices': total,
        'online_devices': online,
        'offline_devices': offline,
        'location_count': locations,
    })


def device_list(request):
    devices = Device.objects.all()

    search = request.GET.get('search', '').strip()
    device_type = request.GET.get('device_type', '').strip()
    status = request.GET.get('status', '').strip()

    if search:
        devices = devices.filter(
            Q(device_name__icontains=search)
            | Q(device_id__icontains=search)
            | Q(ip_address__icontains=search)
            | Q(location__icontains=search)
        )
    if device_type:
        devices = devices.filter(device_type=device_type)
    if status:
        devices = devices.filter(status=status)

    return render(request, 'devices/device_list.html', {
        'devices': devices,
        'search': search,
        'selected_type': device_type,
        'selected_status': status,
        'device_types': Device.DeviceType.choices,
        'statuses': Device.Status.choices,
    })
