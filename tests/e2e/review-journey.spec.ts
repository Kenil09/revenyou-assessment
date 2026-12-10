import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const northCompleteSourceText = [
  "Supplier: Northstar Office Supplies",
  "Invoice: NS-501",
  "Total payable: AED 125.40",
  "Due: 2027-01-15",
].join("\n");

async function signInAs(page: Page, demoIdentityKey: string) {
  await page.goto("/login");
  await page.getByTestId(`demo-login-${demoIdentityKey}`).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("current-identity")).toBeVisible();
}

test("member submits, reviewer corrects and approves, outcome survives reload and appears in CSV", async ({
  page,
}) => {
  // 1. Member submits pasted text; extraction runs before the redirect.
  await signInAs(page, "north-member");
  await page.getByLabel("Invoice text").fill(northCompleteSourceText);
  await page.getByTestId("submit-invoice").click();
  await expect(page).toHaveURL(/\/items\/[0-9a-f-]{36}$/);
  const itemUrl = page.url();
  const invoiceItemId = itemUrl.split("/").at(-1) ?? "";
  await expect(page.getByTestId("item-status")).toHaveAttribute("data-status", "needs_review");
  await expect(page.getByTestId("reviewer-panel")).toHaveCount(0);

  // 2. Reviewer opens the item: source beside the proposal and its evidence.
  await signInAs(page, "north-reviewer");
  await page.goto(itemUrl);
  await expect(page.getByTestId("source-text")).toContainText("Invoice: NS-501");
  await expect(
    page.getByTestId("proposal-total_payable_minor_units").getByTestId("proposed-value"),
  ).toContainText("12540 minor units");

  // The due date uses the shadcn date picker, pre-filled from the proposal.
  const dueDatePicker = page.getByTestId("review-field-dueDate");
  await expect(dueDatePicker).toHaveAttribute("data-value", "2027-01-15");
  await expect(dueDatePicker).toContainText("15 Jan 2027");

  // 3. Correct a field and save it.
  await page.getByTestId("review-field-supplierName").fill("Northstar Office Supplies LLC");
  await dueDatePicker.click();
  await page.getByRole("button", { name: /January 20(th)?, 2027/ }).click();
  await expect(dueDatePicker).toHaveAttribute("data-value", "2027-01-20");
  await expect(dueDatePicker).toContainText("20 Jan 2027");
  await page.getByTestId("save-corrections").click();
  const savedToast = page.locator("[data-sonner-toast]", { hasText: "Corrections saved." });
  await expect(savedToast).toBeVisible();
  await expect(savedToast).toBeHidden({ timeout: 10_000 }); // toasts dismiss themselves

  // 4. Approve.
  await expect(page.getByTestId("approve-item")).toBeEnabled();
  await page.getByTestId("approve-item").click();
  await expect(page.getByTestId("item-status")).toHaveAttribute("data-status", "approved");

  // 5. After a full reload: source, proposal, approved record and audit stay distinct.
  await page.reload();
  await expect(page.getByTestId("item-status")).toHaveAttribute("data-status", "approved");
  await expect(page.getByTestId("source-text")).toContainText(
    "Supplier: Northstar Office Supplies",
  );
  await expect(page.getByTestId("proposal-supplier_name").getByTestId("proposed-value")).toHaveText(
    "Northstar Office Supplies",
  );
  await expect(page.getByTestId("approved-supplier_name")).toContainText(
    "Northstar Office Supplies LLC",
  );
  await expect(page.getByTestId("reviewer-corrections")).toContainText("Supplier");
  await expect(page.getByTestId("approved-due_date")).toContainText("2027-01-20");
  await expect(page.locator('[data-event-type="corrections_saved"]')).toHaveCount(1);
  await expect(page.locator('[data-event-type="item_approved"]')).toHaveCount(1);
  await expect(page.getByTestId("reviewer-panel")).toHaveCount(0);

  // 6. The approved record is in the reviewer's CSV export.
  const exportResponse = await page.request.get("/api/exports/approved-records");
  expect(exportResponse.status()).toBe(200);
  const csvDocument = await exportResponse.text();
  const exportedRow = csvDocument
    .split("\r\n")
    .find((csvLine) => csvLine.startsWith(invoiceItemId));
  expect(exportedRow).toContain("Northstar Office Supplies LLC,NS-501,AED,12540,125.40,2027-01-20");
});

test("queue filters by status and a member cannot export", async ({ page }) => {
  await signInAs(page, "north-member");
  await expect(page.getByTestId("export-csv")).toHaveCount(0);
  const exportResponse = await page.request.get("/api/exports/approved-records");
  expect(exportResponse.status()).toBe(403);

  await signInAs(page, "north-reviewer");
  await page.getByTestId("status-filter-approved").click();
  await expect(page).toHaveURL(/status=approved/);
  const statusBadges = page.getByTestId("queue-list").getByTestId("item-status");
  for (const statusBadge of await statusBadges.all()) {
    await expect(statusBadge).toHaveAttribute("data-status", "approved");
  }
});

test("signs in with email and password, and shows a clear error for a wrong password", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByTestId("sign-in-email").fill("north.reviewer@demo.test");
  await page.getByTestId("sign-in-password").fill("wrong-password");
  await page.getByTestId("sign-in-submit").click();
  await expect(page.getByText("The email or password is incorrect.")).toBeVisible();

  await page.getByTestId("sign-in-password").fill("demo-password");
  await page.getByTestId("sign-in-submit").click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("current-identity")).toContainText("Rami North");
});

test("an ambiguous due date is not prefilled: the reviewer's date picker starts empty", async ({
  page,
}) => {
  await signInAs(page, "north-member");
  await page
    .getByLabel("Invoice text")
    .fill(
      [
        "Supplier: Delta Fasteners LLC",
        "Invoice: DF-88/B",
        "Total payable: AED 945.00",
        "Due: 03/04/2027",
      ].join("\n"),
    );
  await page.getByTestId("submit-invoice").click();
  await expect(page).toHaveURL(/\/items\/[0-9a-f-]{36}$/);
  const itemUrl = page.url();

  await signInAs(page, "north-reviewer");
  await page.goto(itemUrl);
  await expect(page.getByTestId("proposal-due_date")).toContainText("left blank");
  const dueDatePicker = page.getByTestId("review-field-dueDate");
  await expect(dueDatePicker).toHaveAttribute("data-value", "");
  await expect(dueDatePicker).toContainText("No due date");
  // The other required fields are still filled, so the reviewer only adds the date.
  await expect(page.getByTestId("review-field-invoiceReference")).toHaveValue("DF-88/B");
});
