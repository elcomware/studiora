import { expect, it } from "vitest";
import { browseLibrary, parseLibraryBrowse, rememberLibraryItem, toggleLibraryFavourite } from "./libraryBrowse";

const items = [
  { id: "3", name: "Élan Support", label: "Titre" },
  { id: "2", name: "Opening Hours", label: "Paragraphe" },
  { id: "1", name: "Café «été»", label: "Groupe" },
];

it("separates bounded, well-formed ids from malformed saved local preferences", () => {
  const many = Array.from({ length: 80 }, (_, i) => `r-${i}`);
  expect(parseLibraryBrowse('{"favourites":["3","3","../bad",2],"recent":"3"}')).toEqual({ favourites: ["3"], recent: [] });
  expect(parseLibraryBrowse("{")).toEqual({ favourites: [], recent: [] });
  expect(parseLibraryBrowse(JSON.stringify({ recent: many })).recent).toHaveLength(64);
});

it("matches case, accents, word order and localized types without leaking unmatched items", () => {
  const prefs = { favourites: ["1", "missing"], recent: ["2", "1", "3"] };
  expect(browseLibrary(items, "all", "support ELAN titre", prefs).map(i => i.id)).toEqual(["3"]);
  expect(browseLibrary(items, "favourites", "cafe", prefs).map(i => i.id)).toEqual(["1"]);
  expect(browseLibrary(items, "recent", "E", prefs).map(i => i.id)).toEqual(["2", "1", "3"]);
  expect(browseLibrary(items, "all", "absent", prefs)).toEqual([]);
});

it("moves a successful insert to newest position and toggles favourites without affecting the other list", () => {
  const prefs = { favourites: ["1"], recent: ["2", "1"] };
  expect(rememberLibraryItem(prefs, "1")).toEqual({ favourites: ["1"], recent: ["1", "2"] });
  expect(toggleLibraryFavourite(prefs, "1")).toEqual({ favourites: [], recent: ["2", "1"] });
  expect(prefs.recent).toEqual(["2", "1"]);
});
