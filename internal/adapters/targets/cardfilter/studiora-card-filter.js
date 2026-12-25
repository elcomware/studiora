(() => {
  const words = {
    en: { all: "All", group: "Filter" }, fr: { all: "Tout", group: "Filtrer" }, pt: { all: "Tudo", group: "Filtrar" },
    es: { all: "Todo", group: "Filtrar" }, ar: { all: "الكل", group: "تصفية" },
  };
  // Labels are class names: the prefix, then the text's bytes in hexadecimal.
  const read = (element, prefix) => [...element.classList].filter((name) => name.startsWith(prefix)).map((name) => {
    const bytes = (name.slice(prefix.length).match(/../g) || []).map((pair) => parseInt(pair, 16));
    return new TextDecoder().decode(new Uint8Array(bytes));
  });
  const labelled = "studiora-filter-label-";
  for (const group of document.querySelectorAll(".studiora-filter")) {
    const items = [...group.children].map((element) => {
      // A button or photo can sit inside a wrapper of its own.
      const owner = [element, ...element.querySelectorAll(`[class*="${labelled}"]`)].find((part) =>
        read(part, labelled).length && part.parentElement.closest(".studiora-filter") === group);
      return { element, labels: owner ? read(owner, labelled) : [] };
    });
    const labels = [...new Set(items.flatMap((item) => item.labels))];
    if (labels.length < 2) continue;
    const page = group.closest("[lang]");
    const word = words[(page ? page.lang : "en").toLowerCase().split("-")[0]] || words.en;
    const bar = document.createElement("div");
    bar.className = "studiora-filter-buttons";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", word.group);
    const choose = (chosen, picked) => {
      for (const button of bar.children) button.setAttribute("aria-pressed", String(button === picked));
      // What carries no label, such as a heading, always stays.
      for (const { element, labels } of items) element.toggleAttribute("data-studiora-filtered", !!chosen && labels.length > 0 && !labels.includes(chosen));
    };
    for (const label of ["", ...labels]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label || read(group, "studiora-filter-all-")[0] || word.all;
      button.addEventListener("click", () => choose(label, button));
      bar.append(button);
    }
    // Buttons go right above the first element they act on.
    group.insertBefore(bar, items.find((item) => item.labels.length).element);
    choose("", bar.firstElementChild);
  }
})();
