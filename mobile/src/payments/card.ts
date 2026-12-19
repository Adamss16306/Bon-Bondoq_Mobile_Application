// Card input is transient UI state. Only SafeCard may cross the checkout boundary.
export type CardBrand = "Visa" | "Mastercard" | "American Express";
export type SafeCard = { brand: CardBrand; last4: string };
export type CardFields = {
  holder: string;
  number: string;
  expiry: string;
  code: string;
};
export type CardField = keyof CardFields;
export type CardError =
  | "cardRequired"
  | "cardNumberLength"
  | "cardNumberInvalid"
  | "cardUnsupported"
  | "cardExpiryInvalid"
  | "cardExpired"
  | "cardCodeInvalid";
export const cardFieldOrder: CardField[] = [
  "holder",
  "number",
  "expiry",
  "code",
];
export const emptyCard = (): CardFields => ({
  holder: "",
  number: "",
  expiry: "",
  code: "",
});
export const asciiDigits = (value: string) =>
  value.replace(/[٠-٩۰-۹]/g, (c) =>
    String(c.charCodeAt(0) - (c >= "۰" ? 0x6f0 : 0x660)),
  );
export const digits = (value: string) => asciiDigits(value).replace(/\D/g, "");
export function cardBrand(number: string): CardBrand | null {
  if (/^4/.test(number)) return "Visa";
  if (/^3[47]/.test(number)) return "American Express";
  const prefix = Number(number.slice(0, 4));
  if (
    /^5[1-5]/.test(number) ||
    (number.length >= 4 && prefix >= 2221 && prefix <= 2720)
  )
    return "Mastercard";
  return null;
}
export function formatCardNumber(value: string) {
  const number = digits(value);
  if (cardBrand(number) === "American Express")
    return [number.slice(0, 4), number.slice(4, 10), number.slice(10)]
      .filter(Boolean)
      .join(" ");
  return number.match(/.{1,4}/g)?.join(" ") ?? "";
}
export function formatExpiry(value: string) {
  const number = digits(value);
  return number.length > 2
    ? `${number.slice(0, 2)}/${number.slice(2)}`
    : number;
}
export function luhn(number: string) {
  let sum = 0;
  for (
    let i = number.length - 1, alternate = false;
    i >= 0;
    i--, alternate = !alternate
  ) {
    let digit = Number(number[i]);
    if (alternate) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}
export function validateCard(
  fields: CardFields,
  now = new Date(),
): { errors: Partial<Record<CardField, CardError>>; card?: SafeCard } {
  const errors: Partial<Record<CardField, CardError>> = {};
  const number = digits(fields.number),
    brand = cardBrand(number);
  if (!fields.holder.trim()) errors.holder = "cardRequired";
  if (!number) errors.number = "cardRequired";
  else if (!/^[\d\s-]+$/.test(asciiDigits(fields.number)))
    errors.number = "cardNumberInvalid";
  else if (!brand) errors.number = "cardUnsupported";
  else if (
    !(
      brand === "Visa"
        ? [13, 16, 19]
        : brand === "American Express"
          ? [15]
          : [16]
    ).includes(number.length)
  )
    errors.number = "cardNumberLength";
  else if (!luhn(number)) errors.number = "cardNumberInvalid";
  const expiry = asciiDigits(fields.expiry).trim();
  if (!expiry) errors.expiry = "cardRequired";
  else if (
    !/^\d{2}\/\d{2}$/.test(expiry) ||
    Number(expiry.slice(0, 2)) < 1 ||
    Number(expiry.slice(0, 2)) > 12
  )
    errors.expiry = "cardExpiryInvalid";
  else {
    const month = Number(expiry.slice(0, 2)),
      year = 2000 + Number(expiry.slice(3));
    // Compare calendar months: a card remains valid on its month's last day.
    if (year * 12 + month < now.getFullYear() * 12 + now.getMonth() + 1)
      errors.expiry = "cardExpired";
  }
  const code = asciiDigits(fields.code);
  if (!code) errors.code = "cardRequired";
  else if (
    !new RegExp(`^\\d{${brand === "American Express" ? 4 : 3}}$`).test(code)
  )
    errors.code = "cardCodeInvalid";
  return Object.keys(errors).length
    ? { errors }
    : { errors, card: { brand: brand!, last4: number.slice(-4) } };
}
export function safeCardLabel(card?: SafeCard) {
  if (
    !card ||
    !["Visa", "Mastercard", "American Express"].includes(card.brand) ||
    !/^\d{4}$/.test(card.last4)
  )
    return "Card •••• 4242";
  return `${card.brand} •••• ${card.last4}`;
}
