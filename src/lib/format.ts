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

export function formatBDT(amount: number): string {
  if (!Number.isFinite(amount)) return "—";
  return `৳ ${BDT_FORMATTER.format(Math.round(amount))}`;
}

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

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes < 0) return "—";
  const total = Math.floor(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

export function timeOf(localIso: string): string {
  const parsed = parseLocalIso(localIso);
  if (!parsed) return "—";
  return `${parsed.hh}:${parsed.mm}`;
}

export function dateParts(localIso: string): { y: number; m: number; d: number } {
  const parsed = parseLocalIso(localIso);
  if (!parsed) return { y: Number.NaN, m: Number.NaN, d: Number.NaN };
  return { y: parsed.y, m: parsed.m, d: parsed.d };
}

export function weekdayOf(localIso: string): string {
  const parsed = parseLocalIso(localIso);
  if (!parsed) return "—";
  return WEEKDAYS[new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d)).getUTCDay()] ?? "—";
}

export function formatDateShort(localIso: string): string {
  const parsed = parseLocalIso(localIso);
  if (!parsed) return "—";
  return `${parsed.d} ${MONTHS_SHORT[parsed.m - 1] ?? ""} ${parsed.y}`;
}

export function formatDateWithWeekday(localIso: string): string {
  const parsed = parseLocalIso(localIso);
  if (!parsed) return "—";
  const weekday = WEEKDAYS[new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d)).getUTCDay()] ?? "";
  const date = `${parsed.d} ${MONTHS_SHORT[parsed.m - 1] ?? ""} ${parsed.y}`;
  return weekday ? `${weekday}, ${date}` : date;
}

export function formatDateLong(localIso: string): string {
  const parsed = parseLocalIso(localIso);
  if (!parsed) return "—";
  return `${parsed.d} ${MONTHS_LONG[parsed.m - 1] ?? ""} ${parsed.y}`;
}

export function dayOffset(fromLocalIso: string, toLocalIso: string): number {
  const from = parseLocalIso(fromLocalIso);
  const to = parseLocalIso(toLocalIso);
  if (!from || !to) return 0;
  const a = Date.UTC(from.y, from.m - 1, from.d);
  const b = Date.UTC(to.y, to.m - 1, to.d);
  return Math.round((b - a) / 86_400_000);
}

export function isoDate(date: Date): string {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(iso: string, days: number): string {
  if (!isStrictIsoDate(iso) || !Number.isFinite(days)) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + Math.trunc(days)));
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function todayISO(): string {
  return isoDate(new Date());
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}
