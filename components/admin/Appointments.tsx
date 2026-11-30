"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDateTime, formatTime } from "@/lib/calendar";
import { DIVISIONS } from "@/lib/company";
import { label } from "@/lib/format";
import { api } from "./api";

type Customer = { firstName: string; lastName: string | null; email: string; phone: string | null };
type Appointment = {
  id: string;
  reference: string;
  division: string;
  subject: string;
  message: string | null;
  mode: string;
  status: string;
  startAt: string;
  endAt: string;
  customer: Customer | null;
  calendarSyncedAt?: string | null;
  calendarError?: string | null;
};

const STATUS_COLOURS: Record<string, string> = {
  REQUESTED: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-emerald-100 text-emerald-800",
  COMPLETED: "bg-slate-100 text-slate-600",
  CANCELLED: "bg-red-100 text-red-700",
  NO_SHOW: "bg-red-100 text-red-700",
};

const FILTERS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "REQUESTED", label: "To confirm" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "all", label: "All" },
];

const divisionName = (value: string) => DIVISIONS.find((d) => d.division == value)?.title ?? label(value);
const dayKey = (value: string) => new Date(value).toLocaleDateString("en-GB", { timeZone: "Asia/Colombo", weekday: "long", day: "numeric", month: "long", year: "numeric" });

// Every appointment with its date and time (Sri Lanka time). Changes are
// copied to the office Google Calendar by the backend.
export default function Appointments() {
  const [filter, setFilter] = useState("upcoming");
  const [items, setItems] = useState<Appointment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    setItems(null);
    const query = new URLSearchParams({ pageSize: "100" });
    if (filter == "upcoming") query.set("upcoming", "true");
    else if (filter != "all") query.set("status", filter);
    api<{ data: Appointment[] }>(`/api/appointments?${query}`)
      .then((body) => setItems(body.data))
      .catch((err) => {
        setError(err.message);
        setItems([]);
      });
  }, [filter]);

  useEffect(load, [load]);

  async function act(id: string, task: () => Promise<unknown>) {
    setBusyId(id);
    setError(null);
    try {
      await task();
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the appointment.");
    } finally {
      setBusyId(null);
    }
  }

  const groups = new Map<string, Appointment[]>();
  for (const item of [...(items ?? [])].sort((a, b) => a.startAt.localeCompare(b.startAt))) {
    const key = dayKey(item.startAt);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-deep">Appointments</p>
          <h1 className="mt-2 text-3xl font-semibold text-navy md:text-4xl">Customer appointments</h1>
          <p className="mt-1 text-sm text-slate-600">All times are Sri Lanka time. Every booking and change is copied to the office Google Calendar.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-4 py-2 text-sm transition ${filter == f.key ? "bg-blue font-semibold text-white shadow-[0_4px_0_#12307f]" : "bg-white text-slate-700 shadow-sm hover:bg-slate-100"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      {items == null ? (
        <div className="glass h-64 animate-pulse rounded-3xl" />
      ) : items.length == 0 ? (
        <p className="glass rounded-3xl p-10 text-center text-slate-600">No appointments here.</p>
      ) : (
        [...groups.entries()].map(([day, list]) => (
          <section key={day}>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-500">
              <span className="h-2 w-2 rounded-full bg-gold" /> {day}
            </h2>
            <div className="space-y-3">
              {list.map((a) => (
                <div key={a.id} className="glass flex flex-wrap items-center gap-5 rounded-3xl p-5">
                  <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-navy text-center text-white shadow-[0_6px_0_#d4a03a]">
                    <span>
                      <span className="block font-display text-xl font-bold">{formatTime(a.startAt)}</span>
                      <span className="block text-[10px] uppercase text-white/70">to {formatTime(a.endAt)}</span>
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-navy">{a.subject}</p>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLOURS[a.status] ?? ""}`}>{label(a.status)}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-blue">🕘 {formatDateTime(a.startAt)}</p>
                    <p className="mt-1 text-sm text-slate-600">
                      {a.customer ? `${a.customer.firstName} ${a.customer.lastName ?? ""} · ${a.customer.email}${a.customer.phone ? ` · ${a.customer.phone}` : ""}` : "—"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {a.reference} · {divisionName(a.division)} · {label(a.mode)}
                      {a.calendarError ? <span className="text-red-600"> · Calendar: {a.calendarError}</span> : a.calendarSyncedAt ? " · ✓ In Google Calendar" : ""}
                    </p>
                    {a.message && <p className="mt-2 rounded-xl bg-slate-50 p-2 text-sm text-slate-600">{a.message}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {a.status == "REQUESTED" && (
                      <button
                        disabled={busyId == a.id}
                        onClick={() => act(a.id, () => api(`/api/appointments/${a.id}`, { method: "PUT", json: { status: "CONFIRMED" } }))}
                        className="btn-3d !px-4 !py-2 text-sm disabled:opacity-50"
                      >
                        Confirm
                      </button>
                    )}
                    {a.status == "CONFIRMED" && (
                      <button
                        disabled={busyId == a.id}
                        onClick={() => act(a.id, () => api(`/api/appointments/${a.id}`, { method: "PUT", json: { status: "COMPLETED" } }))}
                        className="btn-ghost !px-4 !py-2 text-sm disabled:opacity-50"
                      >
                        Mark done
                      </button>
                    )}
                    {(a.status == "REQUESTED" || a.status == "CONFIRMED") && (
                      <button
                        disabled={busyId == a.id}
                        onClick={() => {
                          const reason = prompt("Reason for cancelling (sent to the customer):") ?? undefined;
                          if (reason !== undefined) act(a.id, () => api(`/api/appointments/${a.id}/cancel`, { method: "POST", json: { reason: reason || undefined } }));
                        }}
                        className="rounded-xl px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    )}
                    {a.calendarError && (
                      <button
                        disabled={busyId == a.id}
                        onClick={() => act(a.id, () => api(`/api/appointments/${a.id}/calendar`, { method: "POST" }))}
                        className="rounded-xl px-3 py-2 text-sm font-semibold text-blue hover:bg-sky"
                      >
                        Retry calendar
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
