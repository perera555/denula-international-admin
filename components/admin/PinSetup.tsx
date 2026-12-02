"use client";

import { useEffect, useState } from "react";
import { api } from "./api";
import { Icon } from "./icons";

type PinStatus = { enabled: boolean; pinLength?: number };

// Turn quick PIN sign-in on/off for THIS device (backend: administrators only).
// The device gets a secret cookie; the PIN alone is useless on another device,
// and 5 wrong PINs switch it off.
export default function PinSetup({ role }: { role: string }) {
  const [status, setStatus] = useState<PinStatus | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => api<PinStatus>("/api/auth/pin").then(setStatus).catch(() => setStatus({ enabled: false }));
  useEffect(() => {
    load();
  }, []);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const pin = String(form.get("pin") ?? "");
    if (pin != form.get("confirm")) {
      setNotice({ kind: "error", text: "The PINs do not match." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await api("/api/auth/pin", { method: "POST", json: { pin, label: navigator.userAgent.slice(0, 80) } });
      setNotice({ kind: "ok", text: "PIN sign-in is on for this device." });
      formElement.reset();
      load();
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not set the PIN." });
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    await api("/api/auth/pin", { method: "DELETE" }).catch(() => {});
    setNotice({ kind: "ok", text: "PIN sign-in is off for this device." });
    setBusy(false);
    load();
  }

  return (
    <div className="card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gold-soft text-gold-deep">
            <Icon name="grid" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-navy">Quick PIN sign-in</h2>
            <p className="text-sm text-slate-500">Sign in on this device with a 4–6 digit PIN instead of your password.</p>
          </div>
        </div>
        {status && (
          <span className={`pill ${status.enabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
            {status.enabled ? `On · ${status.pinLength} digits` : "Off"}
          </span>
        )}
      </div>

      {role != "ADMIN" ? (
        <p className="mt-5 flex items-center gap-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
          <Icon name="lock" className="h-4 w-4 shrink-0" /> PIN sign-in is available to administrators only.
        </p>
      ) : (
        <form onSubmit={save} className="mt-6 grid gap-4 border-t border-slate-100 pt-5 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <label>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">{status?.enabled ? "New PIN" : "PIN"}</span>
            <input name="pin" type="password" inputMode="numeric" pattern="\d{4,6}" required minLength={4} maxLength={6} autoComplete="off" className="field tracking-[0.5em]" />
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Confirm PIN</span>
            <input name="confirm" type="password" inputMode="numeric" pattern="\d{4,6}" required minLength={4} maxLength={6} autoComplete="off" className="field tracking-[0.5em]" />
          </label>
          <div className="flex gap-2">
            <button disabled={busy} className="btn-3d disabled:opacity-50">{status?.enabled ? "Change PIN" : "Turn on"}</button>
            {status?.enabled && (
              <button type="button" disabled={busy} onClick={turnOff} className="rounded-xl px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50">
                Turn off
              </button>
            )}
          </div>
        </form>
      )}
      {notice && <p className={`mt-4 rounded-xl p-3 text-sm ${notice.kind == "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{notice.text}</p>}
    </div>
  );
}
