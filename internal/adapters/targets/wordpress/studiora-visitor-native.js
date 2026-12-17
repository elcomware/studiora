(() => {
  const prefix = "studiora-vlist-";
  const option = (el, field) => [...el.classList].find(c => c.startsWith(prefix+field+"-"))?.slice((prefix+field+"-").length) || "";
  const inline = new Set(["A","ABBR","B","BDI","BR","CITE","CODE","DEL","EM","I","INS","KBD","MARK","S","SAMP","SMALL","SPAN","STRONG","SUB","SUP","U","VAR"]);
  function directTitle(item) {
    const nodes = [...item.childNodes];
    // Availability lists prefix the saved title with a separate status.
    // Match that exact native shape rather than stripping arbitrary bold text.
    const availability = ["included", "excluded", "partial"].some(state => item.classList.contains("studiora-feature-state-" + state));
    if (availability && nodes[0]?.nodeName === "STRONG" && nodes[1]?.nodeType === 3 && nodes[1].textContent.startsWith(": ")) {
      return nodes[1].textContent.slice(2) + inlineTitle(nodes.slice(2));
    }
    return inlineTitle(nodes);
  }
  const inlineTitle = nodes => nodes.map(n => n.nodeType === 3 || inline.has(n.nodeName) ? n.textContent : "").join("");
  for (const list of document.querySelectorAll("ol.studiora-vlist-native,ul.studiora-vlist-native")) {
    const anchor=list.id;
    if (!/^[a-z][a-z0-9-]{0,59}$/.test(anchor)) continue;
    list.dataset.studioraVisitorList="";
    if (list.classList.contains(prefix+"search")) list.dataset.listSearch="true";
    if (list.classList.contains(prefix+"category")) list.dataset.listCategories="true";
    if (list.classList.contains(prefix+"initial")) list.dataset.listInitials="true";
    if (option(list,"batch")) list.dataset.listBatch=option(list,"batch");
    for (const li of list.children) {
      if(li.tagName!=="LI") continue;
      li.dataset.listTitle=directTitle(li);
      const key=option(li,"key"),raw=option(li,"label");
      if(!/^[a-z][a-z0-9-]{0,31}$/.test(key)||!/^(?:[0-9a-f]{2}){1,240}$/.test(raw)) continue;
      try {
        const label=new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(raw.match(/../g),x=>parseInt(x,16)));
        if(!label||[...label].length>60||/\p{Cc}/u.test(label)) continue;
        li.dataset.listCategory=key;
        li.dataset.listCategoryLabel=label;
      } catch {}
    }
  }
})();
