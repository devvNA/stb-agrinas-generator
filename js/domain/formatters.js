import { MONTHS_ID, PAPER_ORIENTATIONS } from '../config/constants.js';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const SAFE_RASTER_DATA_URI_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
export const MAX_LOGO_DATA_URI_LENGTH = 700_000;
export const MAX_LOGO_FILE_BYTES = 500 * 1024;
export const MAX_BACKUP_FILE_BYTES = 5 * 1024 * 1024;

export function escapeHTML(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizeUppercase(value) {
  return String(value ?? '').trim().toUpperCase();
}

export function formatIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTime(date = new Date()) {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function formatIndonesianDate(isoDate) {
  if (!isoDate) return '';
  const text = String(isoDate).trim();
  const match = ISO_DATE_RE.exec(text);
  if (!match) return text;

  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return text;

  const checkDate = new Date(year, month - 1, day);
  if (
    checkDate.getFullYear() !== year ||
    checkDate.getMonth() !== month - 1 ||
    checkDate.getDate() !== day
  ) {
    return text;
  }

  return `${day} ${MONTHS_ID[month - 1]} ${year}`;
}

export function sanitizeImageDataUri(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_LOGO_DATA_URI_LENGTH) return null;
  if (!SAFE_RASTER_DATA_URI_RE.test(trimmed)) return null;
  return trimmed;
}

export function normalizeOrientation(orientation) {
  return Object.hasOwn(PAPER_ORIENTATIONS, orientation) ? orientation : 'portrait';
}

export function clampMinRows(value) {
  const parsed = parseInt(value ?? 0, 10);
  if (Number.isNaN(parsed) || parsed < 0) return 0;
  return Math.min(20, parsed);
}
