"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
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
  location: string | null;
  meetingLink: string | null;
  staffNotes: string | null;
  cancelReason: string | null;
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
  REJECTED: "bg-red-100 text-red-700",
};
const STATUS_LABELS: Record<string, string> = { REQUESTED: "Pending", CONFIRMED: "Approved" };

type CalendarStatus = { enabled: boolean; connected: boolean; error: string | null; waiting: number };

// Sri Lanka date and time for <input type="datetime-local">, and back
const toInput = (value: string) => new Date(value).toLocaleString("sv-SE", { timeZone: "Asia/Colombo" }).slice(0, 16).replace(" ", "T");
const fromInput = (value: string) => new Date(`${value}:00+05:30`).toISOString();

const FILTERS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "REQUESTED", label: "Pending" },
  { key: "CONFIRMED", label: "Approved" },
  { key: "REJECTED", label: "Rejected" },
  { key: "CANCELLED", label: "Cancelled" },
  { key: "COMPLETED", label: "Completed" },
  { key: "all", label: "All" },
];

const divisionName = (value: string) => DIVISIONS.find((d) => d.division == value)?.title ?? label(value);
const dayKey = (value: string) => new Date(value).toLocaleDateString("en-GB", { timeZone: "Asia/Colombo", weekday: "long", day: "numeric", month: "long", year: "numeric" });

// Every appointment with its date and time (Sri Lanka time). Changes are
// copied to the office Google Calendar by the backend.
export default function Appointments() {
  // links in office alerts open one appointment: /?tab=appointments&search=TRV-APT-...
  const linked = useSearchParams().get("search") ?? "";
  const [filter, setFilter] = useState(linked ? "all" : "upcoming");
  const [search, setSearch] = useState(linked);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [total, setTotal] = useState(0);
  const [editId, setEditId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [calendar, setCalendar] = useState<CalendarStatus | null>(null);
  const latest = useRef(0);
  const [items, setItems] = useState<Appointment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filters = useCallback(() => {
    const query = new URLSearchParams();
    if (filter == "upcoming") query.set("upcoming", "true");
    else if (filter != "all") query.set("status", filter);
    if (search.trim()) query.set("search", search.trim());
    if (from) query.set("from", from);
    if (to) query.set("to", to);
    return query;
  }, [filter, search, from, to]);

  const load = useCallback(() => {
    const request = ++latest.current; // ignore answers to older searches
    const query = filters();
    query.set("pageSize", "100");
    api<{ data: Appointment[]; pagination: { totalCount: number } }>(`/api/appointments?${query}`)
      .then((body) => {
        if (request != latest.current) return;
        setItems(body.data);
        setTotal(body.pagination.totalCount);
      })
      .catch((err) => {
        if (request != latest.current) return;
        setError(err.message);
        setItems([]);
      });
  }, [filters]);

  const loadCalendar = useCallback(() => {
    api<{ data: CalendarStatus }>("/api/appointments/calendar")
      .then((body) => setCalendar(body.data))
      .catch(() => setCalendar(null));
  }, []);

  useEffect(() => {
    setItems(null);
    const timer = setTimeout(load, 300); // wait until typing stops
    return () => clearTimeout(timer);
  }, [load]);
  useEffect(loadCalendar, [loadCalendar]);

  // null = pressed Cancel, or left it empty (the customer must get a reason)
  function askReason(question: string) {
    const reason = prompt(question)?.trim();
    if (reason === "") setError("Please give a reason: it is sent to the customer.");
    return reason || null;
  }

  async function act(id: string, task: () => Promise<unknown>) {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      const result = (await task()) as { message?: string } | null;
      setNotice(result?.message ?? null);
      setEditId(null);
      load();
      loadCalendar();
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

      <div className="glass flex flex-wrap items-end gap-3 rounded-3xl p-4">
        <label className="min-w-0 flex-1 basis-48 text-xs font-semibold text-slate-600">
          Search
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email, phone, reference" className="field mt-1" />
        </label>
        <label className="flex-1 basis-36 text-xs font-semibold text-slate-600">
          From
          <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="field mt-1" />
        </label>
        <label className="flex-1 basis-36 text-xs font-semibold text-slate-600">
          To
          <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="field mt-1" />
        </label>
        <a href={`/api/appointments/export?${filters()}`} download className="btn-ghost !px-4 !py-2 text-sm">Export CSV</a>
      </div>

      {calendar && (
        <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-sm ${calendar.connected ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>
          <p className="min-w-0 break-words">
            {calendar.connected
              ? "✓ Google Calendar is connected."
              : calendar.enabled
                ? `Google Calendar problem: ${calendar.error}`
                : "Google Calendar is not set up on the backend, so appointments are not copied to it."}
            {calendar.waiting > 0 && ` ${calendar.waiting} appointment${calendar.waiting == 1 ? " is" : "s are"} not synced.`}
          </p>
          {calendar.enabled && calendar.waiting > 0 && (
            <button disabled={busyId != null} onClick={() => act("calendar", () => api("/api/appointments/calendar", { method: "POST" }))} className="rounded-xl bg-white px-3 py-2 font-semibold text-blue shadow-sm disabled:opacity-50">
              {busyId == "calendar" ? "Syncing…" : "Retry all"}
            </button>
          )}
        </div>
      )}
      {notice && <p role="status" className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
      {items != null && total > items.length && <p className="text-sm text-slate-600">Showing {items.length} of {total}. Use the dates or search to narrow the list; the export has them all.</p>}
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
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLOURS[a.status] ?? ""}`}>{STATUS_LABELS[a.status] ?? label(a.status)}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-blue">🕘 {formatDateTime(a.startAt)}</p>
                    <p className="mt-1 text-sm text-slate-600">
                      {a.customer ? `${a.customer.firstName} ${a.customer.lastName ?? ""} · ${a.customer.email}${a.customer.phone ? ` · ${a.customer.phone}` : ""}` : "—"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {a.reference} · {divisionName(a.division)} · {label(a.mode)}
                      {a.calendarError ? <span className="text-red-600"> · Calendar: {a.calendarError}</span> : a.calendarSyncedAt && !["CANCELLED", "REJECTED", "NO_SHOW"].includes(a.status) ? " · ✓ In Google Calendar" : ""}
                    </p>
                    {a.message && <p className="mt-2 rounded-xl bg-slate-50 p-2 text-sm text-slate-600">{a.message}</p>}
                    {a.cancelReason && <p className="mt-2 text-sm text-slate-600">Reason: {a.cancelReason}</p>}
                    {a.staffNotes && <p className="mt-2 text-sm text-slate-600">Staff notes: {a.staffNotes}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {a.status == "REQUESTED" && (
                      <button
                        disabled={busyId == a.id}
                        onClick={() => act(a.id, () => api(`/api/appointments/${a.id}`, { method: "PUT", json: { status: "CONFIRMED" } }))}
                        className="btn-3d !px-4 !py-2 text-sm disabled:opacity-50"
                      >
                        Approve
                      </button>
                    )}
                    {a.status == "REQUESTED" && (
                      <button
                        disabled={busyId == a.id}
                        onClick={() => {
                          const reason = askReason("Reason for rejecting (sent to the customer):");
                          if (reason) act(a.id, () => api(`/api/appointments/${a.id}`, { method: "PUT", json: { status: "REJECTED", cancelReason: reason } }));
                        }}
                        className="rounded-xl px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    )}
                    {(a.status == "REQUESTED" || a.status == "CONFIRMED") && (
                      <button onClick={() => setEditId(editId == a.id ? null : a.id)} aria-expanded={editId == a.id} className="btn-ghost !px-4 !py-2 text-sm">
                        Edit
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
                          const reason = askReason("Reason for cancelling (sent to the customer):");
                          if (reason) act(a.id, () => api(`/api/appointments/${a.id}`, { method: "PUT", json: { status: "CANCELLED", cancelReason: reason } }));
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
                  {editId == a.id && (
                    <EditForm
                      item={a}
                      busy={busyId == a.id}
                      onSave={(changes) => act(a.id, () => api(`/api/appointments/${a.id}`, { method: "PUT", json: changes }))}
                    />
                  )}
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

// Change the details, time or place. The customer is told when the time changes.
function EditForm({ item, busy, onSave }: { item: Appointment; busy: boolean; onSave: (changes: Record<string, unknown>) => void }) {
  const minutes = Math.round((new Date(item.endAt).getTime() - new Date(item.startAt).getTime()) / 60_000);
  const lengths = [...new Set([15, 30, 45, 60, 90, 120, minutes])].sort((x, y) => x - y);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    onSave({
      subject: text("subject"),
      startAt: fromInput(text("startAt")),
      durationMinutes: Number(text("minutes")),
      mode: text("mode"),
      location: text("location") || null,
      meetingLink: text("meetingLink") || null,
      staffNotes: text("staffNotes") || null,
    });
  }

  const name = "text-xs font-semibold text-slate-600";
  return (
    <form onSubmit={submit} className="grid w-full gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2">
      <label className={`${name} sm:col-span-2`}>Subject<input name="subject" required minLength={3} maxLength={200} defaultValue={item.subject} className="field mt-1" /></label>
      <label className={name}>Start (Sri Lanka time)<input name="startAt" type="datetime-local" required defaultValue={toInput(item.startAt)} className="field mt-1" /></label>
      <label className={name}>
        Length
        <select name="minutes" defaultValue={minutes} className="field mt-1">
          {lengths.map((m) => <option key={m} value={m}>{m} minutes</option>)}
        </select>
      </label>
      <label className={name}>
        Type
        <select name="mode" defaultValue={item.mode} className="field mt-1">
          <option value="IN_PERSON">Office visit</option>
          <option value="PHONE">Phone call</option>
          <option value="VIDEO">Video call</option>
        </select>
      </label>
      <label className={name}>Place<input name="location" maxLength={300} defaultValue={item.location ?? ""} className="field mt-1" /></label>
      <label className={name}>Video link<input name="meetingLink" type="url" maxLength={500} defaultValue={item.meetingLink ?? ""} className="field mt-1" /></label>
      <label className={name}>Staff notes (never shown to the customer)<input name="staffNotes" maxLength={5000} defaultValue={item.staffNotes ?? ""} className="field mt-1" /></label>
      <button disabled={busy} className="btn-3d w-fit !px-4 !py-2 text-sm disabled:opacity-50">{busy ? "Saving…" : "Save changes"}</button>
    </form>
  );
}
