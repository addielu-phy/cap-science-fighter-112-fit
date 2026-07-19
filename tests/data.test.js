"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.join(__dirname, "..");
const year = 112;
const biologyNumbers = [1, 4, 8, 14, 16, 20, 22, 24, 25, 31, 35, 38, 43, 44, 47, 48];
const physicsNumbers = [3, 6, 9, 11, 12, 13, 17, 26, 27, 30, 32, 33, 40, 41];
const answerLetters = {"1": "D", "3": "D", "4": "C", "6": "A", "8": "C", "9": "C", "11": "D", "12": "A", "13": "A", "14": "B", "16": "A", "17": "B", "20": "B", "22": "B", "24": "D", "25": "D", "26": "A", "27": "A", "30": "C", "31": "C", "32": "C", "33": "C", "35": "C", "38": "D", "40": "A", "41": "A", "43": "A", "44": "D", "47": "B", "48": "B"};
const contextMap = {"43": ["assets/questions/context-G43_44.webp"], "44": ["assets/questions/context-G43_44.webp"], "47": ["assets/questions/context-G47_48.webp"], "48": ["assets/questions/context-G47_48.webp"]};
const letters = ["A", "B", "C", "D"];
function loadQuestions() {
  const sandbox = { window: {} };
  for (const file of ["accessibility.js", "questions.js"]) {
    const filename = path.join(root, file);
    vm.runInNewContext(fs.readFileSync(filename, "utf8"), sandbox, { filename });
  }
  const a11y = new Map(sandbox.window.SCIENCE_ACCESSIBILITY.map((item) => [item.number, item]));
  return Array.from(sandbox.window.SCIENCE_QUESTIONS, (q) => ({ ...q, ...a11y.get(q.number) }));
}
test("題庫題號、冊次與官方答案精確一致", () => {
  const questions = loadQuestions();
  assert.equal(questions.length, 30);
  assert.equal(new Set(questions.map((q) => q.id)).size, 30);
  assert.deepEqual(questions.filter((q) => q.subject === "biology").map((q) => q.number), biologyNumbers);
  assert.deepEqual(questions.filter((q) => q.subject === "physics").map((q) => q.number), physicsNumbers);
  for (const q of questions) {
    assert.equal(q.id, `${year}-science-q${String(q.number).padStart(2, "0")}`);
    assert.equal(letters[q.answer], answerLetters[q.number], `Q${q.number}正答`);
    assert.ok(["基礎", "中等", "困難"].includes(q.difficulty));
    assert.ok(q.unit.length >= 2 && q.explanation.length >= 25 && q.trap.length >= 12);
    assert.ok(q.stem.length >= 8 && q.choices.length === 4 && q.choices.every((choice) => choice.length >= 1));
    assert.ok(q.visualDescription.length >= 8);
    assert.equal(typeof q.contextText, "string");
    assert.deepEqual(Array.from(q.contextImages), contextMap[q.number] || []);
    for (const src of [...q.contextImages, ...q.images]) assert.ok(fs.existsSync(path.join(root, src)), src);
  }
});
test("網站年度、題數、命名空間與來源聲明獨立", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
  const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  assert.equal(pkg.name, `cap-science-fighter-${year}-fit`);
  assert.match(html, new RegExp(`${year}年.*30題|${year}.*30題`, "s"));
  assert.ok(html.includes("生物採第一、二冊16題"));
  assert.ok(html.includes("理化採第三、四冊14題"));
  assert.match(html, /完整題圖版/);
  assert.match(html, /noindex,nofollow,noarchive/);
  assert.match(app, new RegExp(`capScienceFighter${year}Fit_wrong_v1`));
  assert.match(app, new RegExp(`capScienceFighter${year}Fit_best_v1`));
  assert.match(readme, /預設完整顯示/);
});
