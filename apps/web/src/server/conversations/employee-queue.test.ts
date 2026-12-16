import { describe, expect, it } from "vitest";
import { runInEmployeeQueue } from "./employee-queue";

const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

describe("employee queue", () => {
  it("runs the turns of one employee one after the other", async () => {
    const order: string[] = [];
    await Promise.all([
      runInEmployeeQueue("ana", async () => {
        order.push("first started");
        await pause(20);
        order.push("first finished");
      }),
      runInEmployeeQueue("ana", async () => {
        order.push("second started");
      }),
    ]);
    expect(order).toEqual(["first started", "first finished", "second started"]);
  });

  it("keeps going after a failed turn", async () => {
    const failed = runInEmployeeQueue("bruno", () => Promise.reject(new Error("boom")));
    await expect(failed).rejects.toThrow("boom");
    await expect(runInEmployeeQueue("bruno", async () => "ok")).resolves.toBe("ok");
  });
});
