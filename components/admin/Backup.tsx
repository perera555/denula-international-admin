"use client";

import { useEffect, useRef, useState } from "react";
import type { Me } from "../Avatar";
import { Icon } from "./icons";

type Notice = { kind: "ok" | "error"; text: string } | null;
type FileInfo = { file: File; createdAt: string | null; tables: number; rows: number; valid: boolean };

const LAST_KEY = "denula-last-backup";

// Ask the backend for a full backup and save it as a file in the browser
async function downloadBackup(password: string) {
  const response = await fetch("/api/backup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `Backup failed (${response.status})`);
  }
  const name = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? "denula-backup.json";
  const url = URL.createObjectURL(await response.blob());
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  localStorage.setItem(LAST_KEY, new Date().toISOString());
  return name;
}

// Read the summary at the top of a backup file so the admin can check it before restoring
async function inspect(file: File): Promise<FileInfo> {
  try {
    const doc = JSON.parse(await file.text());
    const counts: Record<string, number> = doc?.counts ?? {};
    return {
      file,
      createdAt: typeof doc?.createdAt == "string" ? doc.createdAt : null,
      tables: Object.keys(counts).length,
      rows: Object.values(counts).reduce((sum, n) => sum + Number(n || 0), 0),
      valid: doc?.format == "denula-backup" && typeof doc?.tables == "object",
    };
  } catch {
    return { file, createdAt: null, tables: 0, rows: 0, valid: false };
  }
}

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function daysSince(iso: string | null) {
  return iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000) : null;
}

// Full PostgreSQL backup and restore (administrators only)
export default function Backup({ me }: { me: Me }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [last, setLast] = useState<string | null>(null);
  const [busy, setBusy] = useState<"backup" | "restore" | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [info, setInfo] = useState<FileInfo | null>(null);
  const [safetyCopy, setSafetyCopy] = useState(true);
  const [confirmText, setConfirmText] = useState("");

  useEffect(() => setLast(localStorage.getItem(LAST_KEY)), []);

  if (me.role != "ADMIN") {
    return (
      <div className="card mx-auto max-w-lg p-10 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-500">
          <Icon name="lock" />
        </span>
        <h1 className="mt-4 text-2xl font-semibold text-navy">Administrators only</h1>
        <p className="mt-2 text-sm text-slate-600">Ask an administrator to make or restore a database backup.</p>
      </div>
    );
  }

  async function backup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const password = String(new FormData(formElement).get("password") ?? "");
    setBusy("backup");
    setNotice(null);
    try {
      const name = await downloadBackup(password);
      setLast(localStorage.getItem(LAST_KEY));
      setNotice({ kind: "ok", text: `Backup downloaded: ${name}. Keep it somewhere safe — it contains customer details.` });
      formElement.reset();
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Backup failed." });
    } finally {
      setBusy(null);
    }
  }

  async function restore(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!info?.valid) return;
    const formElement = event.currentTarget;
    const password = String(new FormData(formElement).get("password") ?? "");
    if (!confirm("Replace ALL data in the database with this backup?\n\nEverything added since the backup was made will be lost.")) return;

    setBusy("restore");
    setNotice(null);
    try {
      if (safetyCopy) await downloadBackup(password);

      const form = new FormData();
      form.append("file", info.file);
      form.append("password", password);
      form.append("confirm", confirmText);
      form.append("size", String(info.file.size));
      const response = await fetch("/api/backup/restore", { method: "POST", body: form });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.message ?? `Restore failed (${response.status})`);

      setNotice({
        kind: "ok",
        text: `Database restored: ${body.data.rows.toLocaleString()} records in ${Object.keys(body.data.counts).length} tables.${
          body.data.signedOut ? " Your account is not in this backup, so you will be signed out." : ""
        }`,
      });
      setInfo(null);
      setConfirmText("");
      formElement.reset();
      if (body.data.signedOut) setTimeout(() => location.reload(), 3000);
    } catch (err) {
      setNotice({ kind: "error", text: `${err instanceof Error ? err.message : "Restore failed."} Nothing was changed.` });
    } finally {
      setBusy(null);
    }
  }

  const age = daysSince(last);

  return (
    <div className="space-y-6">
      <div className="hero-navy rounded-[1.75rem] p-6 md:p-8">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold">System</p>
            <h1 className="mt-2 text-3xl font-semibold md:text-4xl">Backup &amp; restore</h1>
            <p className="mt-2 max-w-lg text-sm text-white/65">
              A full copy of the PostgreSQL database — customers, enquiries, appointments, payments, reviews, team, website content and staff
              accounts.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-5 py-4">
            <p className="text-xs text-white/55">Last backup from this browser</p>
            <p className="mt-1 font-display text-xl font-semibold">{last ? when(last) : "Never"}</p>
            {age != null && age >= 7 && <p className="mt-1 text-xs text-amber-300">{age} days ago — time for a new one</p>}
          </div>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${notice.kind == "ok" ? "border-emerald-100 bg-emerald-50 text-emerald-800" : "border-red-100 bg-red-50 text-red-700"}`}
        >
          <Icon name={notice.kind == "ok" ? "shield" : "lock"} className="mt-0.5 h-5 w-5 shrink-0" />
          {notice.text}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        {/* backup */}
        <form onSubmit={backup} className="card h-fit p-6">
          <div className="flex items-start gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue/10 text-blue">
              <Icon name="download" />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-navy">Download a backup</h2>
              <p className="text-sm text-slate-500">Saves every table as one .json file to your computer.</p>
            </div>
          </div>
          <ul className="mt-5 space-y-2 text-sm text-slate-600">
            <li className="flex gap-2"><span className="text-emerald-600">✓</span> All 40+ database tables, read at one moment so nothing is half-saved</li>
            <li className="flex gap-2"><span className="text-emerald-600">✓</span> Can be restored on this system at the same version</li>
            <li className="flex gap-2"><span className="text-amber-600">!</span> Uploaded photos and documents are files on the server and are not inside this backup</li>
          </ul>
          <label className="mt-5 block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Your password</span>
            <input name="password" type="password" required autoComplete="current-password" className="field" />
          </label>
          <button disabled={busy != null} className="btn-3d mt-5 w-full justify-center disabled:opacity-50">
            <Icon name="download" className="h-4 w-4" /> {busy == "backup" ? "Preparing backup…" : "Download full backup"}
          </button>
        </form>

        {/* restore */}
        <form onSubmit={restore} className="card h-fit border-red-100 p-6">
          <div className="flex items-start gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red-50 text-red-600">
              <Icon name="upload" />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-navy">Restore from a backup</h2>
              <p className="text-sm text-slate-500">Replaces <b>all</b> current data with the backup&apos;s. If anything goes wrong, nothing is changed.</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 p-6 text-sm font-semibold text-slate-500 transition hover:border-blue hover:text-blue"
          >
            <Icon name="database" /> {info ? info.file.name : "Choose a backup file (.json)"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              setInfo(file ? await inspect(file) : null);
              e.target.value = "";
            }}
          />

          {info &&
            (info.valid ? (
              <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-500">
                <div><p className="font-display text-base font-bold text-navy">{info.createdAt ? when(info.createdAt) : "—"}</p>made</div>
                <div><p className="font-display text-base font-bold text-navy">{info.tables}</p>tables</div>
                <div><p className="font-display text-base font-bold text-navy">{info.rows.toLocaleString()}</p>records</div>
              </div>
            ) : (
              <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">This is not a Denula backup file.</p>
            ))}

          {info?.valid && (
            <div className="mt-5 space-y-4">
              <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-sky/60 p-3 text-sm text-slate-700">
                <input type="checkbox" checked={safetyCopy} onChange={(e) => setSafetyCopy(e.target.checked)} className="mt-0.5 h-4 w-4 accent-blue" />
                <span>Download a backup of the current data first (recommended), so you can undo this restore.</span>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Your password</span>
                <input name="password" type="password" required autoComplete="current-password" className="field" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Type <b className="text-red-600">RESTORE</b> to confirm
                </span>
                <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" className="field font-mono tracking-widest" />
              </label>
              <button
                disabled={busy != null || confirmText != "RESTORE"}
                className="inline-flex w-full items-center justify-center gap-2 rounded-[0.9rem] bg-red-600 px-5 py-3 font-semibold text-white shadow-[0_5px_0_#7f1d1d] transition hover:bg-red-700 disabled:opacity-40"
              >
                <Icon name="upload" className="h-4 w-4" /> {busy == "restore" ? "Restoring… do not close this page" : "Restore database"}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
