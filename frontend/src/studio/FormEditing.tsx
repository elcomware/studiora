import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { PaidNote } from "./PaidNote";
import { usePaidTools } from "./paidTools";
import { formAround, getNode, setProp, type DNode, type Doc } from "./doc";
import { Icon, type IconName } from "./icons";
import { ItemName, ItemRows } from "./ItemRows";
import { addQuestion, copyQuestion, emailIssue, moveQuestion, nameQuestion, questionsIn, removeQuestion } from "./formQuestions";

const words = {
  en: {
    title: "Questions", name: (n: number) => `Text of question ${n}`, add: "Add question", kind: "Kind of the new question",
    kinds: { "": "One line of text", long: "Several lines of text", email: "Email address", phone: "Phone number", number: "Number", date: "Date", agree: "Box to tick", choice: "Choice of options" },
    texts: { "": "Your question", long: "Message", email: "Email", phone: "Phone", number: "How many?", date: "Date", agree: "I agree", choice: "Choose one" },
    short: "Text", answer: "Kind of answer", help: "Help below the field", needed: "Required", options: "Edit its options",
    confirm: (name: string) => `Remove ${name}?`, drop: "Remove question",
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
    short: "Texte", answer: "Type de réponse", help: "Aide sous le champ", needed: "Obligatoire", options: "Modifier ses options",
    confirm: (name: string) => `Supprimer ${name} ?`, drop: "Supprimer la question",
    answers: "Où vont les réponses", subject: "Nom de ce formulaire", subjectHelp: "L’objet du message que vous recevez.",
    wordpress: "Dans WordPress", wordpressHelp: "Le site vous envoie les réponses par e-mail et n’en garde aucune. L’export contient l’extension Studiora Contact : installez-la, puis indiquez votre adresse dans Réglages, Studiora Contact. D’ici là, les visiteurs voient une courte note à la place du formulaire.",
    thanks: "Affiché après l’envoi", thanksExample: "Merci. Votre message a été envoyé.",
    site: "Sur un site statique", siteHelp: "L’envoi ouvre l’application de messagerie du visiteur avec les réponses, et il envoie le message depuis celle-ci.",
    email: "Votre adresse e-mail", emailHelp: "Tout le monde peut la lire dans la page. Laissez vide pour afficher une note à la place du formulaire.", emailWrong: "Écrivez une adresse comme nom@exemple.org.",
    required: "Une réponse est obligatoire", all: "Toutes les questions et l’envoi…",
  },
};

type Kind = keyof typeof words.en.kinds;
const icons: Record<Kind, IconName> = { "": "heading", long: "paragraph", email: "post", phone: "phone", number: "numbers", date: "calendar", agree: "tick", choice: "choice" };

const kindOf = (question: DNode): Kind => question.type === "choice" ? "choice" : (question.props?.fieldType ?? "") as Kind;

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
  const [adding, setAdding] = useState(false);
  const closed = usePaidTools().state !== "open";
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
  const questions = questionsIn(doc, path);
  return <>
    <fieldset className="named-items">
      <legend>{copy.title}</legend>
      <ItemRows least={1} confirm={copy.confirm} drop={copy.drop}
        rows={questions.map(({ node: question }) => ({ node: question, name: question.props?.text ?? "", icon: icons[kindOf(question)], kind: copy.kinds[kindOf(question)],
          mark: question.props?.fieldRequired === "true" ? copy.needed : undefined }))}
        onMove={(from, to) => edit((current) => moveQuestion(current, path, from, to))}
        onDuplicate={closed ? undefined : (index) => edit((current) => copyQuestion(current, path, index))}
        onRemove={(index) => edit((current) => removeQuestion(current, path, index))}
        body={(index) => {
          const { path: at, node: question } = questions[index];
          const put = (key: string, value: string) => edit((current) => getNode(current, at) === question ? setProp(current, at, key, value) : current);
          return <>
            <ItemName label={copy.short} full={copy.name(index + 1)} value={question.props?.text ?? ""} onChange={(name) => edit((current) => nameQuestion(current, path, index, name))} />
            {question.type === "choice" ? <button type="button" className="small item-row-link" onClick={() => onSelect(at)}>{copy.options}</button> : <>
              <div className="field property-row">
                <label htmlFor={`${id}-kind`}>{copy.answer}</label>
                <select id={`${id}-kind`} value={question.props?.fieldType ?? ""} onChange={(event) => put("fieldType", event.target.value)}>
                  {Object.entries(copy.kinds).filter(([value]) => value !== "choice").map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <div className="field property-row">
                <label htmlFor={`${id}-help`}>{copy.help}</label>
                <input id={`${id}-help`} type="text" value={question.props?.fieldHelp ?? ""} onChange={(event) => put("fieldHelp", event.target.value)} />
              </div>
              <label className="section-pricing-check"><input type="checkbox" checked={question.props?.fieldRequired === "true"}
                onChange={(event) => put("fieldRequired", event.target.checked ? "true" : "")} /> {copy.required}</label>
            </>}
          </>;
        }} />
      {closed ? <PaidNote tool="forms" /> :
        <button type="button" aria-expanded={adding} aria-controls={adding ? `${id}-kinds` : undefined} onClick={() => setAdding(!adding)}><Icon name="new" size={15} /> {copy.add}</button>}
      {adding && !closed && <div className="item-kinds" id={`${id}-kinds`} role="group" aria-label={copy.kind}
        onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); setAdding(false); } }}>
        {(Object.keys(copy.kinds) as Kind[]).map((kind, index) => <button key={kind} type="button" autoFocus={index === 0}
          onClick={() => { setAdding(false); edit((current) => addQuestion(current, path, kind, copy.texts[kind])); }}><Icon name={icons[kind]} size={16} />{copy.kinds[kind]}</button>)}
      </div>}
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
