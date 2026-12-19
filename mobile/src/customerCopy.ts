// Old receipts remain immutable. Remove retired editorial labels at display time
// only; never transform a customer's own recipe name, amounts or identifiers.
export function customerCopy(text: string) {
  return text
    .replace(/ · Demo| — تجريبية/g, "")
    .replace(/\bDemo[- ]/g, "")
    .replace(/\bdemo /g, "")
    .replace(/تجريبي[ة]? /g, "");
}
