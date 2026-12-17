import {formatPath, getNode, parentOf, parsePath, updateNode, type DNode, type Doc} from "./doc";
import {listItemDetails, listItemDetailKeys, type ListItemDetails} from "./listItemDetails";

// The dialogue captures an immutable item. Do not apply staged details to a
// moved/replaced item, but preserve later edits to unrelated siblings.
export function applyListItemDetails(doc: Doc, path: string, snapshot: DNode, details: ListItemDetails): Doc | null {
  const where = parsePath(path);
  if (!where || formatPath(where) !== path || snapshot.type !== "list-item" ||
      getNode(doc, parentOf(path))?.type !== "list" || getNode(doc, path) !== snapshot) return null;
  const previous = listItemDetails(snapshot);
  if (listItemDetailKeys.every(key => previous[key] === details[key])) return doc;
  return updateNode(doc, path, item => {
    const props = {...item.props};
    for (const key of listItemDetailKeys) {
      if (details[key]) props[key] = details[key];
      else delete props[key];
    }
    return {...item, props};
  });
}
