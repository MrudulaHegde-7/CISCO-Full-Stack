import { useEffect, useState } from "react";

type TypeCount = { device_type: "router" | "switch" | "server"; online: number; offline: number };
type AlertCount = { device_id: string; name: string; alert_count: number };
type Alert = { id: number; device_id: string; name: string; message: string; timestamp: string };
type AnalyticsData = {
    total_devices: number;
    online_devices: number;
    offline_devices: number;
    by_type: TypeCount[];
    total_alerts: number;
    alerts_per_device: AlertCount[];
    repeated_alert_devices: AlertCount[];
    latest_alerts: Alert[];
};

type AnalyticsResult = { key: number; data: AnalyticsData | null; error: string };

function Analytics({ reloadKey }: { reloadKey: number }) {
    const [result, setResult] = useState<AnalyticsResult | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        let active = true;
        fetch("/analytics/devices", { signal: controller.signal, headers: { Accept: "application/json" } })
            .then(async (response) => {
                if (!response.ok) throw new Error(`The analytics API returned ${response.status}.`);
                return await response.json() as AnalyticsData;
            })
            .then((data) => {
                if (active) setResult({ key: reloadKey, data, error: "" });
            })
            .catch((error: unknown) => {
                if (active && !(error instanceof DOMException && error.name === "AbortError")) {
                    setResult({ key: reloadKey, data: null, error: error instanceof Error ? error.message : "Unable to load analytics." });
                }
            });
        return () => { active = false; controller.abort(); };
    }, [reloadKey]);

    const current = result?.key === reloadKey ? result : null;
    if (!current) return <section className="analytics-state" role="status">Loading analytics...</section>;
    if (current.error || !current.data) return <section className="analytics-state error-panel" role="alert">Analytics unavailable: {current.error}</section>;

    const data = current.data;
    const types = (["router", "switch", "server"] as const).map((deviceType) =>
        data.by_type.find((item) => item.device_type === deviceType) ?? { device_type: deviceType, online: 0, offline: 0 }
    );
    const maxTotal = Math.max(1, ...types.map((item) => item.online + item.offline));

    return (
        <div className="analytics-layout">
            <section className="analytics-section device-analytics" aria-labelledby="device-analytics-title">
                <p className="eyebrow">INVENTORY HEALTH</p>
                <h2 id="device-analytics-title">Device analytics</h2>
                {data.total_devices === 0 ? <p className="analytics-empty">No devices to analyze yet.</p> : (
                    <>
                        <div className="chart-legend"><span><i className="legend-online" />Online</span><span><i className="legend-offline" />Offline</span></div>
                        <div className="bar-list">
                            {types.map((item) => (
                                <div className="bar-row" key={item.device_type}>
                                    <span className="bar-name">{item.device_type}</span>
                                    <div className="bar-track" role="img" aria-label={`${item.device_type}: ${item.online} online, ${item.offline} offline`}>
                                        <span className="bar-online" style={{ width: `${item.online / maxTotal * 100}%` }} />
                                        <span className="bar-offline" style={{ width: `${item.offline / maxTotal * 100}%` }} />
                                    </div>
                                    <span className="bar-count">{item.online} / {item.offline}</span>
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </section>

            <section className="analytics-section alert-analytics" aria-labelledby="alert-analytics-title">
                <p className="eyebrow">ALERT ACTIVITY</p>
                <h2 id="alert-analytics-title">Alert analytics</h2>
                <div className="alert-totals">
                    <div><strong>{data.total_alerts}</strong><span>Total alerts</span></div>
                    <div><strong>{data.repeated_alert_devices.length}</strong><span>Devices with repeated alerts</span></div>
                </div>
                <h3>Repeated-alert devices</h3>
                {data.repeated_alert_devices.length === 0 ? <p className="analytics-empty">No repeated alerts.</p> : (
                    <div className="analytics-table-scroll"><table className="analytics-table"><thead><tr><th scope="col">Device ID</th><th scope="col">Name</th><th scope="col">Alerts</th></tr></thead><tbody>
                        {data.repeated_alert_devices.map((device) => <tr key={device.device_id}><td className="device-id">{device.device_id}</td><td>{device.name}</td><td>{device.alert_count}</td></tr>)}
                    </tbody></table></div>
                )}
                <h3>Latest alerts</h3>
                {data.latest_alerts.length === 0 ? <p className="analytics-empty">No alerts recorded.</p> : (
                    <div className="latest-alerts">{data.latest_alerts.map((alert) => (
                        <article className="latest-alert" key={alert.id}>
                            <div><strong>{alert.name}</strong><span className="device-id">{alert.device_id}</span></div>
                            <p>{alert.message}</p>
                            <time dateTime={alert.timestamp}>{new Date(alert.timestamp).toLocaleString()}</time>
                        </article>
                    ))}</div>
                )}
            </section>
        </div>
    );
}

export default Analytics;