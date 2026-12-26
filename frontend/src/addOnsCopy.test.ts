import { describe, expect, it } from "vitest";
import { addOnProblem, addOnText, licenceNotice, problemCodes } from "./addOnsCopy";
import activation from "../../internal/application/activation/activation.go?raw";

describe("Add-ons texts", () => {
  it("words every problem the app can report", () => {
    const codes = [...activation.matchAll(/^\tProblem\w+\s+= "(\w+)"/gm)].map((match) => match[1]);
    expect(codes.length).toBeGreaterThan(8);
    for (const code of codes) expect(problemCodes, code).toContain(code);
  });
  it("says something for a code of a newer service", () => {
    expect(addOnProblem("fr", "something_new")).toBe(addOnProblem("fr", "other"));
  });
  it("words every notice about a licence, with its days", () => {
    const codes = [...activation.matchAll(/^\t(?:Soon\w+|ProblemEnded|ProblemCheck)\s+= "(\w+)"/gm)].map((match) => match[1]);
    expect(codes).toHaveLength(4);
    const date = new Intl.DateTimeFormat("en", { dateStyle: "long" }), licence = { updatesUntil: "2027-12-25", lastDay: "2028-01-01" };
    for (const notice of codes) for (const locale of ["en", "fr"] as const) expect(licenceNotice(locale, { ...licence, notice }, date), notice).not.toBe("");
    const say = (day: string) => licenceNotice("en", { ...licence, notice: "ends_soon" }, date, new Date(day));
    expect(say("2027-12-25")).toContain("ends on December 25, 2027");
    expect(say("2027-12-26")).toContain("Renew it by January 1, 2028");
    expect(licenceNotice("en", { ...licence, notice: "" }, date)).toBe("");
  });
  it("fills in names as they are", () => {
    expect(addOnText("en", "saved", { path: "/home/a/$&{path}" })).toBe("Request file saved: /home/a/$&{path}");
  });
});
