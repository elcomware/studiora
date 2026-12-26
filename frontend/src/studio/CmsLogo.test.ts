import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { CmsLogo } from "./CmsLogo";

const draw = (id: string) => renderToStaticMarkup(createElement(CmsLogo, { id }));

it("shows each project's own file where its terms allow it", () => {
  for (const [id, file] of [["wordpress", "wordpress.svg"], ["html", "html5.svg"], ["drupal", "drupal.png"], ["joomla", "joomla.png"]]) {
    expect(draw(id), id).toContain(file);
  }
});

// Its owner licenses the logo; see docs/THIRD-PARTY.md.
it("shows a plain drawing for WooCommerce, never its logo", () => {
  expect(draw("woocommerce")).toContain("<svg");
  expect(draw("woocommerce")).not.toContain("<img");
});
