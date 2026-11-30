"use client";

import { useEffect, useState } from "react";
import { AD_KEYS, DEFAULT_ADS, type InlineAd, type SlideAd, type TopbarAd } from "@/lib/ad-defaults";
import { api } from "./api";

type Content = { data: { body: Record<string, unknown>; status: string } };
type Notice = { kind: "ok" | "error"; text: string } | null;

async function load(key: string) {
  try {
    return (await api<Content>(`/api/content/${key}`)).data;
  } catch {
    return null; // not created yet - the defaults are showing on the site
  }
}

async function save(key: string, title: string, body: Record<string, unknown>, publish: boolean) {
  await api(`/api/content/${key}`, { method: "PUT", json: { title, body, status: publish ? "PUBLISHED" : "DRAFT" } });
}

function Field({ label, value, onChange, textarea }: { label: string; value: string; onChange: (v: string) => void; textarea?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</span>
      {textarea ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={2} className="field text-sm" />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} className="field text-sm" />
      )}
    </label>
  );
}

function Card({ title, hint, children, onSave, busy }: { title: string; hint: string; children: React.ReactNode; onSave: (publish: boolean) => void; busy: boolean }) {
  return (
    <div className="glass rounded-3xl p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-navy">{title}</h2>
          <p className="text-sm text-slate-500">{hint}</p>
        </div>
        <div className="flex gap-2">
          <button disabled={busy} onClick={() => onSave(false)} className="btn-ghost !px-4 !py-2 text-sm disabled:opacity-50">Save draft</button>
          <button disabled={busy} onClick={() => onSave(true)} className="btn-3d !px-4 !py-2 text-sm disabled:opacity-50">Publish</button>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </div>
  );
}

export default function AdsManager() {
  const [topbar, setTopbar] = useState<TopbarAd>(DEFAULT_ADS.topbar);
  const [slides, setSlides] = useState<SlideAd[]>(DEFAULT_ADS.slides);
  const [inline, setInline] = useState<InlineAd[]>(DEFAULT_ADS.inline);
  const [status, setStatus] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => {
    Promise.all([load(AD_KEYS.topbar), load(AD_KEYS.slides), load(AD_KEYS.inline)]).then(([t, s, i]) => {
      if (t?.body && typeof t.body.text == "string") setTopbar(t.body as TopbarAd);
      if (Array.isArray(s?.body?.items)) setSlides(s.body.items as SlideAd[]);
      if (Array.isArray(i?.body?.items)) setInline(i.body.items as InlineAd[]);
      setStatus({ topbar: t?.status ?? "DEFAULT", slides: s?.status ?? "DEFAULT", inline: i?.status ?? "DEFAULT" });
    });
  }, []);

  async function run(name: string, task: () => Promise<void>, publish: boolean) {
    setBusy(true);
    setNotice(null);
    try {
      await task();
      setStatus((s) => ({ ...s, [name]: publish ? "PUBLISHED" : "DRAFT" }));
      setNotice({ kind: "ok", text: publish ? "Published — the website shows it within a few minutes." : "Draft saved." });
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not save." });
    } finally {
      setBusy(false);
    }
  }

  const badge = (name: string) => (
    <span className="ml-2 rounded-full bg-gold-soft px-2 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wider text-gold-deep">
      {status[name] == "DEFAULT" ? "Showing defaults" : (status[name] ?? "…")}
    </span>
  );

  const updateSlide = (index: number, patch: Partial<SlideAd>) => setSlides(slides.map((s, i) => (i == index ? { ...s, ...patch } : s)));
  const updateInline = (index: number, patch: Partial<InlineAd>) => setInline(inline.map((s, i) => (i == index ? { ...s, ...patch } : s)));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-deep">Ads & banners</p>
        <h1 className="mt-2 text-3xl font-semibold text-navy md:text-4xl">Website advertising</h1>
        <p className="mt-1 text-slate-600">Edit the offer bar, home page banner slider and sponsored cards. Requires the content-edit privilege.</p>
      </div>

      {notice && (
        <p className={`rounded-2xl p-4 text-sm ${notice.kind == "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{notice.text}</p>
      )}

      <Card
        title="Top announcement bar"
        hint="Scrolls above the nav bar on every page."
        busy={busy}
        onSave={(publish) => run("topbar", () => save(AD_KEYS.topbar, "Top announcement bar", topbar, publish), publish)}
      >
        {badge("topbar")}
        <div className="mt-3 grid gap-3 md:grid-cols-[2fr_1fr_1fr]">
          <Field label="Text" value={topbar.text} onChange={(text) => setTopbar({ ...topbar, text })} />
          <Field label="Button label" value={topbar.linkLabel} onChange={(linkLabel) => setTopbar({ ...topbar, linkLabel })} />
          <Field label="Button link" value={topbar.link} onChange={(link) => setTopbar({ ...topbar, link })} />
        </div>
      </Card>

      <Card
        title="Home banner slider"
        hint="Large rotating promotions on the home page."
        busy={busy}
        onSave={(publish) => run("slides", () => save(AD_KEYS.slides, "Home banner slider", { items: slides }, publish), publish)}
      >
        {badge("slides")}
        <div className="mt-3 space-y-4">
          {slides.map((slide, index) => (
            <div key={index} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-[8rem_1fr]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={slide.image} alt="" className="h-28 w-full rounded-xl object-cover md:h-full" />
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Badge" value={slide.badge} onChange={(badge) => updateSlide(index, { badge })} />
                <Field label="Title" value={slide.title} onChange={(title) => updateSlide(index, { title })} />
                <Field label="Subtitle" value={slide.subtitle} onChange={(subtitle) => updateSlide(index, { subtitle })} textarea />
                <Field label="Image URL" value={slide.image} onChange={(image) => updateSlide(index, { image })} textarea />
                <Field label="Button label" value={slide.cta} onChange={(cta) => updateSlide(index, { cta })} />
                <Field label="Button link" value={slide.link} onChange={(link) => updateSlide(index, { link })} />
                <button onClick={() => setSlides(slides.filter((_, i) => i != index))} className="w-fit text-sm font-semibold text-red-600 hover:underline">
                  Remove slide
                </button>
              </div>
            </div>
          ))}
          <button
            onClick={() => setSlides([...slides, { badge: "New", title: "New offer", subtitle: "", image: DEFAULT_ADS.slides[0].image, cta: "Learn more", link: "/contact" }])}
            className="btn-ghost text-sm"
          >
            + Add slide
          </button>
        </div>
      </Card>

      <Card
        title="Sponsored cards"
        hint="Shown between sections on the home and division pages."
        busy={busy}
        onSave={(publish) => run("inline", () => save(AD_KEYS.inline, "Sponsored cards", { items: inline }, publish), publish)}
      >
        {badge("inline")}
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          {inline.map((ad, index) => (
            <div key={index} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
              <Field label="Title" value={ad.title} onChange={(title) => updateInline(index, { title })} />
              <Field label="Text" value={ad.text} onChange={(text) => updateInline(index, { text })} textarea />
              <Field label="Image URL" value={ad.image} onChange={(image) => updateInline(index, { image })} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Button label" value={ad.cta} onChange={(cta) => updateInline(index, { cta })} />
                <Field label="Button link" value={ad.link} onChange={(link) => updateInline(index, { link })} />
              </div>
              <button onClick={() => setInline(inline.filter((_, i) => i != index))} className="text-sm font-semibold text-red-600 hover:underline">
                Remove card
              </button>
            </div>
          ))}
        </div>
        <button
          onClick={() => setInline([...inline, { title: "New ad", text: "", image: DEFAULT_ADS.inline[0].image, cta: "Learn more", link: "/contact" }])}
          className="btn-ghost mt-4 text-sm"
        >
          + Add card
        </button>
      </Card>
    </div>
  );
}
