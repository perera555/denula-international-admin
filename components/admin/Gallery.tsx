"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DIVISIONS } from "@/lib/company";
import { date } from "@/lib/format";
import { api } from "./api";
import { Icon } from "./icons";

type Photo = {
  id: string;
  division: string;
  album: "TRIPS" | "STAFF_TRIP" | "COMPANY_VISIT";
  title: string;
  caption: string | null;
  place: string | null;
  country: string | null;
  takenAt: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  sortOrder: number;
  src: string;
};

// The website shows two galleries; the album decides which one a photo is in
const GALLERIES = [
  { key: "customers", label: "Customers abroad", albums: ["TRIPS", "COMPANY_VISIT"], uploadAlbum: "TRIPS" },
  { key: "staff", label: "Staff abroad", albums: ["STAFF_TRIP"], uploadAlbum: "STAFF_TRIP" },
] as const;
type GalleryKey = (typeof GALLERIES)[number]["key"];

const divisionShort = (value: string) => DIVISIONS.find((d) => d.division == value)?.short ?? value;

// Upload and manage the photos shown on the website's Gallery and the moving
// photo rows on the home page.
export default function Gallery() {
  const [gallery, setGallery] = useState<GalleryKey>("customers");
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const current = GALLERIES.find((g) => g.key == gallery)!;

  const load = useCallback(() => {
    setPhotos(null);
    const albums = current.albums.join(",");
    Promise.all(DIVISIONS.map((d) => api<{ data: Photo[] }>(`/api/gallery?division=${d.division}&album=${albums}&all=true&pageSize=100`).then((b) => b.data)))
      .then((lists) => setPhotos(lists.flat().sort((a, b) => a.sortOrder - b.sortOrder)))
      .catch((err) => {
        setNotice({ kind: "error", text: err.message });
        setPhotos([]);
      });
  }, [current]);

  useEffect(load, [load]);

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    form.set("album", current.uploadAlbum);
    if (!(form.get("file") instanceof File) || (form.get("file") as File).size == 0) {
      setNotice({ kind: "error", text: "Choose a photo to upload." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await api("/api/gallery", { method: "POST", body: form });
      setNotice({ kind: "ok", text: `Photo added to "${current.label}". It shows on the website within a few minutes.` });
      formElement.reset();
      setPreview(null);
      load();
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Upload failed." });
    } finally {
      setBusy(false);
    }
  }

  async function update(photo: Photo, patch: Partial<Photo>, message: string) {
    try {
      await api(`/api/gallery/${photo.id}`, { method: "PUT", json: patch });
      setNotice({ kind: "ok", text: message });
      load();
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not update." });
    }
  }

  async function remove(photo: Photo) {
    if (!confirm(`Delete "${photo.title}" permanently?`)) return;
    try {
      await api(`/api/gallery/${photo.id}`, { method: "DELETE" });
      setNotice({ kind: "ok", text: "Photo deleted." });
      load();
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not delete." });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Website</p>
        <h1 className="mt-2 text-3xl font-semibold text-navy md:text-4xl">Gallery</h1>
        <p className="mt-1 text-sm text-slate-600">Photos appear on the website&apos;s Gallery page and in the moving photo rows on the home page.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {GALLERIES.map((g) => (
          <button
            key={g.key}
            onClick={() => setGallery(g.key)}
            className={`rounded-full px-5 py-2.5 text-sm font-semibold transition ${gallery == g.key ? "bg-blue text-white shadow-[0_4px_0_#12307f]" : "bg-white text-slate-700 shadow-sm hover:bg-slate-100"}`}
          >
            {g.key == "customers" ? "🌍" : "🧳"} {g.label}
          </button>
        ))}
      </div>

      {notice && <p className={`rounded-2xl p-4 text-sm ${notice.kind == "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{notice.text}</p>}

      {/* upload */}
      <form onSubmit={upload} className="card grid gap-5 p-6 lg:grid-cols-[14rem_1fr]">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="grid aspect-square place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 text-center text-sm text-slate-500 hover:border-blue"
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="h-full w-full object-cover" />
          ) : (
            <span>
              <Icon name="camera" className="mx-auto mb-2 h-8 w-8" />
              Choose a photo
              <span className="block text-xs">JPG, PNG or WEBP · max 10 MB</span>
            </span>
          )}
        </button>
        <input
          ref={fileRef}
          name="file"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            setPreview(file ? URL.createObjectURL(file) : null);
          }}
        />
        <div className="grid gap-4 md:grid-cols-2">
          <p className="text-sm font-semibold text-navy md:col-span-2">Add a photo to “{current.label}”</p>
          <label>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Title *</span>
            <input name="title" required minLength={2} maxLength={120} className="field" placeholder={gallery == "customers" ? "Family holiday in Dubai" : "Team at the gem fair, Bangkok"} />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Service</span>
            <select name="division" defaultValue="TRAVEL" className="field">
              {DIVISIONS.map((d) => (
                <option key={d.division} value={d.division}>{d.title}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Place</span>
            <input name="place" maxLength={120} className="field" placeholder="Burj Khalifa" />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Country</span>
            <input name="country" maxLength={100} className="field" placeholder="United Arab Emirates" />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Date</span>
            <input name="takenAt" type="date" className="field" />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">Caption</span>
            <input name="caption" maxLength={500} className="field" />
          </label>
          <div className="md:col-span-2">
            <button disabled={busy} className="btn-3d disabled:opacity-50">{busy ? "Uploading…" : "Upload photo"}</button>
          </div>
        </div>
      </form>

      {/* photos */}
      {photos == null ? (
        <div className="card h-64 animate-pulse" />
      ) : photos.length == 0 ? (
        <p className="card p-10 text-center text-slate-500">No photos in “{current.label}” yet.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {photos.map((photo) => (
            <div key={photo.id} className={`card overflow-hidden ${photo.status != "PUBLISHED" ? "opacity-60" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.src} alt={photo.title} className="h-44 w-full object-cover" />
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-navy">{photo.title}</p>
                  <span className={`pill ${photo.status == "PUBLISHED" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                    {photo.status == "PUBLISHED" ? "On website" : "Hidden"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {[divisionShort(photo.division), photo.place, photo.country, photo.takenAt && date(photo.takenAt)].filter(Boolean).join(" · ")}
                </p>
                <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  {photo.status == "PUBLISHED" ? (
                    <button onClick={() => update(photo, { status: "DRAFT" }, "Photo hidden from the website.")} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50">
                      <Icon name="eyeOff" className="h-4 w-4" /> Hide
                    </button>
                  ) : (
                    <button onClick={() => update(photo, { status: "PUBLISHED" }, "Photo is on the website again.")} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">
                      <Icon name="eye" className="h-4 w-4" /> Show
                    </button>
                  )}
                  <button
                    onClick={() => {
                      const other = GALLERIES.find((g) => g.key != gallery)!;
                      update(photo, { album: other.uploadAlbum }, `Moved to "${other.label}".`);
                    }}
                    className="rounded-lg px-2 py-1 text-xs font-semibold text-blue hover:bg-sky"
                  >
                    Move to {GALLERIES.find((g) => g.key != gallery)!.label}
                  </button>
                  <button onClick={() => remove(photo)} className="ml-auto flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50">
                    <Icon name="trash" className="h-4 w-4" /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
