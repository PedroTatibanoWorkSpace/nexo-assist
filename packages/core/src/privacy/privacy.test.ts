import { describe, expect, it } from "vitest";
import { buildTicket } from "../testing/build-ticket";
import { canViewTicket } from "./privacy";

describe("R6 privacy", () => {
  const carlasTicket = buildTicket({ requesterId: "employee-carla" });

  it("lets the requester see their own ticket", () => {
    expect(canViewTicket({ role: "employee", employeeId: "employee-carla" }, carlasTicket)).toBe(
      true,
    );
  });

  it("hides a ticket from any other employee", () => {
    expect(canViewTicket({ role: "employee", employeeId: "employee-ana" }, carlasTicket)).toBe(
      false,
    );
  });

  it("lets analysts see every ticket", () => {
    expect(canViewTicket({ role: "analyst", analystId: "analyst-rafael" }, carlasTicket)).toBe(
      true,
    );
  });
});
