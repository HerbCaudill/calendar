import { expect, type Page } from "@playwright/test"

/** Create an all-day event through the fixture calendar's editor. */
export async function createAllDayEvent(
  /** Calendar page. */
  page: Page,
  /** Name and inclusive date range. */
  { title, from, through }: { title: string; from: string; through: string },
) {
  await page.keyboard.press("c")
  const editor = page.getByRole("dialog", { name: "New event" })
  await editor.getByRole("textbox", { name: "Title" }).fill(title)
  await editor.getByRole("checkbox", { name: "All day" }).check()
  await editor.getByLabel("From").fill(from)
  await editor.getByLabel("To", { exact: true }).fill(through)
  await editor.getByRole("button", { name: "Save" }).click()
  await expect(editor).toBeHidden()
}
