import { randomBytes } from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CJK_PATTERN = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]/;

export function makeIssueId(now = new Date()): string {
  const day = now.toISOString().slice(0, 10).replace(/-/g, '');
  const bytes = randomBytes(4);
  let suffix = '';
  for (const byte of bytes) suffix += ALPHABET[byte % ALPHABET.length];
  return `OI-${day}-${suffix}`;
}

export function isValidIssueId(value: string): boolean {
  return /^OI-\d{8}-[A-Z0-9]{4}$/.test(value);
}

export function slugifyTitle(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 60)
    .replace(/-+$/g, '');
}

export function isValidChangeId(value: string): boolean {
  return /^[a-z0-9][a-z0-9-]*$/.test(value) && value.length <= 64;
}

export function isSemanticChangeId(value: string): boolean {
  if (!isValidChangeId(value)) return false;
  if (!/^[a-z]/.test(value)) return false;
  if (/^oi-\d{8}-[a-z0-9]{4}$/.test(value)) return false;
  if (/^issue-\d/.test(value)) return false;
  return true;
}

export function suggestChangeId(title: string): string | null {
  if (CJK_PATTERN.test(title)) return null;
  const slug = slugifyTitle(title);
  return isSemanticChangeId(slug) ? slug : null;
}
