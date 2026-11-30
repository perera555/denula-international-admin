"use client";

import { useEffect, useState } from "react";
import TiltCard from "../TiltCard";
import type { Me } from "../Avatar";
import { date, label } from "@/lib/format";
import { api } from "./api";

type Customer = { firstName: string; lastName: string | null; email: string };
type DashboardData = {
  counts: Record<string, number>;
  upcomingAppointments: { id: string; reference: string; subject: string; status: string; startAt: string; customer: Customer | null }[];
  openEnquiriesByDivision: { division: string; count: number }[];
  recentEnquiries: { id: string; reference: string; division: string; subject: string; status: string; priority: string; createdAt: string; customer: Customer | null }[];
};

const COUNT_CARDS = [
  { key: "openEnquiries", label: "Open enquiries", icon: "📨", tint: "from-blue to-indigo-700" },
  { key: "unassignedEnquiries", label: "Unassigned", icon: "🆕", tint: "from-amber-400 to-gold-deep" },
  { key: "myEnquiries", label: "Assigned to me", icon: "🙋", tint: "from-emerald-500 to-teal-700" },
  { key: "quotesAwaitingReply", label: "Quotes awaiting reply", icon: "🧾", tint: "from-fuchsia-500 to-purple-700" },
  { key: "activeOrders", label: "Active orders", icon: "📦", tint: "from-sky-500 to-blue" },
  { key: "paymentsToConfirm", label: "Payments to confirm", icon: "💳", tint: "from-rose-500 to-red-700" },
  { key: "appointmentsToConfirm", label: "Appointments to confirm", icon: "📅", tint: "from-cyan-500 to-sky-700" },
  { key: "delayedShipments", label: "Delayed shipments", icon: "🚢", tint: "from-slate-500 to-navy" },
];

const PRIORITY: Record<string, string> = {
  URGENT: "bg-red-100 text-red-700",
  HIGH: "bg-amber-100 text-amber-800",
  NORMAL: "bg-sky text-blue",
  LOW: "bg-slate-100 text-slate-600",
};

export default function Dashboard({ me }: { me: Me }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ data: DashboardData }>("/api/dashboard")
      .then((body) => setData(body.data))
      .catch((err) => setError(err.message));
  }, []);

  const maxDivision = Math.max(1, ...(data?.openEnquiriesByDivision.map((d) => d.count) ?? [1]));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-deep">Dashboard</p>
        <h1 className="mt-2 text-3xl font-semibold text-navy md:text-4xl">Good day, {me.firstName} 👋</h1>
      </div>

      {error && <p className="rounded-2xl bg-red-50 p-4 text-red-700">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {COUNT_CARDS.map((card) => (
          <TiltCard key={card.key} className={`bg-gradient-to-br p-5 text-white ${card.tint}`} max={10}>
            <div className="pop-sm flex items-start justify-between">
              <p className="text-sm text-white/85">{card.label}</p>
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/20 text-lg">{card.icon}</span>
            </div>
            <p className="pop mt-3 font-display text-4xl font-bold">{data ? (data.counts[card.key] ?? 0) : "–"}</p>
          </TiltCard>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="glass rounded-3xl p-6">
          <h2 className="text-lg font-semibold text-navy">Recent enquiries</h2>
          {!data ? (
            <div className="mt-4 h-48 animate-pulse rounded-2xl bg-slate-100" />
          ) : data.recentEnquiries.length == 0 ? (
            <p className="mt-4 text-slate-500">No enquiries yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="pb-3 pr-4 font-semibold">Reference</th>
                    <th className="pb-3 pr-4 font-semibold">Subject</th>
                    <th className="pb-3 pr-4 font-semibold">Customer</th>
                    <th className="pb-3 pr-4 font-semibold">Priority</th>
                    <th className="pb-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentEnquiries.map((enquiry) => (
                    <tr key={enquiry.id} className="transition hover:bg-sky/60">
                      <td className="py-3 pr-4">
                        <p className="font-mono text-xs font-semibold text-navy">{enquiry.reference}</p>
                        <p className="text-xs text-slate-500">{date(enquiry.createdAt)}</p>
                      </td>
                      <td className="max-w-[16rem] truncate py-3 pr-4">{enquiry.subject}</td>
                      <td className="py-3 pr-4 text-slate-600">
                        {enquiry.customer ? `${enquiry.customer.firstName} ${enquiry.customer.lastName ?? ""}` : "—"}
                      </td>
                      <td className="py-3 pr-4">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${PRIORITY[enquiry.priority] ?? PRIORITY.LOW}`}>{label(enquiry.priority)}</span>
                      </td>
                      <td className="py-3">
                        <span className="rounded-full bg-gold-soft px-2 py-0.5 text-xs font-semibold text-gold-deep">{label(enquiry.status)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="glass rounded-3xl p-6">
            <h2 className="text-lg font-semibold text-navy">Open enquiries by division</h2>
            <div className="mt-5 space-y-3">
              {(data?.openEnquiriesByDivision ?? []).map((row) => (
                <div key={row.division}>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-700">{label(row.division)}</span>
                    <span className="font-semibold text-navy">{row.count}</span>
                  </div>
                  <div className="mt-1 h-3 rounded-full bg-slate-100 shadow-inner">
                    <div
                      className="h-3 rounded-full bg-gradient-to-r from-blue to-gold shadow-[0_3px_8px_-2px_rgba(36,87,230,0.6)]"
                      style={{ width: `${(row.count / maxDivision) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
              {data && data.openEnquiriesByDivision.length == 0 && <p className="text-sm text-slate-500">Nothing open — great work!</p>}
            </div>
          </div>

          <div className="glass rounded-3xl p-6">
            <h2 className="text-lg font-semibold text-navy">Next 7 days</h2>
            <ul className="mt-4 space-y-3">
              {(data?.upcomingAppointments ?? []).map((item) => (
                <li key={item.id} className="flex gap-3 rounded-2xl bg-white p-3 shadow-sm">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-navy text-center text-[10px] font-bold uppercase leading-tight text-white">
                    {new Date(item.startAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy">{item.subject}</p>
                    <p className="text-xs text-slate-500">
                      {new Date(item.startAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })} · {label(item.status)}
                    </p>
                  </div>
                </li>
              ))}
              {data && data.upcomingAppointments.length == 0 && <p className="text-sm text-slate-500">No appointments this week.</p>}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
