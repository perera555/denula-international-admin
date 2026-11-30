"use client";

import { useCallback, useEffect, useState } from "react";
import { DIVISIONS } from "@/lib/company";
import { date, label } from "@/lib/format";
import { api } from "./api";

type Enquiry = {
  id: string;
  reference: string;
  division: string;
  subject: string;
  message?: string;
  status: string;
  priority: string;
  createdAt: string;
  customer: { firstName: string; lastName: string | null; email: string; phone: string | null } | null;
};

const STATUSES = ["NEW", "ASSIGNED", "IN_PROGRESS", "AWAITING_CUSTOMER", "QUOTED", "CONVERTED", "CLOSED_LOST", "CANCELLED"];
const PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"];
const PRIORITY_COLOURS: Record<string, string> = {
  URGENT: "bg-red-100 text-red-700",
  HIGH: "bg-amber-100 text-amber-800",
  NORMAL: "bg-sky text-blue",
  LOW: "bg-slate-100 text-slate-600",
};

export default function Enquiries() {
  const [division, setDivision] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<Enquiry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    const query = new URLSearchParams({ pageSize: "50" });
    if (division) query.set("division", division);
    if (status) query.set("status", status);
    if (search.trim()) query.set("search", search.trim());
    api<{ data: Enquiry[] }>(`/api/enquiries?${query}`)
      .then((body) => setItems(body.data))
      .catch((err) => {
        setError(err.message);
        setItems([]);
      });
  }, [division, status, search]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  async function update(id: string, patch: Record<string, string>) {
    setError(null);
    try {
      await api(`/api/enquiries/${id}`, { method: "PUT", json: patch });
      setItems((list) => list?.map((e) => (e.id == id ? { ...e, ...patch } : e)) ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-deep">Enquiries</p>
        <h1 className="mt-2 text-3xl font-semibold text-navy md:text-4xl">Customer enquiries</h1>
      </div>

      <div className="glass flex flex-wrap gap-3 rounded-3xl p-4">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search reference, subject or email…" className="field max-w-xs" />
        <select value={division} onChange={(e) => setDivision(e.target.value)} className="field max-w-[16rem]">
          <option value="">All divisions</option>
          {DIVISIONS.map((d) => (
            <option key={d.division} value={d.division}>{d.title}</option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="field max-w-[12rem]">
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{label(s)}</option>
          ))}
        </select>
      </div>

      {error && <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      <div className="glass overflow-x-auto rounded-3xl p-4">
        {items == null ? (
          <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />
        ) : items.length == 0 ? (
          <p className="p-8 text-center text-slate-500">No enquiries found.</p>
        ) : (
          <table className="w-full min-w-[56rem] text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="p-3">Reference</th>
                <th className="p-3">Subject</th>
                <th className="p-3">Customer</th>
                <th className="p-3">Priority</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((e) => (
                <tr key={e.id} className="align-top transition hover:bg-sky/50">
                  <td className="p-3">
                    <p className="font-mono text-xs font-semibold text-navy">{e.reference}</p>
                    <p className="text-xs text-slate-500">{date(e.createdAt)}</p>
                    <p className="text-xs text-slate-500">{DIVISIONS.find((d) => d.division == e.division)?.short ?? label(e.division)}</p>
                  </td>
                  <td className="max-w-xs p-3">
                    <p className="font-medium text-navy">{e.subject}</p>
                    {e.message && <p className="mt-1 line-clamp-2 text-xs text-slate-500">{e.message}</p>}
                  </td>
                  <td className="p-3 text-slate-600">
                    {e.customer ? (
                      <>
                        <p>{e.customer.firstName} {e.customer.lastName ?? ""}</p>
                        <a href={`mailto:${e.customer.email}`} className="text-xs text-blue hover:underline">{e.customer.email}</a>
                        {e.customer.phone && <p className="text-xs">{e.customer.phone}</p>}
                      </>
                    ) : "—"}
                  </td>
                  <td className="p-3">
                    <select value={e.priority} onChange={(ev) => update(e.id, { priority: ev.target.value })} className={`rounded-full border-0 px-2 py-1 text-xs font-semibold ${PRIORITY_COLOURS[e.priority] ?? ""}`}>
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>{label(p)}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3">
                    <select value={e.status} onChange={(ev) => update(e.id, { status: ev.target.value })} className="rounded-full border-0 bg-gold-soft px-2 py-1 text-xs font-semibold text-gold-deep">
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>{label(s)}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
