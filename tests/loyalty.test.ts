import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildMemberNumber, getSalonInitials, normalizeMemberNumber } from "../lib/member-number.ts";
import { normPhone } from "../lib/supabase.ts";

describe("POPIA-safe member number helpers", () => {
  it("derives shop initials skipping leading 'The'", () => {
    assert.equal(getSalonInitials("The Barber Lounge"), "BL");
    assert.equal(getSalonInitials("FL Hair & Beauty Salon"), "FL");
    assert.equal(getSalonInitials("Sharp Cuts"), "SC");
  });

  it("builds and normalizes member numbers", () => {
    const num = buildMemberNumber("The Barber Lounge", "27715764350", "07");
    assert.equal(num, "BL-4350-07");
    assert.equal(normalizeMemberNumber("bl 4350 07"), "BL435007");
    assert.equal(normalizeMemberNumber(num), "BL435007");
  });
});

describe("Phone normalization", () => {
  it("normalizes local 0-prefixed numbers to 27", () => {
    assert.equal(normPhone("071 234 5678"), "27712345678");
    assert.equal(normPhone("+27 71 234 5678"), "27712345678");
  });
});
