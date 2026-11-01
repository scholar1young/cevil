"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CloudUpload,
  Download,
  HardDriveDownload,
  Loader2,
  MapPin,
  RefreshCw,
  Trash2,
  WifiOff,
} from "lucide-react";
import { REPORT_CATEGORIES, humanize } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";
import {
  STATUS_LABEL,
  deleteReport,
  listReports,
  saveReport,
  type OfflineMedia,
  type OfflinePayload,
  type OfflineReport,
} from "@/lib/offline-db";

type Option = { id: number; name: string };
type ProjectOption = { id: number; title: string };
type MilestoneOption = { id: number; title: string; projectId: number };

const MAX_IMAGE_BYTES = 2_500_000;
const MAX_VIDEO_BYTES = 200 * 1024 * 1024;

function uuid() {
  return globalThis.crypto?.randomUUID?.() ?? `r-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function compressImage(file: File): Promise<OfflineMedia | null> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("read-failed"));
    reader.readAsDataURL(file);
  });
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("decode-failed"));
      element.src = dataUrl;
    });
    const maxSide = 1440;
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const compressed = await new Promise<Blob | null>((resolve) =>
  canvas.toBlob(resolve, "image/jpeg", 0.72),
);

if (!compressed) return null;
    const bytes = compressed.size;
    return {
      id: uuid(),
      name: file.name || "photo.jpg",
      mimeType: "image/jpeg",
      blob: compressed,
      kind: "image",
      capturedAt: new Date().toISOString(),
      sizeBytes: bytes,
    };
  } catch {
    return null;
  }
}


type R2UploadInit = {
  ok: boolean;
  message?: string;
  method?: "PUT" | "MULTIPART";
  uploadUrl?: string;
  ticket?: string;
  partSizeBytes?: number;
  parts?: {
    partNumber: number;
    uploadUrl: string;
  }[];
};

async function uploadMediaToR2(item: OfflineMedia) {
  if (!item.blob) {
    throw new Error("This attachment has no file data.");
  }

  // Request permission to upload this file.
  const initResponse = await fetch("/api/media/upload", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      fileName: item.name,
      mimeType: item.mimeType,
      sizeBytes: item.blob.size,
    }),
  });

  const init = (await initResponse.json()) as R2UploadInit;

  if (!initResponse.ok || !init.ok) {
    throw new Error(init.message ?? "Could not initialize file upload.");
  }

  let parts: { PartNumber: number; ETag: string }[] = [];

  if (init.method === "PUT") {
    if (!init.uploadUrl) {
      throw new Error("The image upload URL is missing.");
    }

    const uploadResponse = await fetch(init.uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": item.mimeType,
      },
      body: item.blob,
    });

    if (!uploadResponse.ok) {
      throw new Error("Image upload failed. Please retry.");
    }
  } else if (init.method === "MULTIPART") {
    if (
      !init.partSizeBytes ||
      !init.parts?.length
    ) {
      throw new Error("The video upload configuration is incomplete.");
    }

    for (const part of init.parts) {
      const start = (part.partNumber - 1) * init.partSizeBytes;
      const end = Math.min(
        start + init.partSizeBytes,
        item.blob.size,
      );

      const chunk = item.blob.slice(start, end);

      const uploadResponse = await fetch(part.uploadUrl, {
        method: "PUT",
        body: chunk,
      });

      if (!uploadResponse.ok) {
        throw new Error(
          `Video upload failed at part ${part.partNumber}. Please retry.`,
        );
      }

      const etag = uploadResponse.headers.get("ETag");

      if (!etag) {
        throw new Error(
          "The video upload did not return an ETag. Check your R2 CORS configuration.",
        );
      }

      parts.push({
        PartNumber: part.partNumber,
        ETag: etag,
      });
    }
  } else {
    throw new Error("Unsupported upload method.");
  }

  // Ask the server to verify the uploaded object.
  const completeResponse = await fetch("/api/media/complete", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      ticket: init.ticket,
      parts,
    }),
  });

  const completed = (await completeResponse.json()) as {
    ok: boolean;
    ticket?: string;
    message?: string;
  };

  if (!completeResponse.ok || !completed.ok || !completed.ticket) {
    throw new Error(
      completed.message ?? "The uploaded file could not be verified.",
    );
  }

  return {
    ticket: completed.ticket,
    capturedAt: item.capturedAt,
  };
}


export function FieldReportForm({
  user,
  wards,
  projects,
  milestones,
}: {
  user: { email: string; name: string };
  wards: Option[];
  projects: ProjectOption[];
  milestones: MilestoneOption[];
}) {
  const [pending, setPending] = useState(false);
  const [media, setMedia] = useState<OfflineMedia[]>([]);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [gps, setGps] = useState<{ lat: number; lng: number; accuracy: number | null } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [outbox, setOutbox] = useState<OfflineReport[]>([]);
  const [notice, setNotice] = useState<{ tone: "ok" | "error" | "info"; message: string } | null>(null);
  const [online, setOnline] = useState(true);
  const [projectId, setProjectId] = useState("");
  const [syncing, setSyncing] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const eventAtRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    setOutbox(await listReports(user.email));
  }, [user.email]);

  useEffect(() => {
  let active = true;

  void listReports(user.email)
    .then((rows) => {
      if (active) setOutbox(rows);
    })
    .catch(() => {});

  const updateOnline = () => setOnline(navigator.onLine);

  queueMicrotask(() => {
    if (active) updateOnline();
  });

  window.addEventListener("online", updateOnline);
  window.addEventListener("offline", updateOnline);

  return () => {
    active = false;
    window.removeEventListener("online", updateOnline);
    window.removeEventListener("offline", updateOnline);
  };
}, [user.email]);

useEffect(() => {
  const input = eventAtRef.current;
  if (!input || input.value) return;

  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  input.value = now.toISOString().slice(0, 16);
}, []);

  const syncOne = useCallback(
  async (report: OfflineReport) => {
    const db = (await import("@/lib/offline-db")).offlineDb();
    if (!db) return false;

    const now = new Date().toISOString();

    const uploading: OfflineReport = {
      ...report,
      status: "uploading",
      attempts: report.attempts + 1,
      updatedAt: now,
      lastAttemptAt: now,
    };

    await db.reports.put(uploading);
    setOutbox(await listReports(user.email));

    try {
      const legacyMedia = uploading.media
        .filter((item) => !item.blob && item.dataUrl)
        .map((item) => ({
          name: item.name,
          mimeType: item.mimeType,
          sizeBytes: item.sizeBytes,
          kind: item.kind,
          dataUrl: item.dataUrl!,
          capturedAt: item.capturedAt,
        }));

      const uploadedMedia: {
        ticket: string;
        capturedAt?: string;
      }[] = [];

      for (const item of uploading.media) {
        if (item.blob) {
          const uploaded = await uploadMediaToR2(item);
          uploadedMedia.push(uploaded);
        }
      }

      const response = await fetch("/api/field-reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...uploading.payload,
          clientUuid: uploading.id,
          media: legacyMedia,
          uploadedMedia,
        }),
      });

      const json = (await response.json()) as {
        ok: boolean;
        ref?: string;
        message?: string;
        serverTime?: string;
      };

      if (!response.ok || !json.ok) {
        await db.reports.put({
          ...uploading,
          status: "failed",
          lastError: json.message ?? `Server responded ${response.status}`,
          updatedAt: new Date().toISOString(),
        });
        return false;
      }

      await db.reports.put({
        ...uploading,
        status: "submitted",
        ref: json.ref,
        serverTime: json.serverTime ?? new Date().toISOString(),
        lastError: undefined,
        media: [],
        updatedAt: new Date().toISOString(),
      });

      return true;
    } catch (error) {
      await db.reports.put({
        ...uploading,
        status: "failed",
        lastError:
          error instanceof Error
            ? error.message
            : "Upload failed. The report is still on this device.",
        updatedAt: new Date().toISOString(),
      });

      return false;
    } finally {
      setOutbox(await listReports(user.email));
    }
  },
  [user.email],
);

  const syncAll = useCallback(async () => {
    setSyncing(true);
    const pendingRows = (await listReports(user.email)).filter((row) => ["queued", "failed", "on_device"].includes(row.status));
    let success = 0;
    for (const row of pendingRows) if (await syncOne(row)) success += 1;
    setSyncing(false);
    setNotice({
      tone: success > 0 ? "ok" : "error",
      message:
        pendingRows.length === 0
          ? "There is nothing waiting to sync."
          : `${success} of ${pendingRows.length} report${pendingRows.length === 1 ? "" : "s"} confirmed by the server.${success < pendingRows.length ? " The rest remain on this device." : ""}`,
    });
    await refresh();
  }, [refresh, syncOne, user.email]);

  async function handleFiles(files: FileList | null) {
    if (!files) return;
    setMediaError(null);
    const next: OfflineMedia[] = [];
    for (const file of Array.from(files).slice(0, 4)) {
      if (file.type.startsWith("image/")) {
        const compressed = await compressImage(file);
        if (!compressed) {
          setMediaError("One photograph could not be processed and was not attached.");
          continue;
        }
        if (compressed.sizeBytes > MAX_IMAGE_BYTES) {
          setMediaError("A photograph is too large even after compression. Try a lower-resolution capture.");
          continue;
        }
        next.push(compressed);
      } else if (file.type.startsWith("video/")) {
        if (file.size > MAX_VIDEO_BYTES) {
          setMediaError("Videos must be under 200MB. Record a shorter clip or submit without the video.");
          continue;
        }
        next.push({
  id: uuid(),
  name: file.name || "clip.mp4",
  mimeType: file.type,
  blob: file,
  kind: "video",
  capturedAt: new Date().toISOString(),
  sizeBytes: file.size,
});
      } else {
        setMediaError("Only photographs and short videos can be attached.");
      }
    }
    setMedia((current) => [...current, ...next].slice(0, 4));
    if (fileRef.current) fileRef.current.value = "";
  }

  function captureGps() {
    setGpsError(null);
    if (!("geolocation" in navigator)) {
      setGpsError("This device does not expose location access. GPS is optional — continue without it.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => setGps({ lat: position.coords.latitude, lng: position.coords.longitude, accuracy: position.coords.accuracy ?? null }),
      () => setGpsError("Location could not be read. GPS is optional; submit without coordinates."),
      { enableHighAccuracy: true, timeout: 12_000 },
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>, mode: "submit" | "draft") {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const payload: OfflinePayload = {
      category: String(formData.get("category") ?? ""),
      title: String(formData.get("title") ?? "").trim(),
      description: String(formData.get("description") ?? "").trim(),
      wardId: Number(formData.get("wardId")),
      projectId: formData.get("projectId") ? Number(formData.get("projectId")) : null,
      milestoneId: formData.get("milestoneId") ? Number(formData.get("milestoneId")) : null,
      eventAt: formData.get("eventAt") ? new Date(String(formData.get("eventAt"))).toISOString() : new Date().toISOString(),
      lat: gps?.lat ?? null,
      lng: gps?.lng ?? null,
      accuracyM: gps?.accuracy ?? null,
      priority: String(formData.get("priority") ?? "normal"),
      recommendedAction: String(formData.get("recommendedAction") ?? "").trim(),
      mediaNote: String(formData.get("mediaNote") ?? "").trim(),
    };
    if (payload.title.length < 4) return setNotice({ tone: "error", message: "Enter a report title of at least 4 characters." });
    if (payload.description.length < 15) return setNotice({ tone: "error", message: "Describe what you observed in at least 15 characters." });
    if (!payload.wardId) return setNotice({ tone: "error", message: "Select the ward for this report." });

    const report: OfflineReport = {
      id: uuid(),
      ownerEmail: user.email,
      payload,
      media,
      status: "on_device",
      attempts: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const db = (await import("@/lib/offline-db")).offlineDb();
    if (!db) return setNotice({ tone: "error", message: "This browser cannot store offline reports. Use a supported browser." });
    await db.reports.put(report);
    await refresh();

    if (mode === "draft") {
      setNotice({ tone: "info", message: "Saved on this device. It has not reached the server yet — use Sync now when you are ready." });
      formRef.current?.reset();
      setMedia([]);
      setGps(null);
      return;
    }

    setPending(true);
    const ok = await syncOne(report);
    setPending(false);
    await refresh();
    if (ok) {
      setNotice({ tone: "ok", message: "The server confirmed receipt of your report. The reference is shown in your device outbox below." });
      formRef.current?.reset();
      setMedia([]);
      setGps(null);
      setGpsError(null);
    } else {
      setNotice({ tone: "error", message: "The server has not confirmed receipt. Your report is saved on this device and will stay in the outbox until it syncs." });
    }
  }

  function exportUnsynced() {
    const payload = outbox
      .filter((row) => ["on_device", "queued", "failed"].includes(row.status))
      .map((row) => ({ ...row, media: row.media.map((item) => ({ ...item, dataUrl: "[omitted from export]" })) }));
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cevil-unsynced-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-ink-950/10 bg-white px-3 py-2.5">
        <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-ink-700">
          {online ? <CloudUpload className="size-3.5 text-forest-700" aria-hidden /> : <WifiOff className="size-3.5 text-amber-soft" aria-hidden />}
          {online ? "Connection available" : "Offline — reports are saved on this device"} · <span className="text-ink-500">{outbox.filter((row) => row.status === "submitted").length} confirmed, {outbox.filter((row) => ["on_device", "queued", "failed"].includes(row.status)).length} awaiting sync</span>
        </p>
        <div className="flex gap-1.5">
          <button type="button" className="btn btn-secondary btn-sm" onClick={syncAll} disabled={syncing || !online}>
            {syncing ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RefreshCw className="size-3.5" aria-hidden />} Sync now
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={exportUnsynced}>
            <Download className="size-3.5" aria-hidden /> Export unsynced
          </button>
        </div>
      </div>

      {notice && (
        <p
          role="status"
          aria-live="polite"
          className={`flex items-start gap-1.5 rounded-md border px-3 py-2 text-[11.5px] leading-relaxed ${notice.tone === "ok" ? "border-forest-700/25 bg-forest-50 text-forest-900" : notice.tone === "error" ? "border-danger/25 bg-danger-tint text-[#7f2226]" : "border-amber-soft/35 bg-amber-tint text-[#6d440c]"}`}
        >
          {notice.tone === "ok" ? <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" aria-hidden /> : <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />}
          {notice.message}
        </p>
      )}

      <form ref={formRef} onSubmit={(event) => handleSubmit(event, "submit")} className="card space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="category">Report template</label>
            <select className="select" id="category" name="category" defaultValue="routine_inspection" required>
              {REPORT_CATEGORIES.map((category) => <option key={category} value={category}>{humanize(category)}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="wardId">Ward</label>
            <select className="select" id="wardId" name="wardId" required defaultValue="">
              <option value="">Select ward</option>
              {wards.map((ward) => <option key={ward.id} value={ward.id}>{ward.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="projectId">Related project (optional)</label>
            <select className="select" id="projectId" name="projectId" value={projectId} onChange={(event) => setProjectId(event.target.value)}>
              <option value="">No project</option>
              {projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="milestoneId">Milestone (optional)</label>
            <select className="select" id="milestoneId" name="milestoneId" defaultValue="">
              <option value="">No milestone</option>
              {milestones.filter((milestone) => !projectId || String(milestone.projectId) === projectId).map((milestone) => (
                <option key={milestone.id} value={milestone.id}>{milestone.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="eventAt">Date and time of observation</label>
            <input className="input" id="eventAt" name="eventAt" type="datetime-local" required ref={eventAtRef} />
          </div>
          <div>
            <label className="label" htmlFor="priority">Priority</label>
            <select className="select" id="priority" name="priority" defaultValue="normal">
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent — safety risk</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="title">Report title</label>
            <input className="input" id="title" name="title" required minLength={4} placeholder="e.g. Borehole handle loose at water point 2" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="description">What did you observe?</label>
            <textarea className="textarea" id="description" name="description" rows={4} required minLength={15} placeholder="Describe the condition, extent and any immediate risk" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="recommendedAction">Recommended action (optional)</label>
            <input className="input" id="recommendedAction" name="recommendedAction" placeholder="What should happen next?" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="mediaNote">Notes about the evidence (optional)</label>
            <input className="input" id="mediaNote" name="mediaNote" placeholder="e.g. Photographs taken from the eastern approach" />
          </div>
        </div>

        <div className="rounded-md border border-ink-950/10 bg-sand-50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11.5px] font-semibold text-ink-800">Photographs and short videos</p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-500">Images are compressed on this device before storage. Videos must be under 200MB. Maximum four attachments.</p>
            </div>
            <div className="flex gap-1.5">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
                <Camera className="size-3.5" aria-hidden /> Add evidence
              </button>
              <input ref={fileRef} type="file" accept="image/*,video/*" capture="environment" multiple className="sr-only" onChange={(event) => handleFiles(event.target.files)} aria-label="Attach photographs or short videos" />
            </div>
          </div>
          {mediaError && <p className="mt-2 text-[10.5px] font-medium text-danger">{mediaError}</p>}
          {media.length > 0 && (
            <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {media.map((item) => (
                <li key={item.id} className="relative overflow-hidden rounded-sm border border-ink-950/10 bg-white">
                  {item.kind === "image" ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
  src={item.blob ? URL.createObjectURL(item.blob) : item.dataUrl ?? ""}
  alt={item.name}
  className="aspect-square w-full object-cover"
/>
                  ) : (
                    <div className="grid aspect-square place-items-center bg-forest-950 text-[10px] text-sand-100">Video · {(item.sizeBytes / 1_000_000).toFixed(1)}MB</div>
                  )}
                  <button type="button" onClick={() => setMedia((current) => current.filter((entry) => entry.id !== item.id))} className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-white/90 text-danger" aria-label={`Remove ${item.name}`}>
                    <Trash2 className="size-3" aria-hidden />
                  </button>
                  <p className="truncate px-1 py-0.5 text-[9px] text-ink-500">{(item.sizeBytes / 1000).toFixed(0)}KB</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-md border border-ink-950/10 bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11.5px] font-semibold text-ink-800">Location (optional)</p>
              <p className="mt-0.5 text-[10.5px] text-ink-500">Captured only if you choose. Never entered manually or estimated.</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={captureGps}>
              <MapPin className="size-3.5" aria-hidden /> Capture GPS
            </button>
          </div>
          {gps && <p className="mt-2 font-mono text-[10.5px] text-forest-800">{gps.lat.toFixed(5)}, {gps.lng.toFixed(5)}{gps.accuracy ? ` · ±${Math.round(gps.accuracy)}m` : ""}</p>}
          {gpsError && <p className="mt-2 text-[10.5px] text-[#7a4a0c]">{gpsError}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <CloudUpload className="size-3.5" aria-hidden />} Submit report
          </button>
          <button type="button" className="btn btn-secondary" disabled={pending} onClick={(event) => {
            const form = event.currentTarget.closest("form");
            if (form) handleSubmit({ preventDefault: () => {}, currentTarget: form } as unknown as React.FormEvent<HTMLFormElement>, "draft");
          }}>
            <HardDriveDownload className="size-3.5" aria-hidden /> Save on this device
          </button>
        </div>
        <p className="text-[10.5px] leading-relaxed text-ink-400">
          A report is only marked <strong>received by the server</strong> after the server confirms it. Queued reports stay in this
          browser: clearing site data before syncing will lose them. Export unsynced reports if you need a copy.
        </p>
      </form>

      <div className="card">
        <div className="flex items-center justify-between border-b border-ink-950/8 px-3.5 py-2.5">
          <h2 className="text-[12.5px] font-semibold text-ink-900">This device outbox</h2>
          <span className="pill pill-neutral">{outbox.length} record{outbox.length === 1 ? "" : "s"}</span>
        </div>
        <ul className="divide-y divide-ink-950/8">
          {outbox.length === 0 && <li className="px-3.5 py-6 text-[11.5px] text-ink-500">No reports stored on this device for this account.</li>}
          {outbox.map((row) => (
            <li key={row.id} className="px-3.5 py-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-ink-900">{row.payload.title}</p>
                  <p className="mt-0.5 text-[10.5px] text-ink-500">
                    {humanize(row.payload.category)} · event {formatDateTime(row.payload.eventAt)} · created {formatDateTime(row.createdAt)}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-ink-500">
                    {row.status === "submitted" ? `Server reference ${row.ref} · confirmed ${formatDateTime(row.serverTime)}` : row.lastError ?? `Attempts: ${row.attempts}`}
                  </p>
                </div>
                <span className={`pill ${row.status === "submitted" ? "pill-green" : row.status === "failed" ? "pill-red" : "pill-amber"}`}>{STATUS_LABEL[row.status]}</span>
              </div>
              <div className="mt-1.5 flex gap-1.5">
                {row.status !== "submitted" && (
                  <>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={async () => { setSyncing(true); await syncOne(row); setSyncing(false); await refresh(); }} disabled={syncing || !online}>
                      <RefreshCw className="size-3" aria-hidden /> Retry
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { await deleteReport(row.id); await refresh(); }}>
                      <Trash2 className="size-3" aria-hidden /> Discard
                    </button>
                  </>
                )}
                {row.status === "submitted" && <Link href="/app/field-reports" className="btn btn-ghost btn-sm">View in report register</Link>}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
