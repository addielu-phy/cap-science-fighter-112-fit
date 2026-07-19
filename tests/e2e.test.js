"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("playwright-core");
const { createServer } = require("../scripts/serve.js");
const year = 112;
const answers = {"1": 3, "3": 3, "4": 2, "6": 0, "8": 2, "9": 2, "11": 3, "12": 0, "13": 0, "14": 1, "16": 0, "17": 1, "20": 1, "22": 1, "24": 3, "25": 3, "26": 0, "27": 0, "30": 2, "31": 2, "32": 2, "33": 2, "35": 2, "38": 3, "40": 0, "41": 0, "43": 0, "44": 3, "47": 1, "48": 1};
const contextMap = {"43": "assets/questions/context-G43_44.webp", "44": "assets/questions/context-G43_44.webp", "47": "assets/questions/context-G47_48.webp", "48": "assets/questions/context-G47_48.webp"};
const total = 30;
const biologyCount = 16;
const physicsCount = 14;
const edgeCandidates = process.platform === "win32" ? [process.env.EDGE_PATH, "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", "C:\\Program Files\\Microsoft Edge\\Application\\msedge.exe", "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"].filter(Boolean) : [process.env.CHROME_PATH, "/usr/bin/chromium", "/usr/bin/google-chrome"].filter(Boolean);
const executablePath = edgeCandidates.find((candidate) => fs.existsSync(candidate));
let server, baseURL, browser;
test.before(async () => { if (!executablePath) return; server = createServer(); await new Promise((r) => server.listen(0, "127.0.0.1", r)); baseURL = `http://127.0.0.1:${server.address().port}`; browser = await chromium.launch({ executablePath, headless: true }); });
test.after(async () => { await browser?.close(); if (server) await new Promise((r) => server.close(r)); });
async function pageFor(viewport = { width: 1280, height: 900 }) {
  const context = await browser.newContext({ viewport }); const page = await context.newPage(); const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); }); page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => { Math.random = () => 0.999999; }); await page.goto(baseURL, { waitUntil: "networkidle" }); return { context, page, errors };
}
async function start(page, subject, full = false) { await page.getByRole("button", { name: /PRESS START/ }).click(); await page.getByRole("radio", { name: subject }).click(); if (full) await page.getByRole("radio", { name: /全題挑戰/ }).click(); await page.getByRole("button", { name: /開始對戰/ }).click(); }
async function answerCurrent(page, correct = true) { const n = Number((await page.locator("#questionNumber").textContent()).match(/第(\d+)題/)[1]); await page.locator(".answer-button").nth(correct ? answers[n] : (answers[n] + 1) % 4).click(); return n; }
test("鍵盤radio與完整題圖燈箱可操作", { timeout: 30000 }, async (t) => {
  if (!browser) return t.skip(); const { context, page, errors } = await pageFor(); await page.getByRole("button", { name: /PRESS START/ }).click();
  await page.locator("#subjectMixed").focus(); await page.keyboard.press("ArrowRight"); assert.equal(await page.locator("#subjectBiology").getAttribute("aria-checked"), "true");
  await page.getByRole("button", { name: /開始對戰/ }).click(); await page.locator("#questionMedia img").first().waitFor();
  await page.locator("#questionMedia .image-button").first().click(); await page.locator("#lightbox[open]").waitFor(); await page.keyboard.press("Escape"); assert.equal(await page.locator("#lightbox").evaluate((n) => n.open), false);
  assert.deepEqual(errors, []); await context.close();
});
test("localStorage被封鎖仍可答題", { timeout: 30000 }, async (t) => {
  if (!browser) return t.skip(); const context = await browser.newContext({ viewport: { width: 1000, height: 800 } }); const page = await context.newPage();
  await page.addInitScript(() => { Storage.prototype.getItem = () => { throw new DOMException("blocked", "SecurityError"); }; Storage.prototype.setItem = () => { throw new DOMException("blocked", "SecurityError"); }; Math.random = () => 0.999999; });
  await page.goto(baseURL, { waitUntil: "networkidle" }); await start(page, /國二理化14題/); await answerCurrent(page, false); assert.equal(await page.locator("#feedbackPanel").isVisible(), true); await context.close();
});
test("三種模式與全題流程不提早結束", { timeout: 120000 }, async (t) => {
  if (!browser) return t.skip(); const { context, page, errors } = await pageFor(); await start(page, /混合30題/, true); assert.equal((await page.locator("#roundTotal").textContent()).trim(), `/${total}`);
  const seen = []; for (let i = 0; i < total; i++) { seen.push(await answerCurrent(page)); if (i < total - 1) await page.getByRole("button", { name: /下一回合/ }).click(); }
  await page.getByRole("button", { name: /查看戰果/ }).click(); assert.equal(new Set(seen).size, total); assert.equal((await page.locator("#correctStat").textContent()).trim(), `${total}/${total}`); assert.deepEqual(errors, []); await context.close();
});
test("共享題組在每個相依題都先顯示完整情境", { timeout: 90000 }, async (t) => {
  if (!browser) return t.skip(); const { context, page, errors } = await pageFor(); const numbers = Object.keys(contextMap).map(Number);
  await page.evaluate(([key, ids]) => localStorage.setItem(key, JSON.stringify(ids)), [`capScienceFighter${year}Fit_wrong_v1`, numbers.map((n) => `${year}-science-q${String(n).padStart(2, "0")}`)]);
  await page.reload({ waitUntil: "networkidle" }); await page.getByRole("button", { name: /PRESS START/ }).click(); await page.getByRole("radio", { name: /混合/ }).click(); await page.getByRole("button", { name: new RegExp(`重練歷史錯題 ${numbers.length}`) }).click();
  for (let i = 0; i < numbers.length; i++) { const n = Number((await page.locator("#questionNumber").textContent()).match(/第(\d+)題/)[1]); const srcs = await page.locator("#questionMedia img").evaluateAll((imgs) => imgs.map((img) => img.getAttribute("src"))); assert.deepEqual(srcs, [contextMap[n], `assets/questions/q${String(n).padStart(3, "0")}.webp`]); await answerCurrent(page); if (i < numbers.length - 1) await page.getByRole("button", { name: /下一回合/ }).click(); }
  assert.deepEqual(errors, []); await context.close();
});
test("360px手機整張等比例顯示且點圖才原尺寸放大", { timeout: 45000 }, async (t) => {
  if (!browser) return t.skip(); const { context, page, errors } = await pageFor({ width: 360, height: 800 }); await start(page, /國二理化14題/); await page.locator("#questionMedia img").first().waitFor();
  const m = await page.locator("#questionMedia .image-button").first().evaluate((b) => { const i=b.querySelector("img"), r=i.getBoundingClientRect(); return { page:document.documentElement.scrollWidth, view:innerWidth, iw:r.width, ih:r.height, nw:i.naturalWidth, nh:i.naturalHeight, sw:b.scrollWidth, cw:b.clientWidth }; });
  assert.ok(m.page <= m.view && m.sw <= m.cw + 1 && Math.abs(m.iw/m.ih - m.nw/m.nh) < 0.01, JSON.stringify(m)); await page.locator("#questionMedia .image-button").first().click(); await page.locator("#lightbox[open]").waitFor(); const z=await page.locator("#lightbox img").evaluate((i)=>[i.clientWidth,i.naturalWidth]); assert.deepEqual(z,[z[1],z[1]]); assert.deepEqual(errors, []); await context.close();
});
test("所有唯一題圖與情境圖都能解碼", { timeout: 60000 }, async (t) => {
  if (!browser) return t.skip(); const { context, page, errors } = await pageFor(); const decoded = await page.evaluate(async () => Promise.all([...new Set(window.SCIENCE_QUESTIONS.flatMap((q) => [...q.contextImages, ...q.images]))].map((src) => new Promise((resolve) => { const i=new Image(); i.onload=()=>resolve([src,i.naturalWidth,i.naturalHeight]); i.onerror=()=>resolve([src,0,0]); i.src=src; })))); assert.ok(decoded.every(([,w,h]) => w >= 1000 && h > 100), JSON.stringify(decoded.filter(([,w,h])=>w<1000||h<=100))); assert.deepEqual(errors, []); await context.close();
});
