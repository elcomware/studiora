// The Navigation block opens every submenu in its phone dialog at once. This
// folds the sections of a menu with Mega panels there, one button each. The
// block's own script keeps opening, closing and leaving the dialog.
document.querySelectorAll(".studiora-mega-menu .wp-block-navigation__responsive-container").forEach(function (dialog) {
  var top = ".wp-block-navigation__container > .has-child";
  var toggles = function () { return Array.from(dialog.querySelectorAll(top + " > .wp-block-navigation-submenu__toggle")); };
  var fold = function (toggle, open) {
    toggle.parentElement.classList.toggle("is-unfolded", open);
    toggle.setAttribute("aria-expanded", String(open));
  };
  var opened = false;
  new MutationObserver(function () {
    var open = dialog.classList.contains("is-menu-open");
    if (open === opened) return;
    opened = open;
    dialog.classList.toggle("studiora-folds", open);
    // After the block's script, which marks every submenu as open.
    if (open) requestAnimationFrame(function () { toggles().forEach(function (toggle) { fold(toggle, false); }); });
  }).observe(dialog, { attributes: true, attributeFilter: ["class"] });
  dialog.addEventListener("click", function (event) {
    var toggle = event.target.closest(top + " > .wp-block-navigation-submenu__toggle");
    if (!opened || !toggle) return;
    event.stopPropagation();
    var open = !toggle.parentElement.classList.contains("is-unfolded");
    toggles().forEach(function (other) { fold(other, other === toggle && open); });
  }, true);
  // The block remembers the last link of the unfolded menu; a folded one
  // cannot take the focus back into the dialog.
  dialog.addEventListener("keydown", function (event) {
    if (!opened || event.key !== "Tab") return;
    var stops = Array.from(dialog.querySelectorAll("a[href], button")).filter(function (stop) { return stop.checkVisibility(); });
    var from = event.shiftKey ? stops[0] : stops[stops.length - 1];
    if (document.activeElement !== from) return;
    event.preventDefault();
    event.stopPropagation();
    (event.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
  }, true);
});
