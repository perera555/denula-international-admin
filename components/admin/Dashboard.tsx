"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Me } from "../Avatar";
import { date, label } from "@/lib/format";
import { api } from "./api";
import { Icon, type IconName } from "./icons";

type Customer = { firstName: string; lastName: string | null; email: string };
type DashboardData = {
  counts: Record<string, number>;
  upcomingAppointments: { id: string; reference: string; subject: string; status: string; startAt: string; customer: Customer | null }[];
  openEnquiriesByDivision: { division: string; count: number }[];
  recentEnquiries: { id: string; reference: string; division: string; subject: string; status: string; priority: string; createdAt: string; customer: Customer | null }[];
};

// Each stat links to the page where it is handled; `accent` colours the icon chip
const COUNT_CARDS: { key: string; label: string; hint: string; icon: IconName; accent: string; tab: string }[] = [
  { key: "openEnquiries", label: "Open enquiries", hint: "Across all divisions", icon: "inbox", accent: "bg-blue/10 text-blue", tab: "enquiries" },
  { key: "unassignedEnquiries", label: "Unassigned", hint: "Need an owner", icon: "sparkle", accent: "bg-amber-100 text-amber-700", tab: "enquiries" },
  { key: "myEnquiries", label: "Assigned to me", hint: "Your queue", icon: "hand", accent: "bg-emerald-100 text-emerald-700", tab: "enquiries" },
  { key: "quotesAwaitingReply", label: "Quotes awaiting reply", hint: "Sent to customers", icon: "receipt", accent: "bg-fuchsia-100 text-fuchsia-700", tab: "enquiries" },
  { key: "activeOrders", label: "Active orders", hint: "In progress", icon: "box", accent: "bg-sky-100 text-sky-700", tab: "enquiries" },
  { key: "paymentsToConfirm", label: "Payments to confirm", hint: "Check and approve", icon: "card", accent: "bg-rose-100 text-rose-700", tab: "enquiries" },
  { key: "appointmentsToConfirm", label: "Appointments to confirm", hint: "Awaiting your reply", icon: "calendar", accent: "bg-cyan-100 text-cyan-700", tab: "appointments" },
  { key: "delayedShipments", label: "Delayed shipments", hint: "Follow up", icon: "ship", accent: "bg-slate-200 text-navy", tab: "enquiries" },
];

// The three numbers shown in the header band
const HEADLINE = ["openEnquiries", "appointmentsToConfirm", "paymentsToConfirm"];

const PRIORITY: Record<string, string> = {
  URGENT: "bg-red-50 text-red-700",
  HIGH: "bg-amber-50 text-amber-800",
  NORMAL: "bg-sky text-blue",
  LOW: "bg-slate-100 text-slate-600",
};

const STATUS: Record<string, string> = {
  NEW: "bg-blue/10 text-blue",
  OPEN: "bg-blue/10 text-blue",
  CONFIRMED: "bg-emerald-50 text-emerald-700",
  COMPLETED: "bg-emerald-50 text-emerald-700",
  CLOSED: "bg-slate-100 text-slate-600",
  CANCELLED: "bg-red-50 text-red-700",
};
const statusClass = (status: string) => STATUS[status] ?? "bg-gold-soft text-gold-deep";

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

const initials = (c: Customer) => `${c.firstName[0] ?? ""}${c.lastName?.[0] ?? ""}`.toUpperCase();

export default function Dashboard({ me }: { me: Me }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ data: DashboardData }>("/api/dashboard")
      .then((body) => setData(body.data))
      .catch((err) => setError(err.message));
  }, []);

  const count = (key: string) => (data ? (data.counts[key] ?? 0) : null);
  const maxDivision = Math.max(1, ...(data?.openEnquiriesByDivision.map((d) => d.count) ?? [1]));
  const totalOpen = data?.openEnquiriesByDivision.reduce((sum, d) => sum + d.count, 0) ?? 0;
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="space-y-6">
      {/* header band */}
      <div className="hero-navy rounded-[1.75rem] p-6 shadow-[0_40px_70px_-40px_rgba(11,27,63,0.9)] md:p-8">
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold">{today}</p>
            <h1 className="mt-2 text-3xl font-semibold md:text-4xl">
              {greeting()}, {me.firstName}
            </h1>
            <p className="mt-2 max-w-md text-sm text-white/65">Here&apos;s what needs your attention across Denula today.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/?tab=enquiries" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-navy transition hover:bg-gold-soft">
                <Icon name="inbox" className="h-4 w-4" /> Enquiries
              </Link>
              <Link href="/?tab=appointments" className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10">
                <Icon name="calendar" className="h-4 w-4" /> Appointments
              </Link>
            </div>
          </div>

          <div className="grid w-full grid-cols-3 gap-3 sm:w-auto">
            {HEADLINE.map((key) => {
              const card = COUNT_CARDS.find((c) => c.key == key)!;
              return (
                <div key={key} className="min-w-[7.5rem] rounded-2xl border border-white/10 bg-white/[0.07] p-4 backdrop-blur">
                  <p className="font-display text-3xl font-bold">{count(key) ?? "–"}</p>
                  <p className="mt-1 text-xs leading-snug text-white/60">{card.label}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
          <Icon name="shield" className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Couldn&apos;t load the dashboard</p>
            <p className="text-red-600/80">{error}</p>
          </div>
        </div>
      )}

      {/* stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {COUNT_CARDS.map((card) => {
          const value = count(card.key);
          const waiting = (value ?? 0) > 0;
          return (
            <Link key={card.key} href={`/?tab=${card.tab}`} className="card card-hover group p-5">
              <div className="flex items-start justify-between gap-3">
                <span className={`grid h-11 w-11 place-items-center rounded-xl ${card.accent}`}>
                  <Icon name={card.icon} />
                </span>
                {waiting && <span className="pill bg-gold-soft text-gold-deep">Action</span>}
              </div>
              {value == null ? (
                <div className="mt-4 h-9 w-16 animate-pulse rounded-lg bg-slate-100" />
              ) : (
                <p className="mt-4 font-display text-4xl font-bold text-navy">{value}</p>
              )}
              <div className="mt-1 flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-700">{card.label}</p>
                  <p className="text-xs text-slate-400">{card.hint}</p>
                </div>
                <Icon name="arrow" className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1 group-hover:text-blue" />
              </div>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        {/* recent enquiries */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-5">
            <div>
              <h2 className="text-lg font-semibold text-navy">Recent enquiries</h2>
              <p className="text-xs text-slate-400">The latest requests from customers</p>
            </div>
            <Link href="/?tab=enquiries" className="inline-flex items-center gap-1 text-sm font-semibold text-blue hover:underline">
              View all <Icon name="arrow" className="h-4 w-4" />
            </Link>
          </div>
          {!data ? (
            <div className="space-y-3 p-6">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : data.recentEnquiries.length == 0 ? (
            <div className="grid place-items-center gap-2 px-6 py-14 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sky text-blue">
                <Icon name="inbox" />
              </span>
              <p className="font-semibold text-navy">No enquiries yet</p>
              <p className="text-sm text-slate-500">New customer requests will show up here.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3 font-semibold">Customer</th>
                    <th className="px-4 py-3 font-semibold">Subject</th>
                    <th className="px-4 py-3 font-semibold">Priority</th>
                    <th className="px-6 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentEnquiries.map((enquiry) => (
                    <tr key={enquiry.id} className="transition hover:bg-sky/40">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sky to-gold-soft text-xs font-bold text-navy">
                            {enquiry.customer ? initials(enquiry.customer) : "?"}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-navy">
                              {enquiry.customer ? `${enquiry.customer.firstName} ${enquiry.customer.lastName ?? ""}` : "Guest"}
                            </p>
                            <p className="font-mono text-[11px] text-slate-400">{enquiry.reference}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="max-w-[16rem] truncate text-slate-700">{enquiry.subject}</p>
                        <p className="text-xs text-slate-400">
                          {label(enquiry.division)} · {date(enquiry.createdAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`pill ${PRIORITY[enquiry.priority] ?? PRIORITY.LOW}`}>{label(enquiry.priority)}</span>
                      </td>
                      <td className="px-6 py-3.5">
                        <span className={`pill ${statusClass(enquiry.status)}`}>{label(enquiry.status)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="space-y-6">
          {/* divisions */}
          <div className="card p-6">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-semibold text-navy">Open by division</h2>
              {data && <span className="text-sm text-slate-400">{totalOpen} total</span>}
            </div>
            <div className="mt-5 space-y-4">
              {!data &&
                Array.from({ length: 3 }, (_, i) => <div key={i} className="h-8 animate-pulse rounded-lg bg-slate-100" />)}
              {(data?.openEnquiriesByDivision ?? []).map((row) => (
                <div key={row.division}>
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-slate-700">{label(row.division)}</span>
                    <span className="font-semibold tabular-nums text-navy">{row.count}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-gradient-to-r from-blue to-[#5b84f5]" style={{ width: `${(row.count / maxDivision) * 100}%` }} />
                  </div>
                </div>
              ))}
              {data && data.openEnquiriesByDivision.length == 0 && (
                <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">Nothing open — great work!</p>
              )}
            </div>
          </div>

          {/* upcoming appointments */}
          <div className="card p-6">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-semibold text-navy">Next 7 days</h2>
              <Link href="/?tab=appointments" className="text-sm font-semibold text-blue hover:underline">
                Calendar
              </Link>
            </div>
            <ol className="relative mt-5 space-y-4 before:absolute before:bottom-2 before:left-6 before:top-2 before:w-px before:bg-slate-200">
              {!data && Array.from({ length: 2 }, (_, i) => <li key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />)}
              {(data?.upcomingAppointments ?? []).map((item) => {
                const start = new Date(item.startAt);
                return (
                  <li key={item.id} className="relative flex gap-4">
                    <span className="relative z-10 grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-center leading-none shadow-sm">
                      <span>
                        <span className="block font-display text-base font-bold text-navy">{start.getDate()}</span>
                        <span className="block text-[9px] font-bold uppercase tracking-wider text-gold-deep">
                          {start.toLocaleDateString("en-GB", { month: "short" })}
                        </span>
                      </span>
                    </span>
                    <div className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3 py-2">
                      <p className="truncate text-sm font-semibold text-navy">{item.subject}</p>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                        <Icon name="clock" className="h-3.5 w-3.5" />
                        {start.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                        <span className={`pill ml-auto ${statusClass(item.status)}`}>{label(item.status)}</span>
                      </div>
                    </div>
                  </li>
                );
              })}
              {data && data.upcomingAppointments.length == 0 && (
                <li className="relative z-10 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No appointments this week.</li>
              )}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
