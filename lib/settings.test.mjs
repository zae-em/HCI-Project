import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRates, parseDay, parseFontSize, parseRates, parseRunning, parseSaved } from "./settings.ts";

const demo = { import_rate: 52, export_rate: 11 };

test("uses the household's own rates only when both are valid", () => {
  assert.deepEqual(parseRates("60,15", demo), { import_rate: 60, export_rate: 15 });
  assert.equal(parseRates("60", demo), demo);
  assert.equal(parseRates("0,15", demo), demo);
  assert.equal(parseRates("60,abc", demo), demo);
  assert.equal(parseRates("600,15", demo), demo);
  assert.equal(parseRates(undefined, demo), demo);
});

test("reports every bad rate at once", () => {
  assert.equal(checkRates(60, 15).length, 0);
  assert.equal(checkRates(0, -1).length, 2);
});

test("keeps only valid saved appliances and caps the list", () => {
  const raw = encodeURIComponent(JSON.stringify([
    { name: "Iron", kw: 1.6, min: 30 },
    { name: "", kw: 1, min: 30 },
    { name: "Bad power", kw: -2, min: 30 },
    { name: "Bad minutes", kw: 1, min: 9999 },
    "junk",
  ]));
  assert.deepEqual(parseSaved(raw), [{ name: "Iron", kw: 1.6, min: 30 }]);
  assert.deepEqual(parseSaved("not json"), []);
  const many = encodeURIComponent(JSON.stringify(Array.from({ length: 20 }, (_, i) => ({ name: "A" + i, kw: 1, min: 10 }))));
  assert.equal(parseSaved(many).length, 8);
});

test("reads the practice day cookie and ignores nonsense", () => {
  assert.deepEqual(parseDay("rainy|12:00"), { weather: "rainy", time: "12:00" });
  assert.deepEqual(parseDay("rainy|99:99"), { weather: "rainy", time: undefined });
  assert.deepEqual(parseDay(undefined), { weather: undefined, time: undefined });
});

test("keeps the text size inside its limits", () => {
  assert.equal(parseFontSize("20"), 20);
  assert.equal(parseFontSize("14"), 14);
  assert.equal(parseFontSize("40"), 16);
  assert.equal(parseFontSize("abc"), 16);
  assert.equal(parseFontSize(undefined), 16);
});

test("reads the running list and drops anything odd", () => {
  assert.deepEqual(parseRunning('["ac","saved-0"]'), ["ac", "saved-0"]);
  assert.deepEqual(parseRunning('["ac", 5, "bad id!"]'), ["ac"]);
  assert.deepEqual(parseRunning("nonsense"), []);
  assert.deepEqual(parseRunning(undefined), []);
});
