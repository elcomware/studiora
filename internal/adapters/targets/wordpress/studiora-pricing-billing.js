(function () {
  "use strict";
  var prefix = "studiora-billing-";
  var normalize = function (s) { return s.trim().replace(/\s+/gu, " "); };
  var groupNumber = 0;
  function labels(figure) {
    var marker = Array.from(figure.classList).filter(function (c) { return c.startsWith(prefix); });
    if (marker.length !== 1) return null;
    var hex = marker[0].slice(prefix.length);
    if (!/^(?:[0-9a-f]{2})+$/.test(hex) || hex.length > 8192) return null;
    try {
      var bytes = Uint8Array.from(hex.match(/../g), function (s) { return parseInt(s, 16); });
      var value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      return Array.isArray(value) && value.length === 3 &&
        value.every(function (s) { return typeof s === "string" && normalize(s); }) ? value.map(normalize) : null;
    } catch (_) { return null; }
  }
  function enhance(figure) {
    if (figure.hasAttribute("data-studiora-billing-choice")) return;
    var copy = labels(figure);
    if (!copy || copy[1] === copy[2]) return;
    var tables = figure.querySelectorAll(":scope > table");
    if (tables.length !== 1 || tables[0].tBodies.length !== 1) return;
    var body = tables[0].tBodies[0];
    var head = tables[0].tHead;
    if (!head || head.rows.length !== 1 || head.rows[0].cells.length < 3) return;
    var columns = head.rows[0].cells.length;
    var rows = Array.from(body.rows);
    function find(label) {
      return rows.filter(function (row) {
        return row.cells.length && normalize(row.cells[0].textContent || "") === label;
      });
    }
    var periods = [find(copy[1]), find(copy[2])];
    if (periods.some(function (rows) { return rows.length !== 1 ||
      rows[0].cells.length !== columns || Array.from(rows[0].cells).some(function (c) { return c.colSpan !== 1 || c.rowSpan !== 1; });
    })) return;
    var fieldset = document.createElement("fieldset");
    fieldset.className = "studiora-billing-controls";
    var legend = document.createElement("legend");
    legend.textContent = copy[0];
    fieldset.append(legend);
    var name;
    do { name = "studiora-period-choice-" + (++groupNumber); }
    while (document.querySelector('input[name="' + name + '"]'));
    periods.forEach(function (rows, index) {
      rows[0].dataset.studioraBillingPeriod = index === 0 ? "monthly" : "yearly";
      var label = document.createElement("label");
      var choice = document.createElement("input");
      choice.type = "radio"; choice.name = name;
      choice.value = rows[0].dataset.studioraBillingPeriod;
      choice.checked = index === 0;
      choice.addEventListener("change", function () {
        if (choice.checked) figure.dataset.studioraBillingChoice = choice.value;
      });
      label.append(choice, document.createTextNode(" " + copy[index + 1]));
      fieldset.append(label);
    });
    figure.prepend(fieldset);
    figure.dataset.studioraBillingChoice = "monthly";
  }
  function ready() { document.querySelectorAll("figure.wp-block-table").forEach(enhance); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready, { once: true });
  else ready();
})();
