"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Me } from "../Avatar";
import { api } from "./api";

// Legal & compliance (needs the "legal:edit" privilege; admins have it).
// Everything is kept in the backend's site content under "legal.*":
//   legal.company          company details           PUBLISHED (shown on the website)
//   legal.doc.<slug>       live version of a document PUBLISHED = live, ARCHIVED = withdrawn
//   legal.draft.<slug>     work in progress           DRAFT (private)
//   legal.history.<slug>   earlier published versions DRAFT (private)
//   legal.licences         full licence register      DRAFT (private: notes, certificates)
//   legal.licences.public  verified licences only     PUBLISHED (shown on the website)
//   legal.checklist        regulatory checklist       DRAFT (private)

const WEBSITE_URL = (process.env.NEXT_PUBLIC_WEBSITE_URL ?? "https://denula-international-web.vercel.app").replace(/\/$/, "");
const PLACEHOLDER = /\[To be confirmed[^\]]*\]|To be provided by management/;

type Row = { key: string; title: string; body: Record<string, unknown>; status: string; updatedAt: string };
type Section = { heading: string; text: string; approval: string };
type DocBody = {
  title: string;
  summary: string;
  version: string;
  lastUpdated: string;
  effective: string;
  approved: boolean;
  approvedBy: string;
  sections: Section[];
};
type DefaultDoc = { slug: string; title: string; group: string; summary: string; version: string; lastUpdated: string; effective: string | null; sections: Section[] };
type Requirement = { area: string; appliesTo: string; requirement: string; authority: string; law: string };
type Defaults = { groups: string[]; company: Record<string, unknown>; requirements: Requirement[]; docs: DefaultDoc[] };
type HistoryEntry = { version: string; publishedAt: string; by: string; note: string; doc: DocBody };
type Licence = {
  id: string;
  name: string;
  authority: string;
  number: string;
  country: string;
  issued: string;
  expires: string;
  status: "Pending verification" | "Verified" | "Expired" | "Not required";
  verifiedOn: string;
  showOnWebsite: boolean;
  certificateKey: string;
  certificateName: string;
  notes: string;
};
type ChecklistItem = { status: string; note: string };
type Notice = { kind: "ok" | "error"; text: string } | null;

const COMPANY_FIELDS: { key: string; label: string; hint: string; required: boolean }[] = [
  { key: "registeredName", label: "Registered company name", hint: "Exactly as on the certificate of incorporation", required: true },
  { key: "registrationNumber", label: "Company registration number", hint: "Registrar of Companies, e.g. PV 000000", required: true },
  { key: "registeredAddress", label: "Registered office address", hint: "Address on the certificate of incorporation", required: true },
  { key: "operatingAddress", label: "Operating (office) address", hint: "Where customers visit", required: true },
  { key: "telephone", label: "Main telephone", hint: "", required: true },
  { key: "officialEmail", label: "Official email", hint: "", required: true },
  { key: "supportEmail", label: "Customer support email", hint: "Only if different from the official email", required: false },
  { key: "privacyContact", label: "Privacy / data-protection contact", hint: "Person or mailbox for data requests (PDPA)", required: true },
  { key: "taxIdentificationNumber", label: "Taxpayer Identification Number (TIN)", hint: "Inland Revenue", required: true },
  { key: "vatRegistrationNumber", label: "VAT registration number", hint: "Only if VAT-registered", required: false },
];

const CHECKLIST_STATUSES = ["To verify", "Applies - licence held", "Applies - action needed", "Not applicable (lawyer confirmed)"];
const LICENCE_STATUSES: Licence["status"][] = ["Pending verification", "Verified", "Expired", "Not required"];

const today = () => new Date().toISOString().slice(0, 10);
const daysUntil = (iso: string) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${today()}T00:00:00Z`)) / 86_400_000);
const str = (v: unknown, fallback = "") => (typeof v == "string" ? v : fallback);
const newId = () => (typeof crypto != "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()));

async function put(key: string, title: string, body: unknown, status: "DRAFT" | "PUBLISHED" | "ARCHIVED") {
  await api(`/api/content/${key}`, { method: "PUT", json: { title, body, status } });
}

function toDocBody(value: Record<string, unknown> | undefined, fallback: DefaultDoc): DocBody {
  const sections = Array.isArray(value?.sections)
    ? (value.sections as Record<string, unknown>[]).map((s) => ({ heading: str(s.heading), text: str(s.text), approval: str(s.approval) }))
    : fallback.sections;
  return {
    title: str(value?.title, fallback.title),
    summary: str(value?.summary, fallback.summary),
    version: str(value?.version, fallback.version),
    lastUpdated: str(value?.lastUpdated, fallback.lastUpdated),
    effective: str(value?.effective, fallback.effective ?? ""),
    approved: value?.approved === true,
    approvedBy: str(value?.approvedBy),
    sections,
  };
}

function fromDefault(doc: DefaultDoc): DocBody {
  return toDocBody(undefined, doc);
}

// ── small UI pieces ──────────────────────────────────────────────────
function Field({ label, value, onChange, hint, type = "text", textarea, rows = 3 }: {
  label: string; value: string; onChange: (v: string) => void; hint?: string; type?: string; textarea?: boolean; rows?: number;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</span>
      {textarea ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows} className="field text-sm" />
      ) : (
        <input type={type} value={value} onChange={(e) => onChange(e.target.value)} className="field text-sm" />
      )}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  );
}

function Badge({ tone, children }: { tone: "green" | "amber" | "red" | "slate" | "blue"; children: React.ReactNode }) {
  const tones = {
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-800",
    red: "bg-red-50 text-red-700",
    slate: "bg-slate-100 text-slate-600",
    blue: "bg-sky text-blue",
  };
  return <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${tones[tone]}`}>{children}</span>;
}

// ── main screen ──────────────────────────────────────────────────────
const VIEWS = [
  { key: "overview", label: "Reminders" },
  { key: "company", label: "Company details" },
  { key: "documents", label: "Policies & documents" },
  { key: "licences", label: "Licences" },
  { key: "checklist", label: "Regulatory checklist" },
] as const;
type View = (typeof VIEWS)[number]["key"];

export default function Legal({ me }: { me: Me }) {
  const [view, setView] = useState<View>("overview");
  const [defaults, setDefaults] = useState<Defaults | null>(null);
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    const body = await api<{ data: Row[] }>("/api/content?prefix=legal.");
    setRows(Object.fromEntries(body.data.map((r) => [r.key, r])));
  }, []);

  useEffect(() => {
    Promise.all([
      fetch(`${WEBSITE_URL}/legal-data`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
        .then(setDefaults)
        .catch(() => setLoadError(`Could not load the built-in legal text from the website (${WEBSITE_URL}/legal-data). Check that the website is running.`)),
      reload().catch((err) => setLoadError(err instanceof Error ? err.message : "Could not load legal content.")),
    ]);
  }, [reload]);

  async function run(task: () => Promise<void>, ok: string) {
    setBusy(true);
    setNotice(null);
    try {
      await task();
      await reload();
      setNotice({ kind: "ok", text: ok });
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not save." });
    } finally {
      setBusy(false);
    }
  }
  const fail = (text: string) => setNotice({ kind: "error", text });

  const who = `${me.firstName} ${me.lastName}`.trim() || me.email;
  const licences = useMemo(() => (Array.isArray(rows["legal.licences"]?.body.items) ? (rows["legal.licences"].body.items as Licence[]) : []), [rows]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-deep">Legal & compliance</p>
        <h1 className="mt-2 text-3xl font-semibold text-navy md:text-4xl">Company legal information</h1>
        <p className="mt-1 max-w-3xl text-slate-600">
          Keep the company details, policies and licences shown on the website correct. Only enter facts you have checked against the original
          documents, and mark a policy as approved only after the company&apos;s lawyer and management have approved it.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <button
            key={v.key}
            onClick={() => { setView(v.key); setNotice(null); }}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${view == v.key ? "bg-navy text-white" : "bg-white text-navy ring-1 ring-slate-200 hover:ring-gold"}`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {loadError && <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{loadError}</p>}
      {notice && (
        <p role="status" className={`rounded-2xl p-4 text-sm ${notice.kind == "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{notice.text}</p>
      )}

      {!defaults ? (
        !loadError && <div className="glass h-72 animate-pulse rounded-3xl" />
      ) : (
        <>
          {view == "overview" && <Overview defaults={defaults} rows={rows} licences={licences} go={setView} />}
          {view == "company" && <Company defaults={defaults} row={rows["legal.company"]} busy={busy} run={run} />}
          {view == "documents" && <Documents defaults={defaults} rows={rows} busy={busy} run={run} fail={fail} who={who} />}
          {view == "licences" && <Licences items={licences} busy={busy} run={run} fail={fail} />}
          {view == "checklist" && <Checklist defaults={defaults} row={rows["legal.checklist"]} busy={busy} run={run} />}
        </>
      )}
    </div>
  );
}

type RunFn = (task: () => Promise<void>, ok: string) => Promise<void>;

// ── Reminders ────────────────────────────────────────────────────────
function Overview({ defaults, rows, licences, go }: { defaults: Defaults; rows: Record<string, Row>; licences: Licence[]; go: (v: View) => void }) {
  const company = { ...defaults.company, ...(rows["legal.company"]?.body ?? {}) } as Record<string, unknown>;
  const missing = COMPANY_FIELDS.filter((f) => f.required && !str(company[f.key]).trim());

  const expired = licences.filter((l) => l.expires && daysUntil(l.expires) < 0 && l.status != "Not required");
  const expiring = licences.filter((l) => l.expires && daysUntil(l.expires) >= 0 && daysUntil(l.expires) <= 60);
  const pending = licences.filter((l) => l.status == "Pending verification");
  const noCertificate = licences.filter((l) => l.status == "Verified" && !l.certificateKey);

  const docStates = defaults.docs.map((d) => {
    const live = rows[`legal.doc.${d.slug}`];
    const draft = rows[`legal.draft.${d.slug}`];
    const body = live?.status == "PUBLISHED" ? toDocBody(live.body, d) : fromDefault(d);
    const text = [body.title, body.summary, ...body.sections.flatMap((s) => [s.heading, s.text])].join("\n");
    return {
      doc: d,
      approved: live?.status == "PUBLISHED" && body.approved,
      placeholders: PLACEHOLDER.test(text),
      pendingDraft: draft?.status == "DRAFT",
    };
  });
  const notApproved = docStates.filter((s) => !s.approved);
  const withPlaceholders = docStates.filter((s) => s.placeholders);
  const drafts = docStates.filter((s) => s.pendingDraft);

  const checklist = (rows["legal.checklist"]?.body.items ?? {}) as Record<string, ChecklistItem>;
  const toVerify = defaults.requirements.filter((r) => (checklist[r.area]?.status ?? "To verify") == "To verify");
  const actionNeeded = defaults.requirements.filter((r) => checklist[r.area]?.status == "Applies - action needed");

  const items: { tone: "red" | "amber" | "blue"; text: string; view: View }[] = [
    ...expired.map((l) => ({ tone: "red" as const, text: `Licence expired: ${l.name} (${l.expires})`, view: "licences" as View })),
    ...expiring.map((l) => ({ tone: "amber" as const, text: `Licence expires in ${daysUntil(l.expires)} days: ${l.name} (${l.expires})`, view: "licences" as View })),
    ...noCertificate.map((l) => ({ tone: "amber" as const, text: `Verified licence without an uploaded certificate: ${l.name}`, view: "licences" as View })),
    ...actionNeeded.map((r) => ({ tone: "red" as const, text: `Regulatory action needed: ${r.area}`, view: "checklist" as View })),
  ];
  if (missing.length) items.push({ tone: "amber", text: `Company details missing: ${missing.map((f) => f.label).join(", ")}`, view: "company" });
  if (pending.length) items.push({ tone: "blue", text: `${pending.length} licence(s) waiting for verification`, view: "licences" });
  if (drafts.length) items.push({ tone: "blue", text: `${drafts.length} unpublished draft(s): ${drafts.map((s) => s.doc.title).join(", ")}`, view: "documents" });
  if (withPlaceholders.length) items.push({ tone: "amber", text: `${withPlaceholders.length} document(s) still contain "[To be confirmed]" details`, view: "documents" });
  if (notApproved.length) items.push({ tone: "amber", text: `${notApproved.length} of ${docStates.length} documents are not yet approved (the website shows them as Draft)`, view: "documents" });
  if (toVerify.length) items.push({ tone: "blue", text: `${toVerify.length} regulatory requirement(s) still to verify with the lawyer`, view: "checklist" });

  const stats = [
    { label: "Approved documents", value: `${docStates.length - notApproved.length} / ${docStates.length}` },
    { label: "Verified licences", value: String(licences.filter((l) => l.status == "Verified").length) },
    { label: "Company details missing", value: String(missing.length) },
    { label: "Requirements to verify", value: String(toVerify.length) },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="glass rounded-3xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{s.label}</p>
            <p className="mt-2 text-3xl font-semibold text-navy">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="glass rounded-3xl p-6">
        <h2 className="text-lg font-semibold text-navy">Compliance reminders</h2>
        {items.length == 0 ? (
          <p className="mt-3 text-sm text-emerald-700">Nothing needs attention right now.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {items.map((item, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm">
                <span className="flex items-center gap-3">
                  <Badge tone={item.tone}>{item.tone == "red" ? "Urgent" : item.tone == "amber" ? "Action" : "To do"}</Badge>
                  <span className="text-slate-700">{item.text}</span>
                </span>
                <button onClick={() => go(item.view)} className="text-sm font-semibold text-blue hover:underline">Open</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="glass rounded-3xl p-6">
        <h2 className="text-lg font-semibold text-navy">Complaints</h2>
        <p className="mt-1 text-sm text-slate-600">
          Customer complaints arrive as website enquiries. Record and answer them under Enquiries, following the Complaints Handling Policy.
        </p>
        <Link href="/?tab=enquiries" className="btn-ghost mt-4 inline-block text-sm">Open enquiries</Link>
      </div>
    </div>
  );
}

// ── Company details ──────────────────────────────────────────────────
function Company({ defaults, row, busy, run }: { defaults: Defaults; row?: Row; busy: boolean; run: RunFn }) {
  const initial = useMemo(() => {
    const merged: Record<string, string> = {};
    for (const f of COMPANY_FIELDS) merged[f.key] = str(row?.body[f.key], str(defaults.company[f.key]));
    return merged;
  }, [defaults, row]);
  const [values, setValues] = useState(initial);
  useEffect(() => setValues(initial), [initial]);

  function save() {
    const body: Record<string, string | null> = {};
    for (const f of COMPANY_FIELDS) body[f.key] = values[f.key].trim() || null;
    run(() => put("legal.company", "Company legal details", { ...body, updatedOn: today() }, "PUBLISHED"), "Company details saved. The website shows them within a few minutes.");
  }

  return (
    <div className="glass rounded-3xl p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-navy">Company details</h2>
          <p className="text-sm text-slate-500">
            Shown in the footer and on the legal pages. Leave a box empty if the detail is not confirmed yet: the website then shows
            &quot;To be provided by management&quot;. Never enter a guessed number.
          </p>
          {row && <p className="mt-1 text-xs text-slate-400">Last saved {new Date(row.updatedAt).toLocaleString("en-GB")}</p>}
        </div>
        <button disabled={busy} onClick={save} className="btn-3d !px-4 !py-2 text-sm disabled:opacity-50">Save & publish</button>
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {COMPANY_FIELDS.map((f) => (
          <div key={f.key}>
            <Field label={f.label} hint={f.hint} value={values[f.key]} onChange={(v) => setValues({ ...values, [f.key]: v })} />
            {f.required && !values[f.key].trim() && <p className="mt-1 text-xs font-semibold text-amber-700">Not provided yet</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Policies & documents ─────────────────────────────────────────────
function Documents({ defaults, rows, busy, run, fail, who }: {
  defaults: Defaults; rows: Record<string, Row>; busy: boolean; run: RunFn; fail: (t: string) => void; who: string;
}) {
  const [slug, setSlug] = useState<string | null>(null);

  if (slug) {
    const doc = defaults.docs.find((d) => d.slug == slug)!;
    return <DocEditor key={slug} doc={doc} rows={rows} busy={busy} run={run} fail={fail} who={who} back={() => setSlug(null)} />;
  }

  return (
    <div className="space-y-6">
      {defaults.groups.map((group) => (
        <div key={group} className="glass rounded-3xl p-6">
          <h2 className="text-lg font-semibold text-navy">{group}</h2>
          <ul className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {defaults.docs.filter((d) => d.group == group).map((d) => {
              const live = rows[`legal.doc.${d.slug}`];
              const draft = rows[`legal.draft.${d.slug}`];
              const body = live ? toDocBody(live.body, d) : null;
              return (
                <li key={d.slug} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-navy">{body?.title ?? d.title}</p>
                    <p className="mt-1 flex flex-wrap gap-1.5">
                      {!live && <Badge tone="slate">Built-in draft v{d.version}</Badge>}
                      {live?.status == "PUBLISHED" && <Badge tone="green">Live v{body!.version}</Badge>}
                      {live?.status == "ARCHIVED" && <Badge tone="red">Withdrawn - built-in text showing</Badge>}
                      {live?.status == "PUBLISHED" && (body!.approved ? <Badge tone="green">Approved</Badge> : <Badge tone="amber">Not approved</Badge>)}
                      {draft?.status == "DRAFT" && <Badge tone="blue">Unpublished draft</Badge>}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <a href={`${WEBSITE_URL}/legal/${d.slug}`} target="_blank" rel="noreferrer" className="btn-ghost !px-3 !py-1.5 text-sm">View</a>
                    <button onClick={() => setSlug(d.slug)} className="btn-3d !px-3 !py-1.5 text-sm">Edit</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function DocEditor({ doc, rows, busy, run, fail, who, back }: {
  doc: DefaultDoc; rows: Record<string, Row>; busy: boolean; run: RunFn; fail: (t: string) => void; who: string; back: () => void;
}) {
  const live = rows[`legal.doc.${doc.slug}`];
  const draft = rows[`legal.draft.${doc.slug}`];
  const history = (Array.isArray(rows[`legal.history.${doc.slug}`]?.body.versions) ? rows[`legal.history.${doc.slug}`].body.versions : []) as HistoryEntry[];

  const [body, setBody] = useState<DocBody>(() =>
    draft?.status == "DRAFT" ? toDocBody(draft.body, doc) : live ? toDocBody(live.body, doc) : fromDefault(doc),
  );
  const [note, setNote] = useState("");
  const set = (patch: Partial<DocBody>) => setBody((b) => ({ ...b, ...patch }));
  const setSection = (i: number, patch: Partial<Section>) => set({ sections: body.sections.map((s, j) => (j == i ? { ...s, ...patch } : s)) });
  const move = (i: number, by: number) => {
    const sections = [...body.sections];
    const [s] = sections.splice(i, 1);
    sections.splice(i + by, 0, s);
    set({ sections });
  };

  const allText = [body.title, body.summary, ...body.sections.flatMap((s) => [s.heading, s.text])].join("\n");
  const hasPlaceholders = PLACEHOLDER.test(allText);
  const openApprovals = body.sections.filter((s) => s.approval.trim()).length;

  function saveDraft() {
    run(() => put(`legal.draft.${doc.slug}`, `Draft: ${body.title}`, body, "DRAFT"), "Draft saved. It is not on the website until you publish it.");
  }

  function publish() {
    if (!body.title.trim() || body.sections.some((s) => !s.heading.trim())) return fail("Every document and section needs a heading.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.lastUpdated)) return fail("Enter the 'Last updated' date.");
    if (body.approved) {
      if (!body.approvedBy.trim()) return fail("Enter who approved this version (e.g. the lawyer and the director).");
      if (hasPlaceholders) return fail("A document with \"[To be confirmed]\" details cannot be marked as approved. Fill them in first.");
      if (openApprovals) return fail(`Remove the ${openApprovals} "note for approval" item(s) once management has decided them, before marking the document approved.`);
      if (!body.effective) return fail("Enter the effective date of the approved version.");
    }
    if (live?.status == "PUBLISHED" && str(live.body.version) == body.version && !confirm(`Version ${body.version} is already live. Publish anyway without changing the version number?`)) return;
    if (!confirm(`Publish "${body.title}" version ${body.version} to the website${body.approved ? " as APPROVED" : " as a DRAFT"}?`)) return;

    run(async () => {
      const entry: HistoryEntry = { version: body.version, publishedAt: new Date().toISOString(), by: who, note: note.trim(), doc: body };
      await put(`legal.doc.${doc.slug}`, body.title, body, "PUBLISHED");
      await put(`legal.history.${doc.slug}`, `History: ${body.title}`, { versions: [entry, ...history].slice(0, 25) }, "DRAFT");
      if (draft) await put(`legal.draft.${doc.slug}`, `Draft: ${body.title}`, body, "ARCHIVED"); // draft is now live
      setNote("");
    }, "Published. The website shows the new version within a few minutes.");
  }

  function withdraw() {
    if (!live || live.status != "PUBLISHED") return;
    if (!confirm(`Withdraw the edited "${body.title}"? The website will go back to the built-in draft text.`)) return;
    run(() => put(`legal.doc.${doc.slug}`, str(live.body.title, doc.title), live.body, "ARCHIVED"), "Withdrawn. The website shows the built-in draft text again.");
  }

  function republish() {
    if (!live || live.status != "ARCHIVED") return;
    run(() => put(`legal.doc.${doc.slug}`, str(live.body.title, doc.title), live.body, "PUBLISHED"), "The edited version is live again.");
  }

  return (
    <div className="space-y-6">
      <button onClick={back} className="text-sm font-semibold text-blue hover:underline">← All documents</button>

      <div className="glass rounded-3xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-navy">{body.title}</h2>
            <p className="mt-1 flex flex-wrap gap-1.5">
              {!live && <Badge tone="slate">Website shows built-in draft</Badge>}
              {live?.status == "PUBLISHED" && <Badge tone="green">Live v{str(live.body.version)}</Badge>}
              {live?.status == "ARCHIVED" && <Badge tone="red">Withdrawn</Badge>}
              {draft?.status == "DRAFT" && <Badge tone="blue">Editing a saved draft</Badge>}
              {hasPlaceholders && <Badge tone="amber">Has [To be confirmed] details</Badge>}
              {openApprovals > 0 && <Badge tone="amber">{openApprovals} section(s) need approval</Badge>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} onClick={saveDraft} className="btn-ghost !px-4 !py-2 text-sm disabled:opacity-50">Save draft</button>
            <button disabled={busy} onClick={publish} className="btn-3d !px-4 !py-2 text-sm disabled:opacity-50">Publish</button>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label="Title" value={body.title} onChange={(title) => set({ title })} />
          <Field label="Version" value={body.version} onChange={(version) => set({ version })} hint="e.g. 1.0 for the first approved version" />
          <div className="md:col-span-2">
            <Field label="Summary" value={body.summary} onChange={(summary) => set({ summary })} textarea rows={2} />
          </div>
          <Field label="Last updated" type="date" value={body.lastUpdated} onChange={(lastUpdated) => set({ lastUpdated })} />
          <Field label="Effective date" type="date" value={body.effective} onChange={(effective) => set({ effective })} hint="Empty = 'On approval'" />
        </div>

        <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <label className="flex items-start gap-3 text-sm text-slate-700">
            <input type="checkbox" checked={body.approved} onChange={(e) => set({ approved: e.target.checked })} className="mt-1 h-4 w-4 accent-[var(--color-navy,#0b1b3f)]" />
            <span>
              <b>Approved by the company&apos;s lawyer and management.</b> Only tick this when you hold written approval of this exact text. While
              unticked, the website labels the document &quot;Draft&quot;.
            </span>
          </label>
          {body.approved && (
            <div className="mt-3">
              <Field label="Approved by" value={body.approvedBy} onChange={(approvedBy) => set({ approvedBy })} hint="Names and date, e.g. 'A. Lawyer (Attorney-at-Law) and L. Mahadurage, 2027-01-10'" />
            </div>
          )}
        </div>
      </div>

      <div className="glass rounded-3xl p-6">
        <h3 className="font-semibold text-navy">Sections</h3>
        <p className="text-sm text-slate-500">
          Separate paragraphs with an empty line. Start a line with &quot;- &quot; for a bullet point. A &quot;note for approval&quot; makes the website show
          &quot;Requires management approval&quot; on that section: clear it once management has decided.
        </p>
        <div className="mt-4 space-y-4">
          {body.sections.map((s, i) => (
            <div key={i} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[16rem] flex-1">
                  <Field label={`Section ${i + 1} heading`} value={s.heading} onChange={(heading) => setSection(i, { heading })} />
                </div>
                <div className="flex gap-1 text-sm">
                  <button disabled={i == 0} onClick={() => move(i, -1)} className="btn-ghost !px-3 !py-1.5 disabled:opacity-40" aria-label="Move up">↑</button>
                  <button disabled={i == body.sections.length - 1} onClick={() => move(i, 1)} className="btn-ghost !px-3 !py-1.5 disabled:opacity-40" aria-label="Move down">↓</button>
                  <button
                    onClick={() => confirm(`Remove section "${s.heading}"?`) && set({ sections: body.sections.filter((_, j) => j != i) })}
                    className="rounded-xl px-3 py-1.5 font-semibold text-red-600 hover:bg-red-50"
                  >
                    Remove
                  </button>
                </div>
              </div>
              <Field label="Text" value={s.text} onChange={(text) => setSection(i, { text })} textarea rows={Math.min(14, Math.max(4, s.text.split("\n").length + 1))} />
              <Field label="Note for approval (optional)" value={s.approval} onChange={(approval) => setSection(i, { approval })} />
            </div>
          ))}
          <button onClick={() => set({ sections: [...body.sections, { heading: "New section", text: "", approval: "" }] })} className="btn-ghost text-sm">
            + Add section
          </button>
        </div>
      </div>

      <div className="glass rounded-3xl p-6">
        <h3 className="font-semibold text-navy">Publishing</h3>
        <div className="mt-3 max-w-xl">
          <Field label="Change note for the version history (optional)" value={note} onChange={setNote} hint="e.g. 'Refund periods approved by the board'" />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button disabled={busy} onClick={() => confirm("Replace the editor with the built-in text? Unsaved changes are lost.") && setBody(fromDefault(doc))} className="btn-ghost !px-4 !py-2 text-sm disabled:opacity-50">
            Load built-in text
          </button>
          {live?.status == "PUBLISHED" && (
            <button disabled={busy} onClick={withdraw} className="rounded-2xl px-4 py-2 text-sm font-semibold text-red-600 ring-1 ring-red-200 hover:bg-red-50 disabled:opacity-50">
              Withdraw (unpublish)
            </button>
          )}
          {live?.status == "ARCHIVED" && (
            <button disabled={busy} onClick={republish} className="btn-ghost !px-4 !py-2 text-sm disabled:opacity-50">Put edited version back live</button>
          )}
        </div>

        <h4 className="mt-6 text-xs font-bold uppercase tracking-wider text-slate-500">Version history</h4>
        {history.length == 0 ? (
          <p className="mt-2 text-sm text-slate-500">No versions published from the admin portal yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white text-sm">
            {history.map((h, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
                <span>
                  <b className="text-navy">v{h.version}</b> · {new Date(h.publishedAt).toLocaleString("en-GB")} · {h.by}
                  {h.doc.approved && <span className="ml-2"><Badge tone="green">Approved</Badge></span>}
                  {h.note && <span className="block text-xs text-slate-500">{h.note}</span>}
                </span>
                <button onClick={() => confirm(`Load version ${h.version} into the editor? Unsaved changes are lost.`) && setBody(toDocBody(h.doc as unknown as Record<string, unknown>, doc))} className="text-sm font-semibold text-blue hover:underline">
                  Load into editor
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// ── Licences ─────────────────────────────────────────────────────────
const emptyLicence = (): Licence => ({
  id: newId(), name: "", authority: "", number: "", country: "Sri Lanka", issued: "", expires: "",
  status: "Pending verification", verifiedOn: "", showOnWebsite: false, certificateKey: "", certificateName: "", notes: "",
});

function Licences({ items, busy, run, fail }: { items: Licence[]; busy: boolean; run: RunFn; fail: (t: string) => void }) {
  const [list, setList] = useState<Licence[]>(items);
  const [uploading, setUploading] = useState<string | null>(null);
  useEffect(() => setList(items), [items]);
  const update = (id: string, patch: Partial<Licence>) => setList((l) => l.map((x) => (x.id == id ? { ...x, ...patch } : x)));

  async function upload(id: string, file: File | undefined) {
    if (!file) return;
    setUploading(id);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await api<{ data: { key: string; fileName: string } }>("/api/legal/certificates", { method: "POST", body: form });
      update(id, { certificateKey: res.data.key, certificateName: res.data.fileName });
    } catch (err) {
      fail(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(null);
    }
  }

  function save() {
    for (const l of list) {
      if (!l.name.trim()) return fail("Every licence needs a name.");
      if (l.status == "Verified" && (!l.verifiedOn || !l.certificateKey)) {
        return fail(`"${l.name}": a licence can only be marked Verified with the date it was checked and an uploaded copy of the certificate.`);
      }
    }
    const now = today();
    const publicItems = list
      .filter((l) => l.status == "Verified" && l.showOnWebsite && l.verifiedOn && (!l.expires || l.expires >= now))
      .map((l) => ({ name: l.name, authority: l.authority, number: l.number, country: l.country, issued: l.issued || null, expires: l.expires || null, verifiedOn: l.verifiedOn }));
    run(async () => {
      await put("legal.licences", "Licence register", { items: list }, "DRAFT");
      await put("legal.licences.public", "Licences shown on the website", { items: publicItems }, "PUBLISHED");
    }, `Licences saved. ${publicItems.length} verified licence(s) are shown on the website.`);
  }

  return (
    <div className="glass rounded-3xl p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-navy">Licence register</h2>
          <p className="max-w-3xl text-sm text-slate-500">
            Record every licence, registration and certification. Certificates stay private. The website lists a licence only when it is
            Verified (checked against the original), not expired, and &quot;Show on website&quot; is ticked. Do not add government logos or badges.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setList([...list, emptyLicence()])} className="btn-ghost !px-4 !py-2 text-sm">+ Add licence</button>
          <button disabled={busy || uploading != null} onClick={save} className="btn-3d !px-4 !py-2 text-sm disabled:opacity-50">Save</button>
        </div>
      </div>

      {list.length == 0 && <p className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">No licences recorded yet.</p>}

      <div className="mt-5 space-y-4">
        {list.map((l) => {
          const days = l.expires ? daysUntil(l.expires) : null;
          return (
            <div key={l.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={l.status == "Verified" ? "green" : l.status == "Expired" ? "red" : "slate"}>{l.status}</Badge>
                {days != null && days < 0 && <Badge tone="red">Expired {l.expires}</Badge>}
                {days != null && days >= 0 && days <= 60 && <Badge tone="amber">Expires in {days} days</Badge>}
                {l.status == "Verified" && l.showOnWebsite && (days == null || days >= 0) && <Badge tone="blue">On website</Badge>}
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <Field label="Licence / registration" value={l.name} onChange={(name) => update(l.id, { name })} />
                <Field label="Issuing authority" value={l.authority} onChange={(authority) => update(l.id, { authority })} />
                <Field label="Number" value={l.number} onChange={(number) => update(l.id, { number })} />
                <Field label="Country" value={l.country} onChange={(country) => update(l.id, { country })} />
                <Field label="Issued" type="date" value={l.issued} onChange={(issued) => update(l.id, { issued })} />
                <Field label="Expires" type="date" value={l.expires} onChange={(expires) => update(l.id, { expires })} hint="Empty = does not expire" />
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Status</span>
                  <select value={l.status} onChange={(e) => update(l.id, { status: e.target.value as Licence["status"] })} className="field text-sm">
                    {LICENCE_STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </label>
                <Field label="Checked against original on" type="date" value={l.verifiedOn} onChange={(verifiedOn) => update(l.id, { verifiedOn })} />
                <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
                  <input type="checkbox" checked={l.showOnWebsite} onChange={(e) => update(l.id, { showOnWebsite: e.target.checked })} className="h-4 w-4" />
                  Show on website
                </label>
              </div>
              <Field label="Internal notes (private)" value={l.notes} onChange={(notes) => update(l.id, { notes })} textarea rows={2} />
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label className="btn-ghost cursor-pointer !px-3 !py-1.5">
                  {uploading == l.id ? "Uploading…" : l.certificateKey ? "Replace certificate" : "Upload certificate"}
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden" onChange={(e) => upload(l.id, e.target.files?.[0])} />
                </label>
                {l.certificateKey && (
                  <a href={`/api/legal/certificates?key=${encodeURIComponent(l.certificateKey)}`} target="_blank" rel="noreferrer" className="font-semibold text-blue hover:underline">
                    Open {l.certificateName || "certificate"}
                  </a>
                )}
                <span className="text-xs text-slate-400">PDF, JPG, PNG or WEBP, up to 10 MB. Save after uploading.</span>
                <button onClick={() => confirm(`Remove "${l.name || "this licence"}" from the register?`) && setList(list.filter((x) => x.id != l.id))} className="ml-auto font-semibold text-red-600 hover:underline">
                  Remove
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Regulatory checklist ─────────────────────────────────────────────
function Checklist({ defaults, row, busy, run }: { defaults: Defaults; row?: Row; busy: boolean; run: RunFn }) {
  const initial = useMemo(() => (row?.body.items ?? {}) as Record<string, ChecklistItem>, [row]);
  const [items, setItems] = useState(initial);
  useEffect(() => setItems(initial), [initial]);
  const get = (area: string) => items[area] ?? { status: "To verify", note: "" };
  const update = (area: string, patch: Partial<ChecklistItem>) => setItems({ ...items, [area]: { ...get(area), ...patch } });

  return (
    <div className="glass rounded-3xl p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-navy">Regulatory checklist</h2>
          <p className="max-w-3xl text-sm text-slate-500">
            Laws and registrations that may apply to Denula&apos;s services. Go through each with the company&apos;s lawyer and record the outcome.
            This list is private; the website&apos;s Regulatory Information page is not changed by it.
          </p>
        </div>
        <button disabled={busy} onClick={() => run(() => put("legal.checklist", "Regulatory checklist", { items }, "DRAFT"), "Checklist saved.")} className="btn-3d !px-4 !py-2 text-sm disabled:opacity-50">
          Save
        </button>
      </div>
      <div className="mt-5 space-y-3">
        {defaults.requirements.map((r) => {
          const item = get(r.area);
          return (
            <div key={r.area} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 lg:grid-cols-[1fr_16rem]">
              <div>
                <p className="font-semibold text-navy">{r.area} <span className="text-xs font-normal text-slate-500">· {r.appliesTo}</span></p>
                <p className="mt-1 text-sm text-slate-600">{r.requirement}</p>
                <p className="mt-1 text-xs text-slate-500">{r.authority} · {r.law}</p>
                <input value={item.note} onChange={(e) => update(r.area, { note: e.target.value })} placeholder="Note (e.g. lawyer's advice, reference number)" className="field mt-2 text-sm" />
              </div>
              <select value={item.status} onChange={(e) => update(r.area, { status: e.target.value })} className="field h-fit text-sm">
                {CHECKLIST_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          );
        })}
      </div>
    </div>
  );
}
