import { expect, test } from "vitest";
import { canMoveTo, getNode, insert, insertable, insertNear, spec, type DNode, type Doc } from "./doc";
import { canvasContentChoices } from "./emptyCanvasContent";
import { addQuestion, copyQuestion, emailIssue, moveQuestion, nameQuestion, questionsIn, removeQuestion } from "./formQuestions";

const at = "page:home/0";
const field = (text: string): DNode => ({ type: "form-field", props: { text } });
const doc = () => ({ schema: 1, tokens: {}, pages: [{ id: "home", title: "Home", nodes: [
  { type: "form", props: { text: "Send" }, children: [
    { type: "columns", children: [{ type: "column", children: [field("Name")] }, { type: "column", children: [field("Email")] }] },
    field("Message"), { type: "paragraph", props: { text: "Thank you" } },
  ] }, { type: "paragraph", props: { text: "After" } },
] }] }) as unknown as Doc;
const names = (d: Doc) => questionsIn(d, at).map(({ node }) => node.props?.text);

test("lists, names, moves, adds and removes questions wherever they stand", () => {
  let next = moveQuestion(doc(), at, 1, 2);
  expect(names(next)).toEqual(["Name", "Message", "Email"]);
  expect(getNode(next, `${at}/0/1/0`)!.props!.text).toBe("Message");
  expect(moveQuestion(next, at, 2, 3)).toBe(next);
  const back = moveQuestion(next, at, 2, 0);
  expect(names(back)).toEqual(["Email", "Name", "Message"]);
  expect(getNode(back, `${at}/0/0/0`)!.props!.text).toBe("Email");
  next = addQuestion(next, at, "phone", "Phone")!;
  expect(getNode(next, `${at}/2`)!.props).toEqual({ text: "Phone", fieldType: "phone" });
  next = addQuestion(next, at, "choice", "How often?")!;
  expect(getNode(next, `${at}/3`)).toMatchObject({ type: "choice", props: { text: "How often?", choiceName: "choice" } });
  next = nameQuestion(next, at, 0, "Full name");
  expect(nameQuestion(next, at, 0, " ")).toBe(next);
  const copied = copyQuestion(next, at, 4)!;
  expect(names(copied)).toEqual(["Full name", "Message", "Email", "Phone", "How often?", "How often?"]);
  expect(questionsIn(copied, at).slice(4).map(({ node }) => node.props?.choiceName)).toEqual(["choice", "choice-2"]);
  expect(names(removeQuestion(next, at, 1))).toEqual(["Full name", "Email", "Phone", "How often?"]);
});

test("fields stay in a form, and a form holds no other form", () => {
  const start = doc();
  expect(insert(start, "page:home", field("Lost"))).toBeNull();
  expect(insert(start, `${at}/0/0`, field("More"))).not.toBeNull();
  expect(insert(start, `${at}/0/0`, spec("form")!.make(start))).toBeNull();
  expect(canMoveTo(start, `${at}/1`, "page:home/1", "after")).toBe(false);
  expect(canMoveTo(start, `${at}/0`, "page:home/1", "after")).toBe(false);
  expect(canMoveTo(start, `${at}/1`, `${at}/0/0`, "inside")).toBe(true);
  expect(insertable(start, "page").map((s) => s.type)).not.toContain("form-field");
  expect(insertable(start, "page", "form").map((s) => s.type)).not.toContain("contact-form");
  expect(canvasContentChoices(start, `${at}/0/0`, getNode(start, `${at}/0/0`)!).map((s) => s.type)).toContain("form-field");
  // A form asked for while working in another goes to the end of the page.
  expect(insertNear(start, `${at}/1`, "page:home", spec("form")!.make(start))!.path).toBe("page:home/2");
});

test("an address must be one a link can carry", () => {
  expect(["", "a@b.org", "a@b", "a b@c.org", "a@b.org?cc=x"].map(emailIssue)).toEqual([false, false, true, true, true]);
});
