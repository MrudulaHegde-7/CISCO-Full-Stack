import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Analytics from "./Analytics";

type DeviceType = "router" | "switch" | "server";
type DeviceStatus = "online" | "offline";

type Device = {
    device_id: string;
    name: string;
    device_type: DeviceType;
    ip_address: string;
    status: DeviceStatus;
};

function App() {
    const [devices, setDevices] = useState<Device[] | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);
    const [showForm, setShowForm] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState("");
    const [success, setSuccess] = useState("");
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [typeFilter, setTypeFilter] = useState("");
    const [filterResult, setFilterResult] = useState<{ key: string; devices: Device[] | null; error: string } | null>(null);

    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (statusFilter) params.set("status", statusFilter);
    if (typeFilter) params.set("device_type", typeFilter);
    const query = params.toString();
    const filterKey = `${reloadKey}:${query}`;

    useEffect(() => {
        const controller = new AbortController();
        let active = true;

        fetch("/devices", { signal: controller.signal, headers: { Accept: "application/json" } })
            .then(async (response) => {
                if (!response.ok) {
                    throw new Error(`The device API returned ${response.status}.`);
                }
                const payload: unknown = await response.json();
                if (!Array.isArray(payload)) {
                    throw new Error("The device API returned an unexpected response.");
                }
                return payload as Device[];
            })
            .then((result) => {
                if (active) setDevices(result);
            })
            .catch((requestError: unknown) => {
                if (active && !(requestError instanceof DOMException && requestError.name === "AbortError")) {
                    setError(requestError instanceof Error ? requestError.message : "Unable to load devices.");
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
            controller.abort();
        };
    }, [reloadKey]);

    useEffect(() => {
        if (!query) return;
        const controller = new AbortController();
        let active = true;
        const key = `${reloadKey}:${query}`;

        fetch(`/devices?${query}`, { signal: controller.signal, headers: { Accept: "application/json" } })
            .then(async (response) => {
                if (!response.ok) throw new Error(`The device API returned ${response.status}.`);
                const payload: unknown = await response.json();
                if (!Array.isArray(payload)) throw new Error("The device API returned an unexpected response.");
                return payload as Device[];
            })
            .then((result) => {
                if (active) setFilterResult({ key, devices: result, error: "" });
            })
            .catch((requestError: unknown) => {
                if (active && !(requestError instanceof DOMException && requestError.name === "AbortError")) {
                    setFilterResult({ key, devices: null, error: requestError instanceof Error ? requestError.message : "Unable to load devices." });
                }
            });

        return () => {
            active = false;
            controller.abort();
        };
    }, [query, reloadKey]);

    const total = devices?.length;
    const online = devices?.filter((device) => device.status === "online").length;
    const offline = devices?.filter((device) => device.status === "offline").length;
    const currentFilterResult = filterResult?.key === filterKey ? filterResult : null;
    const inventoryLoading = loading || (!!query && !currentFilterResult);
    const inventoryError = error || (query ? currentFilterResult?.error : "") || "";
    const visibleDevices = query ? currentFilterResult?.devices : devices;

    const refresh = () => {
        setError("");
        setLoading(true);
        setReloadKey((current) => current + 1);
    };

    const addDevice = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        const device = {
            device_id: String(values.get("device_id") ?? "").trim(),
            name: String(values.get("name") ?? "").trim(),
            device_type: String(values.get("device_type") ?? ""),
            ip_address: String(values.get("ip_address") ?? "").trim(),
        };
        const octets = device.ip_address.split(".");
        if (!device.device_id || !device.name || !device.device_type) {
            setFormError("Enter a device ID, name, and type.");
            return;
        }
        if (octets.length !== 4 || octets.some((octet) => !/^(0|[1-9]\d{0,2})$/.test(octet) || Number(octet) > 255)) {
            setFormError("Enter a valid IPv4 address, such as 192.168.80.10.");
            return;
        }

        setFormError("");
        setSubmitting(true);
        try {
            const response = await fetch("/devices", {
                method: "POST",
                headers: { Accept: "application/json", "Content-Type": "application/json" },
                body: JSON.stringify(device),
            });
            if (!response.ok) {
                const payload: unknown = await response.json().catch(() => null);
                const detail = payload && typeof payload === "object" && "detail" in payload ? payload.detail : null;
                if (typeof detail === "string") throw new Error(detail);
                if (response.status === 422) throw new Error("Check the device details and try again.");
                throw new Error(`Unable to add device (HTTP ${response.status}).`);
            }
            setShowForm(false);
            setSuccess(`${device.name} was added to the inventory.`);
            refresh();
        } catch (requestError: unknown) {
            setFormError(requestError instanceof TypeError ? "Unable to reach the device API. Check your connection and try again." : requestError instanceof Error ? requestError.message : "Unable to add device.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="app-shell">
            <header className="topbar">
                <div className="topbar-inner">
                    <a className="brand" href="/" aria-label="NetPulse home">
                        <span className="brand-mark" aria-hidden="true">N</span>
                        <span>NetPulse</span>
                    </a>
                    <div className="topbar-context">
                        <span className="context-dot" aria-hidden="true" />
                        <span>NETWORK OPERATIONS</span>
                    </div>
                </div>
            </header>

            <main className="dashboard">
                <section className="page-heading" aria-labelledby="page-title">
                    <div>
                        <p className="eyebrow">INVENTORY / DEVICES</p>
                        <h1 id="page-title">Network device inventory</h1>
                        <p className="page-description">Live status and address details for registered network assets.</p>
                    </div>
                    <div className="heading-actions">
                        <button className="refresh-button" type="button" onClick={refresh} disabled={loading}>
                            <span aria-hidden="true">↻</span>
                            {loading ? "Loading" : "Refresh"}
                        </button>
                        <button className="primary-button" type="button" onClick={() => { setSuccess(""); setFormError(""); setShowForm(true); }} disabled={showForm}>
                            <span aria-hidden="true">+</span> Add Device
                        </button>
                    </div>
                </section>

                {success && <p className="success-message" role="status">{success}</p>}
                {showForm && (
                    <section className="registration-section" aria-labelledby="registration-title">
                        <div className="registration-heading">
                            <h2 id="registration-title">Add device</h2>
                            <button className="close-button" type="button" aria-label="Close add device form" onClick={() => setShowForm(false)} disabled={submitting}>×</button>
                        </div>
                        <form onSubmit={addDevice}>
                            <div className="form-grid">
                                <label>Device ID<input name="device_id" required autoFocus autoComplete="off" placeholder="RTR-106" /></label>
                                <label>Device name<input name="name" required autoComplete="off" placeholder="Chennai-Edge-Router" /></label>
                                <label>Device type<select name="device_type" required defaultValue=""><option value="" disabled>Select type</option><option value="router">Router</option><option value="switch">Switch</option><option value="server">Server</option></select></label>
                                <label>IP address<input name="ip_address" required inputMode="decimal" autoComplete="off" placeholder="192.168.80.10" /></label>
                            </div>
                            {formError && <p className="form-error" role="alert">{formError}</p>}
                            <div className="form-actions">
                                <button className="refresh-button" type="button" onClick={() => setShowForm(false)} disabled={submitting}>Cancel</button>
                                <button className="primary-button" type="submit" disabled={submitting}>{submitting ? "Adding..." : "Add device"}</button>
                            </div>
                        </form>
                    </section>
                )}

                <section className="metrics" aria-label="Device totals" aria-live="polite" aria-busy={loading}>
                    <article className="metric metric-total">
                        <p>Total devices</p>
                        <strong>{total ?? "--"}</strong>
                        <span>Registered in inventory</span>
                    </article>
                    <article className="metric metric-online">
                        <p>Online</p>
                        <strong>{online ?? "--"}</strong>
                        <span>Reporting available</span>
                    </article>
                    <article className="metric metric-offline">
                        <p>Offline</p>
                        <strong>{offline ?? "--"}</strong>
                        <span>Require attention</span>
                    </article>
                </section>

                <Analytics reloadKey={reloadKey} />

                <section className="inventory-section" aria-labelledby="inventory-title" aria-busy={inventoryLoading}>
                    <div className="inventory-heading">
                        <div>
                            <p className="eyebrow">DEVICE DIRECTORY</p>
                            <h2 id="inventory-title">All devices</h2>
                        </div>
                        <span className="record-count">{visibleDevices?.length ?? "--"} records</span>
                    </div>

                    <div className="inventory-filters">
                        <label className="search-filter">Search<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, ID or IP address" /></label>
                        <label>Status<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">All statuses</option><option value="online">Online</option><option value="offline">Offline</option></select></label>
                        <label>Device type<select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option value="">All types</option><option value="router">Router</option><option value="switch">Switch</option><option value="server">Server</option></select></label>
                        <button className="clear-button" type="button" onClick={() => { setSearch(""); setStatusFilter(""); setTypeFilter(""); }} disabled={!search && !statusFilter && !typeFilter}>Clear filters</button>
                    </div>

                    {inventoryError && (
                        <div className="state-panel error-panel" role="alert">
                            <strong>Inventory unavailable</strong>
                            <p>{inventoryError}</p>
                            <button type="button" onClick={refresh}>Try again</button>
                        </div>
                    )}

                    {!inventoryError && inventoryLoading && (
                        <div className="state-panel" role="status">Loading device inventory...</div>
                    )}

                    {!inventoryLoading && !inventoryError && visibleDevices?.length === 0 && (
                        <div className="state-panel" role="status">{query ? "No devices match your filters." : "No devices are registered yet."}</div>
                    )}

                    {!inventoryLoading && !inventoryError && visibleDevices && visibleDevices.length > 0 && (
                        <div className="table-scroll">
                            <table>
                                <thead>
                                    <tr>
                                        <th scope="col">Device ID</th>
                                        <th scope="col">Name</th>
                                        <th scope="col">Type</th>
                                        <th scope="col">IP address</th>
                                        <th scope="col">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {visibleDevices.map((device) => (
                                        <tr key={device.device_id}>
                                            <td className="device-id">{device.device_id}</td>
                                            <td className="device-name">{device.name}</td>
                                            <td><span className={`type-label type-${device.device_type}`}>{device.device_type}</span></td>
                                            <td className="ip-address">{device.ip_address}</td>
                                            <td>
                                                <span className={`status-label status-${device.status}`}>
                                                    <span aria-hidden="true" />
                                                    {device.status}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                <footer className="page-footer">
                    <span>NETPULSE INVENTORY</span>
                    <span>Data served by FastAPI · SQLite</span>
                </footer>
            </main>
        </div>
    );
}

export default App;