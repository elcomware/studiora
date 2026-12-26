(() => {
  const words = {
    en: { open: "Open photo", viewer: "Photo viewer", previous: "Previous", next: "Next", close: "Close photo", original: "Open full picture", photo: "Photo" },
    fr: { open: "Ouvrir la photo", viewer: "Visionneuse de photos", previous: "Précédente", next: "Suivante", close: "Fermer la photo", original: "Ouvrir l’image entière", photo: "Photo" },
    pt: { open: "Abrir a fotografia", viewer: "Visualizador de fotografias", previous: "Anterior", next: "Seguinte", close: "Fechar a fotografia", original: "Abrir a imagem completa", photo: "Fotografia" },
    es: { open: "Abrir la foto", viewer: "Visor de fotos", previous: "Anterior", next: "Siguiente", close: "Cerrar la foto", original: "Abrir la imagen completa", photo: "Foto" },
    ar: { open: "فتح الصورة", viewer: "عارض الصور", previous: "السابقة", next: "التالية", close: "إغلاق الصورة", original: "فتح الصورة كاملة", photo: "صورة" },
  };
  const colors = ["--viewer-background", "--viewer-color", "--viewer-accent", "--viewer-mat"];
  const spoken = "p, h1, h2, h3, h4, h5, h6, figcaption, blockquote, li";
  const make = (tag, name, text) => {
    const element = document.createElement(tag);
    if (name) element.className = name;
    if (text) element.textContent = text;
    return element;
  };
  const drawn = (path) => {
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    const line = document.createElementNS(icon.namespaceURI, "path");
    line.setAttribute("d", path);
    icon.append(line);
    return icon;
  };
  const said = (element) => element.textContent.replace(/\s+/g, " ").trim();
  const shown = (element) => element.getClientRects().length > 0;

  document.querySelectorAll(".studiora-viewer").forEach((group) => {
    // A photo that is a link keeps leading where it leads, except in a Gallery
    // section, whose links open the photo itself.
    const linked = (photo) => photo.closest("a, button, summary, label");
    const photos = [...group.querySelectorAll("img")].filter((photo) =>
      photo.closest(".studiora-viewer") === group && (!linked(photo) || linked(photo).matches("[data-gallery-open]")));
    const dialog = make("dialog", "studiora-viewer-dialog");
    if (!photos.length || typeof dialog.showModal !== "function") return;
    const page = group.closest("[lang]");
    const language = page ? page.lang : "en";
    const word = words[language.toLowerCase().split("-")[0]] || words.en;
    const rtl = getComputedStyle(group).direction === "rtl";
    const look = ["panel", "wide", "toolbar", "simple"].find((name) => group.classList.contains("studiora-viewer-" + name)) || "panel";

    // A photo's card is the largest box that holds this photo and no other.
    // Its words name the photo: the largest text is the title, and what comes
    // after it describes it.
    const items = photos.map((photo, index) => {
      let card = photo;
      while (card.parentElement !== group && photos.every((other) => other === photo || !card.parentElement.contains(other))) card = card.parentElement;
      const texts = card === photo ? [] : [...card.querySelectorAll(spoken)].filter((text) => said(text) && !text.querySelector(spoken));
      const sizes = texts.map((text) => parseFloat(getComputedStyle(text).fontSize) || 0);
      const top = sizes.indexOf(Math.max(...sizes));
      const alt = photo.alt.trim();
      const title = texts.length ? said(texts[top]) : alt || `${word.photo} ${index + 1}`;
      const rest = texts.slice(top + 1).map(said).filter((text) => text !== title).join(" · ");
      return { photo, card, texts, title, text: rest || (alt !== title ? alt : "") };
    });

    dialog.classList.add("is-viewer-" + look);
    dialog.lang = language;
    dialog.dir = rtl ? "rtl" : "ltr";
    const style = getComputedStyle(group);
    for (const color of colors) {
      const value = style.getPropertyValue(color).trim();
      if (value) dialog.style.setProperty(color, value);
    }
    const button = (name, label, path, act) => {
      const element = make("button", "viewer-" + name);
      element.type = "button";
      element.append(drawn(path), make("span", "", label));
      element.addEventListener("click", act);
      return element;
    };
    const count = make("span", "viewer-count");
    const picture = make("img", "viewer-picture");
    const named = make("div", "viewer-words");
    const title = make(look === "panel" || look === "wide" ? "h2" : "p", "viewer-title"), text = make("p", "viewer-text");
    named.setAttribute("aria-live", "polite");
    named.append(title, text);
    const original = make("a", "viewer-original", word.original);
    original.target = "_blank";
    original.rel = "noopener";
    const previous = button("previous", word.previous, "M19 12H5m6-6-6 6 6 6", () => show(at - 1));
    const next = button("next", word.next, "M5 12h14m-6-6 6 6-6 6", () => show(at + 1));
    const close = button("close", word.close, "m6 6 12 12M18 6 6 18", () => dialog.close());
    if (group.classList.contains("studiora-viewer-original")) dialog.append(original);
    dialog.append(count, previous, next, close, picture, named);
    document.body.append(dialog);

    // The largest file the page offers for a photo. A lazy photo further down
    // has not loaded yet, so its addresses are read, not its state.
    const largest = (photo) => {
      let best = photo.src, width = 0;
      for (const [, address, size] of (photo.getAttribute("srcset") || "").matchAll(/(\S+)\s+(\d+)w/g)) {
        if (Number(size) > width) { width = Number(size); best = new URL(address, document.baseURI).href; }
      }
      return best;
    };
    let walk = items, at = 0, opener = null;
    const show = (index) => {
      at = (index + walk.length) % walk.length;
      const item = walk[at], number = `${at + 1} / ${walk.length}`, several = walk.length > 1;
      picture.src = original.href = largest(item.photo);
      picture.alt = item.photo.alt;
      dialog.setAttribute("aria-label", `${word.viewer}: ${item.title}`);
      const inline = several && (look === "toolbar" || look === "wide");
      title.textContent = inline && look === "toolbar" ? `${item.title} · ${number}` : item.title;
      text.textContent = inline && look === "wide" ? [number, item.text].filter(Boolean).join(" · ") : item.text;
      text.hidden = !text.textContent;
      count.textContent = several && !inline ? number : "";
      previous.hidden = next.hidden = !several;
      if (several) new Image().src = largest(walk[(at + 1) % walk.length].photo);
    };
    const open = (item, trigger) => {
      walk = items.filter((other) => other === item || shown(other.photo));
      opener = trigger;
      show(walk.indexOf(item));
      dialog.showModal();
      close.focus();
    };
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener("close", () => {
      picture.removeAttribute("src");
      if (opener && opener.isConnected) opener.focus();
    });
    dialog.addEventListener("keydown", (event) => {
      if (walk.length < 2 || event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      show(at + ((event.key === "ArrowRight") !== rtl ? 1 : -1));
    });
    let from = null;
    picture.addEventListener("pointerdown", (event) => { from = event.pointerType === "touch" ? { x: event.clientX, y: event.clientY } : null; });
    picture.addEventListener("pointercancel", () => { from = null; });
    picture.addEventListener("pointerup", (event) => {
      if (!from || walk.length < 2) return;
      const x = event.clientX - from.x, y = event.clientY - from.y;
      from = null;
      if (Math.abs(x) >= 45 && Math.abs(x) > Math.abs(y)) show(at + ((x < 0) !== rtl ? 1 : -1));
    });

    const places = typeof ResizeObserver === "function" && group.classList.contains("studiora-viewer-sign") ? new Map() : null;
    const watch = places && new ResizeObserver((entries) => entries.forEach(({ target }) => places.get(target)?.()));
    for (const item of items) {
      const { photo, card, texts } = item;
      const link = linked(photo), trigger = link || photo;
      if (!link) {
        photo.tabIndex = 0;
        photo.setAttribute("role", "button");
        photo.setAttribute("aria-label", `${word.open}: ${item.title}`);
        photo.addEventListener("keydown", (event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          open(item, trigger);
        });
      }
      trigger.setAttribute("aria-haspopup", "dialog");
      // A short label under a photo opens it too; an article beside one does not.
      const whole = card !== photo && !link && !card.querySelector("a, button, input, select, textarea, summary, video, audio, iframe") &&
        texts.length <= 3 && texts.reduce((sum, part) => sum + said(part).length, 0) <= 200;
      const target = whole ? card : trigger;
      target.classList.add("studiora-viewer-opens");
      target.addEventListener("click", (event) => {
        if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        if (event.target !== photo && String(getSelection())) return;
        event.preventDefault();
        open(item, trigger);
      });
      if (!places) continue;
      const box = photo.parentElement, sign = make("span", "studiora-viewer-mark");
      if (getComputedStyle(box).position === "static") box.style.position = "relative";
      sign.setAttribute("aria-hidden", "true");
      sign.append(drawn("M7 7h10v10M7 17 17 7"));
      box.append(sign);
      places.set(photo, () => {
        sign.style.left = photo.offsetLeft + (rtl ? 0 : photo.offsetWidth) + "px";
        sign.style.top = photo.offsetTop + photo.offsetHeight + "px";
      });
      watch.observe(photo);
      watch.observe(box);
      places.set(box, places.get(photo));
    }
  });
})();
