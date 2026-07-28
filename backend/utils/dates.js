// Robust date parsing for messy spreadsheet values + small date helpers.
// Handles: JS Date, ISO (yyyy-mm-dd), dd-mm-yyyy, dd.mm.yyyy, dd/mm/yyyy,
// and bare years ("2017"). Indian data is day-first.
function pad2(n) {
  return String(n).padStart(2, '0');
}

function toISO(y, m, d) {
  if (!y || !m || !d) return '';
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

// Returns a 'yyyy-mm-dd' string, or '' when unparseable.
function parseDate(value) {
  if (value === null || value === undefined || value === '') return '';
  if (value instanceof Date && !isNaN(value)) {
    return toISO(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }
  const s = String(value).trim();
  if (!s) return '';

  // ISO already: 2020-11-26 or 2020/11/26
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) return toISO(+m[1], +m[2], +m[3]);

  // Day-first: 26-04-2019 / 01.03.2026 / 28/09/2022
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) {
    let d = +m[1];
    let mo = +m[2];
    // If the "day" is >12 it must be the day; if the "month" >12 swap.
    if (mo > 12 && d <= 12) [d, mo] = [mo, d];
    return toISO(+m[3], mo, d);
  }

  // Bare year: 2017
  m = s.match(/^(\d{4})$/);
  if (m) return toISO(+m[1], 1, 1);

  const parsed = new Date(s);
  if (!isNaN(parsed)) return toISO(parsed.getFullYear(), parsed.getMonth() + 1, parsed.getDate());
  return '';
}

const iso = (d) => toISO(d.getFullYear(), d.getMonth() + 1, d.getDate());

function addDays(n, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + n);
  return iso(d);
}

function addMonths(n, from = new Date()) {
  const d = new Date(from);
  d.setMonth(d.getMonth() + n);
  return iso(d);
}

// Whole days from today until the given date (negative = already past).
function daysUntil(dateStr) {
  const iso2 = parseDate(dateStr);
  if (!iso2) return null;
  const target = new Date(iso2 + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target - today) / 86400000);
}

module.exports = { parseDate, iso, addDays, addMonths, daysUntil, pad2 };
