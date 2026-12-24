// Hebrew calendar arithmetic and the yearly azkara date.
// Months are counted from Nisan = 1; Adar (or Adar I) = 12, Adar II = 13.
// Year 0 means the year is not known.
export interface HebrewDate { year: number; month: number; day: number }
export interface Azkara { hebrew: HebrewDate; date: Date; isToday: boolean; adarCustomDiffers: boolean }

const ADAR = 12, ADAR_II = 13, HESHVAN = 8, KISLEV = 9, TEVET = 10, SHVAT = 11, TISHREI = 7;

export const isLeapYear = (year: number) => (7 * year + 1) % 19 < 7;
const monthsInYear = (year: number) => (isLeapYear(year) ? 13 : 12);

function elapsedDays(year: number): number {
  const months = Math.floor((235 * year - 234) / 19);
  const parts = 12084 + 13753 * months;
  let day = 29 * months + Math.floor(parts / 25920);
  if ((3 * (day + 1)) % 7 < 3) day++;
  return day;
}
function newYearDelay(year: number): number {
  const last = elapsedDays(year - 1), current = elapsedDays(year), next = elapsedDays(year + 1);
  if (next - current === 356) return 2;
  return current - last === 382 ? 1 : 0;
}
const newYear = (year: number) => elapsedDays(year) + newYearDelay(year);
const daysInYear = (year: number) => newYear(year + 1) - newYear(year);

export function daysInMonth(year: number, month: number): number {
  if (month === HESHVAN) return daysInYear(year) % 10 === 5 ? 30 : 29;
  if (month === KISLEV) return daysInYear(year) % 10 === 3 ? 29 : 30;
  if (month === ADAR) return isLeapYear(year) ? 30 : 29;
  return [2, 4, 6, TEVET, ADAR_II].includes(month) ? 29 : 30;
}

function toDayNumber({ year, month, day }: HebrewDate): number {
  let days = newYear(year) + day;
  for (let m = TISHREI; m !== month; m = m === monthsInYear(year) ? 1 : m + 1) days += daysInMonth(year, m);
  return days;
}

const DAY = 86_400_000;
const OFFSET = Date.UTC(2024, 9, 3) / DAY - toDayNumber({ year: 5785, month: TISHREI, day: 1 }); // Rosh Hashana 5785 = Oct 3, 2024

const dayNumber = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY - OFFSET;
export function toGregorian(hebrew: HebrewDate): Date {
  const utc = new Date((toDayNumber(hebrew) + OFFSET) * DAY);
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
}
export function toHebrew(date: Date): HebrewDate {
  const target = dayNumber(date);
  let year = date.getFullYear() + 3760;
  while (toDayNumber({ year: year + 1, month: TISHREI, day: 1 }) <= target) year++;
  let month = TISHREI;
  while (toDayNumber({ year, month, day: daysInMonth(year, month) }) < target) month = month === monthsInYear(year) ? 1 : month + 1;
  return { year, month, day: target - toDayNumber({ year, month, day: 1 }) + 1 };
}

/** The months of a year in calendar order, from Tishrei. */
export const monthsOf = (year: number) => [7, 8, 9, 10, 11, 12, ...(year && isLeapYear(year) ? [ADAR_II] : []), 1, 2, 3, 4, 5, 6];
/** The longest the month can be; without a year, Heshvan and Kislev may have 30 days. */
export const longestMonth = (year: number, month: number) =>
  year ? daysInMonth(year, month) : month === HESHVAN || month === KISLEV ? 30 : daysInMonth(5785, month);
/** In Adar, and on the 30th of Heshvan or Kislev, the azkara depends on the year of passing. */
export const needsYear = (month: number, day: number) => month >= ADAR || ((month === HESHVAN || month === KISLEV) && day === 30);

/** A chosen Hebrew date, or null when it is incomplete, not real, or still in the future. */
export function readHebrew(day: number, month: number, year: number, today: Date): HebrewDate | null {
  if (![day, month, year].every(Number.isInteger) || !monthsOf(year).includes(month)) return null;
  if (year ? year < 5560 || year > 6000 : needsYear(month, day)) return null;
  if (day < 1 || day > longestMonth(year, month)) return null;
  // Tonight already belongs to tomorrow's Hebrew date.
  if (year && toDayNumber({ year, month, day }) > dayNumber(today) + 1) return null;
  return { year, month, day };
}

/** The date on which the azkara falls in a given Hebrew year. */
export function azkaraInYear(death: HebrewDate, year: number): HebrewDate {
  const { month, day } = death;
  if (month >= ADAR) {
    // Passed in Adar of a regular year: Adar II in a leap year (Shulchan Aruch, O.C. 568:7).
    // Passed in Adar I or Adar II: the same month in a leap year. A regular year has one Adar.
    const inAdarI = month === ADAR && isLeapYear(death.year);
    if (!isLeapYear(year)) return day === 30 ? { year, month: SHVAT, day: 30 } : { year, month: ADAR, day };
    return { year, month: inAdarI ? ADAR : ADAR_II, day };
  }
  if ((month === HESHVAN || month === KISLEV) && day === 30 && daysInMonth(year, month) === 29) {
    // No 30th this year: follow what the first azkara was.
    return daysInMonth(death.year + 1, month) === 29 ? { year, month, day: 29 } : { year, month: month + 1, day: 1 };
  }
  return { year, month, day };
}

export function nextAzkara(death: HebrewDate, today: Date): Azkara {
  const now = dayNumber(today);
  let year = Math.max(death.year + 1, toHebrew(today).year);
  let hebrew = azkaraInYear(death, year);
  if (toDayNumber(hebrew) < now) hebrew = azkaraInYear(death, ++year);
  return {
    hebrew,
    date: toGregorian(hebrew),
    isToday: toDayNumber(hebrew) === now,
    adarCustomDiffers: death.month === ADAR && !isLeapYear(death.year) && isLeapYear(year),
  };
}

const MONTHS = ['', 'ניסן', 'אייר', 'סיוון', 'תמוז', 'אב', 'אלול', 'תשרי', 'חשוון', 'כסלו', 'טבת', 'שבט', 'אדר', 'אדר ב׳'];

export function toGematria(num: number): string {
  let n = num % 1000, letters = '';
  for (const [value, letter] of [[400, 'ת'], [300, 'ש'], [200, 'ר'], [100, 'ק']] as const) while (n >= value) { letters += letter; n -= value; }
  if (n === 15) letters += 'טו';
  else if (n === 16) letters += 'טז';
  else letters += ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'][Math.floor(n / 10)] + ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'][n % 10];
  return letters.length > 1 ? `${letters.slice(0, -1)}״${letters.slice(-1)}` : `${letters}׳`;
}
export const monthName = (year: number, month: number) => (month === ADAR && year && isLeapYear(year) ? 'אדר א׳' : MONTHS[month]);
export function formatHebrew({ year, month, day }: HebrewDate): string {
  return `${toGematria(day)} ב${monthName(year, month)}${year ? ` ${toGematria(year)}` : ''}`;
}
