"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Avatar, isStaff, type Me } from "../Avatar";
import { api } from "./api";
import AdminLogin from "./AdminLogin";
import Dashboard from "./Dashboard";
import AdsManager from "./AdsManager";
import Appointments from "./Appointments";
import Enquiries from "./Enquiries";
import Profile from "./Profile";
import Team from "./Team";

const WEBSITE_URL = process.env.NEXT_PUBLIC_WEBSITE_URL ?? "https://denula-international-web.vercel.app";

const TABS = [
  { key: "dashboard", icon: "📊", label: "Dashboard" },
  { key: "appointments", icon: "📅", label: "Appointments" },
  { key: "enquiries", icon: "📨", label: "Enquiries" },
  { key: "team", icon: "👥", label: "Team & directors" },
  { key: "ads", icon: "📣", label: "Ads & banners" },
  { key: "profile", icon: "👤", label: "My profile" },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default function AdminApp() {
  const router = useRouter();
  const params = useSearchParams();
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const tab: Tab = TABS.some((t) => t.key == params.get("tab")) ? (params.get("tab") as Tab) : "dashboard";

  const loadMe = useCallback(() => {
    api<{ user: Me }>("/api/auth/me")
      .then((body) => setMe(body.user))
      .catch(() => setMe(null));
  }, []);

  useEffect(loadMe, [loadMe]);

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setMe(null);
    router.refresh();
  }

  if (me === undefined) {
    return <div className="glass h-96 animate-pulse rounded-3xl" />;
  }

  if (me === null) {
    return <AdminLogin onSignedIn={loadMe} />;
  }

  if (!isStaff(me.role)) {
    return (
      <div className="glass mx-auto max-w-lg rounded-3xl p-10 text-center">
        <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-red-50 text-3xl">🔒</div>
        <h1 className="text-2xl font-semibold text-navy">Staff only</h1>
        <p className="mt-2 text-slate-600">
          You are signed in as <b>{me.email}</b>, which is a customer account. Sign in with an admin or staff account to
          open the dashboard.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button onClick={signOut} className="btn-3d">Sign in as admin</button>
          <a href={`${WEBSITE_URL}/account`} className="btn-ghost">Go to website</a>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
      <aside className="h-fit lg:sticky lg:top-28">
        <div className="relative overflow-hidden rounded-3xl bg-navy p-6 text-white shadow-[0_40px_70px_-35px_rgba(11,27,63,0.9)]">
          <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gold/30 blur-2xl" />
          <div className="relative flex items-center gap-3">
            <Avatar me={me} size={52} />
            <div className="min-w-0">
              <p className="truncate font-semibold">{me.firstName} {me.lastName}</p>
              <span className="mt-1 inline-block rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-navy">{me.role}</span>
            </div>
          </div>
        </div>
        <nav className="glass mt-4 rounded-3xl p-2">
          {TABS.map((item) => (
            <Link
              key={item.key}
              href={`/?tab=${item.key}`}
              className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition ${
                tab == item.key ? "bg-blue text-white shadow-[0_5px_0_#12307f]" : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <span>{item.icon}</span> {item.label}
            </Link>
          ))}
          <button onClick={signOut} className="mt-1 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm text-red-600 hover:bg-red-50">
            <span>⎋</span> Sign out
          </button>
        </nav>
      </aside>

      <section className="min-w-0">
        {tab == "dashboard" && <Dashboard me={me} />}
        {tab == "appointments" && <Appointments />}
        {tab == "enquiries" && <Enquiries />}
        {tab == "team" && <Team />}
        {tab == "ads" && <AdsManager />}
        {tab == "profile" && <Profile me={me} onChanged={loadMe} />}
      </section>
    </div>
  );
}
