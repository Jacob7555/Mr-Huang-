import dbRaw from './db.json';
import iconsRaw from './icons.json';
import {
  EXTRA_LISTENING_BANK,
  EXTRA_READING_BANK,
  EXTRA_WRITTEN_BANK,
} from './extraQuizBank';
import type {CurriculumDB, IconMap} from '../types/learning';

const baseDb = dbRaw as unknown as CurriculumDB;

export const DB: CurriculumDB = {
  ...baseDb,
  listeningBank: [...baseDb.listeningBank, ...EXTRA_LISTENING_BANK],
  writtenBank: [...baseDb.writtenBank, ...EXTRA_WRITTEN_BANK],
  readingBank: [...baseDb.readingBank, ...EXTRA_READING_BANK],
};

export const ICONS = iconsRaw as unknown as IconMap;

export function getIconSrc(key?: string): string | null {
  if (!key) return null;
  const val = ICONS[key];
  if (!val || typeof val !== 'string') return null;
  if (!val.startsWith('data:image/')) return null;
  return val;
}
