"use client";

import { useRef, useState } from "react";
import { Avatar, type Me } from "../Avatar";
import { api } from "./api";
import { Icon, type IconName } from "./icons";
import PinSetup from "./PinSetup";

type Notice = { kind: "ok" | "error"; text: string } | null;

const ROLE_INFO: Record<string, string> = {
  ADMIN: "Full access to every part of the portal",
  STAFF: "Handles enquiries, appointments and website content",
  FINANCE: "Confirms payments and manages quotes",
};

function SecretField({ name, label, autoComplete, minLength }: { name: string; label: string; autoComplete: string; minLength?: number }) {
  const [show, setShow] = useState(false);
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</span>
      <span className="relative block">
        <input name={name} type={show ? "text" : "password"} required minLength={minLength} maxLength={72} autoComplete={autoComplete} className="field pr-11" />
        <button
          type="button"
          onClick={() => setShow(!show)}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-navy"
        >
          <Icon name={show ? "eyeOff" : "eye"} className="h-4 w-4" />
        </button>
      </span>
    </label>
  );
}

function DetailRow({ icon, label, value }: { icon: IconName; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 py-3.5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky text-blue">
        <Icon name={icon} className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
        <div className="truncate text-sm font-medium text-navy">{value}</div>
      </div>
    </div>
  );
}

export default function Profile({ me, onChanged }: { me: Me; onChanged: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);

  async function act(task: () => Promise<unknown>, success: string) {
    setBusy(true);
    setNotice(null);
    try {
      await task();
      setNotice({ kind: "ok", text: success });
      onChanged();
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Something went wrong." });
    } finally {
      setBusy(false);
    }
  }

  function uploadPhoto(file: File | undefined) {
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    act(() => api("/api/auth/photo", { method: "POST", body: form }), "Profile photo updated.");
  }

  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (form.get("newPassword") != form.get("confirm")) {
      setNotice({ kind: "error", text: "The new passwords do not match." });
      return;
    }
    await act(
      () => api("/api/auth/password", { method: "PUT", json: { currentPassword: form.get("currentPassword"), newPassword: form.get("newPassword") } }),
      "Password changed.",
    );
    formElement.reset();
  }

  return (
    <div className="space-y-6">
      {/* cover + identity */}
      <div className="card overflow-hidden">
        <div className="hero-navy h-32 md:h-40">
          <p className="eyebrow relative z-10 p-6 !text-gold">My profile</p>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4 px-6 pb-6">
          <div className="flex flex-wrap items-end gap-5">
            <div className="relative -mt-14 rounded-full bg-white p-1.5 shadow-xl">
              <Avatar me={me} size={112} />
              <button
                disabled={busy}
                onClick={() => fileRef.current?.click()}
                aria-label="Change photo"
                className="absolute bottom-1 right-1 grid h-9 w-9 place-items-center rounded-full bg-blue text-white shadow-lg ring-4 ring-white transition hover:scale-105 disabled:opacity-50"
              >
                <Icon name="camera" className="h-4 w-4" />
              </button>
            </div>
            <div className="pb-1">
              <h1 className="text-2xl font-semibold text-navy md:text-3xl">
                {me.firstName} {me.lastName}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                <span className="pill bg-gold-soft text-gold-deep">{me.role}</span>
                <span>{me.email}</span>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button disabled={busy} onClick={() => fileRef.current?.click()} className="btn-ghost !px-4 !py-2 text-sm disabled:opacity-50">
              <Icon name="camera" className="h-4 w-4" /> {me.photoUrl ? "Change photo" : "Upload photo"}
            </button>
            {me.photoUrl && (
              <button
                disabled={busy}
                onClick={() => act(() => api("/api/auth/photo", { method: "DELETE" }), "Photo removed.")}
                className="inline-flex items-center gap-2 rounded-[0.9rem] px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
              >
                <Icon name="trash" className="h-4 w-4" /> Remove
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => uploadPhoto(e.target.files?.[0])} />
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={`flex items-center gap-3 rounded-2xl border p-4 text-sm ${
            notice.kind == "ok" ? "border-emerald-100 bg-emerald-50 text-emerald-800" : "border-red-100 bg-red-50 text-red-700"
          }`}
        >
          <Icon name={notice.kind == "ok" ? "shield" : "lock"} className="h-5 w-5 shrink-0" />
          {notice.text}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[22rem_1fr]">
        {/* account details */}
        <div className="card h-fit p-6">
          <h2 className="text-lg font-semibold text-navy">Account details</h2>
          <p className="text-sm text-slate-500">Ask another administrator to change your name or role.</p>
          <div className="mt-3 divide-y divide-slate-100">
            <DetailRow icon="user" label="Full name" value={`${me.firstName} ${me.lastName ?? ""}`} />
            <DetailRow icon="mail" label="Email" value={me.email} />
            <DetailRow icon="shield" label="Role" value={<>{me.role.charAt(0) + me.role.slice(1).toLowerCase()} <span className="font-normal text-slate-400">— {ROLE_INFO[me.role] ?? "Staff access"}</span></>} />
          </div>
          <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Photos: JPG, PNG or WEBP, up to 5 MB.</p>
        </div>

        {/* password */}
        <form onSubmit={changePassword} className="card h-fit p-6">
          <div className="flex items-start gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue/10 text-blue">
              <Icon name="key" />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-navy">Change password</h2>
              <p className="text-sm text-slate-500">Use at least 8 characters.</p>
            </div>
          </div>
          <div className="mt-6 space-y-4">
            <SecretField name="currentPassword" label="Current password" autoComplete="current-password" />
            <div className="grid gap-4 md:grid-cols-2">
              <SecretField name="newPassword" label="New password" autoComplete="new-password" minLength={8} />
              <SecretField name="confirm" label="Confirm new password" autoComplete="new-password" minLength={8} />
            </div>
          </div>
          <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
            <button disabled={busy} className="btn-3d disabled:opacity-50">
              {busy ? "Saving…" : "Update password"}
            </button>
          </div>
        </form>
      </div>

      <PinSetup role={me.role} />
    </div>
  );
}
