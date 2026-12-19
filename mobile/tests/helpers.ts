import { Page } from "@playwright/test";
// Public fictional test data only. No real card or personal information.
export async function fillCard(
  page: Page,
  values: Partial<Record<"holder" | "number" | "expiry" | "code", string>> = {},
) {
  const fields = {
    holder: "Alex Example",
    number: "4242424242424242",
    expiry: "12/40",
    code: "123",
    ...values,
  };
  for (const [key, value] of Object.entries(fields))
    await page.getByTestId(`card-${key}`).fill(value);
}
export async function detailSettings(
  page: Page,
  language: "ar" | "de" | "en",
  dark = false,
) {
  await page.getByRole("button", { name: /^(Menü|القائمة|Menu)$/ }).click();
  await page
    .getByRole("button", {
      name: { ar: "العربية", de: "Deutsch", en: "English" }[language],
      exact: true,
    })
    .click();
  if (dark)
    await page
      .getByRole("button", {
        name:
          language === "ar" ? "داكن" : language === "de" ? "Dunkel" : "Dark",
        exact: true,
      })
      .click();
  await page
    .getByRole("button", {
      name:
        language === "ar" ? "إغلاق" : language === "de" ? "Schließen" : "Close",
      exact: true,
    })
    .click();
}
