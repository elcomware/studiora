(() => {
  // A static page has nowhere to receive answers, so they go into a message
  // that the visitor sends from their own email app.
  const answer = (field) => {
    const input = field.querySelector("input:checked") ?? field.querySelector("input:not([type=radio]), textarea");
    if (!input || (input.type === "checkbox" && !input.checked)) return "–";
    return input.type === "checkbox" ? "✓" : input.value.trim() || "–";
  };
  for (const form of document.querySelectorAll("form.studiora-form-body[data-subject]")) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const lines = [...form.querySelectorAll(".studiora-field, fieldset.studiora-choice")].map((field) => {
        const label = field.querySelector(".studiora-field-label, .studiora-choice-label").textContent.trim();
        const words = answer(field);
        const asked = /[?:؟]$/.test(label) ? label : `${label}:`;
        return words.includes("\n") ? `${asked}\n${words}\n` : `${asked} ${words}`;
      });
      const body = lines.join("\n").replace(/\r?\n/g, "\r\n");
      location.href = `${form.getAttribute("action")}?subject=${encodeURIComponent(form.dataset.subject)}&body=${encodeURIComponent(body)}`;
    });
  }
})();
