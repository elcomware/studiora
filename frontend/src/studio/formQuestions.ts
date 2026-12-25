import { duplicate, formatPath, getNode, insert, parsePath, remove, setProp, spec, updateNode, type DNode, type Doc } from "./doc";

// The questions of a form: its fields and choices, however deep its columns
// and groups hold them, in the order visitors meet them.
export type Question = { path: string; node: DNode };

export function questionsIn(doc: Doc, form: string): Question[] {
  const found: Question[] = [];
  const visit = (path: string) => getNode(doc, path)?.children?.forEach((node, index) => {
    const at = `${path}/${index}`;
    if (node.type === "form-field" || node.type === "choice") found.push({ path: at, node });
    else visit(at);
  });
  visit(form);
  return found;
}

/** Takes a question to another's place. The places stay where the columns and
 * groups have them, and the questions between move along by one. */
export function moveQuestion(doc: Doc, form: string, from: number, to: number): Doc {
  const questions = questionsIn(doc, form), order = questions.map(({ node }) => node);
  if (from === to || !order[from] || !order[to]) return doc;
  order.splice(to, 0, ...order.splice(from, 1));
  return questions.reduce((next, { path, node }, at) => order[at] === node ? next : updateNode(next, path, () => order[at]), doc);
}

export const copyQuestion = (doc: Doc, form: string, index: number): Doc | null => {
  const question = questionsIn(doc, form)[index];
  const copy = question && duplicate(doc, question.path);
  // Each choice sends its answer under a name of its own.
  return copy ? question.node.type === "choice" ? setProp(copy.doc, copy.path, "choiceName", spec("choice")!.make(doc).props?.choiceName ?? "") : copy.doc : null;
};

export const nameQuestion = (doc: Doc, form: string, index: number, name: string): Doc => {
  const question = questionsIn(doc, form)[index];
  return question && name.trim() ? setProp(doc, question.path, "text", name) : doc;
};

export const removeQuestion = (doc: Doc, form: string, index: number): Doc => {
  const question = questionsIn(doc, form)[index];
  return question ? remove(doc, question.path) : doc;
};

/** Adds a question after the last one that stands in the form itself. */
export function addQuestion(doc: Doc, form: string, kind: string, text: string): Doc | null {
  const node = spec(kind === "choice" ? "choice" : "form-field")!.make(doc);
  node.props = { ...node.props, text, ...(kind && kind !== "choice" ? { fieldType: kind } : {}) };
  const last = questionsIn(doc, form).map(({ path }) => parsePath(path)!)
    .filter((path) => formatPath({ ...path, indexes: path.indexes.slice(0, -1) }) === form).pop();
  return insert(doc, form, node, last && last.indexes[last.indexes.length - 1] + 1)?.doc ?? null;
}

// What the design accepts (see form.go).
export const emailIssue = (value: string): boolean =>
  !!value && (value.length > 254 || !/^[A-Za-z0-9._+-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(value));
