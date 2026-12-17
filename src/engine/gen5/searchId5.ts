/**
 * Gen 5 ID seed search (BW1): enumerate boot configurations over a date
 * range (Timer0 window x keypress combos x every second of each day),
 * build each seed, and keep the boots whose new-game ID draw matches the
 * target TID and/or SID. Enumeration order mirrors the house-verified
 * Python reference (day, Timer0, keypress combo, second, advance) and is
 * pinned to it by the parity test in tests/gen5.
 */
import { idDraws } from './id5';
import { isCalibrated5, missingCalibration5, type Gen5Profile } from './profile5';
import {
  civilFromDays,
  computeSeed,
  daysFromCivil,
  getKeypresses,
  keypressNames,
} from './seed5';

export interface Id5SearchRequest {
  profile: Gen5Profile;
  /** Inclusive ISO dates, yyyy-mm-dd. */
  startDate: string;
  endDate: string;
  /** Null target = any value matches. At least one of TID/SID must be set. */
  targetTid: number | null;
  targetSid: number | null;
  keypressCounts: number[];
  skipLr: boolean;
  maxAdvances: number;
  maxResults?: number;
}

export interface Id5Hit {
  date: string;
  time: string;
  secondOfDay: number;
  timer0: number;
  keypressBits: number;
  keypresses: string[];
  /** ID initial advances for this seed plus the matched draw's offset. */
  advances: number;
  seedHex: string;
  tid: number;
  sid: number;
  tsvGen5: number;
  tsvModern: number;
}

export interface Id5SearchOutput {
  rows: Id5Hit[];
  truncated: boolean;
  seedsSearched: number;
}

type Progress = (percent: number) => void;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseIsoDate(raw: string): { year: number; month: number; day: number } {
  const match = ISO_DATE.exec(raw);
  if (!match) throw new RangeError(`Invalid date: ${raw} (expected yyyy-mm-dd)`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const roundtrip = civilFromDays(daysFromCivil(year, month, day));
  if (roundtrip.year !== year || roundtrip.month !== month || roundtrip.day !== day) {
    throw new RangeError(`Invalid date: ${raw}`);
  }
  return { year, month, day };
}

function pad2(v: number): string {
  return String(v).padStart(2, '0');
}

export function searchId5(req: Id5SearchRequest, onProgress?: Progress): Id5SearchOutput {
  const { profile } = req;
  if (!isCalibrated5(profile)) {
    throw new RangeError(
      `Gen 5 profile is not calibrated (missing: ${missingCalibration5(profile).join(', ')})`,
    );
  }
  if (req.targetTid === null && req.targetSid === null) {
    throw new RangeError('Set a target TID and/or SID');
  }
  for (const [label, value] of [['TID', req.targetTid], ['SID', req.targetSid]] as const) {
    if (value !== null && (!Number.isSafeInteger(value) || value < 0 || value > 0xffff)) {
      throw new RangeError(`Invalid target ${label}: ${value}`);
    }
  }
  if (!Number.isSafeInteger(req.maxAdvances) || req.maxAdvances < 0 || req.maxAdvances > 1000) {
    throw new RangeError(`Invalid max advances: ${req.maxAdvances}`);
  }
  const maxResults = req.maxResults ?? 5000;
  if (!Number.isSafeInteger(maxResults) || maxResults < 1) {
    throw new RangeError('Invalid result limit');
  }
  const counts = [...new Set(req.keypressCounts)];
  if (counts.length === 0 || counts.some((c) => !Number.isSafeInteger(c) || c < 0 || c > 12)) {
    throw new RangeError('Invalid keypress counts');
  }

  const start = parseIsoDate(req.startDate);
  const end = parseIsoDate(req.endDate);
  const startDay = daysFromCivil(start.year, start.month, start.day);
  const endDay = daysFromCivil(end.year, end.month, end.day);
  if (endDay < startDay) throw new RangeError('End date is before start date');

  const timer0Min = profile.timer0Min!;
  const timer0Max = profile.timer0Max!;
  const combos = getKeypresses(counts, req.skipLr);
  if (combos.length === 0) throw new RangeError('No valid keypress combos for these settings');

  const totalWork =
    (endDay - startDay + 1) * (timer0Max - timer0Min + 1) * combos.length * 86400;
  const rows: Id5Hit[] = [];
  let seedsSearched = 0;
  let lastPercent = 0;

  for (let dayNum = startDay; dayNum <= endDay; dayNum++) {
    const { year, month, day } = civilFromDays(dayNum);
    const date = `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
    for (let timer0 = timer0Min; timer0 <= timer0Max; timer0++) {
      for (const combo of combos) {
        const names = keypressNames(combo.bits);
        for (let t = 0; t < 86400; t++) {
          const hour = Math.floor(t / 3600);
          const minute = Math.floor((t % 3600) / 60);
          const second = t % 60;
          const seed = computeSeed(profile, timer0, combo.value, {
            year, month, day, hour, minute, second,
          });
          seedsSearched++;
          for (const draw of idDraws(seed, req.maxAdvances)) {
            if (req.targetTid !== null && draw.tid !== req.targetTid) continue;
            if (req.targetSid !== null && draw.sid !== req.targetSid) continue;
            if (rows.length === maxResults) {
              onProgress?.(100);
              return { rows, truncated: true, seedsSearched };
            }
            rows.push({
              date,
              time: `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`,
              secondOfDay: t,
              timer0,
              keypressBits: combo.bits,
              keypresses: names,
              advances: draw.advances,
              seedHex: seed.toString(16).toUpperCase().padStart(16, '0'),
              tid: draw.tid,
              sid: draw.sid,
              tsvGen5: draw.tsvGen5,
              tsvModern: draw.tsvModern,
            });
          }
          if (onProgress) {
            const percent = Math.floor((100 * seedsSearched) / totalWork);
            if (percent > lastPercent) {
              lastPercent = percent;
              onProgress(percent);
            }
          }
        }
      }
    }
  }
  onProgress?.(100);
  return { rows, truncated: false, seedsSearched };
}
