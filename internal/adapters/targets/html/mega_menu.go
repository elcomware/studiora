package html

const megaMenuScript = "studiora-menu.js"

// Native details supplies click, touch, and keyboard activation without JS.
// Two enhancements never intercept ordinary link activation: Escape closes the
// innermost open disclosure and returns focus to its summary, and a click
// elsewhere closes an open panel, so two panels never overlap.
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
document.addEventListener("click", function (event) {
  document.querySelectorAll(".menu-bar .studiora-mega-disclosure[open]").forEach(function (box) {
    if (!box.contains(event.target)) box.open = false;
  });
});
`
