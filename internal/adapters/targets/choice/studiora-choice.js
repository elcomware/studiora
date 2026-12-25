(() => {
  const suffix = (element, prefix) => [...element.classList].find((name) => name.startsWith(prefix))?.slice(prefix.length) ?? "";
  // WordPress keeps a choice as a paragraph and a list, which its editor knows.
  [...document.querySelectorAll("div.studiora-choice")].forEach((root, at) => {
    const items = [...root.querySelectorAll(":scope > .studiora-options > li")];
    if (!items.length) return;
    const field = document.createElement("fieldset");
    for (const { name, value } of root.attributes) field.setAttribute(name, value);
    field.dataset.choice = suffix(root, "studiora-name-");
    const legend = document.createElement("legend");
    legend.className = "studiora-choice-label";
    legend.append(...(root.querySelector(":scope > .studiora-choice-label")?.childNodes ?? []));
    const options = document.createElement("div");
    options.className = "studiora-options";
    for (const item of items) {
      const option = document.createElement("label");
      option.className = item.className;
      option.classList.add("studiora-option");
      const input = document.createElement("input");
      input.type = "radio";
      input.name = `studiora-choice-${at}`;
      input.value = suffix(item, "studiora-value-") || item.textContent.trim();
      input.defaultChecked = item.classList.contains("is-chosen");
      const words = document.createElement("span");
      words.append(...item.childNodes);
      option.append(input, words);
      options.append(option);
    }
    field.append(legend, options);
    root.replaceWith(field);
  });

  const fields = "fieldset.studiora-choice";
  // An answer already in this page's address is picked here too.
  const given = new URLSearchParams(location.search);
  for (const field of document.querySelectorAll(fields)) {
    const answer = given.get(field.dataset.choice);
    const input = answer !== null && [...field.querySelectorAll("input")].find(({ value }) => value === answer);
    if (input) input.checked = true;
  }
  // A link takes the answers of the closest section that has any.
  const links = [];
  for (const link of document.querySelectorAll("a.studiora-sends-choices, .studiora-sends-choices a")) {
    const written = link.getAttribute("href") ?? "";
    if (!written || written.startsWith("#") || !/^(https?|file):$/.test(link.protocol)) continue;
    let section = link.parentElement;
    while (section && !section.querySelector(fields)) section = section.parentElement;
    if (section) links.push({ link, section, address: link.href });
  }
  const send = () => {
    for (const { link, section, address } of links) {
      const url = new URL(address);
      for (const field of section.querySelectorAll(fields)) {
        const input = field.querySelector("input:checked");
        if (input) url.searchParams.set(field.dataset.choice, input.value);
      }
      link.href = url.href;
    }
  };
  send();
  document.addEventListener("change", send);
  // Going back restores what was picked without a change event.
  window.addEventListener("pageshow", send);
})();
