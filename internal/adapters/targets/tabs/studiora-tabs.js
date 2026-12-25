(() => {
  let made = 0;
  const name = (kind) => {
    let id;
    do id = `studiora-${kind}-${++made}`; while (document.getElementById(id));
    return id;
  };
  const groups = [];
  for (const root of document.querySelectorAll(".studiora-tabs")) {
    const sections = [...root.children].filter((element) => element.matches("details.studiora-tab"));
    if (!sections.length) continue;
    const list = document.createElement("div");
    list.className = "studiora-tab-list";
    list.setAttribute("role", "tablist");
    const first = Math.max(0, sections.findIndex((section) => section.open));
    const tabs = sections.map((section) => {
      const summary = section.querySelector(":scope > summary");
      const panel = document.createElement("div");
      for (const { name: key, value } of section.attributes) if (key !== "open" && key !== "name") panel.setAttribute(key, value);
      const label = document.createElement("button");
      label.type = "button";
      label.className = "studiora-tab-label";
      label.id = name("tab");
      label.textContent = summary ? summary.textContent : "";
      label.setAttribute("role", "tab");
      panel.id ||= name("panel");
      panel.tabIndex = 0;
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", label.id);
      label.setAttribute("aria-controls", panel.id);
      summary?.remove();
      panel.append(...section.childNodes);
      section.replaceWith(panel);
      list.append(label);
      return { label, panel };
    });
    root.prepend(list);
    const show = (chosen) => {
      tabs.forEach(({ label, panel }, index) => {
        label.setAttribute("aria-selected", String(index === chosen));
        label.tabIndex = index === chosen ? 0 : -1;
        panel.hidden = index !== chosen;
      });
    };
    // What was hidden may have measured itself at no width at all.
    const pick = (chosen) => { show(chosen); window.dispatchEvent(new Event("resize")); };
    const stacked = () => getComputedStyle(list).flexDirection === "column";
    // A row that does not fit scrolls, and fades where more tabs follow.
    const fade = () => list.classList.toggle("has-more", list.scrollWidth - list.clientWidth - Math.abs(list.scrollLeft) > 2);
    const turn = () => { list.setAttribute("aria-orientation", stacked() ? "vertical" : "horizontal"); fade(); };
    list.addEventListener("scroll", fade, { passive: true });
    tabs.forEach(({ label }, index) => label.addEventListener("click", () => pick(index)));
    list.addEventListener("keydown", (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const at = tabs.findIndex(({ label }) => label === document.activeElement);
      const rtl = getComputedStyle(list).direction === "rtl";
      const [back, on] = stacked() ? ["ArrowUp", "ArrowDown"] : rtl ? ["ArrowRight", "ArrowLeft"] : ["ArrowLeft", "ArrowRight"];
      const to = { [back]: at - 1, [on]: at + 1, Home: 0, End: -1 }[event.key];
      if (at < 0 || to === undefined) return;
      event.preventDefault();
      const next = (to + tabs.length) % tabs.length;
      pick(next);
      tabs[next].label.focus();
    });
    show(first);
    turn();
    window.addEventListener("resize", turn);
    groups.push({ tabs, pick });
  }
  // A link to something inside a tab opens that tab, and those around it.
  const follow = () => {
    let target;
    try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { /* not an anchor */ }
    if (!target) return;
    let opened = false;
    for (const { tabs, pick } of groups) {
      const index = tabs.findIndex(({ panel }) => panel.contains(target));
      if (index >= 0 && tabs[index].panel.hidden) { pick(index); opened = true; }
    }
    if (opened) target.scrollIntoView();
  };
  follow();
  window.addEventListener("hashchange", follow);
})();
