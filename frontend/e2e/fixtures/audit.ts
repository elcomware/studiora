import axe from "axe-core";
import type { AxeResults } from "axe-core";
import { expect, type Page } from "@playwright/test";

export async function audit(page: Page, state: string) {
  if (!await page.evaluate(() => "axe" in window)) await page.evaluate(axe.source);
  // Audit the authoring chrome. The visitor document is generated into a
  // separately sandboxed iframe, which the editor must not make scriptable.
  const violations = await page.evaluate(async () => {
    const runtime = (window as typeof window & {
      axe: { run: (context: { exclude: string[] }, options: { resultTypes: string[] }) => Promise<AxeResults> };
    }).axe;
    const result = await runtime.run({ exclude: ["iframe.canvas"] }, { resultTypes: ["violations"] });
    return result.violations.map(issue => ({
      rule: issue.id,
      nodes: issue.nodes.map(node => ({ target: node.target, summary: node.failureSummary })),
    }));
  });
  expect.soft(violations, state).toEqual([]);
}
