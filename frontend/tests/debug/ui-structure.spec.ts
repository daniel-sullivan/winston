import { test, expect } from "../fixtures/mock-api";

test.describe("Debug UI Structure", () => {
  test("inspect page structure and network calls", async ({ page, mockApi }) => {
    // Log all network requests to see what's actually being called
    page.on('request', request => {
      console.log('Request:', request.method(), request.url());
      console.log('Headers:', request.headers());
    });

    page.on('response', response => {
      console.log('Response:', response.status(), response.url());
    });

    await page.goto("/settings/streams");
    await page.waitForLoadState('networkidle');

    // Take a screenshot for debugging
    await page.screenshot({ path: 'debug-page-structure.png', fullPage: true });

    // Log the page title and URL
    console.log("Page URL:", page.url());
    console.log("Page title:", await page.title());

    // Find all buttons and their text content
    const buttons = await page.locator('button').all();
    console.log("Found buttons:");
    for (let i = 0; i < buttons.length; i++) {
      const text = await buttons[i].textContent();
      const role = await buttons[i].getAttribute('role');
      console.log(`Button ${i}: "${text}" (role: ${role})`);
    }

    // Find all headings
    const headings = await page.locator('h1, h2, h3, h4, h5, h6').all();
    console.log("Found headings:");
    for (let i = 0; i < headings.length; i++) {
      const text = await headings[i].textContent();
      const tagName = await headings[i].evaluate(el => el.tagName);
      console.log(`${tagName}: "${text}"`);
    }

    // Find elements containing "stream" text (case insensitive)
    const streamElements = await page.locator('text=/stream/i').all();
    console.log("Elements containing 'stream':");
    for (let i = 0; i < streamElements.length; i++) {
      const text = await streamElements[i].textContent();
      const tagName = await streamElements[i].evaluate(el => el.tagName);
      console.log(`${tagName}: "${text}"`);
    }

    // Check if we have any loading states or errors
    const loadingElements = await page.locator('[data-testid*="loading"], .loading, [aria-label*="loading"]').all();
    console.log("Loading elements:", loadingElements.length);

    // Check for error messages
    const errorElements = await page.locator('[role="alert"], .error, [data-testid*="error"]').all();
    console.log("Error elements:", errorElements.length);
  });
});
