"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import QrCode from "@/components/QrCode";
import {
  fetchAdminAnalytics,
  fetchStaffClients,
  fetchStaffServices,
  fetchStaffStats,
  saveAdminService,
  submitStaffBroadcast,
  submitStaffStamp,
  toggleAdminService,
} from "@/lib/client-api";
import type {
  ActionResult,
  AnalyticsData,
  PortalRole,
  SalonInfo,
  ServiceItem,
  StaffClientItem,
  StaffStats,
} from "@/lib/types";

interface StaffScreenProps {
  salon: SalonInfo;
}

type StaffTab = "clients" | "stamp" | "services" | "analytics" | "message" | "qr";

const DEPARTMENTS = [
  "Haircut",
  "Dreadlocks",
  "Manicure",
  "Pedicure",
  "Lashes",
  "Adults Braids",
  "Relaxers",
  "Other Combos",
  "Teenage Prices",
  "Kids Braids",
  "Retail",
];

export default function StaffScreen({ salon }: StaffScreenProps) {
  const [pin, setPin] = useState("");
  const [role, setRole] = useState<PortalRole | null>(null);
  const [activeStaffTab, setActiveStaffTab] = useState<StaffTab>("clients");

  const [phone, setPhone] = useState("");
  const [stampClientLabel, setStampClientLabel] = useState("");
  const [selectedDept, setSelectedDept] = useState("Haircut");
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [customStyleName, setCustomStyleName] = useState("");
  const [customStylePrice, setCustomStylePrice] = useState("");
  const [priceFilterDept, setPriceFilterDept] = useState("All");

  const [search, setSearch] = useState("");
  const [text, setText] = useState("Quiet Tuesday: 10% off any service today. Reply STOP to opt out.");
  const [out, setOut] = useState<ActionResult>({});
  const [st, setSt] = useState<StaffStats | null>(null);
  const [clients, setClients] = useState<StaffClientItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);

  // Editable service form (Admin)
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [svcDept, setSvcDept] = useState("Haircut");
  const [svcName, setSvcName] = useState("");
  const [svcPrice, setSvcPrice] = useState("");

  // Analytics (Admin)
  const [range, setRange] = useState<"7d" | "30d" | "all">("30d");
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);

  const [busy, setBusy] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  async function refreshAll(queryText = search, analyticsRange = range) {
    const [statsRes, clientsRes, servicesRes] = await Promise.all([
      fetchStaffStats(pin, salon.slug),
      fetchStaffClients(pin, queryText, salon.slug),
      fetchStaffServices(pin, salon.slug),
    ]);
    if (statsRes.error) {
      setOut({ error: statsRes.error });
      return false;
    }
    const nextRole = statsRes.role ?? "staff";
    setSt({
      cards: statsRes.cards,
      optedIn: statsRes.optedIn,
      referrals: statsRes.referrals,
      optOuts: statsRes.optOuts,
      role: nextRole,
    });
    setClients(clientsRes.clients);
    setServices(servicesRes.services);
    setRole(nextRole);

    if (nextRole === "admin") {
      const aRes = await fetchAdminAnalytics(pin, analyticsRange, salon.slug);
      if (aRes.analytics) setAnalytics(aRes.analytics);
    }
    return true;
  }

  async function runAction<T extends ActionResult>(fn: () => Promise<T>): Promise<T> {
    setBusy(true);
    setOut({});
    try {
      return await fn();
    } finally {
      setBusy(false);
    }
  }

  async function stampAndRefresh(
    targetPhone: string,
    serviceId?: string,
    custom?: { name: string; price: number }
  ) {
    const res = await runAction(() => submitStaffStamp(pin, targetPhone, serviceId, custom, salon.slug));
    setOut(res);
    if (res.ok) {
      setSelectedServiceId("");
      setCustomStyleName("");
      setCustomStylePrice("");
      await refreshAll();
    }
  }

  const freeClients = clients.filter((c) => c.halves >= 16);
  const isAdmin = role === "admin";
  const activeServices = services.filter((s) => s.active);
  const availableDepts = Array.from(new Set([...DEPARTMENTS, ...activeServices.map((s) => s.department)]));
  const deptServices = activeServices.filter((s) => s.department === selectedDept);
  const counterJoinUrl = origin ? `${origin}/?salon=${encodeURIComponent(salon.slug)}` : "";

  const tabs: ReadonlyArray<[StaffTab, string]> = isAdmin
    ? [
        ["clients", "Clients"],
        ["stamp", "Stamp"],
        ["services", "Prices"],
        ["analytics", "Stats"],
        ["message", "Message"],
        ["qr", "QR"],
      ]
    : [
        ["clients", "Clients"],
        ["stamp", "Stamp"],
        ["qr", "Counter QR"],
      ];

  return (
    <AppShell
      salonName={salon.name}
      tagline={isAdmin ? "Admin Portal" : "Staff Portal"}
      salonSlug={salon.slug}
      logoUrl={salon.logoUrl}
      activeTab="staff"
    >
      {!role ? (
        <div className="box">
          <h3>Staff &amp; Admin Access</h3>
          <p className="box-sub">Enter your Staff or Admin PIN to open the portal.</p>
          <input
            type="password"
            aria-label="Staff or Admin PIN"
            placeholder="Enter PIN"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
          />
          {out.error && (
            <div className="err" role="alert">
              {out.error}
            </div>
          )}
          <button
            type="button"
            className="btn"
            disabled={busy || !pin.trim()}
            onClick={() =>
              runAction(async () => {
                await refreshAll();
                return {};
              })
            }
          >
            {busy ? "Unlocking…" : "Unlock Portal"}
          </button>
        </div>
      ) : (
        <>
          <div
            className="staff-tabs"
            style={{ gridTemplateColumns: `repeat(${Math.min(tabs.length, 3)}, 1fr)` }}
            role="tablist"
            aria-label="Portal sections"
          >
            {tabs.map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={activeStaffTab === key}
                className={`seg-tab ${activeStaffTab === key ? "active" : ""}`}
                onClick={() => {
                  setActiveStaffTab(key);
                  setOut({});
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {out.ok && <div className="ok">{out.ok}</div>}
          {out.error && (
            <div className="err" role="alert">
              {out.error}
            </div>
          )}

          {activeStaffTab === "clients" && (
            <>
              {freeClients.length > 0 && (
                <div className="free-banner" role="status">
                  <strong>🎁 Free Service Ready!</strong>
                  <span>
                    {freeClients
                      .map(
                        (c) =>
                          `${c.name} (${c.memberNumber || c.phone}${
                            c.freeAllowance > 0 ? ` · Up to R${c.freeAllowance}` : ""
                          })`
                      )
                      .join(", ")}
                  </span>
                </div>
              )}

              {st && (
                <div className="grid">
                  <div className="stat">
                    <b>{st.cards}</b>Cards issued
                  </div>
                  <div className="stat">
                    <b>{st.optedIn}</b>WhatsApp opted in
                  </div>
                  <div className="stat">
                    <b>{st.referrals}</b>Referrals converted
                  </div>
                  <div className="stat">
                    <b>{st.optOuts}</b>Opt-outs
                  </div>
                </div>
              )}

              <div className="box">
                <h3>Client Directory</h3>
                <p className="box-sub">Search by name, phone, or Member Number.</p>
                <div className="search-row">
                  <input
                    type="text"
                    aria-label="Search clients"
                    placeholder="Search name, phone, or FL-..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn alt"
                    style={{ width: "auto", marginTop: 6, padding: "12px 16px" }}
                    disabled={busy}
                    onClick={() =>
                      runAction(async () => {
                        await refreshAll(search);
                        return {};
                      })
                    }
                  >
                    Find
                  </button>
                </div>

                {clients.length === 0 ? (
                  <p className="box-sub" style={{ marginTop: 8 }}>
                    No matching clients yet.
                  </p>
                ) : (
                  <div className="hist-list" style={{ marginTop: 10 }}>
                    {clients.map((c) => {
                      const freeReady = c.halves >= 16;
                      return (
                        <div key={c.id} className={`client-row ${freeReady ? "free-ready" : ""}`}>
                          <div className="client-meta">
                            <strong>{c.name}</strong>
                            <span>
                              {c.phone} · {Math.min(8, c.halves / 2)}/8 stamps
                            </span>
                            <span
                              className={`tag ${
                                freeReady ? "free" : !c.firstCutDone && c.hasReferrer ? "ref" : ""
                              }`}
                            >
                              {freeReady
                                ? `🎁 Free service ready${c.freeAllowance > 0 ? ` (Up to R${c.freeAllowance})` : ""}`
                                : !c.profileCompleted
                                  ? "Walk-in · Profile pending at home"
                                  : !c.firstCutDone && c.hasReferrer
                                    ? "Referred · 1st visit credits referrer"
                                    : c.firstCutDone
                                      ? "Returning client"
                                      : "No visits yet"}
                            </span>
                          </div>
                          <button
                            type="button"
                            className={`btn stamp-mini ${freeReady ? "free-btn" : ""}`}
                            disabled={busy}
                            onClick={() => {
                              if (freeReady) {
                                stampAndRefresh(c.phone);
                              } else {
                                setPhone(c.phone);
                                setStampClientLabel(`${c.name} (${c.phone})`);
                                setActiveStaffTab("stamp");
                                setOut({});
                              }
                            }}
                          >
                            {freeReady ? "Redeem" : "Stamp"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {activeStaffTab === "stamp" && (
            <div className="box">
              <h3>Confirm a Visit</h3>
              <p className="box-sub">
                {stampClientLabel
                  ? `Stamping: ${stampClientLabel}`
                  : "Enter existing or new walk-in client's phone number, then pick a service."}
              </p>
              <input
                type="tel"
                aria-label="Client phone"
                placeholder="Client phone number, e.g. 071 234 5678"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setStampClientLabel("");
                }}
              />

              <span className="field-label">Department</span>
              <div className="dept-pills">
                {[...availableDepts, "Other"].map((dept) => (
                  <button
                    key={dept}
                    type="button"
                    className={`dept-pill ${selectedDept === dept ? "active" : ""}`}
                    onClick={() => {
                      setSelectedDept(dept);
                      setSelectedServiceId("");
                    }}
                  >
                    {dept}
                  </button>
                ))}
              </div>

              {selectedDept === "Other" ? (
                <>
                  <span className="field-label">Custom Style &amp; Price</span>
                  <input
                    type="text"
                    aria-label="Custom style name"
                    placeholder="Write style name, e.g. Custom Half-Up Braids"
                    value={customStyleName}
                    onChange={(e) => setCustomStyleName(e.target.value)}
                  />
                  <input
                    type="tel"
                    aria-label="Custom style price"
                    placeholder="Price in Rands, e.g. 220"
                    value={customStylePrice}
                    onChange={(e) => setCustomStylePrice(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn"
                    disabled={
                      busy ||
                      !phone.trim() ||
                      !customStyleName.trim() ||
                      !customStylePrice.trim() ||
                      !Number.isFinite(Number(customStylePrice))
                    }
                    onClick={() =>
                      stampAndRefresh(phone, undefined, {
                        name: customStyleName,
                        price: Number(customStylePrice),
                      })
                    }
                  >
                    {busy ? "Saving…" : "Confirm Custom Style & Stamp"}
                  </button>
                </>
              ) : (
                <>
                  <span className="field-label">Select Service</span>
                  {deptServices.length === 0 ? (
                    <p className="box-sub">No active services in {selectedDept}.</p>
                  ) : (
                    <div className="svc-picker">
                      {deptServices.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          className={`svc-choice ${selectedServiceId === s.id ? "active" : ""}`}
                          onClick={() => setSelectedServiceId(s.id)}
                        >
                          <span>{s.name}</span>
                          <strong>R{s.price}</strong>
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    className="btn"
                    disabled={busy || !phone.trim() || !selectedServiceId}
                    onClick={() => stampAndRefresh(phone, selectedServiceId)}
                  >
                    {busy ? "Saving…" : "Confirm Visit & Stamp"}
                  </button>
                </>
              )}
            </div>
          )}

          {isAdmin && activeStaffTab === "services" && (
            <>
              <div className="box">
                <h3>{editId ? "Edit Service" : "Add Service"}</h3>
                <p className="box-sub">Keep your salon menu and prices up to date.</p>
                <span className="field-label">Department</span>
                <select value={svcDept} onChange={(e) => setSvcDept(e.target.value)}>
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  aria-label="Service name"
                  placeholder="Service name, e.g. Gel Overlay"
                  value={svcName}
                  onChange={(e) => setSvcName(e.target.value)}
                />
                <input
                  type="tel"
                  aria-label="Price in Rands"
                  placeholder="Price in Rands, e.g. 250"
                  value={svcPrice}
                  onChange={(e) => setSvcPrice(e.target.value)}
                />
                <button
                  type="button"
                  className="btn"
                  disabled={busy || !svcName.trim() || !svcPrice.trim()}
                  onClick={async () => {
                    const res = await runAction(() =>
                      saveAdminService(
                        pin,
                        {
                          id: editId,
                          department: svcDept,
                          name: svcName,
                          price: Number(svcPrice),
                        },
                        salon.slug
                      )
                    );
                    setOut(res);
                    if (res.ok) {
                      setEditId(undefined);
                      setSvcName("");
                      setSvcPrice("");
                      await refreshAll();
                    }
                  }}
                >
                  {busy ? "Saving…" : editId ? "Update Service" : "Add Service"}
                </button>
                {editId && (
                  <button
                    type="button"
                    className="btn alt"
                    onClick={() => {
                      setEditId(undefined);
                      setSvcName("");
                      setSvcPrice("");
                    }}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="box">
                <h3>Current Price List ({services.length})</h3>
                <div className="dept-pills" style={{ marginBottom: 10 }}>
                  {["All", ...availableDepts].map((dept) => (
                    <button
                      key={dept}
                      type="button"
                      className={`dept-pill ${priceFilterDept === dept ? "active" : ""}`}
                      onClick={() => setPriceFilterDept(dept)}
                    >
                      {dept}
                    </button>
                  ))}
                </div>
                <div className="hist-list">
                  {services
                    .filter((s) => priceFilterDept === "All" || s.department === priceFilterDept)
                    .map((s) => (
                      <div key={s.id} className="client-row" style={!s.active ? { opacity: 0.55 } : undefined}>
                        <div className="client-meta">
                          <strong>
                            {s.name} · R{s.price}
                          </strong>
                          <span>
                            {s.department} {!s.active ? "· Hidden" : ""}
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            className="btn alt stamp-mini"
                            onClick={() => {
                              setEditId(s.id);
                              setSvcDept(s.department);
                              setSvcName(s.name);
                              setSvcPrice(String(s.price));
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn stamp-mini"
                            disabled={busy}
                            onClick={async () => {
                              const res = await runAction(() =>
                                toggleAdminService(pin, s.id, !s.active, salon.slug)
                              );
                              setOut(res);
                              if (res.ok) await refreshAll();
                            }}
                          >
                            {s.active ? "Hide" : "Show"}
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </>
          )}

          {isAdmin && activeStaffTab === "analytics" && (
            <div className="box">
              <h3>Department Performance</h3>
              <p className="box-sub">See which side of the salon is driving visits and revenue.</p>

              <div className="dept-pills" style={{ marginBottom: 12 }}>
                {(
                  [
                    ["7d", "7 Days"],
                    ["30d", "30 Days"],
                    ["all", "All Time"],
                  ] as const
                ).map(([r, label]) => (
                  <button
                    key={r}
                    type="button"
                    className={`dept-pill ${range === r ? "active" : ""}`}
                    onClick={async () => {
                      setRange(r);
                      const res = await fetchAdminAnalytics(pin, r, salon.slug);
                      if (res.analytics) setAnalytics(res.analytics);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {analytics ? (
                <>
                  <div className="grid" style={{ marginBottom: 14 }}>
                    <div className="stat">
                      <b>{analytics.totalVisits}</b>Paid visits
                    </div>
                    <div className="stat">
                      <b>R{analytics.totalRevenue}</b>Tracked revenue
                    </div>
                  </div>

                  {analytics.departments.length === 0 ? (
                    <p className="box-sub">No stamped visits in this period yet.</p>
                  ) : (
                    <>
                      <span className="field-label">By Department</span>
                      <div className="hist-list" style={{ marginBottom: 14 }}>
                        {analytics.departments.map((d) => (
                          <div key={d.department} className="dept-stat">
                            <div className="dept-stat-top">
                              <strong>{d.department}</strong>
                              <span>
                                {d.visits} visits · <strong>R{d.revenue}</strong> ({d.sharePercent}%)
                              </span>
                            </div>
                            <div className="dept-bar">
                              <div className="dept-bar-fill" style={{ width: `${d.sharePercent}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>

                      <span className="field-label">Top Services</span>
                      <div className="hist-list" style={{ marginBottom: 14 }}>
                        {analytics.topServices.map((s) => (
                          <div key={`${s.department}-${s.serviceName}`} className="hist-item">
                            <div>
                              <strong>{s.serviceName}</strong>
                              <span style={{ display: "block" }}>{s.department}</span>
                            </div>
                            <strong>
                              {s.visits}× · R{s.revenue}
                            </strong>
                          </div>
                        ))}
                      </div>

                      {analytics.recentReviews.length > 0 && (
                        <>
                          <span className="field-label">Client Reviews (For Website)</span>
                          <div className="hist-list">
                            {analytics.recentReviews.map((rev) => (
                              <div key={rev.id} className="dept-stat">
                                <div className="dept-stat-top">
                                  <strong>
                                    {rev.clientName} · {rev.rating}★
                                  </strong>
                                  <span>
                                    {rev.serviceName} · {rev.dateLabel}
                                  </span>
                                </div>
                                {rev.comment && (
                                  <p style={{ margin: 0, fontSize: 13, color: "#334155" }}>
                                    “{rev.comment}”
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </>
                  )}
                </>
              ) : (
                <p className="box-sub">Loading analytics…</p>
              )}
            </div>
          )}

          {isAdmin && activeStaffTab === "message" && (
            <div className="box">
              <h3>Send WhatsApp message</h3>
              <p className="box-sub">Goes only to clients who ticked the WhatsApp box.</p>
              <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} />
              <small className="box-sub">{text.length}/300</small>
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={async () => {
                  if (confirm("Send to all opted-in clients?")) {
                    setOut(await runAction(() => submitStaffBroadcast(pin, text, salon.slug)));
                  }
                }}
              >
                {busy ? "Sending…" : "Send to opted-in clients"}
              </button>
            </div>
          )}

          {activeStaffTab === "qr" && counterJoinUrl && (
            <div className="box">
              <h3>Counter QR Code</h3>
              <p className="box-sub">Print and place this at reception so clients can scan to join.</p>
              <QrCode value={counterJoinUrl} size={190} label="Counter join QR code" />
              <div className="link">{counterJoinUrl}</div>
              <button type="button" className="btn alt" onClick={() => window.print()}>
                Print Counter QR
              </button>
            </div>
          )}

          <button
            type="button"
            className="btn alt"
            onClick={() => {
              setRole(null);
              setActiveStaffTab("clients");
              setPin("");
              setSt(null);
              setClients([]);
              setServices([]);
              setAnalytics(null);
              setOut({});
            }}
          >
            Lock Portal
          </button>
        </>
      )}
    </AppShell>
  );
}
