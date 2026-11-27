/** Монгол утасны дугаарыг 8 оронтой болгох: "+976 9911-2233" → "99112233" */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("976")) digits = digits.slice(3);
  return /^[5-9]\d{7}$/.test(digits) ? digits : null;
}

export function formatPhone(p: string | null | undefined): string {
  if (!p) return "";
  return p.length === 8 ? `${p.slice(0, 4)}-${p.slice(4)}` : p;
}

export function maskPhone(p: string): string {
  return p.length === 8 ? `${p.slice(0, 2)}**-**${p.slice(6)}` : p;
}
