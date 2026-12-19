import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PageOutline, samePageRows } from "./Outline";
import NodeOutline from "./NodeOutline";
import type { Page } from "./doc";

const home: Page = {
  id: "home", title: "Home", slug: "home", status: "publish", home: true,
  nodes: [{ type: "group", children: [{ type: "heading", props: { text: "Welcome" } }] }],
};
const noop = () => {};

it("distinguishes page role from publication status and handles no matches", () => {
  const pages = [home, { ...home, id: "contact", title: "Contact", home: false, status: "draft" as const }];
  const render = (filter: string) => renderToStaticMarkup(h(PageOutline, {pages, activeId:"home", filter, onFind:noop, onPage:noop, onAdd:noop}));
  expect(render("")).toContain('aria-current="page"');
  expect(render("")).toContain("Published");
  expect(render("")).toContain("Draft");
  expect(render(" contact ")).not.toContain("Published");
  expect(render("unknown")).toContain('role="status"');
  expect(render("unknown")).toContain("No pages match");
});

it("uses canvas paths, opens active ancestors and identifies the selected block", () => {
  const render = (selected: string) => renderToStaticMarkup(h(NodeOutline, {nodes:home.nodes, scope:"page:home", selected, onSelect:noop}));
  expect(render("page:home/0/0")).toMatch(/aria-current="true"[^>]*data-outline-path="page:home\/0\/0"/);
  expect(render("page:home/0/0")).toContain('aria-expanded="true"');
  expect(render("page:home/0/0")).toContain("Welcome");
});

it("renders optional node details on nested rows and leaves other rows uncluttered", () => {
  const markup = renderToStaticMarkup(h(NodeOutline, {
    nodes: home.nodes, scope: "page:home", selected: "page:home/0/0", onSelect: noop,
    renderNodeDetails: (node) => node.type === "heading" ? "Heading detail" : null,
  }));
  expect(markup.match(/class="outline-node-meta"/g)).toHaveLength(1);
  const match = markup.match(/data-outline-path="page:home\/0\/0"[^>]*aria-describedby="([^"]+)"[^>]*>/);
  expect(match).not.toBeNull();
  expect(markup).toContain(`</button><small aria-hidden="true" id="${match?.[1]}" class="outline-node-meta">Heading detail</small>`);
});

it("finds pages by a URL slug", () => {
  const p = { ...home, slug: "our-work" };
  const markup = renderToStaticMarkup(h(PageOutline, {
    pages: [p], activeId: p.id, filter: "our-work", onFind: noop, onPage: noop, onAdd: noop,
  }));
  expect(markup).toContain('aria-current="page"');
});

it("reveals only matching branches and preserves the original canvas path", () => {
  const nodes = [{ type: "group", children: [
    { type: "paragraph", props: { text: "Unrelated copy" } },
    { type: "heading", props: { text: "Bienvenue", anchor: "welcome" } },
  ] }];
  const markup = renderToStaticMarkup(h(NodeOutline, {
    nodes, scope: "page:home", selected: "", onSelect: noop, filter: "#welcome",
  }));
  expect(markup).toContain('data-outline-path="page:home/0/1"');
  expect(markup).not.toContain("Unrelated copy");
});

it("keeps page navigation stable on prose edits while noticing visible page metadata", () => {
  const home: Page = { id: "home", slug: "home", title: "Home", home: true, status: "publish", nodes: [] };
  const about: Page = { id: "about", slug: "about", title: "About", status: "draft", nodes: [] };
  const before = [home, about];
  expect(samePageRows(before, [{ ...home, nodes: [{ type: "paragraph", props: { text: "Edited" } }] }, about])).toBe(true);
  expect(samePageRows(before, [home, { ...about, title: "About us" }])).toBe(false);
  expect(samePageRows(before, [home, { ...about, status: "publish" }])).toBe(false);
  expect(samePageRows(before, [about, home])).toBe(false);
});
