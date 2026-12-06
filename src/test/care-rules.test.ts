import { describe, it, expect, vi } from "vitest";
import { pageRange, canCompare, searchSchema, fetchNpi, type Facility } from "@/lib/care-data";
describe("CareAudit data rules", () => {
  it("queries exactly 24 facilities on each page", () => {
    expect(pageRange(0)).toEqual([0, 23]);
    expect(pageRange(2)).toEqual([48, 71]);
  });
  it("limits selection to 3 facilities but allows removal", () => {
    const facilities = [{ ccn: "a" }, { ccn: "b" }, { ccn: "c" }] as Facility[];
    expect(canCompare(facilities, { ccn: "d" } as Facility)).toBe(false);
    expect(canCompare(facilities, { ccn: "a" } as Facility)).toBe(true);
    expect(canCompare(facilities.slice(0, 2), { ccn: "d" } as Facility)).toBe(true);
  });
  it("restricts minimum rating to 1 through 5 or any rating", () => {
    expect(searchSchema.parse({ rating: 5 }).rating).toBe(5);
    expect(searchSchema.parse({ rating: 6 }).rating).toBe(0);
  });
  it("only activates zero fines filter for a true value", () => {
    expect(searchSchema.parse({ zero: "false" }).zero).toBe(false);
    expect(searchSchema.parse({ zero: "true" }).zero).toBe(true);
  });
  it("only activates no-abuse filter for a true value", () => {
    expect(searchSchema.parse({ safe: "false" }).safe).toBe(false);
    expect(searchSchema.parse({ safe: true }).safe).toBe(true);
  });
  it("requests organization NPI records from the official endpoint with 25 result limit", async () => {
    const mock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(
          JSON.stringify([
            1,
            ["1234567890"],
            {
              NPI: ["1234567890"],
              "name.full": ["Example"],
              "addr_practice.full": ["Address"],
              "licenses.taxonomy.classification": [["Nursing Facility"]],
            },
            [],
          ]),
        ),
      );
    const data = await fetchNpi("care & rehab", "organization");
    expect(mock.mock.calls[0]?.[0]).toContain("/npi_org/v3/search?terms=care%20%26%20rehab");
    expect(mock.mock.calls[0]?.[0]).toContain("maxList=25");
    expect(data.rows[0]?.npi).toBe("1234567890");
    mock.mockRestore();
  });
});
