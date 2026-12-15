package html

const megaMenuScript = "studiora-menu.js"

// Native details supplies click, touch, and keyboard activation without JS.
// Escape is the only enhancement: close the innermost open disclosure and
// return focus to its summary without intercepting ordinary link activation.
const megaMenuJS = `document.addEventListener("keydown", function (event) {
  if (event.key !== "Escape" || !event.target.closest) return;
  var box = event.target.closest(".studiora-mega-disclosure[open], .studiora-mega-menu > .menu-overlay[open]");
  if (!box) return;
  var summary = box.querySelector(":scope > summary");
  if (!summary) return;
  event.preventDefault();
  box.open = false;
  summary.focus();
});
`
