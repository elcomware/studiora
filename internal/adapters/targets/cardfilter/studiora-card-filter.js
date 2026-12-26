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
  const labelled = "studiora-filter-label-", shows = "studiora-filter-show-";
  for (const group of document.querySelectorAll(".studiora-filter")) {
    const items = [...group.children].map((element) => {
      // A button or photo can sit inside a wrapper of its own.
      const owner = [element, ...element.querySelectorAll(`[class*="${labelled}"]`)].find((part) =>
        read(part, labelled).length && part.parentElement.closest(".studiora-filter") === group);
      return { element, labels: owner ? read(owner, labelled) : [] };
    });
    const labels = [...new Set(items.flatMap((item) => item.labels))];
    // The author's own buttons and counting text are the nearest ones around
    // the group, unless they lie past another filtered group.
    const near = (selector) => {
      for (let place = group.parentElement; place && place.querySelectorAll(".studiora-filter").length < 2; place = place.parentElement) {
        const found = place.querySelectorAll(selector);
        if (found.length) return [...found];
      }
      return [];
    };
    const counters = near(".studiora-filter-count");
    // What stays moves together as the whole group was laid out: the same space
    // between neighbours, and the space above that its new line had.
    const cards = items.filter(({ labels }) => labels.length).map(({ element }) => element);
    const above = (element) => parseFloat(getComputedStyle(element).marginTop) || 0;
    const line = (element) => Math.round(element.getBoundingClientRect().top - above(element));
    const settle = () => {
      const hidden = cards.filter((element) => element.hasAttribute("data-studiora-filtered"));
      hidden.forEach((element) => element.removeAttribute("data-studiora-filtered"));
      cards.forEach((element) => element.style.removeProperty("margin-top"));
      group.style.removeProperty("justify-content");
      group.style.removeProperty("column-gap");
      if (!hidden.length) return;
      const first = above(cards[0]), later = above(cards[cards.length - 1]);
      const spread = getComputedStyle(group), row = spread.display.endsWith("flex") && spread.flexDirection === "row" && spread.justifyContent.startsWith("space-");
      const spaces = row ? cards.slice(1).flatMap((element, index) => {
        const one = cards[index].getBoundingClientRect(), two = element.getBoundingClientRect();
        return line(cards[index]) === line(element) ? [Math.max(two.left - one.right, one.left - two.right)] : [];
      }) : [];
      hidden.forEach((element) => element.setAttribute("data-studiora-filtered", ""));
      if (spaces.length) {
        group.style.setProperty("justify-content", "flex-start", "important");
        group.style.setProperty("column-gap", Math.max(0, Math.floor(Math.min(...spaces) * 10 - 1) / 10) + "px", "important");
      }
      const left = cards.filter((element) => !hidden.includes(element)), lines = left.map(line);
      left.forEach((element, index) => element.style.setProperty("margin-top", (lines[index] === lines[0] ? first : later) + "px", "important"));
    };
    let width = 0;
    if (typeof ResizeObserver === "function") new ResizeObserver(([entry]) => {
      if (width && width !== entry.contentRect.width && cards.some((element) => element.hasAttribute("data-studiora-filtered"))) settle();
      width = entry.contentRect.width;
    }).observe(group);
    const filter = (chosen) => {
      // What carries no label, such as a heading, always stays.
      for (const { element, labels } of items) element.toggleAttribute("data-studiora-filtered", !!chosen && labels.length > 0 && !labels.includes(chosen));
      settle();
      const left = items.filter(({ element, labels }) => labels.length && !element.hasAttribute("data-studiora-filtered")).length;
      for (const counter of counters) {
        // Only the number changes, in the text that holds it.
        const texts = document.createTreeWalker(counter, NodeFilter.SHOW_TEXT);
        while (texts.nextNode()) if (/\d+/.test(texts.currentNode.data)) { texts.currentNode.data = texts.currentNode.data.replace(/\d+/, left); break; }
      }
    };
    const own = near(`[class*="${shows}"]`).map((element) => ({ element: element.matches("a, button") ? element : element.querySelector("a, button"), label: read(element, shows)[0] })).filter((button) => button.element);
    if (own.length) {
      // The button that shows everything (else the first) starts chosen, and is
      // drawn as a chosen button; the others show how one at rest looks.
      const first = own.find((button) => button.label === "*") || own[0];
      const other = own.find((button) => button !== first);
      const parts = ["background-color", "color", "border-top-color", "border-right-color", "border-bottom-color", "border-left-color"];
      const looks = [first, other || first].map(({ element }) => { const style = getComputedStyle(element); return parts.map((part) => style.getPropertyValue(part)); });
      const choose = (picked) => {
        for (const button of own) {
          const on = button === picked;
          button.element.setAttribute("aria-pressed", String(on));
          parts.forEach((part, index) => {
            if (on === (button === first)) button.element.style.removeProperty(part);
            else button.element.style.setProperty(part, looks[on ? 0 : 1][index]);
          });
        }
        filter(picked.label === "*" ? "" : picked.label);
      };
      for (const button of own) {
        const { element } = button;
        if (element.matches("a")) {
          element.removeAttribute("href");
          element.setAttribute("role", "button");
          element.tabIndex = 0;
          element.style.cursor = "pointer";
          element.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); choose(button); } });
        }
        element.addEventListener("click", (event) => { event.preventDefault(); choose(button); });
      }
      choose(first);
      continue;
    }
    if (labels.length < 2) continue;
    const page = group.closest("[lang]");
    const word = words[(page ? page.lang : "en").toLowerCase().split("-")[0]] || words.en;
    const bar = document.createElement("div");
    bar.className = "studiora-filter-buttons";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", word.group);
    const choose = (chosen, picked) => {
      for (const button of bar.children) button.setAttribute("aria-pressed", String(button === picked));
      filter(chosen);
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
