"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DIVISIONS } from "@/lib/company";
import { label } from "@/lib/format";
import { api } from "./api";

type Member = {
  id: string;
  name: string;
  roles: string[];
  position: string;
  division: string | null;
  department: string | null;
  email: string | null;
  phone: string | null;
  bio: string | null;
  photo: string | null;
  sortOrder: number;
  status: string;
};

const ROLES = ["DIRECTOR", "SHAREHOLDER", "MANAGER", "TEAM"];
const EMPTY: Omit<Member, "id"> = { name: "", roles: ["TEAM"], position: "", division: null, department: null, email: null, phone: null, bio: null, photo: null, sortOrder: 100, status: "PUBLISHED" };

// Directors and team shown on the website's Directors and Team pages (needs the content-edit privilege)
export default function Team() {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [editing, setEditing] = useState<(Omit<Member, "id"> & { id?: string }) | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    api<{ data: Member[] }>("/api/team?pageSize=100")
      .then((body) => setMembers(body.data))
      .catch((err) => {
        setNotice({ kind: "error", text: err.message });
        setMembers([]);
      });
  }, []);

  // Keep the list fresh: load now, every 20 s, and whenever the tab regains focus
  useEffect(() => {
    load();
    const timer = setInterval(load, 20_000);
    const onVisible = () => document.visibilityState == "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  async function uploadPhoto(file: File | undefined) {
    if (!file || !editing) return;
    const form = new FormData();
    form.append("file", file);
    setBusy(true);
    try {
      const body = await api<{ data: { url: string } }>("/api/team/photos", { method: "POST", body: form });
      setEditing({ ...editing, photo: body.data.url });
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Upload failed." });
    } finally {
      setBusy(false);
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const { id, ...fields } = editing;
    const payload = { ...fields, email: fields.email || null, department: fields.department || null, phone: fields.phone || null, bio: fields.bio || null };
    setBusy(true);
    setNotice(null);
    try {
      if (id) await api(`/api/team/${id}`, { method: "PUT", json: payload });
      else await api("/api/team", { method: "POST", json: payload });
      setNotice({ kind: "ok", text: `${fields.name} saved. The website shows it within a few minutes.` });
      setEditing(null);
      load();
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not save." });
    } finally {
      setBusy(false);
    }
  }

  // The backend archives (soft-deletes) people, so update the list straight away
  const setStatus = (id: string, status: string) => setMembers((list) => list?.map((m) => (m.id == id ? { ...m, status } : m)) ?? list);

  async function remove(member: Member) {
    if (!confirm(`Remove ${member.name} from the website?`)) return;
    setStatus(member.id, "ARCHIVED");
    if (editing?.id == member.id) setEditing(null);
    try {
      await api(`/api/team/${member.id}`, { method: "DELETE" });
      setNotice({ kind: "ok", text: `${member.name} removed. The website updates within a minute or two.` });
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not remove." });
    } finally {
      load();
    }
  }

  async function restore(member: Member) {
    setStatus(member.id, "PUBLISHED");
    try {
      await api(`/api/team/${member.id}`, { method: "PUT", json: { status: "PUBLISHED" } });
      setNotice({ kind: "ok", text: `${member.name} is back on the website.` });
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not restore." });
    } finally {
      load();
    }
  }

  const active = members?.filter((m) => m.status != "ARCHIVED") ?? [];
  const removed = members?.filter((m) => m.status == "ARCHIVED") ?? [];

  const set = (patch: Partial<Member>) => editing && setEditing({ ...editing, ...patch });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-deep">Team & directors</p>
          <h1 className="mt-2 text-3xl font-semibold text-navy md:text-4xl">People on the website</h1>
          <p className="mt-1 text-sm text-slate-600">Directors appear on the Directors page; managers and staff on the Team page.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setEditing({ ...EMPTY, roles: ["DIRECTOR"], position: "Director" })} className="btn-3d btn-gold">+ Add director</button>
          <button onClick={() => setEditing({ ...EMPTY })} className="btn-3d">+ Add team member</button>
        </div>
      </div>

      {notice && <p className={`rounded-2xl p-4 text-sm ${notice.kind == "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{notice.text}</p>}

      {editing && (
        <form onSubmit={save} className="glass slide-in grid gap-5 rounded-3xl p-6 lg:grid-cols-[12rem_1fr]">
          <div className="text-center">
            <div className="mx-auto h-40 w-40 overflow-hidden rounded-full border-4 border-white bg-gradient-to-br from-sky to-gold-soft shadow-xl">
              {editing.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={editing.photo} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="grid h-full place-items-center text-5xl">👤</span>
              )}
            </div>
            <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="btn-ghost mt-4 !px-4 !py-2 text-sm">
              {busy ? "Uploading…" : "Upload photo"}
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => uploadPhoto(e.target.files?.[0])} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label>
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Full name *</span>
              <input required minLength={2} value={editing.name} onChange={(e) => set({ name: e.target.value })} className="field" />
            </label>
            <label>
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Designation *</span>
              <input required minLength={2} value={editing.position} onChange={(e) => set({ position: e.target.value })} placeholder="Director, Managing Director, Manager…" className="field" />
            </label>
            <label>
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Email</span>
              <input type="email" value={editing.email ?? ""} onChange={(e) => set({ email: e.target.value })} className="field" />
            </label>
            <label>
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Phone (managers only)</span>
              <input value={editing.phone ?? ""} onChange={(e) => set({ phone: e.target.value })} className="field" />
            </label>
            <label>
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Division</span>
              <select value={editing.division ?? ""} onChange={(e) => set({ division: e.target.value || null })} className="field">
                <option value="">— Whole company —</option>
                {DIVISIONS.map((d) => (
                  <option key={d.division} value={d.division}>{d.title}</option>
                ))}
              </select>
            </label>
            <label>
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Order on page</span>
              <input type="number" min={0} value={editing.sortOrder} onChange={(e) => set({ sortOrder: Number(e.target.value) })} className="field" />
            </label>
            <div className="md:col-span-2">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Shown as</span>
              <div className="flex flex-wrap gap-2">
                {ROLES.map((role) => {
                  const on = editing.roles.includes(role);
                  return (
                    <button
                      type="button"
                      key={role}
                      onClick={() => set({ roles: on ? editing.roles.filter((r) => r != role) : [...editing.roles, role] })}
                      className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${on ? "bg-blue text-white shadow-[0_3px_0_#12307f]" : "bg-white text-slate-600 shadow-sm"}`}
                    >
                      {on ? "✓ " : ""}{label(role)}
                    </button>
                  );
                })}
              </div>
            </div>
            <label className="md:col-span-2">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Bio</span>
              <textarea rows={3} maxLength={1000} value={editing.bio ?? ""} onChange={(e) => set({ bio: e.target.value })} className="field" />
            </label>
            <div className="flex gap-3 md:col-span-2">
              <button disabled={busy} className="btn-3d disabled:opacity-50">Save</button>
              <button type="button" onClick={() => setEditing(null)} className="btn-ghost">Cancel</button>
            </div>
          </div>
        </form>
      )}

      {members == null ? (
        <div className="glass h-64 animate-pulse rounded-3xl" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {active.map((m) => (
            <div key={m.id} className="glass flex items-center gap-4 rounded-3xl p-4">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full bg-gradient-to-br from-sky to-gold-soft">
                {m.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.photo} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="grid h-full place-items-center text-2xl">👤</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-navy">{m.name}</p>
                <p className="truncate text-sm text-gold-deep">{m.position}</p>
                <p className="truncate text-xs text-slate-500">{m.roles.map(label).join(", ")}{m.status != "PUBLISHED" ? ` · ${label(m.status)}` : ""}</p>
              </div>
              <div className="flex flex-col gap-1">
                <button onClick={() => setEditing({ ...m })} className="rounded-lg px-2 py-1 text-xs font-semibold text-blue hover:bg-sky">Edit</button>
                <button onClick={() => remove(m)} className="rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50">Remove</button>
              </div>
            </div>
          ))}
          {active.length == 0 && (
            <p className="glass rounded-3xl p-8 text-center text-slate-500 sm:col-span-2 xl:col-span-3">
              {removed.length ? "Everyone has been removed. Restore someone below or add a new person." : "No one added yet. Add your directors first."}
            </p>
          )}
        </div>
      )}

      {removed.length > 0 && (
        <details className="glass rounded-3xl p-5">
          <summary className="cursor-pointer text-sm font-semibold text-slate-600">Removed from the website ({removed.length})</summary>
          <ul className="mt-4 divide-y divide-slate-100">
            {removed.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-500 line-through">{m.name}</p>
                  <p className="truncate text-xs text-slate-400">{m.position}</p>
                </div>
                <button onClick={() => restore(m)} className="rounded-lg px-3 py-1 text-xs font-semibold text-blue hover:bg-sky">Restore</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
