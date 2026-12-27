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
import Members from "./Members";
import Reviews from "./Reviews";
import Gallery from "./Gallery";
import Profile from "./Profile";
import Team from "./Team";
import Backup from "./Backup";
import Guides from "./Guides";
import Legal from "./Legal";
import { Icon, type IconName } from "./icons";

const WEBSITE_URL = process.env.NEXT_PUBLIC_WEBSITE_URL ?? "https://denula-international-web.vercel.app";

const TABS = [
  { key: "dashboard", icon: "dashboard", label: "Dashboard", group: "Overview" },
  { key: "appointments", icon: "calendar", label: "Appointments", group: "Work" },
  { key: "enquiries", icon: "inbox", label: "Enquiries", group: "Work" },
  { key: "members", icon: "card", label: "Member cards", group: "Work" },
  { key: "team", icon: "users", label: "Team & directors", group: "Website" },
  { key: "gallery", icon: "camera", label: "Gallery", group: "Website" },
  { key: "reviews", icon: "star", label: "Reviews", group: "Website" },
  { key: "ads", icon: "megaphone", label: "Ads & banners", group: "Website" },
  { key: "legal", icon: "shield", label: "Legal & compliance", group: "Website" },
  { key: "backup", icon: "database", label: "Backup & restore", group: "System" },
  { key: "profile", icon: "user", label: "My profile", group: "Account" },
  { key: "guides", icon: "book", label: "Guides", group: "Account" },
] as const satisfies readonly { key: string; icon: IconName; label: string; group: string }[];
const GROUPS = [...new Set(TABS.map((t) => t.group))];
type Tab = (typeof TABS)[number]["key"];

// Legal & compliance needs the "legal:edit" privilege (admins always have it).
const canUseTab = (me: Me, key: Tab) => key != "legal" || me.role == "ADMIN" || (me.privileges ?? []).includes("legal:edit");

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

  // The website's "Admin Portal" button opens /?signin: always ask for the
  // username and password then, even if an earlier session is still open.
  const askToSignIn = params.has("signin");
  useEffect(() => {
    if (!askToSignIn) {
      loadMe();
      return;
    }
    fetch("/api/auth/logout", { method: "POST" })
      .catch(() => {})
      .finally(() => {
        router.replace("/");
        setMe(null);
      });
  }, [askToSignIn, loadMe, router]);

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
    <div className="grid gap-6 lg:grid-cols-[17rem_1fr]">
      <aside className="h-fit lg:sticky lg:top-6">
        <div className="hero-navy rounded-[1.75rem] p-4 shadow-[0_40px_70px_-35px_rgba(11,27,63,0.9)]">
          {/* brand */}
          <div className="relative z-10 flex items-center gap-3 px-2 pb-5 pt-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/denula-logo.png"
              alt="Denula International logo"
              width={44}
              height={44}
              className="h-11 w-11 rounded-xl bg-white p-0.5 shadow-[0_6px_16px_-6px_rgba(212,160,58,0.9)] ring-2 ring-gold/60"
            />
            <div className="leading-tight">
              <p className="font-display text-base font-semibold">Denula</p>
              <p className="text-[11px] uppercase tracking-[0.2em] text-white/50">Admin portal</p>
            </div>
          </div>

          {/* signed-in user */}
          <Link
            href="/?tab=profile"
            className="relative z-10 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3 transition hover:bg-white/10"
          >
            <Avatar me={me} size={42} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{me.firstName} {me.lastName}</p>
              <p className="truncate text-xs text-white/55">{me.email}</p>
            </div>
          </Link>

          {/* navigation */}
          <nav className="relative z-10 mt-4 space-y-4">
            {GROUPS.map((group) => (
              <div key={group}>
                <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.25em] text-white/35">{group}</p>
                {TABS.filter((t) => t.group == group && canUseTab(me, t.key)).map((item) => {
                  const active = tab == item.key;
                  return (
                    <Link
                      key={item.key}
                      href={`/?tab=${item.key}`}
                      aria-current={active ? "page" : undefined}
                      className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                        active ? "bg-white text-navy shadow-[0_8px_20px_-10px_rgba(0,0,0,0.6)]" : "text-white/70 hover:bg-white/[0.07] hover:text-white"
                      }`}
                    >
                      {active && <span className="absolute -left-4 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gold" />}
                      <span className={`grid h-8 w-8 place-items-center rounded-lg transition ${active ? "bg-sky text-blue" : "bg-white/[0.06] text-white/70 group-hover:text-white"}`}>
                        <Icon name={item.icon} className="h-[18px] w-[18px]" />
                      </span>
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="relative z-10 mt-5 space-y-1 border-t border-white/10 pt-4">
            <a href={WEBSITE_URL} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-white/60 transition hover:bg-white/[0.07] hover:text-white">
              <Icon name="external" className="h-[18px] w-[18px]" /> View website
            </a>
            <button onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-red-300 transition hover:bg-red-500/15 hover:text-red-200">
              <Icon name="logout" className="h-[18px] w-[18px]" /> Sign out
            </button>
          </div>
        </div>
      </aside>

      <section key={tab} className="rise min-w-0">
        {tab == "dashboard" && <Dashboard me={me} />}
        {tab == "appointments" && <Appointments />}
        {tab == "enquiries" && <Enquiries />}
        {tab == "members" && <Members />}
        {tab == "team" && <Team />}
        {tab == "gallery" && <Gallery />}
        {tab == "reviews" && <Reviews />}
        {tab == "ads" && <AdsManager />}
        {tab == "legal" && canUseTab(me, tab) && <Legal me={me} />}
        {tab == "backup" && <Backup me={me} />}
        {tab == "profile" && <Profile me={me} onChanged={loadMe} />}
        {tab == "guides" && <Guides me={me} />}
      </section>
    </div>
  );
}
