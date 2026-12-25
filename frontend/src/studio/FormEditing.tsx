import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { formAround, getNode, setProp, type DNode, type Doc } from "./doc";
import { NamedItemList } from "./NamedItemList";
import { addQuestion, emailIssue, moveQuestion, nameQuestion, questionsIn, removeQuestion } from "./formQuestions";

const words = {
  en: {
    title: "Questions", name: (n: number) => `Text of question ${n}`, add: "Add question", kind: "Kind of the new question",
    kinds: { "": "One line of text", long: "Several lines of text", email: "Email address", phone: "Phone number", number: "Number", date: "Date", agree: "Box to tick", choice: "Choice of options" },
    texts: { "": "Your question", long: "Message", email: "Email", phone: "Phone", number: "How many?", date: "Date", agree: "I agree", choice: "Choose one" },
    earlier: (name: string) => `Move ${name} earlier`, later: (name: string) => `Move ${name} later`, remove: (name: string) => `Remove ${name}`,
    confirm: (name: string) => `Remove ${name}?`, keep: "Keep it", drop: "Remove question",
    answers: "Where the answers go", subject: "Name of this form", subjectHelp: "The subject of the message you receive.",
    wordpress: "In WordPress", wordpressHelp: "The website emails the answers to you and stores nothing. The export includes the Studiora Contact plugin: install it, then set your address in Settings, Studiora Contact. Until then visitors see a short note instead of the form.",
    thanks: "Shown after sending", thanksExample: "Thank you. Your message was sent.",
    site: "On a static site", siteHelp: "Sending opens the visitor’s own email app with the answers filled in, and they send it from there.",
    email: "Your email address", emailHelp: "Anyone can read it in the page. Leave it empty to show a note instead of the form.", emailWrong: "Write an address like name@example.org.",
    required: "An answer is required", all: "All questions and delivery…",
  },
  fr: {
    title: "Questions", name: (n: number) => `Texte de la question ${n}`, add: "Ajouter une question", kind: "Type de la nouvelle question",
    kinds: { "": "Une ligne de texte", long: "Plusieurs lignes de texte", email: "Adresse e-mail", phone: "Numéro de téléphone", number: "Nombre", date: "Date", agree: "Case à cocher", choice: "Choix parmi des options" },
    texts: { "": "Votre question", long: "Message", email: "E-mail", phone: "Téléphone", number: "Combien ?", date: "Date", agree: "J’accepte", choice: "Choisissez" },
    earlier: (name: string) => `Déplacer ${name} avant`, later: (name: string) => `Déplacer ${name} après`, remove: (name: string) => `Supprimer ${name}`,
    confirm: (name: string) => `Supprimer ${name} ?`, keep: "Conserver", drop: "Supprimer la question",
    answers: "Où vont les réponses", subject: "Nom de ce formulaire", subjectHelp: "L’objet du message que vous recevez.",
    wordpress: "Dans WordPress", wordpressHelp: "Le site vous envoie les réponses par e-mail et n’en garde aucune. L’export contient l’extension Studiora Contact : installez-la, puis indiquez votre adresse dans Réglages, Studiora Contact. D’ici là, les visiteurs voient une courte note à la place du formulaire.",
    thanks: "Affiché après l’envoi", thanksExample: "Merci. Votre message a été envoyé.",
    site: "Sur un site statique", siteHelp: "L’envoi ouvre l’application de messagerie du visiteur avec les réponses, et il envoie le message depuis celle-ci.",
    email: "Votre adresse e-mail", emailHelp: "Tout le monde peut la lire dans la page. Laissez vide pour afficher une note à la place du formulaire.", emailWrong: "Écrivez une adresse comme nom@exemple.org.",
    required: "Une réponse est obligatoire", all: "Toutes les questions et l’envoi…",
  },
};

type Kind = keyof typeof words.en.kinds;

function Line({ label, value, help, placeholder, wrong, most, onChange }: {
  label: string; value: string; help?: string; placeholder?: string; wrong?: { check: (value: string) => boolean; words: string }; most: number; onChange: (value: string) => void;
}) {
  const id = useId();
  // What the design refuses stays in the field until it is right.
  const [draft, setDraft] = useState<string>();
  const issue = draft !== undefined && !!wrong?.check(draft.trim());
  const note = issue ? wrong!.words : help;
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    <input id={id} type="text" value={draft ?? value} maxLength={most} placeholder={placeholder} aria-invalid={issue} aria-describedby={note ? `${id}-help` : undefined}
      onChange={(event) => { const next = event.target.value; setDraft(next); if (!wrong?.check(next.trim())) onChange(next.trim()); }}
      onBlur={() => { if (!issue) setDraft(undefined); }} />
    {note && <p className="muted small" id={`${id}-help`} role={issue ? "alert" : undefined}>{note}</p>}
  </div>;
}

export function FormEditing({ path, node, doc, latest, onChange, onSelect }: {
  path: string; node: DNode; doc: Doc; latest: () => Doc | null; onChange: (doc: Doc, select?: string) => void; onSelect: (path: string) => void;
}) {
  const id = useId();
  const { locale } = useText();
  const copy = words[locale];
  const [kind, setKind] = useState<Kind>("");
  const edit = (change: (doc: Doc) => Doc | null) => {
    const current = latest();
    if (!current || getNode(current, path)?.type !== node.type) return;
    const next = change(current);
    if (next && next !== current) onChange(next, path);
  };
  const set = (key: string) => (value: string) => edit((current) => setProp(current, path, key, value));
  if (node.type === "form-field") return <>
    <div className="field compact">
      <label className="section-pricing-check"><input type="checkbox" checked={node.props?.fieldRequired === "true"}
        onChange={(event) => set("fieldRequired")(event.target.checked ? "true" : "")} /> {copy.required}</label>
    </div>
    <div className="field"><button type="button" className="small" onClick={() => onSelect(formAround(doc, path))}>{copy.all}</button></div>
  </>;
  return <>
    <fieldset className="named-items">
      <legend>{copy.title}</legend>
      <NamedItemList items={questionsIn(doc, path).map((question) => question.node)} least={1} copy={copy}
        onAdd={() => edit((current) => addQuestion(current, path, kind, copy.texts[kind]))}
        onName={(index, name) => edit((current) => nameQuestion(current, path, index, name))}
        onMove={(index, delta) => edit((current) => moveQuestion(current, path, index, delta))}
        onRemove={(index) => edit((current) => removeQuestion(current, path, index))}>
        <div className="field">
          <label htmlFor={`${id}-kind`}>{copy.kind}</label>
          <select id={`${id}-kind`} value={kind} onChange={(event) => setKind(event.target.value as Kind)}>
            {Object.entries(copy.kinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      </NamedItemList>
    </fieldset>
    <fieldset className="named-items">
      <legend>{copy.answers}</legend>
      <Line label={copy.subject} value={node.props?.formName ?? ""} help={copy.subjectHelp} most={80} onChange={set("formName")} />
      <p><strong>{copy.wordpress}</strong></p>
      <p className="muted small">{copy.wordpressHelp}</p>
      <Line label={copy.thanks} value={node.props?.formThanks ?? ""} placeholder={copy.thanksExample} most={300} onChange={set("formThanks")} />
      <p><strong>{copy.site}</strong></p>
      <p className="muted small">{copy.siteHelp}</p>
      <Line label={copy.email} value={node.props?.formEmail ?? ""} help={copy.emailHelp} most={254} wrong={{ check: emailIssue, words: copy.emailWrong }} onChange={set("formEmail")} />
    </fieldset>
  </>;
}
