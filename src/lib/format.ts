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

function parts(localIso: string) {
  const [datePart = "", timePart = "00:00:00"] = localIso.split("T");
  const [y, m, d] = datePart.split("-").map((n) => parseInt(n, 10));
  const [hh = "0", mm = "0"] = timePart.split(":");
  return { y, m, d, hh, mm };
}

export function formatBDT(amount: number): string {
  return `৳ ${new Intl.NumberFormat("en-IN").format(Math.round(amount))}`;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

export function timeOf(localIso: string): string {
  const { hh, mm } = parts(localIso);
  return `${hh.padStart(2, "0")}:${mm.padStart(2, "0")}`;
}

export function dateParts(localIso: string): { y: number; m: number; d: number } {
  const { y, m, d } = parts(localIso);
  return { y, m, d };
}

export function weekdayOf(localIso: string): string {
  const { y, m, d } = parts(localIso);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

export function formatDateShort(localIso: string): string {
  const { y, m, d } = parts(localIso);
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}`;
}

export function formatDateWithWeekday(localIso: string): string {
  return `${weekdayOf(localIso)}, ${formatDateShort(localIso)}`;
}

export function formatDateLong(localIso: string): string {
  const { y, m, d } = parts(localIso);
  return `${d} ${MONTHS_LONG[m - 1]} ${y}`;
}

export function dayOffset(fromLocalIso: string, toLocalIso: string): number {
  const a = new Date(`${fromLocalIso.slice(0, 10)}T00:00:00Z`).getTime();
  const b = new Date(`${toLocalIso.slice(0, 10)}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function isoDate(date: Date): string {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function todayISO(): string {
  return isoDate(new Date());
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}
