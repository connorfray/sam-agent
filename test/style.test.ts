import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { checkEvidence, findTags } from "../src/evidence.ts";
import { checkStyle, emailBody } from "../src/style.ts";

const fixture = (name: string) => readFileSync(new URL(`../fixtures/${name}`, import.meta.url), "utf8");
const EM = "\u2014";
const EN = "\u2013";
const rules = (fs: { rule: string }[]) => fs.map((f) => f.rule);

describe("style check: fixtures", () => {
  test("the reference counter email is clean", () => {
    const r = checkStyle(fixture("counter-email.txt"), "email");
    assert.equal(r.summary, "Clean: 0 fails, 0 warnings.");
    assert.equal(r.pass, true);
    // Header lines and the blank line after them are skipped; the notes after "---" are not checked.
    assert.equal(r.checked_from_line, 5);
    assert.equal(r.checked_to_line, 15);
  });

  test("the planted bad draft has exactly 8 fails and 4 warnings", () => {
    const r = checkStyle(fixture("bad-draft.txt"), "email");
    assert.equal(r.pass, false);
    assert.deepEqual(rules(r.fails), [
      "warm-up",
      "em-dash",
      "bottom-line",
      "spaced-en-dash",
      "leverage",
      "double-hyphen-dash",
      "cut-list",
      "cut-list",
    ]);
    assert.deepEqual(rules(r.warnings), ["percent-without-dollars", "range", "reach-out", "close"]);
    assert.deepEqual(
      r.fails.filter((f) => f.rule === "cut-list").map((f) => f.text),
      ["circle back", "ensure"],
    );
  });

  test("the reference memo is clean and its evidence is counted", () => {
    const r = checkStyle(fixture("renewal-memo.md"), "memo");
    assert.equal(r.summary, "Clean: 0 fails, 0 warnings.");
    assert.ok(r.evidence);
    assert.equal(r.evidence.tags, 8);
    assert.equal(r.evidence.markers.gap, 1);
    assert.equal(r.evidence.markers.Candidate, 1);
    assert.equal(r.evidence.gaps.length, 1);
    assert.equal(r.evidence.gaps[0]?.line, 21);
  });
});

describe("style check: email parsing", () => {
  test("notes after a --- line are not checked", () => {
    const r = checkStyle(`Hi Sam,\n\nThe renewal is $12,000.\n\nThanks,\nDana\n---\nWe should leverage this ${EM} it is robust.`, "email");
    assert.equal(r.pass, true);
    assert.equal(r.warnings.length, 0);
  });

  test("a quoted thread is cut once the body has started", () => {
    const text = "Thanks, Dana\n\nOn Mon, Dec 7, 2026 Sam wrote:\n> please circle back";
    assert.equal(emailBody(text).lines.length, 2);
    assert.equal(checkStyle(text, "email").pass, true);
  });

  test("a draft that opens with its own From line is still checked", () => {
    const r = checkStyle("From: Dana\nSubject: x\n\nWe need to circle back.\n\nThanks,\nDana", "email");
    assert.deepEqual(rules(r.fails), ["cut-list"]);
  });

  test("allowed closes", () => {
    for (const close of ["Thanks,\nDana", "Thanks, Dana", "Let me know your thoughts.", "Can you send the order form by Friday?", "Let me know your thoughts.\nDana Whitlock"]) {
      const r = checkStyle(`The quote is $4,000.\n\n${close}`, "email");
      assert.equal(r.warnings.filter((w) => w.rule === "close").length, 0, close);
    }
    const bad = checkStyle("The quote is $4,000.\n\nBest regards,\nDana", "email");
    assert.deepEqual(rules(bad.warnings), ["close"]);
  });

  test("warm-up openers fail only on the first line after the greeting", () => {
    assert.deepEqual(rules(checkStyle("Hi Sam,\n\nThanks for the quote.\n\nThanks,\nDana", "email").fails), ["warm-up"]);
    assert.deepEqual(rules(checkStyle("Hi Sam,\n\nThe quote is $4,000.\nThanks for the quick turn.\n\nThanks,\nDana", "email").fails), []);
  });

  test("bold, signposting and source tags warn in an email", () => {
    const r = checkStyle("The quote is **$4,000** [Quote Q-1 p.1]. First, the term is short.\n\nThanks,\nDana", "email");
    assert.deepEqual(rules(r.warnings).sort(), ["bold", "signposting", "tag-in-email"]);
  });
});

describe("style check: rules in both modes", () => {
  test("dashes: em dash, spaced en dash and double hyphen fail; hyphens and number ranges do not", () => {
    const r = checkStyle(`a${EM}b\nc ${EN} d\ne -- f\na 3-year term\npages 1${EN}2`, "memo");
    assert.deepEqual(rules(r.fails), ["em-dash", "spaced-en-dash", "double-hyphen-dash"]);
  });

  test("cut list matches whole words only", () => {
    assert.equal(checkStyle("We ensured the totals match.", "memo").fails.length, 1);
    assert.equal(checkStyle("The reassurance clause stays.", "memo").fails.length, 0);
    assert.equal(checkStyle("Robustness testing is in scope.", "memo").fails.length, 0);
  });

  test("leverage is allowed in a memo heading only", () => {
    assert.equal(checkStyle("## Leverage\n\nThe vendor wants the logo.", "memo").fails.length, 0);
    assert.equal(checkStyle("We can leverage the logo.", "memo").fails.length, 1);
    assert.equal(checkStyle("## Leverage\n\nThanks,\nDana", "email").fails.length, 1);
  });

  test("a percent price move needs its dollars", () => {
    assert.deepEqual(rules(checkStyle("The renewal increases 5%.", "memo").warnings), ["percent-without-dollars"]);
    assert.deepEqual(rules(checkStyle("The renewal increases 5%, or $4,200 [Quote Q-1 p.1].", "memo").warnings), []);
    assert.deepEqual(rules(checkStyle("Uptime is 99.9% a month.", "memo").warnings), []);
  });

  test("ranges warn", () => {
    for (const s of ["$80,000-$85,000", "$80K - 85K", "3-5%", "between $10 and $20"]) {
      assert.ok(rules(checkStyle(`Budget is ${s}.`, "memo").warnings).includes("range"), s);
    }
  });

  test("relative dates warn in a memo, not in an email", () => {
    assert.deepEqual(rules(checkStyle("Legal replies next week.", "memo").warnings), ["relative-date"]);
    assert.deepEqual(rules(checkStyle("Legal replies next week.\n\nThanks,\nDana", "email").warnings), []);
  });

  test("three sentences of the same length warn", () => {
    const p = "The vendor sent the quote on the first day. The buyer read the quote on the second day. The lawyer read the terms on the third day.";
    assert.deepEqual(rules(checkStyle(p, "memo").warnings), ["same-length-sentences"]);
  });

  test("fenced code blocks are skipped in a memo, and line numbers still count them", () => {
    const r = checkStyle("Run this:\n\n```\nclaude mcp add x -- node $5,000 robust\n```\n\nWe can leverage it.", "memo");
    assert.deepEqual(
      r.fails.map((f) => [f.rule, f.line]),
      [["leverage", 7]],
    );
    assert.equal(r.warnings.length, 0);
  });

  test("bad mode throws", () => {
    assert.throws(() => checkStyle("x", "letter" as "email"), /mode must be/);
  });
});

describe("evidence markers", () => {
  test("tags, markers and links", () => {
    const tags = findTags("See [Quote Q-1 p.1], [email 2026-08-19, Candidate], [the site](https://x.example) and [ ] [x].");
    assert.deepEqual(
      tags.map((t) => [t.text, t.markers]),
      [
        ["Quote Q-1 p.1", []],
        ["email 2026-08-19, Candidate", ["Candidate"]],
      ],
    );
    assert.deepEqual(findTags("[OCR, verify]")[0]?.markers, ["OCR, verify"]);
  });

  test("a figure without a source tag is reported, headings and table rules are not", () => {
    const e = checkEvidence("# Cost $5,000\n|---|---|\nThe quote is $5,000.\nThe order is $6,000 [Order O-1 p.1].");
    assert.deepEqual(
      e.findings.map((f) => [f.rule, f.line, f.text]),
      [["figure-without-source", 3, "$5,000"]],
    );
  });

  test("marker spelling", () => {
    const e = checkEvidence("Owner unknown [Gap]. Price [candidate]. Scan [OCR verify].");
    assert.deepEqual(
      e.findings.map((f) => f.text),
      ["[Gap]", "[candidate]", "[OCR verify]"],
    );
    assert.equal(e.markers.gap, 0);
  });

  test("gaps are listed with their lines", () => {
    const e = checkEvidence("Line one.\nNo signed copy [gap] (owner: Legal).");
    assert.deepEqual(e.gaps, [{ line: 2, text: "No signed copy [gap] (owner: Legal)." }]);
  });
});
