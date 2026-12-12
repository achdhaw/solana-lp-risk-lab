// Docs stale claim guard. Pins the honest status labels so a later edit
// cannot silently revive claims that a previous audit already flagged:
// screenshots described as the current or final build after the UI moved,
// unpublished or pending wording after submission, a demo video link that
// differs between README, checklist, and form, or a long dash in the docs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (rel) => readFileSync(new URL("../" + rel, import.meta.url), "utf8");
const docs = {
  "README.md": read("README.md"),
  "docs/submission-checklist.md": read("docs/submission-checklist.md"),
  "docs/superteam-form.md": read("docs/superteam-form.md"),
};
const VIDEO = "https://youtu.be/U9oTchz-rWI";

test("docs carry no stale build or pending status claims", () => {
  const stale = /current local build|final local build|current build|final build|not yet published|upload pending|remain open|local only/i;
  for (const [name, text] of Object.entries(docs)) {
    assert.doesNotMatch(text, stale, name);
  }
});

test("screenshot age is labelled honestly in every doc that shows them", () => {
  for (const [name, text] of Object.entries(docs)) {
    assert.match(text, /screenshots predate that batch/, name);
    assert.match(text, /not a live interaction recording|not live interaction/, name);
  }
});

test("demo video link is identical across README, checklist, and form", () => {
  for (const [name, text] of Object.entries(docs)) {
    const links = text.match(/https:\/\/youtu\.be\/[A-Za-z0-9_-]+/g) || [];
    assert.ok(links.length > 0, name + " has a video link");
    assert.deepEqual([...new Set(links)], [VIDEO], name);
  }
});

test("docs contain no long dash", () => {
  for (const [name, text] of Object.entries(docs)) {
    assert.ok(!text.includes("\u2014"), name);
  }
});

test("test count and estimator validation wording stay in sync across docs", () => {
  const counts = Object.entries(docs).map(([name, text]) => {
    const match = text.match(/(\d+) (?:unit )?tests/);
    assert.ok(match, name + " states a test count");
    return match[1];
  });
  assert.deepEqual([...new Set(counts)], [counts[0]], "one test count across README, checklist, and form");
  for (const [name, text] of Object.entries(docs)) {
    assert.match(text, /estimator comparison/i, name);
    assert.match(text, /prior day/i, name);
  }
});
