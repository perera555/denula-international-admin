"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { date, label } from "@/lib/format";
import { api } from "./api";

type Customer = { firstName: string; lastName: string | null; email: string; phone: string | null };
type Member = { id: string; cardNumber: string; tier: string; pointsBalance: number; lifetimePoints: number; customer: Customer };
type Gift = { level: number; status: "LOCKED" | "AVAILABLE" | "REQUESTED" | "GIVEN"; pointsNeeded: number; gift: string | null; givenAt: string | null };
type Detail = Member & {
  gifts: Gift[];
  earning: { perPoint: Record<string, number>; otherCurrencies: number };
  transactions: { id: string; points: number; reason: string; note: string | null; createdAt: string }[];
};

const n = (value: number) => value.toLocaleString("en");

// Member cards: find a customer, add points for an office purchase, use
// points, and hand over the free gifts.
export default function Members() {
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<Member[] | null>(null);
  const [open, setOpen] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);

  const load = useCallback(() => {
    const request = ++latest.current; // ignore answers to older searches
    const query = new URLSearchParams({ pageSize: "50", ...(search.trim() ? { search: search.trim() } : {}) });
    api<{ data: Member[] }>(`/api/memberships?${query}`)
      .then((body) => request == latest.current && setItems(body.data))
      .catch((err) => {
        if (request != latest.current) return;
        setError(err.message);
        setItems([]);
      });
  }, [search]);
  useEffect(() => {
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [load]);

  async function show(id: string) {
    const body = await api<{ data: Detail }>(`/api/memberships/${id}`);
    setOpen(body.data);
  }

  async function act(path: string, json: unknown) {
    if (!open) return false;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const body = await api<{ message: string }>(`/api/memberships/${open.id}/${path}`, { method: "POST", json });
      setNotice(body.message);
      await show(open.id);
      load();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submitPurchase(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const ok = await act("purchases", {
      amount: Number(data.get("amount")),
      currency: "LKR",
      billNumber: String(data.get("billNumber")),
      note: String(data.get("note")),
    });
    if (ok) form.reset();
  }

  async function submitManual(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const ok = await act("points", { points: Number(data.get("points")), reason: "ADJUSTMENT", note: String(data.get("note")) });
    if (ok) form.reset();
  }

  async function submitRedeem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const ok = await act("points", { points: Number(data.get("points")), reason: "REDEMPTION", note: String(data.get("note")) });
    if (ok) form.reset();
  }

  const small = "text-xs font-semibold text-slate-600";
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-deep">Members</p>
        <h1 className="mt-2 text-3xl font-semibold text-navy md:text-4xl">Member cards &amp; points</h1>
        <p className="mt-1 text-sm text-slate-600">Every Rs. 100 spent earns 1 point. Payments confirmed in the system add their points automatically. Free gifts at 7,500, 10,000 and 20,000 points.</p>
      </div>

      {error && <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}

      <div className="grid gap-6 xl:grid-cols-[22rem_1fr]">
        <div className="glass h-fit min-w-0 rounded-3xl p-4">
          <label className={small}>
            Find a member
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email or card number" className="field mt-1" />
          </label>
          <ul className="mt-3 max-h-[32rem] space-y-2 overflow-y-auto">
            {items == null && <li className="h-24 animate-pulse rounded-xl bg-slate-100" />}
            {items?.length == 0 && <li className="p-4 text-sm text-slate-600">No members found.</li>}
            {items?.map((m) => (
              <li key={m.id}>
                <button
                  onClick={() => {
                    setNotice(null);
                    setError(null);
                    show(m.id).catch((err) => setError(err.message));
                  }}
                  aria-pressed={open?.id == m.id}
                  className={`w-full rounded-xl p-3 text-left text-sm transition ${open?.id == m.id ? "bg-sky" : "bg-white hover:bg-slate-50"}`}
                >
                  <span className="flex justify-between gap-2 font-semibold text-navy">
                    <span className="truncate">{m.customer.firstName} {m.customer.lastName}</span>
                    <span className="shrink-0">{n(m.pointsBalance)} pts</span>
                  </span>
                  <span className="block truncate text-xs text-slate-500">{m.cardNumber} · {label(m.tier)} · {m.customer.email}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {open == null ? (
          <p className="glass h-fit rounded-3xl p-10 text-center text-slate-600">Choose a member to add points or give a gift.</p>
        ) : (
          <div key={open.id} className="min-w-0 space-y-6">
            <div className="glass rounded-3xl p-6">
              <h2 className="text-xl font-semibold text-navy">{open.customer.firstName} {open.customer.lastName}</h2>
              <p className="break-words text-sm text-slate-600">{open.cardNumber} · {label(open.tier)} · {open.customer.email}{open.customer.phone ? ` · ${open.customer.phone}` : ""}</p>
              <p className="mt-3 text-sm text-slate-600"><b className="font-display text-3xl text-navy">{n(open.pointsBalance)}</b> points to use · {n(open.lifetimePoints)} earned in total</p>
            </div>

            <div className="glass rounded-3xl p-6">
              <h3 className="font-semibold text-navy">Free gifts</h3>
              <ul className="mt-3 space-y-2">
                {open.gifts.map((g) => (
                  <li key={g.level} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 text-sm">
                    <span>
                      <b className="text-navy">{n(g.level)} points</b>{" "}
                      <span className="text-slate-600">
                        {g.status == "GIVEN" ? `Given: ${g.gift} (${date(g.givenAt)})` : g.status == "REQUESTED" ? "Customer asked for it" : g.status == "AVAILABLE" ? "Reached" : `${n(g.pointsNeeded)} more points`}
                      </span>
                    </span>
                    {(g.status == "AVAILABLE" || g.status == "REQUESTED") && (
                      <button
                        disabled={busy}
                        onClick={() => {
                          const gift = prompt("Which gift are you giving?")?.trim();
                          if (gift) act("gifts", { level: g.level, gift });
                        }}
                        className="btn-3d !px-4 !py-2 text-sm disabled:opacity-50"
                      >
                        Give gift
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <form onSubmit={submitPurchase} className="glass space-y-3 rounded-3xl p-6">
                <h3 className="font-semibold text-navy">Add a purchase</h3>
                <p className="text-xs text-slate-600">Only for sales that have no payment in the system. Each bill number counts once.</p>
                <label className={`block ${small}`}>Amount (Rs.)<input name="amount" type="number" min="100" step="0.01" required className="field mt-1" /></label>
                <label className={`block ${small}`}>Bill or ticket number<input name="billNumber" required maxLength={60} className="field mt-1" /></label>
                <label className={`block ${small}`}>What was bought<input name="note" required minLength={2} maxLength={200} placeholder="Air ticket, tour, tea …" className="field mt-1" /></label>
                <button disabled={busy} className="btn-3d !px-4 !py-2 text-sm disabled:opacity-50">Add points</button>
              </form>
              <form onSubmit={submitManual} className="glass h-fit space-y-3 rounded-3xl p-6">
                <h3 className="font-semibold text-navy">Add points manually</h3>
                <p className="text-xs text-slate-600">Give points directly, without a bill. They count towards the card level and gift cards. Your name is kept in the records.</p>
                <label className={`block ${small}`}>Points to add<input name="points" type="number" min="1" max="1000000" step="1" required className="field mt-1" /></label>
                <label className={`block ${small}`}>Reason (the customer may see this)<input name="note" required minLength={2} maxLength={300} placeholder="Welcome bonus, correction …" className="field mt-1" /></label>
                <button disabled={busy} className="btn-3d !px-4 !py-2 text-sm disabled:opacity-50">Add points</button>
              </form>
              <form onSubmit={submitRedeem}className="glass h-fit space-y-3 rounded-3xl p-6">
                <h3 className="font-semibold text-navy">Use points</h3>
                <p className="text-xs text-slate-600">For a discount or reward. Free gifts above don&apos;t use up points.</p>
                <label className={`block ${small}`}>Points<input name="points" type="number" min="1" max={open.pointsBalance} step="1" required className="field mt-1" /></label>
                <label className={`block ${small}`}>What for<input name="note" required minLength={2} maxLength={300} className="field mt-1" /></label>
                <button disabled={busy || open.pointsBalance == 0} className="btn-ghost !px-4 !py-2 text-sm disabled:opacity-50">Use points</button>
              </form>
            </div>

            <div className="glass rounded-3xl p-6">
              <h3 className="font-semibold text-navy">Points history</h3>
              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {open.transactions.length == 0 && <li className="text-slate-600">No points yet.</li>}
                {open.transactions.map((t) => (
                  <li key={t.id} className="flex justify-between gap-4 py-2">
                    <span className="min-w-0 break-words text-slate-600">{date(t.createdAt)} · {t.note ?? label(t.reason)}</span>
                    <b className={t.points > 0 ? "text-emerald-700" : "text-red-600"}>{t.points > 0 ? "+" : ""}{n(t.points)}</b>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
