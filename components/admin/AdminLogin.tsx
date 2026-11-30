"use client";

import { useEffect, useRef, useState } from "react";
import PasswordField from "../PasswordField";
import { api } from "./api";

const SAVED_EMAIL = "denula.admin.savedEmail";

type PinStatus = { enabled: boolean; pinLength?: number; firstName?: string };

// Admin sign in: email + password, or the quick PIN when it is set up on this device
export default function AdminLogin({ onSignedIn }: { onSignedIn: () => void }) {
  const [mode, setMode] = useState<"password" | "pin">("password");
  const [pinStatus, setPinStatus] = useState<PinStatus>({ enabled: false });
  const [email, setEmail] = useState("");
  const [rememberEmail, setRememberEmail] = useState(true);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pinRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setEmail(localStorage.getItem(SAVED_EMAIL) ?? "");
    api<PinStatus>("/api/auth/pin")
      .then((status) => {
        setPinStatus(status);
        if (status.enabled) setMode("pin");
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (mode == "pin") pinRef.current?.focus();
  }, [mode]);

  async function passwordLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/login", {
        method: "POST",
        json: { email: email.trim(), password: String(form.get("password") ?? ""), remember: form.get("remember") == "on" },
      });
      if (rememberEmail) localStorage.setItem(SAVED_EMAIL, email.trim());
      else localStorage.removeItem(SAVED_EMAIL);
      onSignedIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setBusy(false);
    }
  }

  async function pinLogin(value: string) {
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/pin/login", { method: "POST", json: { pin: value } });
      onSignedIn();
    } catch (err) {
      setPin("");
      setError(err instanceof Error ? err.message : "Wrong PIN.");
      api<PinStatus>("/api/auth/pin").then((status) => {
        setPinStatus(status);
        if (!status.enabled) setMode("password");
      });
    } finally {
      setBusy(false);
    }
  }

  function onPinChange(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, pinStatus.pinLength ?? 6);
    setPin(digits);
    if (pinStatus.pinLength && digits.length == pinStatus.pinLength) pinLogin(digits);
  }

  return (
    <div className="mx-auto mt-6 grid max-w-5xl overflow-hidden rounded-[2rem] shadow-[0_50px_90px_-40px_rgba(11,27,63,0.6)] md:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-navy p-12 text-white md:block">
        <div className="absolute -left-10 top-10 h-56 w-56 rounded-full bg-blue/40 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-56 w-56 rounded-full bg-gold/30 blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 rotate-45 place-items-center rounded-xl bg-gradient-to-br from-gold to-gold-deep">
              <span className="-rotate-45 font-display text-lg font-bold">D</span>
            </span>
            <p className="font-display text-lg font-semibold">Denula International</p>
          </div>
          <p className="mt-10 text-xs font-bold uppercase tracking-[0.3em] text-gold">Admin portal</p>
          <h1 className="mt-4 text-4xl font-semibold leading-tight">Run all six divisions from one place</h1>
        </div>
        <div className="relative mt-10 space-y-4">
          {[
            ["📅", "Appointments", "Confirm and manage — synced to Google Calendar"],
            ["📨", "Enquiries", "Prioritise and follow up"],
            ["👥", "Team & directors", "Profiles shown on the website"],
          ].map(([icon, title, text], i) => (
            <div key={title} className="floaty flex items-center gap-4 rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur" style={{ animationDelay: `${-i * 2}s` }}>
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-xl">{icon}</span>
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="block text-xs text-white/60">{text}</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white p-10 md:p-12">
          <div className="mb-6 grid grid-cols-2 rounded-2xl bg-slate-100 p-1 text-sm font-semibold">
            {(["pin", "password"] as const).map((m) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className={`rounded-xl py-2 transition ${mode == m ? "bg-white text-navy shadow" : "text-slate-500"}`}
              >
                {m == "pin" ? "🔢 PIN" : "🔑 Email & password"}
              </button>
            ))}
          </div>

        {mode == "pin" && !pinStatus.enabled ? (
          <div className="text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-sky text-3xl">🔢</div>
            <h2 className="mt-4 text-2xl font-semibold text-navy">PIN sign-in</h2>
            <p className="mt-2 text-sm text-slate-600">PIN isn&apos;t set up on this device yet. To turn it on (administrators only):</p>
            <ol className="mx-auto mt-4 max-w-xs space-y-2 text-left text-sm text-slate-700">
              <li><b>1.</b> Sign in once with your email and password</li>
              <li><b>2.</b> Open <b>My profile → Quick PIN sign-in</b></li>
              <li><b>3.</b> Enter your 4–6 digit PIN and press <b>Turn on</b></li>
            </ol>
            <p className="mt-3 text-xs text-slate-500">After that, this device signs in with just your PIN.</p>
            <button onClick={() => setMode("password")} className="btn-3d mt-6">Sign in with email & password</button>
          </div>
        ) : mode == "pin" ? (
          <div className="text-center">
            <h2 className="text-3xl font-semibold text-navy">Welcome back{pinStatus.firstName ? `, ${pinStatus.firstName}` : ""}</h2>
            <p className="mt-1 text-sm text-slate-500">Enter your {pinStatus.pinLength}-digit PIN</p>
            <div className="relative mx-auto mt-8 w-fit" onClick={() => pinRef.current?.focus()}>
              <div className="flex gap-3">
                {Array.from({ length: pinStatus.pinLength ?? 4 }, (_, i) => (
                  <span
                    key={i}
                    className={`grid h-14 w-12 place-items-center rounded-2xl border-2 text-2xl transition ${
                      i < pin.length ? "border-blue bg-sky text-navy shadow-[0_4px_0_#12307f]" : "border-slate-200 bg-white"
                    }`}
                  >
                    {i < pin.length ? "●" : ""}
                  </span>
                ))}
              </div>
              <input
                ref={pinRef}
                value={pin}
                onChange={(e) => onPinChange(e.target.value)}
                inputMode="numeric"
                autoComplete="off"
                aria-label="PIN"
                disabled={busy}
                className="absolute inset-0 opacity-0"
              />
            </div>
            {error && <p className="mt-6 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button onClick={() => setMode("password")} className="mt-8 text-sm font-semibold text-blue hover:underline">
              Use email and password instead
            </button>
          </div>
        ) : (
          <form onSubmit={passwordLogin} className="space-y-5">
            <div>
              <h2 className="text-3xl font-semibold text-navy">Admin sign in</h2>
              <p className="mt-1 text-sm text-slate-500">Staff and administrators only.</p>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Email (username)</span>
              <input name="email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className="field" />
            </label>
            <PasswordField />
            <div className="space-y-2 text-sm text-slate-600">
              <label className="flex items-center gap-2">
                <input type="checkbox" name="remember" defaultChecked className="h-4 w-4 accent-[var(--blue)]" /> Remember me (stay signed in for 30 days)
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={rememberEmail} onChange={(e) => setRememberEmail(e.target.checked)} className="h-4 w-4 accent-[var(--blue)]" />
                Remember my email on this device
              </label>
            </div>
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button disabled={busy} className="btn-3d w-full justify-center disabled:opacity-60">
              {busy ? "Signing in…" : "Sign in"}
            </button>
            <p className="text-center text-xs text-slate-500">Administrators can turn on quick PIN sign-in under My profile.</p>
          </form>
        )}
      </div>
    </div>
  );
}
