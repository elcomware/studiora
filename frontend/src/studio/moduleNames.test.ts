/// <reference types="vite/client" />
import { expect, it } from "vitest";

it("does not give two Studio modules the same case-insensitive import name", () => {
  const files = Object.keys(import.meta.glob("./**/*.{ts,tsx}"));
  const modules = new Map<string, string>();
  const collisions: string[] = [];
  for (const file of files) {
    const name = file.replace(/\.tsx?$/, "").toLowerCase();
    const first = modules.get(name);
    if (first) collisions.push(`${first} and ${file}`);
    modules.set(name, file);
  }
  expect(collisions).toEqual([]);
});
