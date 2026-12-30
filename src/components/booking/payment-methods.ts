import type { PaymentMethod } from "@/lib/types";

export const PAYMENT_METHODS: { value: PaymentMethod; label: string; hint: string }[] = [
  { value: "card", label: "Card", hint: "Visa, Mastercard or American Express" },
  { value: "bkash", label: "bKash", hint: "Mobile wallet" },
  { value: "nagad", label: "Nagad", hint: "Mobile wallet" },
  { value: "rocket", label: "Rocket", hint: "Mobile wallet" },
  { value: "bank", label: "Bank transfer", hint: "Deposit or bank transfer" },
  { value: "emi", label: "EMI", hint: "Instalments on eligible cards" },
];

export function paymentMethodLabel(value: string | null | undefined): string {
  if (!value) return "—";
  return PAYMENT_METHODS.find((method) => method.value === value)?.label ?? value;
}
