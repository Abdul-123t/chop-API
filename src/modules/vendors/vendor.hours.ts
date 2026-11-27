import { z } from 'zod';

const LAGOS_OFFSET_MINUTES = 60;

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a 24-hour time like 08:30.');

export const dayHoursSchema = z.object({
  day: z.number().int().min(0).max(6),
  open: time,
  close: time,
  closed: z.boolean(),
});

export const weekHoursSchema = z
  .array(dayHoursSchema)
  .length(7)
  .refine((days) => new Set(days.map((entry) => entry.day)).size === 7, 'Each day must appear once.')
  .transform((days) => [...days].sort((a, b) => a.day - b.day));

export type DayHours = z.infer<typeof dayHoursSchema>;

export type WeekHours = DayHours[];

export const DEFAULT_HOURS: WeekHours = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
  day,
  open: '08:00',
  close: '20:00',
  closed: day === 0,
}));

export function parseHours(value: unknown): WeekHours {
  const parsed = weekHoursSchema.safeParse(value);
  return parsed.success ? parsed.data : DEFAULT_HOURS;
}

function toMinutes(value: string): number {
  const [hours = '0', minutes = '0'] = value.split(':');
  return Number(hours) * 60 + Number(minutes);
}

export function lagosClock(now: Date): { day: number; minutes: number } {
  const shifted = new Date(now.getTime() + LAGOS_OFFSET_MINUTES * 60_000);
  return { day: shifted.getUTCDay(), minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes() };
}

function coversToday(entry: DayHours, minutes: number): boolean {
  if (entry.closed) return false;
  const open = toMinutes(entry.open);
  const close = toMinutes(entry.close);
  if (open === close) return true;
  return close > open ? minutes >= open && minutes < close : minutes >= open;
}

function spillsFromYesterday(entry: DayHours, minutes: number): boolean {
  if (entry.closed) return false;
  const open = toMinutes(entry.open);
  const close = toMinutes(entry.close);
  return close < open && minutes < close;
}

export function isOpenAt(hours: WeekHours, now: Date): boolean {
  const { day, minutes } = lagosClock(now);
  const today = hours.find((entry) => entry.day === day);
  const yesterday = hours.find((entry) => entry.day === (day + 6) % 7);
  return Boolean((today && coversToday(today, minutes)) || (yesterday && spillsFromYesterday(yesterday, minutes)));
}
