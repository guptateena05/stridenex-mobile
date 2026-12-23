import AsyncStorage from '@react-native-async-storage/async-storage';
import { FileSystem } from 'react-native-file-access';
import { API_BASE_URL } from '@/config/env';

export type StorageOrgType = 'Industry list' | 'College' | 'Mentor' | null;

export interface StorageQuotaStatus {
  is_restricted: boolean;
  org_type: StorageOrgType;
  org_name: string | null;
  admin_email: string | null;
  quota_gb: number | null;
  quota_mb: number | null;
  used_bytes: number;
  used_mb: number;
  remaining_mb: number | null;
  percent_used: number;
  can_upload: boolean;
  can_create_course: boolean;
}

export interface UploadFileLike {
  uri?: string;
  name?: string;
  type?: string;
  size?: number | null;
  fileSize?: number | null;
}

const STORAGE_QUOTA_ENDPOINT = 'method/stridenex_app.storage_quota.get_storage_quota_status';
const BYTES_PER_GB = 1024 * 1024 * 1024;
const CACHE_TTL_MS = 60 * 1000;
export const STORAGE_WARNING_PERCENT = 80;

const toNumber = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

function normalizeStatus(raw: unknown): StorageQuotaStatus {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    is_restricted: Boolean(r.is_restricted),
    org_type: (r.org_type as StorageOrgType) ?? null,
    org_name: (r.org_name as string) ?? null,
    admin_email: (r.admin_email as string) ?? null,
    quota_gb: toNumber(r.quota_gb),
    quota_mb: toNumber(r.quota_mb),
    used_bytes: toNumber(r.used_bytes) ?? 0,
    used_mb: toNumber(r.used_mb) ?? 0,
    remaining_mb: toNumber(r.remaining_mb),
    percent_used: toNumber(r.percent_used) ?? 0,
    can_upload: Boolean(r.can_upload),
    can_create_course: Boolean(r.can_create_course),
  };
}

export async function fetchStorageQuotaStatus(): Promise<StorageQuotaStatus | null> {
  try {
    const token = await AsyncStorage.getItem('token');
    if (!token || token === 'dummy-token') return null;

    const response = await fetch(`${API_BASE_URL}${STORAGE_QUOTA_ENDPOINT}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `token ${token.trim()}`,
      },
    });
    if (!response.ok) return null;

    const data = await response.json();
    const raw = data?.message ?? data?.data ?? data ?? {};
    if (!raw || typeof raw !== 'object') return null;
    return normalizeStatus(raw);
  } catch (err) {
    console.warn('Unable to load storage quota status:', err);
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Shared cache + subscribers                                          */
/* ------------------------------------------------------------------ */

let cached: StorageQuotaStatus | null = null;
let cachedAt = 0;
let inflight: Promise<StorageQuotaStatus | null> | null = null;
const statusListeners = new Set<(s: StorageQuotaStatus | null) => void>();

export function getCachedStorageQuota(): StorageQuotaStatus | null {
  return cached;
}

export function subscribeStorageQuota(fn: (s: StorageQuotaStatus | null) => void): () => void {
  statusListeners.add(fn);
  return () => {
    statusListeners.delete(fn);
  };
}

export function clearStorageQuotaCache(): void {
  cached = null;
  cachedAt = 0;
  inflight = null;
  statusListeners.forEach((fn) => fn(null));
}

export function loadStorageQuota(force = false): Promise<StorageQuotaStatus | null> {
  if (!force && cached && Date.now() - cachedAt < CACHE_TTL_MS) {
    return Promise.resolve(cached);
  }
  if (inflight) return inflight;

  inflight = fetchStorageQuotaStatus()
    .then((status) => {
      if (status) {
        cached = status;
        cachedAt = Date.now();
        statusListeners.forEach((fn) => fn(status));
      }
      return status ?? cached;
    })
    .catch((err) => {
      console.warn('Failed to load storage quota status:', err);
      return cached;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

export function refreshStorageQuota(): void {
  void loadStorageQuota(true);
}

/* ------------------------------------------------------------------ */
/* Formatting & Helpers                                                */
/* ------------------------------------------------------------------ */

export function formatStorageMb(mb: number | null | undefined): string {
  const value = Number(mb) || 0;
  if (value >= 1024) {
    const gb = value / 1024;
    return `${gb.toFixed(gb >= 10 ? 1 : 2).replace(/\.?0+$/, '')} GB`;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1).replace(/\.0$/, '')} MB`;
}

export function formatBytes(bytes: number): string {
  return formatStorageMb(bytes / (1024 * 1024));
}

export function isStorageLocked(status: StorageQuotaStatus | null): boolean {
  if (!status?.is_restricted) return false;
  return (status.quota_gb ?? 0) <= 0 || !status.can_upload;
}

export function isStorageQuotaOwner(
  status: StorageQuotaStatus | null,
  currentUser?: string | null
): boolean {
  const admin = (status?.admin_email || '').trim().toLowerCase();
  const me = (currentUser || '').trim().toLowerCase();
  if (!admin) return true;
  return Boolean(me && admin === me);
}

async function resolveFileSizeBytes(file: UploadFileLike | null | undefined): Promise<number> {
  if (!file || typeof file !== 'object') return 0;
  const direct = Number(file.size ?? file.fileSize);
  if (Number.isFinite(direct) && direct > 0) return direct;

  if (typeof file.uri === 'string' && file.uri.length > 0) {
    try {
      const info = await FileSystem.stat(file.uri);
      const statSize = Number(info?.size);
      if (Number.isFinite(statSize) && statSize > 0) return statSize;
    } catch {
      // Ignore stat failures for content:// or virtual URIs; backend still enforces exact size
    }
  }
  return 0;
}

export async function checkFilesAgainstQuota(
  status: StorageQuotaStatus | null,
  files: UploadFileLike[]
): Promise<string | null> {
  if (!status?.is_restricted) return null;

  const quotaGb = status.quota_gb ?? 0;
  if (quotaGb <= 0) {
    return "Your organization's plan includes 0 GB file storage. File uploads and course creation are locked — upgrade your plan to upload files.";
  }
  if (!status.can_upload) {
    return "Your organization's file storage quota is full. Upgrade your plan or remove unused files to upload more.";
  }

  let incoming = 0;
  for (const f of files) {
    incoming += await resolveFileSizeBytes(f);
  }
  const limitBytes = quotaGb * BYTES_PER_GB;
  if (incoming > 0 && status.used_bytes + incoming > limitBytes) {
    const remaining = Math.max(0, limitBytes - status.used_bytes);
    return `This upload (${formatBytes(incoming)}) exceeds your remaining file storage (${formatBytes(remaining)} of ${quotaGb} GB). Upgrade your plan to upload more files.`;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Upgrade Modal Pub-Sub                                               */
/* ------------------------------------------------------------------ */

const upgradeListeners = new Set<(message: string) => void>();

export function subscribeStorageUpgrade(fn: (message: string) => void): () => void {
  upgradeListeners.add(fn);
  return () => {
    upgradeListeners.delete(fn);
  };
}

export function openStorageUpgradeModal(message: string): void {
  const msg = message || "Your organization's file storage quota has been reached.";
  upgradeListeners.forEach((fn) => fn(msg));
}

export class StorageQuotaError extends Error {
  readonly isStorageQuotaError = true;
  constructor(message: string) {
    super(message);
    this.name = 'StorageQuotaError';
  }
}

export function isStorageQuotaError(err: unknown): err is StorageQuotaError {
  return Boolean(
    err &&
      typeof err === 'object' &&
      (err as { isStorageQuotaError?: boolean }).isStorageQuotaError === true
  );
}

export function extractFilesFromFormData(data: unknown): UploadFileLike[] {
  if (!data || typeof data !== 'object') return [];
  const parts = (data as { _parts?: [string, unknown][] })._parts;
  if (!Array.isArray(parts)) return [];

  const files: UploadFileLike[] = [];
  for (const [, value] of parts) {
    if (
      value &&
      typeof value === 'object' &&
      ('uri' in (value as Record<string, unknown>) || 'size' in (value as Record<string, unknown>))
    ) {
      files.push(value as UploadFileLike);
    }
  }
  return files;
}

export async function assertStorageAvailable(files: UploadFileLike[]): Promise<void> {
  if (!files || files.length === 0) return;
  const status = await loadStorageQuota();
  const reason = await checkFilesAgainstQuota(status, files);
  if (reason) {
    openStorageUpgradeModal(reason);
    throw new StorageQuotaError(reason);
  }
}

const QUOTA_ERROR_PATTERN = /storage|quota/i;

export function getStorageErrorMessage(err: unknown): string | null {
  if (!err) return null;
  const e = err as {
    message?: string;
    data?: Record<string, unknown>;
    response?: { data?: Record<string, unknown> };
  };
  const body = e.response?.data ?? e.data;
  const candidates: (string | null | undefined)[] = [];

  if (body) {
    if (typeof body._server_messages === 'string') {
      try {
        const parsed = JSON.parse(body._server_messages);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            const obj = typeof item === 'string' ? JSON.parse(item) : item;
            if (obj?.message) candidates.push(String(obj.message));
          }
        }
      } catch {}
    }
    if (typeof body.exception === 'string') {
      const idx = body.exception.indexOf(':');
      candidates.push(idx !== -1 ? body.exception.slice(idx + 1).trim() : body.exception);
    }
    const msg = body.message as unknown;
    if (typeof msg === 'string') candidates.push(msg);
    else if (msg && typeof (msg as { message?: unknown }).message === 'string') {
      candidates.push((msg as { message: string }).message);
    }
  }
  candidates.push(e.message);

  for (const c of candidates) {
    if (c && QUOTA_ERROR_PATTERN.test(c)) {
      return c.replace(/<[^>]*>/g, '').trim();
    }
  }
  return null;
}

export function handleStorageUploadError(err: unknown): boolean {
  if (isStorageQuotaError(err)) return true;
  const message = getStorageErrorMessage(err);
  if (!message) return false;
  openStorageUpgradeModal(message);
  refreshStorageQuota();
  return true;
}

export async function withStorageQuotaGuard<T>(
  files: UploadFileLike[],
  upload: () => Promise<T>
): Promise<T> {
  if (!files || files.length === 0) return upload();
  await assertStorageAvailable(files);
  try {
    const result = await upload();
    refreshStorageQuota();
    return result;
  } catch (err) {
    handleStorageUploadError(err);
    throw err;
  }
}
