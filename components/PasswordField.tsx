"use client";

import { useState } from "react";

// Password input with a show / hide toggle
export default function PasswordField({
  name = "password",
  label = "Password",
  autoComplete = "current-password",
  minLength,
}: {
  name?: string;
  label?: string;
  autoComplete?: string;
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
      <span className="relative block">
        <input
          name={name}
          type={visible ? "text" : "password"}
          required
          minLength={minLength}
          maxLength={72}
          autoComplete={autoComplete}
          className="field pr-20"
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1 text-xs font-semibold text-blue hover:bg-sky"
        >
          {visible ? "🙈 Hide" : "👁 Show"}
        </button>
      </span>
    </label>
  );
}
