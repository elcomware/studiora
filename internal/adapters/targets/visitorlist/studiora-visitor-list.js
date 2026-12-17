(() => {
  const lists = [...document.querySelectorAll("ol[data-studiora-visitor-list], ul[data-studiora-visitor-list]")];
  const identities = new Map(lists.map(list => [list.id, 0]));
  for (const element of document.querySelectorAll("[id]")) {
    if (identities.has(element.id)) identities.set(element.id, identities.get(element.id) + 1);
  }

  const copy = {
    en: { search:"Search this list", category:"Category", initial:"Initial", all:"All", reset:"Clear filters", more:"Show more",
      group:"List options", empty:"No matching items", count:(shown,count)=>`${shown} of ${count} items` },
    fr: { search:"Rechercher dans la liste", category:"Catégorie", initial:"Initiale", all:"Tout", reset:"Effacer les filtres", more:"Afficher plus",
      group:"Options de la liste", empty:"Aucun élément correspondant", count:(shown,count)=>`${shown} éléments sur ${count}` },
    ar: { search:"ابحث في القائمة", category:"الفئة", initial:"الحرف الأول", all:"الكل", reset:"مسح عوامل التصفية", more:"عرض المزيد",
      group:"خيارات القائمة", empty:"لا توجد نتائج مطابقة", count:(shown,count)=>`${shown} من ${count} عناصر` },
  };
  let locale = "en";
  try { locale = Intl.getCanonicalLocales(document.documentElement.lang || "en")[0] || "en"; } catch {}
  const language = locale.split("-")[0];
  const words = copy[language] || copy.en;
  const numbers = new Intl.NumberFormat(locale);
  const collator = new Intl.Collator(locale);
  const fold = value => {
    const base = String(value).normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase(locale);
    return (language === "ar" ? base.replace(/[\u0640\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, "") : base).trim();
  };
  const chars = value => Array.from((value || "").slice(0, 240)).slice(0, 120).join("");
  const initial = value => Array.from(value)[0] || "";

  for (const list of lists) {
    const id = list.id;
    // The same source ID can repeat across a composed template and page.
    // Even an ordinary non-list element with that ID makes the action ambiguous.
    if (!/^[a-z][a-z0-9-]{0,59}$/.test(id) || identities.get(id) !== 1) continue;
    const rows = [...list.children].filter(li => li.tagName === "LI").map(li => ({
      li, title:fold(li.dataset.listTitle || ""), category:li.dataset.listCategory || "", label:li.dataset.listCategoryLabel || "",
    }));
    if (!rows.length) continue;
    const searchable = list.dataset.listSearch === "true";
    const categories = new Map();
    if (list.dataset.listCategories === "true") {
      for (const {category, label} of rows) {
        if (/^[a-z][a-z0-9-]{0,31}$/.test(category) && label && !categories.has(category)) categories.set(category,label);
      }
    }
    const initials = list.dataset.listInitials === "true"
      ? new Set(rows.map(row => initial(row.title)).filter(letter => /^\p{L}$/u.test(letter))) : new Set();
    const batch = /^[1-9]\d?$/.test(list.dataset.listBatch || "") ? Math.min(50, Number(list.dataset.listBatch)) : 0;
    const pagination = batch > 0 && rows.length > batch;
    if (!searchable && !categories.size && !initials.size && !pagination) continue;

    const widget = document.createElement("div");
    widget.className = "studiora-visitor-list";
    const tools = document.createElement("div");
    tools.className = "studiora-list-tools";
    tools.dataset.listTools = id;
    tools.setAttribute("role", "group");
    tools.setAttribute("aria-label", words.group);
    const field = (label, control) => {
      const wrap = document.createElement("label");
      const caption = document.createElement("span");
      caption.textContent = label;
      control.setAttribute("aria-controls", id);
      wrap.append(caption, control);
      tools.append(wrap);
      return control;
    };
    const options = (label, entries) => {
      const select = document.createElement("select");
      for (const [value, text] of [["", words.all], ...entries]) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = text;
        select.append(option);
      }
      return field(label, select);
    };
    const button = label => {
      const control = document.createElement("button");
      control.type = "button";
      control.textContent = label;
      control.setAttribute("aria-controls", id);
      return control;
    };
    let search;
    if (searchable) {
      search = document.createElement("input");
      search.type = "search";
      search.maxLength = 120;
      search.dir = "auto";
      field(words.search, search);
    }
    const category = categories.size ? options(words.category, [...categories].sort((a,b)=>collator.compare(a[1],b[1]))) : null;
    const letter = initials.size ? options(words.initial, [...initials].sort(collator.compare).map(x=>[x.toLocaleUpperCase(locale),x.toLocaleUpperCase(locale)])) : null;
    const reset = search || category || letter ? button(words.reset) : null;
    if (reset) tools.append(reset);
    const more = pagination ? button(words.more) : null;
    if (more) {
      more.className = "studiora-list-more";
      more.dataset.listMore = id;
    }
    const status = document.createElement("p");
    status.className = "studiora-list-status";
    status.setAttribute("role", "status");

    if (list.tagName === "OL") {
      let next = list.hasAttribute("start") ? list.start : list.reversed ? rows.length : 1;
      for (const {li} of rows) {
        if (li.hasAttribute("value")) next = li.value;
        else li.value = next;
        next += list.reversed ? -1 : 1;
      }
    }
    list.before(widget);
    widget.append(tools, status, list);
    if (more) widget.append(more);

    const key = name => `${id}-${name}`;
    const lastPage = pagination ? Math.ceil(rows.length / batch) : 1;
    function fromURL() {
      const params = new URL(location.href).searchParams;
      const c = params.get(key("category")) || "";
      const l = fold(chars(params.get(key("letter"))));
      const p = params.get(key("page")) || "";
      return { q:search ? chars(params.get(key("q"))) : "",
        category:categories.has(c) ? c : "", first:initials.has(l) ? l.toLocaleUpperCase(locale) : "",
        page:pagination && /^[1-9]\d{0,3}$/.test(p) ? Math.min(Number(p),lastPage) : 1 };
    }
    let state = fromURL();
    function show() {
      if (search && search.value !== state.q) search.value = state.q;
      if (category) category.value = state.category;
      if (letter) letter.value = state.first;
      const tokens = fold(state.q).split(/\s+/u).filter(Boolean);
      const first = fold(state.first);
      const hits = rows.filter(row => (!state.category || row.category === state.category) &&
        (!first || row.title.startsWith(first)) && tokens.every(word=>row.title.includes(word)));
      const visible = pagination ? hits.slice(0, state.page * batch) : hits;
      const showing = new Set(visible);
      const active = document.activeElement;
      const concealedFocus = rows.some(row => !showing.has(row) && row.li.contains(active));
      for (const row of rows) row.li.hidden = !showing.has(row);
      if (more) more.hidden = visible.length >= hits.length;
      status.textContent = hits.length ? words.count(numbers.format(visible.length), numbers.format(hits.length)) : words.empty;
      if (concealedFocus) (search || category || letter || more)?.focus();
      return visible;
    }

    function write(method) {
      const target = new URL(location.href);
      const values = [["q", state.q], ["category",state.category], ["letter",state.first], ["page",state.page > 1 ? String(state.page) : ""]];
      for (const [name,value] of values) {
        if (value) target.searchParams.set(key(name),value);
        else target.searchParams.delete(key(name));
      }
      if (target.href !== location.href) history[method](history.state, "", target);
    }

    function update(patch, method = "pushState") {
      state = {...state, page:1, ...patch};
      write(method);
      return show();
    }
    search?.addEventListener("input", ()=>update({q:chars(search.value)}, "replaceState"));
    category?.addEventListener("change", ()=>update({category:category.value}));
    letter?.addEventListener("change", ()=>update({first:letter.value}));
    reset?.addEventListener("click", ()=>update({q:"",category:"",first:""}));
    more?.addEventListener("click", () => {
      const next = state.page * batch;
      const shown = update({page:Math.min(state.page + 1,lastPage)});
      const firstNew = shown[next]?.li;
      if (firstNew && more.hidden) {
        if (!firstNew.hasAttribute("tabindex")) firstNew.tabIndex = -1;
        firstNew.focus();
      }
    });
    addEventListener("popstate", () => { state=fromURL(); show(); });
    show();
  }
})();
