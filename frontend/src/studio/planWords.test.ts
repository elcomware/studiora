import { expect, test } from "vitest";
import type { AddOnOffer } from "../api";
import { plansWith, planWords } from "./planWords";

const plan = (title: string, price: number, ...products: string[]) => ({ id: title, title, price, products });
const offer = { currency: "usd", plans: [plan("Studiora Ultimate", 129.99, "pro"), plan("Canopy", 29.99, "canopy"), plan("Max", 90.99, "tools", "canopy", "auvrell"), plan("Mini", 49.99, "tools", "canopy")] } as unknown as AddOnOffer;

test("names the plans from the smallest up, and the price of the thing alone", () => {
  expect(plansWith(offer, "canopy").whole.map(({ title }) => title)).toEqual(["Mini", "Max", "Studiora Ultimate"]);
  expect(planWords("en", offer, "canopy")).toBe("Only available with Mini, Max or Ultimate, or on its own for $29.99 a year.");
  expect(planWords("en", offer, "auvrell")).toBe("Only available with Max or Ultimate.");
  expect(planWords("fr", offer, "tools")).toBe("Disponible uniquement avec Mini, Max ou Ultimate.");
  expect(planWords("en", undefined, "canopy")).toBe("");
});
