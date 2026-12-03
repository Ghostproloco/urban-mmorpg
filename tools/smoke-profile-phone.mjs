import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

const origin = "http://127.0.0.1:2567";
const server = spawn(process.execPath, ["--import", "tsx", "server/src/index.ts"], {
  env: { ...process.env, PORT: "2567" }, stdio: "inherit"
});
let browser;
try {
  let ready = false;
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(origin + "/api/health")).ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert(ready, "Game server did not start");
  await mkdir("out/profile-phone", { recursive: true });
  browser = await chromium.launch({ headless: true, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const [name, viewport, touch] of [
    ["mobile", { width: 844, height: 390 }, true],
    ["desktop", { width: 1280, height: 720 }, false]
  ]) {
    const context = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(() => { localStorage.setItem("urban.help.v1", "1"); });
    await page.goto(origin);
    await page.click("#a-guest");
    await page.waitForSelector(".menu-btn", { timeout: 60000 });
    // The automatic news panel appears shortly after the welcome packet.
    await page.waitForSelector(".menu.open[data-tab='news']", { timeout: 30000 });
    await page.click(".menu-close");
    await page.click(".menu-btn");
    await page.waitForSelector(".menu.open[data-tab='home']");
    assert.equal(await page.locator(".phone-app").count(), 18);
    assert.equal(await page.locator(".phone-apps").evaluate(e => getComputedStyle(e).gridTemplateColumns.split(" ").length), 6);
    await page.waitForFunction(() => Array.from(document.querySelectorAll(".phone-app img")).every(i => i.complete && i.naturalWidth > 0));
    const broken = await page.locator(".phone-app img").evaluateAll(images => images.filter(i => !i.complete || i.naturalWidth === 0).length);
    assert.equal(broken, 0, "Phone icons must load");
    await page.screenshot({ path: `out/profile-phone/${name}-phone.png` });
    await page.click("[data-app='profile']");
    await page.waitForSelector(".player-panel.open .citizen-layout");
    await page.waitForFunction(() => {
      const cv = document.querySelector(".citizen-figure canvas");
      return cv && cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data.some((v, i) => i % 4 === 3 && v > 0);
    });
    assert.match(await page.locator(".citizen-rows").innerText(), /Tiempo/);
    await page.screenshot({ path: `out/profile-phone/${name}-profile-info.png` });
    await page.click(".citizen-pager .page-next");
    assert.match(await page.locator(".citizen-rows").innerText(), /Bajas/);
    await page.screenshot({ path: `out/profile-phone/${name}-profile-stats.png` });
    await page.click(".footer-achievements");
    assert((await page.locator(".citizen-achievement").count()) > 0);
    await page.click(".footer-hide");
    assert(await page.locator("body").evaluate(e => e.classList.contains("profile-hide-buttons")));
    await page.click(".profile-footer .footer-back");
    assert(!(await page.locator("body").evaluate(e => e.classList.contains("profile-hide-buttons"))));
    await page.click(".menu-btn");
    await page.click("[data-app='profile']");
    await page.waitForSelector(".player-panel.open");
    await page.click("button.citizen-item");
    await page.waitForSelector(".menu.open[data-tab='bag']");
    await page.click(".phone-back");
    await page.waitForSelector(".menu.open[data-tab='home']");
    assert.deepEqual(errors, [], "Uncaught browser errors");
    await context.close();
  }
} finally {
  if (browser) await browser.close();
  server.kill();
}
