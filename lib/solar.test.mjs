import assert from "node:assert/strict";
import { test } from "node:test";
import { dayReadings, solarKw, weathers } from "./solar.ts";

const dayStart = Date.parse("2026-11-03T00:00:00+05:00");

test("gives a reading every 10 minutes for the whole day", () => {
  const rows = dayReadings(dayStart, "sunny");
  assert.equal(rows.length, 144);
  assert.equal(Date.parse(rows[1].recorded_at) - Date.parse(rows[0].recorded_at), 600_000);
});

test("no solar at night and the same values every time", () => {
  for (const weather of Object.keys(weathers)) {
    assert.equal(solarKw(weather, 2), 0);
    assert.equal(solarKw(weather, 22), 0);
    assert.deepEqual(dayReadings(dayStart, weather), dayReadings(dayStart, weather));
  }
});

test("sunny peaks near 3.8 kW and other weathers give less at noon", () => {
  const sunny = solarKw("sunny", 12);
  assert.ok(sunny > 3.6 && sunny <= 3.8);
  for (const weather of ["hazy", "partly-cloudy", "cloudy", "rainy"]) {
    assert.ok(solarKw(weather, 12) < sunny, weather);
  }
  assert.ok(solarKw("rainy", 12) < solarKw("cloudy", 12));
});

test("a cloud bank lowers output only while it passes", () => {
  assert.ok(solarKw("partly-cloudy", 10) < solarKw("partly-cloudy", 10.9));
});
