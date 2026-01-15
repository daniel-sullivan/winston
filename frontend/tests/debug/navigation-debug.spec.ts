import { test, expect } from "@playwright/test";

test.describe("Navigation Debug", () => {
  test("inspect navigation elements", async ({ page }) => {
    await page.goto("/settings/streams");
    await page.waitForLoadState('networkidle');

    // Check for tab-based navigation (Material-UI Tabs)
    console.log("=== TABS ===");
    const tabs = await page.locator('[role="tab"], .MuiTab-root').all();
    for (let i = 0; i < tabs.length; i++) {
      const text = await tabs[i].textContent();
      const href = await tabs[i].getAttribute('href');
      const selected = await tabs[i].getAttribute('aria-selected');
      console.log(`Tab ${i}: text="${text}" href="${href}" selected="${selected}"`);
    }

    // Check for drawer or sidebar navigation
    console.log("=== DRAWER/SIDEBAR ===");
    const drawers = await page.locator('[role="navigation"], .MuiDrawer-root, .drawer, .sidebar, nav').all();
    for (let i = 0; i < drawers.length; i++) {
      const text = await drawers[i].textContent();
      const isVisible = await drawers[i].isVisible();
      console.log(`Navigation ${i}: visible=${isVisible} text="${text?.slice(0, 100)}..."`);
    }

    // Try clicking the hamburger menu if it exists
    const hamburger = page.getByLabel("open navigation menu");
    if (await hamburger.isVisible()) {
      console.log("=== CLICKING HAMBURGER MENU ===");
      await hamburger.click();
      await page.waitForTimeout(2000); // Wait longer for animation

      // Check for Material-UI drawer content
      console.log("=== AFTER MENU CLICK - DRAWER CONTENT ===");
      const drawerContent = await page.locator('.MuiDrawer-root, [role="dialog"], [role="menu"]').all();
      for (let i = 0; i < drawerContent.length; i++) {
        const text = await drawerContent[i].textContent();
        const isVisible = await drawerContent[i].isVisible();
        console.log(`Drawer ${i}: visible=${isVisible} text="${text?.slice(0, 100)}..."`);
      }

      // Look for list items that might be navigation
      console.log("=== NAVIGATION LIST ITEMS ===");
      const listItems = await page.locator('.MuiListItem-root, [role="menuitem"], li').all();
      for (let i = 0; i < listItems.length; i++) {
        const text = await listItems[i].textContent();
        const isVisible = await listItems[i].isVisible();
        if (isVisible && text?.trim()) {
          console.log(`Nav Item ${i}: "${text.trim()}"`);
        }
      }

      // Look for any clickable text that might be navigation
      console.log("=== CLICKABLE TEXT ===");
      const clickables = await page.locator('button, a, [role="button"]').all();
      for (let i = 0; i < clickables.length; i++) {
        const text = await clickables[i].textContent();
        const isVisible = await clickables[i].isVisible();
        if (isVisible && text?.trim() && text.trim().length > 0) {
          console.log(`Clickable ${i}: "${text.trim()}"`);
        }
      }
    }

    // Navigate directly to summary to see if it exists
    console.log("=== DIRECT NAVIGATION TEST ===");
    await page.goto("/summary");
    await page.waitForTimeout(1000);
    const summaryExists = await page.locator("body").textContent();
    console.log(`Summary page content: "${summaryExists?.slice(0, 100)}..."`);
  });
});
