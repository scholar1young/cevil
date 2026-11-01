"use client";

import Dexie, { type Table } from "dexie";

export type OfflineMedia = {
  id: string;
  name: string;
  mimeType: string;
  dataUrl?: string;
  blob?: Blob;
  kind: "image" | "video";
  capturedAt: string;
  sizeBytes: number;
};

export type OfflinePayload = {
  category: string;
  title: string;
  description: string;
  wardId: number;
  projectId: number | null;
  milestoneId: number | null;
  eventAt: string;
  lat: number | null;
  lng: number | null;
  accuracyM: number | null;
  priority: string;
  recommendedAction: string;
  mediaNote: string;
};

export type OfflineStatus = "on_device" | "queued" | "uploading" | "submitted" | "failed";

export type OfflineReport = {
  id: string;
  ownerEmail: string;
  payload: OfflinePayload;
  media: OfflineMedia[];
  status: OfflineStatus;
  ref?: string;
  attempts: number;
  lastError?: string;
  lastAttemptAt?: string;
  serverTime?: string;
  createdAt: string;
  updatedAt: string;
};

class CevilOfflineDb extends Dexie {
  reports!: Table<OfflineReport, string>;
  constructor() {
    super("cevil-offline");
  this.version(1).stores({ reports: "id, status, createdAt, ownerEmail" });
this.version(2).stores({ reports: "id, status, createdAt, ownerEmail" });
  }
}

let instance: CevilOfflineDb | null = null;

export function offlineDb() {
  if (typeof window === "undefined") return null;
  if (!instance) instance = new CevilOfflineDb();
  return instance;
}

export const STATUS_LABEL: Record<OfflineStatus, string> = {
  on_device: "Saved on this device",
  queued: "Waiting to sync",
  uploading: "Uploading",
  submitted: "Received by the server",
  failed: "Failed — needs attention",
};

export async function listReports(ownerEmail: string): Promise<OfflineReport[]> {
  const db = offlineDb();
  if (!db) return [];
  const rows = await db.reports.where("ownerEmail").equals(ownerEmail).toArray();
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveReport(report: OfflineReport) {
  const db = offlineDb();
  if (!db) return;
  await db.reports.put(report);
}

export async function deleteReport(id: string) {
  const db = offlineDb();
  if (!db) return;
  await db.reports.delete(id);
}

export async function listPending(ownerEmail: string) {
  const rows = await listReports(ownerEmail);
  return rows.filter((row) => ["on_device", "queued", "failed"].includes(row.status));
}
