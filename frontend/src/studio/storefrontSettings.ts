import { findFirst, productFields, updateSite, type Doc, type ProductField, type StorefrontRole } from "./doc";

export function setStorefrontLayout(doc: Doc, role: StorefrontRole, template: string): Doc {
  if (template && !findFirst(doc, `template:${template}`, "content")) return doc;
  const storefront = { ...doc.site?.storefront };
  if ((storefront[role] ?? "") === template) return doc;
  if (template) storefront[role] = template;
  else delete storefront[role];
  return updateSite(doc, { storefront: Object.keys(storefront).length ? storefront : undefined });
}

export function setProductFields(doc: Doc, fields: ProductField[]): Doc {
  if (new Set(fields).size !== fields.length || fields.some((field) => !productFields.includes(field))) return doc;
  const storefront = { ...doc.site?.storefront };
  if (fields.length) storefront.productFields = [...fields];
  else delete storefront.productFields;
  return updateSite(doc, { storefront: Object.keys(storefront).length ? storefront : undefined });
}
