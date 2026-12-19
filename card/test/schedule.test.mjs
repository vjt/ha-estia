// Parsing the mode sensor: every mode the integration reports is one the card knows.
import assert from "node:assert/strict";
import { test } from "node:test";

import { parseSchedule } from "../src/schedule.ts";

const sensor = (state) => ({
  entity_id: "sensor.heating_mode",
  state,
  last_changed: "2026-12-19T10:00:00+00:00",
  attributes: {
    profiles: [{ id: "all", name: "Every day", slots: [{ id: "a", start: "08:00", setpoint: 20 }] }],
    week: ["all", "all", "all", "all", "all", "all", "all"],
    today_profile: "all",
    active_slot: "a",
    hold_until: null,
    boost_until: null,
    target: 14,
    config_entry_id: "entry",
    climate_entity: "climate.living_room",
    proximity: [],
    setpoint_min: 5,
    setpoint_max: 35,
    setpoint_step: 0.1,
  },
});

test("vacation is a mode", () => {
  assert.equal(parseSchedule(sensor("vacation")).mode, "vacation");
});

test("unknown and unavailable are no mode; anything else is an error", () => {
  assert.equal(parseSchedule(sensor("unavailable")).mode, null);
  assert.throws(() => parseSchedule(sensor("holiday")), /unknown mode holiday/);
});
