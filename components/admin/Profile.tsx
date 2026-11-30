"use client";

import { useRef, useState } from "react";
import { Avatar, type Me } from "../Avatar";
import TiltCard from "../TiltCard";
import { api } from "./api";
import PinSetup from "./PinSetup";

type Notice = { kind: "ok" | "error"; text: string } | null;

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
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-deep">My profile</p>
        <h1 className="mt-2 text-3xl font-semibold text-navy md:text-4xl">Your admin profile</h1>
      </div>

      {notice && (
        <p className={`rounded-2xl p-4 text-sm ${notice.kind == "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{notice.text}</p>
      )}

      <div className="grid gap-6 xl:grid-cols-[22rem_1fr]">
        {/* 3D staff ID card */}
        <TiltCard className="h-fit overflow-hidden !bg-navy p-0 text-white" max={14}>
          <div className="h-24 bg-gradient-to-r from-blue via-indigo-600 to-gold" />
          <div className="pop -mt-12 flex flex-col items-center px-6 pb-8 text-center">
            <Avatar me={me} size={96} />
            <p className="mt-4 text-xl font-semibold">{me.firstName} {me.lastName}</p>
            <p className="text-sm text-white/65">{me.email}</p>
            <span className="mt-3 rounded-full bg-gold px-3 py-1 text-xs font-bold uppercase tracking-widest text-navy">{me.role}</span>
            <div className="mt-6 flex gap-2">
              <button disabled={busy} onClick={() => fileRef.current?.click()} className="btn-3d btn-gold !px-4 !py-2 text-sm disabled:opacity-50">
                Change photo
              </button>
              {me.photoUrl && (
                <button
                  disabled={busy}
                  onClick={() => act(() => api("/api/auth/photo", { method: "DELETE" }), "Photo removed.")}
                  className="rounded-xl border border-white/20 px-4 py-2 text-sm hover:bg-white/10 disabled:opacity-50"
                >
                  Remove
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => uploadPhoto(e.target.files?.[0])} />
            <p className="mt-3 text-xs text-white/45">JPG, PNG or WEBP, up to 5 MB</p>
          </div>
        </TiltCard>

        <form onSubmit={changePassword} className="glass h-fit space-y-4 rounded-3xl p-6">
          <h2 className="text-lg font-semibold text-navy">Change password</h2>
          <label className="block">
            <span className="mb-1.5 block text-sm text-slate-700">Current password</span>
            <input name="currentPassword" type="password" required autoComplete="current-password" className="field" />
          </label>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-700">New password</span>
              <input name="newPassword" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className="field" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm text-slate-700">Confirm new password</span>
              <input name="confirm" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className="field" />
            </label>
          </div>
          <button disabled={busy} className="btn-3d disabled:opacity-50">Update password</button>
        </form>
      </div>
      <PinSetup role={me.role} />
    </div>
  );
}
