/**
 * Pure formatting and date helpers shared by server and client code.
 *
 * This module has no browser, storage or network dependencies. Formatters
 * return the em dash `"—"` for malformed numeric/timestamp input unless noted.
 */

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const BDT_FORMATTER = new Intl.NumberFormat("en-IN");
const MONEY_FORMATTERS = new Map<string, Intl.NumberFormat>();
const LOCAL_ISO_RE =
  /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

type LocalParts = { y: number; m: number; d: number; hh: string; mm: string };

/**
 * True when `value` is a real calendar date in strict `YYYY-MM-DD` form
 * (rejects rollover dates such as `2025-02-30` and non-string runtime input).
 */
export function isStrictIsoDate(value: string): boolean {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function parseLocalIso(value: string): LocalParts | null {
  if (typeof value !== "string") return null;
  const match = LOCAL_ISO_RE.exec(value);
  if (!match) return null;
  const datePart = match[1];
  if (!isStrictIsoDate(datePart)) return null;
  const hh = match[2] ?? "00";
  const mm = match[3] ?? "00";
  const ss = match[4];
  if (Number(hh) > 23 || Number(mm) > 59) return null;
  if (ss !== undefined && Number(ss) > 59) return null;
  const [y, m, d] = datePart.split("-").map(Number);
  return { y, m, d, hh, mm };
}

function weekdayFromParts(parts: LocalParts): string {
  return WEEKDAYS[new Date(Date.UTC(parts.y, parts.m - 1, parts.d)).getUTCDay()] ?? "";
}

function shortDateFromParts(parts: LocalParts): string {
  return `${parts.d} ${MONTHS_SHORT[parts.m - 1] ?? ""} ${parts.y}`;
}

/**
 * Format a non-negative finite amount as Bangladeshi taka using the `৳` prefix
 * and `en-IN` digit grouping, rounding to whole taka. Returns `"—"` for
 * non-finite input.
 */
export function formatBDT(amount: number): string {
  if (!Number.isFinite(amount)) return "—";
  return `৳ ${BDT_FORMATTER.format(Math.round(amount))}`;
}

/**
 * Format a non-negative finite amount in `currency` (ISO code, default `BDT`),
 * rounding to whole units. BDT uses the taka symbol and en-IN grouping; other
 * codes use `Intl` currency formatting with an `en-IN` locale. Unknown/invalid currency codes
 * fall back to `"<CODE> <rounded number>"`; non-finite amounts return `"—"`.
 */
export function formatMoney(amount: number, currency = "BDT"): string {
  if (!Number.isFinite(amount)) return "—";
  const code = typeof currency === "string" && currency.trim() ? currency.trim().toUpperCase() : "BDT";
  if (code === "BDT") return formatBDT(amount);
  let formatter = MONEY_FORMATTERS.get(code);
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: code,
        maximumFractionDigits: 0,
      });
    } catch {
      return `${code} ${BDT_FORMATTER.format(Math.round(amount))}`;
    }
    MONEY_FORMATTERS.set(code, formatter);
  }
  return formatter.format(Math.round(amount));
}

/**
 * Format a duration in minutes as `"45m"` or `"2h 05m"`. Negative or
 * non-finite input returns `"—"`; fractional minutes are floored.
 */
export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes < 0) return "—";
  const total = Math.floor(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

/**
 * Extract the wall-clock `HH:MM` portion of a local ISO timestamp
 * (`YYYY-MM-DD[THH:MM[:SS][.fff][Z|±HH:MM]]`); any timezone suffix is ignored.
 * Returns `"—"` when the value is malformed.
 */
export function timeOf(localIso: string): string {
  const parsed = parseLocalIso(localIso);
  if (!parsed) return "—";
  return `${parsed.hh}:${parsed.mm}`;
}

/**
 * Alias of {@link timeOf} retained for compatibility with existing callers.
 */
export function formatTime(localIso: string): string {
  return timeOf(localIso);
}

/**
 * Split a local ISO timestamp into numeric year/month/day parts. Returns
 * `NaN` for all three parts when the input cannot be parsed.
 */
export function dateParts(localIso: string): { y: number; m: number; d: number } {
  const parsed = parseLocalIso(localIso);
  if (!parsed) return { y: Number.NaN, m: Number.NaN, d: Number.NaN };
  return { y: parsed.y, m: parsed.m, d: parsed.d };
}

/**
 * Short English weekday (`Sun`…`Sat`) for the date portion of a local ISO
 * timestamp, computed in UTC to avoid host-timezone drift. Returns `"—"` when
 * malformed.
 */
export function weekdayOf(localIso: string): string {
  const parsed = parseLocalIso(localIso);
  if (!parsed) return "—";
  return weekdayFromParts(parsed) || "—";
}

/**
 * Format the date portion as `D Mon YYYY` (e.g. `5 Jan 2026`). Returns `"—"`
 * when malformed.
 */
export function formatDateShort(localIso: string): string {
  const parsed = parseLocalIso(localIso);
  if (!parsed) return "—";
  return shortDateFromParts(parsed);
}

/**
 * Format the date with a leading weekday, e.g. `"Mon, 5 Jan 2026"`. Returns
 * `"—"` when malformed.
 */
export function formatDateWithWeekday(localIso: string): string {
  const parsed = parseLocalIso(localIso);
  if (!parsed) return "—";
  const weekday = weekdayFromParts(parsed);
  const date = shortDateFromParts(parsed);
  return weekday ? `${weekday}, ${date}` : date;
}

/**
 * Format the date as `D Month YYYY` (e.g. `5 January 2026`). Returns `"—"`
 * when malformed.
 */
export function formatDateLong(localIso: string): string {
  const parsed = parseLocalIso(localIso);
  if (!parsed) return "—";
  return `${parsed.d} ${MONTHS_LONG[parsed.m - 1] ?? ""} ${parsed.y}`;
}

/**
 * Whole-day difference from `fromLocalIso` to `toLocalIso` (positive when `to`
 * is later), computed from UTC date parts so DST does not skew the result.
 * Returns `0` when either timestamp is malformed.
 */
export function dayOffset(fromLocalIso: string, toLocalIso: string): number {
  const from = parseLocalIso(fromLocalIso);
  const to = parseLocalIso(toLocalIso);
  if (!from || !to) return 0;
  const a = Date.UTC(from.y, from.m - 1, from.d);
  const b = Date.UTC(to.y, to.m - 1, to.d);
  return Math.round((b - a) / 86_400_000);
}

/**
 * Format a `Date` as a `YYYY-MM-DD` date string using the host's local time
 * zone. Returns `""` for invalid dates or non-Date input.
 */
export function isoDate(date: Date): string {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Add `days` (fractional values truncated) to a strict ISO date using UTC
 * calendar arithmetic. Returns `""` when the input date or day count is
 * invalid.
 */
export function addDays(iso: string, days: number): string {
  if (!isStrictIsoDate(iso) || !Number.isFinite(days)) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + Math.trunc(days)));
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

/**
 * Today's date as `YYYY-MM-DD` using the host's local time zone (browser
 * calendar date on the client, server time zone during SSR).
 */
export function todayISO(): string {
  return isoDate(new Date());
}

/**
 * English pluralization helper: returns `singular` when `count === 1`,
 * otherwise `plural` if supplied or `singular + "s"`.
 */
export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}
