import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { type House, loadHouse, parseHouse } from "../src/house.ts";
import {
  RULE_IDS,
  checkGates,
  contractScan,
  detectKind,
  findDurations,
  findPercents,
  splitSentences,
  wordsToNumber,
} from "../src/triage.ts";

const house = loadHouse();
const msa = readFileSync(new URL("../fixtures/ostrava-msa.txt", import.meta.url), "utf8");
const AGREEMENT = "This Agreement sets the terms. Under this Agreement the parties agree. This Agreement ends on notice. ";
const scan = (text: string, h: House = house) => contractScan(text, h);
const hits = (text: string, h: House = house) => scan(text, h).findings.filter((f) => f.line !== null).map((f) => f.rule);

describe("house positions file", () => {
  test("the demo file loads and has a position for every rule", () => {
    assert.equal(house.company, "Larkfield Group");
    for (const id of RULE_IDS) assert.ok(house.positions[id], `position for ${id}`);
    for (const id of ["accessibility", "insurance"]) assert.ok(house.positions[id], `position for ${id}`);
  });

  test("a bad file is rejected with the field named", () => {
    const { breach_notice_hours: _, ...rest } = house;
    assert.throws(() => parseHouse(rest), /breach_notice_hours/);
    assert.throws(() => parseHouse({ ...house, sla_min_percent: 120 }), /sla_min_percent/);
    assert.throws(() => loadHouse("no/such/file.json"), /cannot read/);
  });
});

describe("numbers and durations", () => {
  test("number words", () => {
    assert.equal(wordsToNumber("thirty"), 30);
    assert.equal(wordsToNumber("forty-eight"), 48);
    assert.equal(wordsToNumber("one hundred twenty"), 120);
    assert.equal(wordsToNumber("one hundred and eighty"), 180);
    assert.equal(wordsToNumber("several"), null);
  });

  test("durations, with a digit in parentheses winning", () => {
    assert.deepEqual(findDurations("within thirty (30) days"), [{ value: 30, unit: "day", business: false }]);
    assert.deepEqual(findDurations("a 48-hour window"), [{ value: 48, unit: "hour", business: false }]);
    assert.deepEqual(findDurations("five (5) business days"), [{ value: 5, unit: "day", business: true }]);
    assert.deepEqual(findDurations("seventy-two (72) hours and twelve months"), [
      { value: 72, unit: "hour", business: false },
      { value: 12, unit: "month", business: false },
    ]);
    assert.deepEqual(findDurations("thirty (31) days"), [{ value: 31, unit: "day", business: false }]);
  });

  test("percents", () => {
    assert.deepEqual(findPercents("three percent (3%) and 99.9 percent"), [3, 99.9]);
  });
});

describe("sentences and sections", () => {
  test("numbered headings set the section; a number then days does not", () => {
    const s = splitSentences("9. Limitation of Liability\n9.1 Cap. The cap is twelve months.\n30 days after notice, the term ends.\n\nPlain text. More text.");
    assert.deepEqual(
      s.map((x) => [x.section, x.line, x.text]),
      [
        ["9.1 Cap", 2, "The cap is twelve months."],
        ["9.1 Cap", 3, "30 days after notice, the term ends."],
        ["9.1 Cap", 5, "Plain text."],
        ["9.1 Cap", 5, "More text."],
      ],
    );
  });

  test("decimals and abbreviations do not end a sentence", () => {
    const s = splitSentences("Uptime is 99.9% a month. Ostrava AI, Inc. Provider signs.");
    assert.deepEqual(
      s.map((x) => x.text),
      ["Uptime is 99.9% a month.", "Ostrava AI, Inc. Provider signs."],
    );
  });

  test("Markdown headings and all-caps headings", () => {
    const s = splitSentences("## 4. Data\nText here.\nTERM AND TERMINATION\nMore text.");
    assert.deepEqual(
      s.map((x) => x.section),
      ["4 Data", "TERM AND TERMINATION"],
    );
  });
});

describe("document kind", () => {
  test("agreement, quote, order, other", () => {
    assert.equal(detectKind(AGREEMENT), "agreement");
    assert.equal(detectKind("QUOTE Q-2207\nOstrava AI seats"), "quote");
    assert.equal(detectKind("Order Form\nOstrava AI seats"), "order");
    assert.equal(detectKind("Meeting notes"), "other");
  });

  test("absence checks run on agreements only", () => {
    assert.equal(scan("QUOTE Q-1\n400 seats at $84,000.").findings.length, 0);
    const missing = scan(AGREEMENT).findings.map((f) => f.rule);
    assert.deepEqual(missing, ["no-security-incident-terms", "no-termination-for-convenience", "no-accessibility", "no-insurance"]);
  });

  test("insurance becomes Med when the vendor performs services", () => {
    const r = contractScan(AGREEMENT, house, { services: true });
    assert.equal(r.findings.find((f) => f.rule === "no-insurance")?.severity, "Med");
  });
});

describe("the invented Ostrava AI agreement", () => {
  const r = contractScan(msa, house, { annual: 85680, term_years: 3, data_risk: "moderate", our_template: false, quotes: 1 });
  const by = (rule: string) => r.findings.filter((f) => f.rule === rule);

  test("kind, counts and order", () => {
    assert.equal(r.kind, "agreement");
    assert.deepEqual(r.counts, { High: 9, Med: 14, Low: 3, Info: 1 });
    assert.deepEqual(
      r.findings.map((f) => `${f.severity} ${f.rule}`),
      [
        "High auto-renew",
        "High price-increase",
        "High ai-use",
        "High ai-use",
        "High data-ownership",
        "High breach-notice",
        "High customer-indemnifies",
        "High audit",
        "High online-terms",
        "Med click-through",
        "Med non-cancellable",
        "Med penalties",
        "Med data-location",
        "Med data-return",
        "Med liability-cap",
        "Med governing-law",
        "Med venue-arbitration",
        "Med attorneys-fees",
        "Med assignment",
        "Med suspension",
        "Med limitations-period",
        "Med no-termination-for-convenience",
        "Med no-accessibility",
        "Low sla",
        "Low publicity",
        "Low no-insurance",
        "Info precedence",
      ],
    );
  });

  test("judges read the numbers in the sentence", () => {
    assert.equal(by("auto-renew")[0]?.detail, "non-renewal notice due 60 days before the term ends; calendar the date");
    assert.equal(by("breach-notice")[0]?.detail, "72 hours; house is 48");
    assert.equal(by("data-return")[0]?.detail, "30 days; house is 60");
    assert.equal(by("liability-cap")[0]?.detail, "cap on 6 months of fees; house minimum is 12");
    assert.equal(by("audit")[0]?.detail, 'shortfall priced with "150%"');
    assert.equal(by("sla")[0]?.detail, "99.5% uptime; house is 99.9%");
    assert.equal(by("governing-law")[0]?.detail, "names New York");
    assert.equal(by("venue-arbitration")[0]?.detail, "binding arbitration");
  });

  test("sections, lines, owners, quotes and positions", () => {
    const f = by("auto-renew")[0];
    assert.equal(f?.section, "2.2 Renewal");
    assert.equal(f?.line, 11);
    assert.equal(f?.owner, "Procurement (Priya Raman)");
    assert.match(f?.quote ?? "", /^This Agreement will automatically renew/);
    assert.equal(f?.position, house.positions["auto-renew"]);
    assert.equal(by("ai-use")[0]?.owner, "Security (Joon-ho Park) + Privacy (Elena Brandt)");
    assert.equal(by("click-through")[0]?.section, "OSTRAVA AI MASTER SUBSCRIPTION AGREEMENT");
  });

  test("net 45 meets the house net 30 and is dropped; taxes are off when the house is not tax exempt", () => {
    assert.deepEqual(r.dropped, [{ rule: "payment-terms", line: 15, section: "3.1 Payment", reason: "payment due in 45 days; house is net 30" }]);
    assert.equal(by("taxes").length, 0);
    const exempt = contractScan(msa, { ...house, tax_exempt: true });
    assert.equal(exempt.findings.filter((f) => f.rule === "taxes").length, 1);
  });

  test("gates", () => {
    assert.deepEqual(
      r.gates.map((g) => g.id),
      ["customer-rider", "data-addendum", "competitive-quotes", "formal-sourcing", "click-through-legal-review"],
    );
    assert.match(r.gates.find((g) => g.id === "competitive-quotes")?.reason ?? "", /\$257,040 .* \(1 on file\)/);
    assert.deepEqual(r.notes, []);
  });
});

describe("judges drop what already meets the house position", () => {
  test("governing law and venue", () => {
    assert.deepEqual(hits("This Agreement is governed by the laws of the State of Illinois."), []);
    assert.deepEqual(hits("This Agreement is governed by the laws of Texas."), ["governing-law"]);
    assert.deepEqual(hits("The courts in Cook County, Illinois have exclusive jurisdiction."), []);
    assert.deepEqual(hits("The courts in Travis County, Texas have exclusive jurisdiction."), ["venue-arbitration"]);
  });

  test("breach notice", () => {
    assert.deepEqual(hits("Provider will notify Customer of a security incident within twenty-four (24) hours."), []);
    assert.deepEqual(hits("Provider will notify Customer of a security incident within two (2) days."), []);
    const loose = scan("Provider will notify Customer of a security incident without undue delay.").findings[0];
    assert.equal(loose?.severity, "Med");
    assert.equal(loose?.detail, "no fixed notice window");
  });

  test("data return, payment, SLA and liability", () => {
    assert.deepEqual(hits("Customer may export its data for ninety (90) days after termination, after which Provider will delete it."), []);
    assert.deepEqual(hits("Invoices are payable within thirty (30) days."), []);
    assert.deepEqual(hits("Invoices are due on receipt."), ["payment-terms"]);
    assert.deepEqual(hits("Provider will maintain 99.95% uptime."), []);
    const cap = scan("Provider's aggregate liability shall not exceed the fees paid in the twelve (12) months before the claim.").findings[0];
    assert.equal(cap?.severity, "Low");
  });

  test("price increase", () => {
    assert.deepEqual(hits("Renewal fees may increase by no more than 3% a year."), []);
    assert.equal(scan("Renewal fees may increase by no more than 5% a year.").findings[0]?.detail, "cap of 5% is above the house cap of 3%");
    assert.deepEqual(hits("Renewal fees will be at the then-current list price."), ["price-increase"]);
    assert.deepEqual(hits("The renewal term starts at the end of the then-current term."), []);
  });

  test("auto-renew suppressed by a sentence that says it does not renew", () => {
    const r = scan("This Agreement will not automatically renew.");
    assert.equal(r.findings.filter((f) => f.line !== null).length, 0);
    assert.equal(r.dropped[0]?.rule, "auto-renew");
  });

  test("audit becomes High with a multiplier or list price", () => {
    assert.equal(scan("Provider may audit usage once a year.").findings[0]?.severity, "Med");
    assert.equal(scan("Any true-up is billed at list price.").findings[0]?.severity, "High");
  });

  test("underlying agreement asks for a date", () => {
    assert.equal(scan("This order is subject to the Master Agreement.").findings[0]?.detail, "agreement not named by title and date [gap]");
    assert.equal(scan("This order is subject to the Master Agreement dated March 1, 2025.").findings[0]?.detail, "names a dated agreement; confirm a signed copy is on file");
  });

  test("student data only when the house says it applies", () => {
    assert.deepEqual(hits("Student records are in scope."), []);
    assert.deepEqual(hits("Student records are in scope.", { ...house, student_data_applies: true }), ["student-data"]);
  });

  test("vendor indemnity does not read as customer indemnity", () => {
    assert.deepEqual(hits("Provider shall indemnify and hold Customer harmless from third-party claims."), []);
  });
});

describe("gates on their own", () => {
  test("missing deal values are named, not guessed", () => {
    const { gates, notes } = checkGates({}, house);
    assert.deepEqual(gates, []);
    assert.equal(notes.length, 3);
  });

  test("thresholds are at-or-over", () => {
    const ids = (flags: Parameters<typeof checkGates>[0]) => checkGates({ our_template: true, data_risk: "low", ...flags }, house).gates.map((g) => g.id);
    assert.deepEqual(ids({ total: 24999 }), []);
    assert.deepEqual(ids({ total: 25000 }), ["competitive-quotes"]);
    assert.deepEqual(ids({ total: 25000, quotes: 3 }), []);
    assert.deepEqual(ids({ total: 25000, preferred_supplier: true }), []);
    assert.deepEqual(ids({ total: 500000, quotes: 3 }), ["formal-sourcing", "executive-summary"]);
    assert.deepEqual(ids({ annual: 10000, term_years: 1, quotes: 3, click_through: true }), ["click-through-legal-review"]);
    assert.deepEqual(ids({ annual: 9999, term_years: 1, click_through: true }), []);
    assert.deepEqual(ids({ total: 0, health_data: true, public_audience: true }), ["baa", "accessibility-review"]);
  });
});
