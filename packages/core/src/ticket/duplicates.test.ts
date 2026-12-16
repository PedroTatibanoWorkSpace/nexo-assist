import { describe, expect, it } from "vitest";
import { buildTicket } from "../testing/build-ticket";
import { canReopen, clearNewTicket, findDuplicateCandidates } from "./duplicates";

const now = new Date("2026-12-16T10:00:00-03:00");
const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

const openVpn = buildTicket({ ref: "INC-20401", category: "network_vpn", status: "in_progress" });
const openHardware = buildTicket({ ref: "INC-20311", category: "hardware" });
const resolvedRecently = buildTicket({
  ref: "INC-20150",
  category: "access",
  status: "resolved",
  resolvedAt: daysAgo(4),
});
const resolvedLongAgo = buildTicket({
  ref: "INC-19410",
  category: "access",
  status: "resolved",
  resolvedAt: daysAgo(30),
});

describe("R3 duplicate prevention", () => {
  it("finds open tickets of the same category as candidates", () => {
    const candidates = findDuplicateCandidates([openVpn, openHardware], "network_vpn", now);
    expect(candidates.open.map((ticket) => ticket.ref)).toEqual(["INC-20401"]);
  });

  it("lists open tickets of every category when no category is given", () => {
    const candidates = findDuplicateCandidates([openVpn, openHardware], null, now);
    expect(candidates.open.map((ticket) => ticket.ref)).toEqual(["INC-20401", "INC-20311"]);
  });

  it("blocks a new ticket until each candidate is reviewed as a different problem", () => {
    const candidates = findDuplicateCandidates([openVpn], "network_vpn", now);
    expect(clearNewTicket(candidates, [])).toMatchObject({
      isCleared: false,
      reason: expect.stringContaining("INC-20401"),
    });
    expect(clearNewTicket(candidates, ["INC-20401"])).toEqual({ isCleared: true });
  });

  it("clears a new ticket when there is nothing similar", () => {
    const candidates = findDuplicateCandidates([openHardware], "network_vpn", now);
    expect(clearNewTicket(candidates, [])).toEqual({ isCleared: true });
  });
});

describe("R4 reopening resolved tickets", () => {
  it("allows reopening a ticket resolved up to 7 days ago", () => {
    expect(canReopen(resolvedRecently, now)).toBe(true);
    expect(canReopen({ ...resolvedRecently, resolvedAt: daysAgo(7) }, now)).toBe(true);
  });

  it("refuses to reopen after 7 days or when the ticket is not resolved", () => {
    expect(canReopen({ ...resolvedRecently, resolvedAt: daysAgo(7.01) }, now)).toBe(false);
    expect(canReopen(resolvedLongAgo, now)).toBe(false);
    expect(canReopen(openVpn, now)).toBe(false);
  });

  it("offers recently resolved tickets as reopen candidates", () => {
    const candidates = findDuplicateCandidates([resolvedRecently, resolvedLongAgo], "access", now);
    expect(candidates.reopenable.map((ticket) => ticket.ref)).toEqual(["INC-20150"]);
    expect(clearNewTicket(candidates, [])).toMatchObject({ isCleared: false });
  });
});
