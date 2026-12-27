"use client";

import Link from "next/link";
import { useState } from "react";
import type { Me } from "../Avatar";
import { Icon, type IconName } from "./icons";

type Section = { id: string; icon: IconName; title: string; tab?: string; steps: string[]; tips?: string[] };

const USER_GUIDE: Section[] = [
  {
    id: "signin",
    icon: "key",
    title: "Signing in and out",
    steps: [
      "Open the admin portal and sign in with your work email and password.",
      "If an administrator turned on quick PIN sign-in on this computer, you can type the PIN instead.",
      "Use Sign out at the bottom of the menu when you leave a shared computer.",
    ],
    tips: ["Five wrong PINs switch PIN sign-in off on that device — sign in with your password and set it up again."],
  },
  {
    id: "dashboard",
    icon: "dashboard",
    title: "Dashboard",
    tab: "dashboard",
    steps: [
      "The top band shows today's most important numbers: open enquiries, appointments and payments to confirm.",
      "Cards marked “Action” have something waiting. Click a card to open the page where you handle it.",
      "Recent enquiries, open work by division and the next 7 days of appointments are listed below.",
    ],
  },
  {
    id: "enquiries",
    icon: "inbox",
    title: "Enquiries",
    tab: "enquiries",
    steps: [
      "Search by reference, subject or customer email, or filter by division and status.",
      "Change an enquiry's priority or status with the drop-downs on its row. The change is saved straight away.",
      "Keep the status up to date so the dashboard counts stay correct.",
    ],
    tips: ["You only see the divisions you are assigned to. Ask an administrator if one is missing."],
  },
  {
    id: "members",
    icon: "card",
    title: "Member cards",
    tab: "members",
    steps: [
      "Every Rs. 100 spent earns 1 point. Payments confirmed in the system add their points automatically.",
      "For a sale without a payment in the system, find the member and use Add a purchase. Each bill number counts once.",
      "At 7,500, 10,000 and 20,000 points the member can have a free gift. Press Give gift when you hand it over.",
    ],
  },
  {
    id: "appointments",
    icon: "calendar",
    title: "Appointments",
    tab: "appointments",
    steps: [
      "Appointments are shown with their date and time in Sri Lanka time.",
      "Press Approve or Reject on a pending request, and Mark done after the meeting. Edit changes the time, place or details.",
      "Reject and Cancel ask for a reason, which is sent to the customer.",
      "Changes are copied to the office Google Calendar automatically. If that fails, press Retry calendar, or Retry all at the top.",
      "Filter by status, date or name. Export CSV downloads the filtered list for Excel.",
    ],
  },
  {
    id: "profile",
    icon: "user",
    title: "My profile",
    tab: "profile",
    steps: [
      "Change your photo with the camera button (JPG, PNG or WEBP, up to 5 MB).",
      "Change your password: type your current password, then the new one twice (at least 8 characters).",
    ],
  },
];

const ADMIN_GUIDE: Section[] = [
  {
    id: "pin",
    icon: "grid",
    title: "Quick PIN sign-in",
    tab: "profile",
    steps: [
      "Go to My profile → Quick PIN sign-in.",
      "Enter a 4–6 digit PIN twice and press Turn on.",
      "The PIN works only on that computer and browser. Repeat on each device you use.",
    ],
    tips: ["Never write the PIN down or share it in chats.", "Press Turn off on a device you no longer use."],
  },
  {
    id: "team",
    icon: "users",
    title: "Team & directors on the website",
    tab: "team",
    steps: [
      "Add director or Add team member opens the form. Name and designation are required.",
      "Choose how the person is shown (Director, Shareholder, Manager, Team) and the order on the page.",
      "Remove takes a person off the website straight away. They move to “Removed from the website”, where Restore brings them back.",
    ],
    tips: ["The list refreshes on its own. The public website can take a minute or two to show changes."],
  },
  {
    id: "reviews",
    icon: "star",
    title: "Customer reviews",
    tab: "reviews",
    steps: [
      "Needs attention lists 1–2 star reviews that are still on the website. Check these first.",
      "Remove from website hides a bad or out-of-date review. Pick or type a reason — it is saved with the review.",
      "Removed shows every hidden review with who removed it, when and why. Publish again puts it back.",
      "Tick several reviews to remove or publish them together.",
      "Update corrects a review that staff added from Facebook, Google and so on. A customer's own words cannot be edited — only removed.",
      "Delete erases a review for good (spam or abuse). Prefer Remove from website, which keeps a record.",
    ],
  },
  {
    id: "ads",
    icon: "megaphone",
    title: "Ads & banners",
    tab: "ads",
    steps: [
      "Edit the top bar, home page slides and inline ads.",
      "Save draft keeps your changes private. Publish puts them on the website.",
    ],
  },
  {
    id: "backup",
    icon: "database",
    title: "Backup & restore",
    tab: "backup",
    steps: [
      "Backup: open Backup & restore, type your password and press Download full backup. Every table of the PostgreSQL database is saved to one .json file.",
      "Make a backup at least once a week, and always before big changes.",
      "Restore: choose a backup file, check its date and record count, type your password and RESTORE, then press Restore database.",
      "Leave “Download a backup of the current data first” ticked — it lets you undo the restore.",
    ],
    tips: [
      "Restore replaces ALL data. Anything added after the backup was made is lost.",
      "A restore either finishes completely or changes nothing.",
      "A backup can only be restored on a database at the same version. After a system update, make a fresh backup.",
      "Uploaded photos and documents are not inside the backup. Back up the server's upload storage separately.",
      "Backup files contain customer details and password hashes. Store them encrypted and never email them.",
    ],
  },
];

function GuideSection({ section, open, onToggle }: { section: Section; open: boolean; onToggle: () => void }) {
  return (
    <div id={section.id} className="card scroll-mt-6 overflow-hidden">
      <button onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-4 p-5 text-left">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky text-blue">
          <Icon name={section.icon} className="h-[18px] w-[18px]" />
        </span>
        <span className="flex-1 font-semibold text-navy">{section.title}</span>
        <Icon name="arrow" className={`h-4 w-4 text-slate-400 transition ${open ? "rotate-90" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-slate-100 px-5 pb-5 pt-4">
          <ol className="space-y-3">
            {section.steps.map((step, i) => (
              <li key={i} className="flex gap-3 text-sm text-slate-700">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-navy text-xs font-bold text-white">{i + 1}</span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
          {section.tips && (
            <ul className="mt-4 space-y-1.5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
              {section.tips.map((tip, i) => (
                <li key={i} className="flex gap-2"><span>💡</span>{tip}</li>
              ))}
            </ul>
          )}
          {section.tab && (
            <Link href={`/?tab=${section.tab}`} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-blue hover:underline">
              Open {section.title.split(" ")[0] == "Quick" ? "My profile" : section.title} <Icon name="arrow" className="h-4 w-4" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

export default function Guides({ me }: { me: Me }) {
  const isAdmin = me.role == "ADMIN";
  const [guide, setGuide] = useState<"user" | "admin">("user");
  const [open, setOpen] = useState<Set<string>>(new Set(["signin"]));
  const sections = guide == "admin" ? ADMIN_GUIDE : USER_GUIDE;
  const toggle = (id: string) => setOpen((s) => (s.has(id) ? new Set([...s].filter((x) => x != id)) : new Set([...s, id])));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Help</p>
          <h1 className="mt-2 text-3xl font-semibold text-navy md:text-4xl">Guides</h1>
          <p className="mt-1 text-sm text-slate-600">Step-by-step help for everyday work and for administrators.</p>
        </div>
        <div className="flex rounded-2xl bg-slate-100 p-1">
          {(["user", "admin"] as const).map((g) => (
            <button
              key={g}
              onClick={() => {
                setGuide(g);
                setOpen(new Set([g == "admin" ? "pin" : "signin"]));
              }}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${guide == g ? "bg-white text-navy shadow" : "text-slate-500 hover:text-navy"}`}
            >
              {g == "user" ? "User guide" : "Admin guide"}
            </button>
          ))}
        </div>
      </div>

      {guide == "admin" && !isAdmin && (
        <p className="rounded-2xl bg-slate-100 p-4 text-sm text-slate-600">
          Some of these tasks need an administrator account. You can read the guide, but ask an administrator to do them.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[14rem_1fr]">
        <nav className="card h-fit p-3 lg:sticky lg:top-6">
          <p className="px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">Contents</p>
          {sections.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              onClick={() => setOpen((o) => new Set([...o, s.id]))}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-50 hover:text-navy"
            >
              <Icon name={s.icon} className="h-4 w-4" /> {s.title}
            </a>
          ))}
          <div className="mt-2 flex gap-2 border-t border-slate-100 px-3 pt-3 text-xs">
            <button onClick={() => setOpen(new Set(sections.map((s) => s.id)))} className="font-semibold text-blue hover:underline">Expand all</button>
            <span className="text-slate-300">·</span>
            <button onClick={() => setOpen(new Set())} className="font-semibold text-blue hover:underline">Collapse</button>
            <span className="text-slate-300">·</span>
            <button onClick={() => window.print()} className="font-semibold text-blue hover:underline">Print</button>
          </div>
        </nav>

        <div className="space-y-3">
          {sections.map((s) => (
            <GuideSection key={s.id} section={s} open={open.has(s.id)} onToggle={() => toggle(s.id)} />
          ))}
        </div>
      </div>
    </div>
  );
}
