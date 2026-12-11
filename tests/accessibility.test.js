import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { concentratedScenario, decisionSummary } from "../src/core.js";

// Static accessibility and mobile contract checks. They read the shipped
// shell, styles, and app templates. They do not render a page and do not
// replace a screen reader pass, which is stated in the README limits.
const read = (rel) => readFileSync(new URL("../" + rel, import.meta.url), "utf8");
const html = read("index.html");
const css = read("src/styles.css");
const app = read("src/app.js");

test("shell has language, viewport, skip link, and one main landmark", () => {
  assert.match(html, /<html lang="en">/);
  assert.match(html, /name="viewport" content="width=device-width,initial-scale=1"/);
  assert.match(html, /class="skip-link" href="#main"/);
  assert.equal((html.match(/<main\b/g) || []).length, 1);
  assert.match(html, /<main id="main" tabindex="-1">/);
  assert.doesNotMatch(html, /tabindex="[1-9]/, "no positive tabindex");
});

test("every form control is labelled and every button is type button", () => {
  const controls = [...html.matchAll(/<(input|select)\b[^>]*id="([^"]+)"/g)];
  assert.ok(controls.length >= 10);
  for (const [, , id] of controls) {
    const labelled = new RegExp(`<label>[^<]*<(?:input|select)[^>]*id="${id}"`).test(html)
      || new RegExp(`<label[^>]*>[\\s\\S]{0,200}?id="${id}"`).test(html)
      || html.includes(`for="${id}"`);
    assert.ok(labelled, "unlabelled control: " + id);
  }
  const buttons = [...html.matchAll(/<button\b[^>]*>/g)].map((m) => m[0]);
  assert.ok(buttons.length >= 8);
  for (const b of buttons) assert.match(b, /type="button"/, b);
});

test("live regions announce status, verdict, export lock, and input adjustment", () => {
  for (const id of ["status", "verdict", "exportStatus", "inputNote"]) {
    assert.match(html, new RegExp(`id="${id}"[^>]*aria-live="polite"`), id);
  }
  assert.match(app, /aria-invalid/, "clamped inputs are marked invalid");
  assert.match(app, /Input adjusted to the supported range/, "clamping is announced, not silent");
});

test("tables carry captions, column scope, row scope, and focusable scroll regions", () => {
  assert.equal((html.match(/<caption/g) || []).length, 2);
  assert.equal((html.match(/<th scope="col">/g) || []).length, 14);
  assert.equal((html.match(/class="tablewrap" tabindex="0" role="region"/g) || []).length, 2);
  assert.ok((app.match(/scope="row"/g) || []).length >= 3, "generated rows use row headers");
  assert.match(app, /<caption class="sr-only">Hypothetical concentrated range/, "CL table has a caption");
});

test("keyboard paths exist for lookup and search clear", () => {
  assert.match(app, /\$\("lookup"\)\.addEventListener\("keydown"/);
  assert.match(app, /e\.key==="Enter"/);
  assert.match(app, /e\.key==="Escape"/);
  assert.match(css, /:focus-visible\{outline:3px/);
  assert.match(css, /\.skip-link:focus/);
});

function luminance(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test("text colour pairs meet WCAG AA contrast 4.5 to 1", () => {
  const vars = Object.fromEntries([...css.matchAll(/--(\w+):(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
  const pairs = [
    [vars.text, "#071525"], [vars.muted, "#071525"], [vars.muted, vars.bg],
    [vars.blue, vars.bg], [vars.green, "#071525"], [vars.red, "#071525"],
    [vars.amber, "#071525"], ["#03111f", vars.blue]
  ];
  for (const [fg, bg] of pairs) {
    assert.ok(contrast(fg, bg) >= 4.5, `${fg} on ${bg} is ${contrast(fg, bg).toFixed(2)}`);
  }
});

test("mobile contract: touch targets, small viewport rules, reduced motion, forced colours", () => {
  assert.match(css, /button,input,select,summary\{min-height:44px\}/);
  assert.match(css, /@media\(max-width:480px\)/);
  assert.match(css, /@media\(max-width:820px\)/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /forced-colors:active/);
  assert.match(html, /inputmode="decimal"/, "numeric inputs get a decimal keypad");
});

test("narrow concentrated range warns instead of celebrating efficiency", () => {
  const narrow = concentratedScenario({ position: 1000, feeApr: 0.5, days: 30, rangeDownPct: 2, rangeUpPct: 2, stressMovePct: -25 });
  assert.ok(narrow.capitalEfficiency > 20);
  assert.ok(narrow.warnings.some((w) => /above 20x/.test(w)));
  assert.ok(narrow.warnings.some((w) => /10% or less/.test(w)));
  assert.ok(narrow.warnings.some((w) => /exits this range/.test(w)));
  const wide = concentratedScenario({ position: 1000, feeApr: 0.5, days: 30, rangeDownPct: 25, rangeUpPct: 25, stressMovePct: -10 });
  assert.deepEqual(wide.warnings, []);
  const text = decisionSummary({
    poolName: "X / SOL", position: 1000, capital: 2000, feeApr: 0.5, stressMovePct: -25,
    verdict: { label: "Wait and verify", reason: "test" }, fetchedAt: "2026-12-11T00:00:00.000Z",
    concentrated: narrow
  });
  assert.match(text, /Warnings: Capital efficiency above 20x/);
});
