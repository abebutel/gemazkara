import { test } from 'node:test';
import assert from 'node:assert/strict';
import { azkaraInYear, daysInMonth, formatHebrew, isLeapYear, monthsOf, needsYear, nextAzkara, readHebrew, toGematria, toGregorian, toHebrew } from '../src/hebrewDate.ts';

test('every day 1850-2150 matches the calendar built into the browser', () => {
  const intl = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', year: 'numeric' });
  const names = ['', 'Nisan', 'Iyar', 'Sivan', 'Tamuz', 'Av', 'Elul', 'Tishri', 'Heshvan', 'Kislev', 'Tevet', 'Shevat', 'Adar', 'Adar II'];
  for (let d = new Date(1850, 0, 1); d.getFullYear() < 2150; d.setDate(d.getDate() + 1)) {
    const h = toHebrew(d), parts = Object.fromEntries(intl.formatToParts(d).map((p) => [p.type, p.value]));
    const month = h.month === 12 && isLeapYear(h.year) ? 'Adar I' : names[h.month];
    assert.equal(`${h.day} ${month} ${h.year}`, `${parts.day} ${parts.month} ${parts.year}`, d.toDateString());
    assert.equal(toGregorian(h).toDateString(), d.toDateString());
  }
});
test('Adar', () => {
  assert.equal(isLeapYear(5784), true); assert.equal(isLeapYear(5785), false);
  assert.equal(azkaraInYear({ year: 5785, month: 12, day: 7 }, 5787).month, 13); // regular Adar -> Adar II
  assert.equal(azkaraInYear({ year: 5784, month: 12, day: 7 }, 5787).month, 12); // Adar I -> Adar I
  assert.equal(azkaraInYear({ year: 5784, month: 13, day: 7 }, 5785).month, 12); // Adar II -> Adar
  assert.deepEqual(azkaraInYear({ year: 5784, month: 12, day: 30 }, 5785), { year: 5785, month: 11, day: 30 });
});
test('the 30th of Heshvan and Kislev in years without one', () => {
  for (const month of [8, 9]) for (let y = 5700; y < 5800; y++) if (daysInMonth(y, month) === 30) for (let z = y + 1; z < y + 20; z++) {
    const a = azkaraInYear({ year: y, month, day: 30 }, z);
    assert.ok(a.day <= daysInMonth(z, a.month));
    if (daysInMonth(z, month) === 29) assert.equal(a.day, daysInMonth(y + 1, month) === 29 ? 29 : 1);
  }
});
test('next azkara: never in the past, never the day of passing, includes today', () => {
  const death = toHebrew(new Date(2026, 11, 24)); // 14 Tevet 5787
  assert.equal(formatHebrew(death), 'י״ד בטבת תשפ״ז');
  assert.equal(nextAzkara(death, new Date(2026, 11, 24)).hebrew.year, 5788);
  const day = nextAzkara(death, new Date(2027, 0, 1)).date;
  assert.equal(nextAzkara(death, day).isToday, true);
  assert.equal(nextAzkara(death, new Date(day.getTime() + 36e5 * 30)).hebrew.year, 5789);
});
test('gematria', () => {
  assert.deepEqual([1, 15, 16, 30, 5785, 5780, 5715, 5800, 5999].map(toGematria), ['א׳', 'ט״ו', 'ט״ז', 'ל׳', 'תשפ״ה', 'תש״פ', 'תשט״ו', 'ת״ת', 'תתקצ״ט']);
});
test('a chosen Hebrew date: real, not in the future, year optional', () => {
  const today = new Date(2026, 11, 24); // 14 Tevet 5787
  assert.deepEqual(readHebrew(4, 10, 5786, today), { year: 5786, month: 10, day: 4 });
  assert.deepEqual(readHebrew(15, 10, 5787, today), { year: 5787, month: 10, day: 15 }); // tonight
  for (const [d, m, y] of [[16, 10, 5787], [30, 10, 5786], [1, 13, 5785], [0, 10, 5786], [1, 14, 0], [1, 1, 5000], [NaN, 1, 5786], [1, 0, 5786]]) assert.equal(readHebrew(d, m, y, today), null);
  assert.equal(readHebrew(7, 12, 0, today), null); // Adar needs the year
  assert.equal(readHebrew(30, 9, 0, today), null);
  assert.deepEqual([monthsOf(5784).length, monthsOf(5785).length, monthsOf(0).length], [13, 12, 12]);
});
test('without a year, the next azkara is the same as with any earlier year', () => {
  const today = new Date(2026, 11, 24);
  for (const month of monthsOf(0)) for (let day = 1; day <= 30; day++) {
    const death = readHebrew(day, month, 0, today);
    if (!death) { assert.ok(needsYear(month, day) || day === 30); continue; }
    for (let year = 5700; year < 5786; year++) if (day <= daysInMonth(year, month)) assert.deepEqual(nextAzkara(death, today).hebrew, nextAzkara({ year, month, day }, today).hebrew);
  }
  assert.equal(formatHebrew({ year: 0, month: 10, day: 4 }), 'ד׳ בטבת');
});
