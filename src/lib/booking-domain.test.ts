import assert from "node:assert/strict";
import { test } from "node:test";
import { getSlotStatus } from "@/lib/booking-domain";

test("a time slot is full after two confirmed bookings", () => {
  assert.deepEqual(getSlotStatus(1), { full: false, remaining: 1 });
  assert.deepEqual(getSlotStatus(2), { full: true, remaining: 0 });
});