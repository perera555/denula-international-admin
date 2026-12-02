"use client";

import { useCallback, useEffect, useState } from "react";
import { DIVISIONS } from "@/lib/company";
import { date } from "@/lib/format";
import { api } from "./api";
import { Icon } from "./icons";

type Staff = { firstName: string; lastName: string };
type Review = {
  id: string;
  division: string;
  rating: number;
  title: string | null;
  body: string;
  status: "PUBLISHED" | "HIDDEN";
  createdAt: string;
  userId: string | null; // set = the customer's own review (cannot be edited)
  authorName: string | null;
  source: string | null;
  removedReason: string | null;
  removedAt: string | null;
  customer: { firstName: string; lastName: string | null; email: string } | null;
  removedBy: Staff | null;
  addedBy: Staff | null;
};
type Page = { data: Review[]; pagination?: { totalPages: number } };

const VIEWS = [
  { key: "attention", label: "Needs attention", hint: "1–2 star reviews still on the website" },
  { key: "published", label: "On website", hint: "Everything visitors can see" },
  { key: "removed", label: "Removed", hint: "Hidden by an admin — with the reason" },
  { key: "all", label: "All reviews", hint: "Everything" },
] as const;
type View = (typeof VIEWS)[number]["key"];

const SORTS = [
  { key: "lowest", label: "Lowest rating first" },
  { key: "newest", label: "Newest first" },
  { key: "highest", label: "Highest rating first" },
];
const REASONS = ["Offensive or abusive language", "Spam or advertising", "Not about Denula", "Fake or duplicate review", "Personal information", "Out of date"];

const divisionName = (value: string) => DIVISIONS.find((d) => d.division == value)?.short ?? value;
const author = (r: Review) => r.authorName ?? (r.customer ? `${r.customer.firstName} ${r.customer.lastName ?? ""}`.trim() : "Customer");
const inView = (r: Review, view: View) =>
  view == "all" || (view == "removed" ? r.status == "HIDDEN" : r.status == "PUBLISHED" && (view == "published" || r.rating <= 2));

function Stars({ rating }: { rating: number }) {
  return (
    <span className="text-lg tracking-tight text-gold" aria-label={`${rating} out of 5 stars`}>
      {"★".repeat(rating)}
      <span className="text-slate-200">{"★".repeat(5 - rating)}</span>
    </span>
  );
}

// Moderate customer reviews: hide bad ones (with a reason), publish them again, correct
// reviews staff added, or delete for good. Needs "reviews:moderate" (administrators have it).
export default function Reviews() {
  const [view, setView] = useState<View>("attention");
  const [rating, setRating] = useState("");
  const [sort, setSort] = useState("lowest");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<Review[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [hiding, setHiding] = useState<Review[] | null>(null);
  const [reason, setReason] = useState(REASONS[0]);
  const [editing, setEditing] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  // All pages (100 per request), so the tab counts are complete
  const load = useCallback(async () => {
    const query = new URLSearchParams({ moderation: "true", pageSize: "100", sort });
    if (rating) query.set("rating", rating);
    if (search.trim()) query.set("search", search.trim());
    try {
      const all: Review[] = [];
      for (let page = 1; page <= 50; page++) {
        query.set("pageNumber", String(page));
        const body = await api<Page>(`/api/reviews?${query}`);
        all.push(...body.data);
        if (body.data.length < 100 || page >= (body.pagination?.totalPages ?? 1)) break;
      }
      setItems(all);
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not load reviews." });
      setItems((current) => current ?? []);
    }
  }, [rating, sort, search]);

  // Load after typing stops, then keep fresh every 30 s and when the tab is shown again
  useEffect(() => {
    const first = setTimeout(load, 250);
    const timer = setInterval(load, 30_000);
    const onVisible = () => document.visibilityState == "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  async function run(task: () => Promise<unknown>, success: string) {
    setBusy(true);
    setNotice(null);
    try {
      await task();
      setNotice({ kind: "ok", text: success });
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not update the review." });
    } finally {
      setBusy(false);
      setSelected(new Set());
      load();
    }
  }

  const setStatus = (ids: string[], status: Review["status"]) =>
    setItems((list) => list?.map((r) => (ids.includes(r.id) ? { ...r, status, removedReason: status == "HIDDEN" ? reason : null } : r)) ?? list);

  function hide() {
    if (!hiding || !reason.trim()) return;
    const list = hiding;
    setHiding(null);
    setStatus(list.map((r) => r.id), "HIDDEN");
    run(async () => {
      for (const r of list) await api(`/api/reviews/${r.id}`, { method: "PUT", json: { status: "HIDDEN", removedReason: reason.trim() } });
    }, list.length == 1 ? "Review removed from the website. Find it under Removed." : `${list.length} reviews removed from the website. Find them under Removed.`);
  }

  function publish(list: Review[]) {
    setStatus(list.map((r) => r.id), "PUBLISHED");
    run(async () => {
      for (const r of list) await api(`/api/reviews/${r.id}`, { method: "PUT", json: { status: "PUBLISHED" } });
    }, list.length == 1 ? "Review is back on the website." : `${list.length} reviews are back on the website.`);
  }

  function remove(r: Review) {
    if (!confirm(`Delete this review by ${author(r)} permanently? This cannot be undone.\n\nTip: "Remove from website" hides it but keeps a record.`)) return;
    setItems((list) => list?.filter((x) => x.id != r.id) ?? list);
    run(() => api(`/api/reviews/${r.id}`, { method: "DELETE" }), "Review deleted permanently.");
  }

  function saveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const form = new FormData(event.currentTarget);
    const r = editing;
    setEditing(null);
    run(
      () =>
        api(`/api/reviews/${r.id}`, {
          method: "PUT",
          json: {
            rating: Number(form.get("rating")),
            title: String(form.get("title") ?? "").trim() || null,
            body: String(form.get("body") ?? ""),
            authorName: String(form.get("authorName") ?? ""),
            source: String(form.get("source") ?? ""),
          },
        }),
      "Review updated.",
    );
  }

  const counts = Object.fromEntries(VIEWS.map((v) => [v.key, items?.filter((r) => inView(r, v.key)).length ?? 0])) as Record<View, number>;
  const shown = items?.filter((r) => inView(r, view)) ?? [];
  const picked = shown.filter((r) => selected.has(r.id));
  const toggle = (id: string) => setSelected((s) => (s.has(id) ? new Set([...s].filter((x) => x != id)) : new Set([...s, id])));
  const allPicked = shown.length > 0 && picked.length == shown.length;

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Website</p>
        <h1 className="mt-2 text-3xl font-semibold text-navy md:text-4xl">Customer reviews</h1>
        <p className="mt-1 text-sm text-slate-600">
          Remove bad or out-of-date reviews from the website, see everything that was removed and why, and put reviews back.
        </p>
      </div>

      {/* views */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {VIEWS.map((v) => {
          const active = view == v.key;
          return (
            <button
              key={v.key}
              onClick={() => {
                setView(v.key);
                setSelected(new Set());
              }}
              className={`card p-4 text-left transition ${active ? "!border-blue ring-2 ring-blue/20" : "hover:border-slate-300"}`}
            >
              <div className="flex items-center justify-between">
                <p className={`text-sm font-semibold ${active ? "text-blue" : "text-slate-700"}`}>{v.label}</p>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                    v.key == "attention" && counts.attention > 0 ? "bg-amber-100 text-amber-800" : active ? "bg-blue text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {items ? counts[v.key] : "–"}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">{v.hint}</p>
            </button>
          );
        })}
      </div>

      {/* filters */}
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search text, author or email…" className="field max-w-xs" />
        <select value={rating} onChange={(e) => setRating(e.target.value)} className="field max-w-[9rem]">
          <option value="">Any rating</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>{n} star{n == 1 ? "" : "s"}</option>
          ))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} className="field max-w-[13rem]">
          {SORTS.map((s) => (
            <option key={s.key} value={s.key}>{s.label}</option>
          ))}
        </select>
        {shown.length > 0 && (
          <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={allPicked} onChange={() => setSelected(allPicked ? new Set() : new Set(shown.map((r) => r.id)))} className="h-4 w-4 accent-blue" />
            Select all ({shown.length})
          </label>
        )}
      </div>

      {/* bulk bar */}
      {picked.length > 0 && (
        <div className="slide-in sticky top-4 z-20 flex flex-wrap items-center gap-3 rounded-2xl bg-navy px-5 py-3 text-white shadow-xl">
          <span className="text-sm font-semibold">{picked.length} selected</span>
          {picked.some((r) => r.status == "PUBLISHED") && (
            <button
              disabled={busy}
              onClick={() => {
                setReason(REASONS[0]);
                setHiding(picked.filter((r) => r.status == "PUBLISHED"));
              }}
              className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-sm font-semibold text-navy hover:bg-amber-300 disabled:opacity-50"
            >
              <Icon name="eyeOff" className="h-4 w-4" /> Remove from website
            </button>
          )}
          {picked.some((r) => r.status == "HIDDEN") && (
            <button
              disabled={busy}
              onClick={() => publish(picked.filter((r) => r.status == "HIDDEN"))}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3 py-1.5 text-sm font-semibold text-navy hover:bg-emerald-300 disabled:opacity-50"
            >
              <Icon name="eye" className="h-4 w-4" /> Publish again
            </button>
          )}
          <button onClick={() => setSelected(new Set())} className="ml-auto text-sm text-white/70 hover:text-white">Clear</button>
        </div>
      )}

      {notice && (
        <p role="status" className={`rounded-2xl p-4 text-sm ${notice.kind == "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{notice.text}</p>
      )}

      {/* remove dialog */}
      {hiding && (
        <div className="card slide-in border-amber-200 p-5">
          <p className="font-semibold text-navy">
            Remove {hiding.length == 1 ? "this review" : `${hiding.length} reviews`} from the website?
          </p>
          {hiding.length == 1 && <p className="mt-1 line-clamp-2 text-sm text-slate-600">“{hiding[0].body}”</p>}
          <p className="mt-1 text-xs text-slate-500">It stays in the Removed list, so you can publish it again later.</p>
          <span className="mb-1.5 mt-4 block text-xs font-semibold uppercase tracking-wider text-slate-500">Reason (shown in Removed and the audit log)</span>
          <div className="flex flex-wrap gap-2">
            {REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${reason == r ? "bg-navy text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
              >
                {r}
              </button>
            ))}
          </div>
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="Or type your own reason" className="field mt-3" />
          <div className="mt-4 flex gap-2">
            <button onClick={hide} disabled={!reason.trim() || busy} className="btn-3d btn-gold !px-4 !py-2 text-sm disabled:opacity-50">Remove from website</button>
            <button onClick={() => setHiding(null)} className="btn-ghost !px-4 !py-2 text-sm">Cancel</button>
          </div>
        </div>
      )}

      {/* edit dialog (staff-added reviews only) */}
      {editing && (
        <form onSubmit={saveEdit} className="card slide-in grid gap-4 border-blue/30 p-5 md:grid-cols-2">
          <p className="font-semibold text-navy md:col-span-2">Update review by {author(editing)}</p>
          <label>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Author name</span>
            <input name="authorName" required minLength={2} maxLength={120} defaultValue={editing.authorName ?? ""} className="field" />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Source</span>
            <input name="source" required minLength={2} maxLength={120} defaultValue={editing.source ?? ""} placeholder="Facebook, Google…" className="field" />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Rating</span>
            <select name="rating" defaultValue={editing.rating} className="field">
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{"★".repeat(n)} ({n})</option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Title</span>
            <input name="title" maxLength={120} defaultValue={editing.title ?? ""} className="field" />
          </label>
          <label className="md:col-span-2">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Review text</span>
            <textarea name="body" required minLength={2} maxLength={3000} rows={4} defaultValue={editing.body} className="field" />
          </label>
          <div className="flex gap-2 md:col-span-2">
            <button disabled={busy} className="btn-3d !px-4 !py-2 text-sm disabled:opacity-50">Save changes</button>
            <button type="button" onClick={() => setEditing(null)} className="btn-ghost !px-4 !py-2 text-sm">Cancel</button>
          </div>
        </form>
      )}

      {/* list */}
      {items == null ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => <div key={i} className="card h-48 animate-pulse" />)}
        </div>
      ) : shown.length == 0 ? (
        <div className="card grid place-items-center gap-2 p-12 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Icon name="star" />
          </span>
          <p className="font-semibold text-navy">
            {view == "attention" ? "No low-rated reviews on the website" : view == "removed" ? "No reviews have been removed" : "No reviews found"}
          </p>
          <p className="text-sm text-slate-500">{view == "attention" ? "Nothing needs your attention right now." : "Try another tab or clear the filters."}</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {shown.map((r) => {
            const hidden = r.status == "HIDDEN";
            const low = r.rating <= 2 && !hidden;
            return (
              <div key={r.id} className={`card flex flex-col p-5 ${hidden ? "bg-slate-50" : ""} ${low ? "!border-amber-300" : ""} ${selected.has(r.id) ? "ring-2 ring-blue/40" : ""}`}>
                <div className="flex items-start gap-3">
                  <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggle(r.id)} aria-label="Select review" className="mt-1.5 h-4 w-4 accent-blue" />
                  <div className="flex flex-1 flex-wrap items-start justify-between gap-2">
                    <Stars rating={r.rating} />
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <span className={`pill ${hidden ? "bg-slate-200 text-slate-600" : "bg-emerald-50 text-emerald-700"}`}>{hidden ? "Removed" : "On website"}</span>
                      {low && <span className="pill bg-amber-50 text-amber-700">Low rating</span>}
                      <span className="pill bg-sky text-blue">{divisionName(r.division)}</span>
                    </div>
                  </div>
                </div>

                {hidden && (
                  <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <p className="font-semibold">Removed{r.removedBy ? ` by ${r.removedBy.firstName} ${r.removedBy.lastName}` : ""}{r.removedAt ? ` on ${date(r.removedAt)}` : ""}</p>
                    <p className="mt-0.5">Reason: {r.removedReason ?? "—"}</p>
                  </div>
                )}

                <div className={hidden ? "opacity-70" : ""}>
                  {r.title && <p className="mt-3 font-semibold text-navy">{r.title}</p>}
                  <p className="mt-1 flex-1 whitespace-pre-line text-sm leading-relaxed text-slate-700">“{r.body}”</p>
                  <p className="mt-3 text-xs text-slate-500">
                    {author(r)}
                    {r.customer?.email ? ` · ${r.customer.email}` : ""}
                    {r.source ? ` · via ${r.source}` : ""}
                    {r.addedBy ? ` · added by ${r.addedBy.firstName}` : ""} · {date(r.createdAt)}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  {hidden ? (
                    <button disabled={busy} onClick={() => publish([r])} className="flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50">
                      <Icon name="eye" className="h-4 w-4" /> Publish again
                    </button>
                  ) : (
                    <button
                      disabled={busy}
                      onClick={() => {
                        setReason(r.rating <= 2 ? REASONS[0] : REASONS[5]);
                        setHiding([r]);
                      }}
                      className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                    >
                      <Icon name="eyeOff" className="h-4 w-4" /> Remove from website
                    </button>
                  )}
                  {r.userId == null && (
                    <button disabled={busy} onClick={() => setEditing(r)} className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-blue hover:bg-sky disabled:opacity-50">
                      <Icon name="edit" className="h-4 w-4" /> Update
                    </button>
                  )}
                  <button disabled={busy} onClick={() => remove(r)} className="ml-auto flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">
                    <Icon name="trash" className="h-4 w-4" /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
