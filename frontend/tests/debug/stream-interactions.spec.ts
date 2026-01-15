import { test, expect } from "@playwright/test";
import { Shell } from "../../playwright/pages/shell";

test.describe("Stream Interactions", () => {
  test("should interact with existing streams", async ({ page }) => {
    const shell = new Shell(page);

    await page.goto("/settings/streams");
    await page.waitForLoadState('networkidle');

    // Check if there are existing streams (we saw "Driveway" before)
    const streamElements = await page.locator("h3, h4, h5, h6").filter({ hasText: /driveway|stream/i }).all();
    console.log(`Found ${streamElements.length} potential stream elements`);

    for (let i = 0; i < streamElements.length; i++) {
      const text = await streamElements[i].textContent();
      console.log(`Stream element ${i}: "${text}"`);
    }

    // Look for Edit/Delete buttons
    const actionButtons = await page.locator('button').all();
    console.log("=== ACTION BUTTONS ===");
    for (let i = 0; i < actionButtons.length; i++) {
      const text = await actionButtons[i].textContent();
      const ariaLabel = await actionButtons[i].getAttribute('aria-label');
      const title = await actionButtons[i].getAttribute('title');
      if (text?.trim() || ariaLabel || title) {
        console.log(`Button ${i}: text="${text}" aria-label="${ariaLabel}" title="${title}"`);
      }
    }

    // Look for forms or input elements
    const inputs = await page.locator('input, textarea').all();
    console.log(`=== Found ${inputs.length} input elements ===`);
    for (let i = 0; i < inputs.length; i++) {
      const placeholder = await inputs[i].getAttribute('placeholder');
      const type = await inputs[i].getAttribute('type');
      const name = await inputs[i].getAttribute('name');
      console.log(`Input ${i}: placeholder="${placeholder}" type="${type}" name="${name}"`);
    }

    // Test the "Add Stream" functionality
    await expect(page.getByText("Add Stream")).toBeVisible();

    // Click Add Stream and see what happens
    await page.getByText("Add Stream").click();
    await page.waitForTimeout(1000);

    console.log("=== AFTER CLICKING ADD STREAM ===");
    const newInputs = await page.locator('input:visible').all();
    console.log(`Found ${newInputs.length} visible inputs after clicking Add Stream`);

    // Take screenshot for debugging
    await page.screenshot({ path: 'stream-interactions-debug.png', fullPage: true });
  });
});
