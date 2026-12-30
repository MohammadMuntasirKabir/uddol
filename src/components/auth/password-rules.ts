export type PasswordCheck = {
  key: string;
  label: string;
  test: (value: string) => boolean;
};

export const PASSWORD_MAX_LENGTH = 128;

export const PASSWORD_CHECKS: PasswordCheck[] = [
  { key: "len", label: "8+ characters", test: (value) => value.length >= 8 },
  { key: "upper", label: "Uppercase letter", test: (value) => /[A-Z]/.test(value) },
  { key: "lower", label: "Lowercase letter", test: (value) => /[a-z]/.test(value) },
  { key: "digit", label: "Number", test: (value) => /[0-9]/.test(value) },
  { key: "symbol", label: "Special character", test: (value) => /[^A-Za-z0-9]/.test(value) },
];

export function passwordIsStrong(value: string): boolean {
  return PASSWORD_CHECKS.every((check) => check.test(value));
}
