import { lazy, Suspense, useId, useLayoutEffect, useRef, useState } from "react";
import { copyPageLayout, findFirst, templateFor, type Template } from "./doc";
import { duplicatePage, missingLanguages, ownRegions, sharesRegions } from "./pageCopies";
import { useText } from "../i18n/InterfaceLanguage";
import { ShareImageField } from "./assets";
import { PropertySection } from "./PropertySection";
import { SettingHelp } from "./SettingHelp";
import { SettingsTabs } from "./SettingsTabs";
import type { IconName } from "./icons";
import { PageMenuPlacement } from "./PageMenuPlacement";
import { languagesOn } from "./translations";
import { WordField } from "./LanguageWords";
import { alternateLanguage, primaryLanguage, translationParents, updatePage, type Doc, type PageSEO } from "./doc";

const PageHealth = lazy(() => import("./PageHealth"));

export function PageSettings(props: { doc: Doc; pageId: string; projectId: string; latest: () => Doc | null; onChange: (d: Doc, select?: string) => void; onOpen: (next: { doc: Doc; id: string }) => void }) {
  const { doc } = props;
  const { text } = useText();
  const tabId = useId();
  const [activeTab, setActiveTab] = useState("page");
  const tabList = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    tabList.current?.closest(".studio-tool-body")?.scrollTo({ top: 0 });
  }, [activeTab]);
  const tabs: { id: string; label: string; icon: IconName }[] = [
    { id: "page", label: text("studio.page"), icon: "page" },
    { id: "navigation", label: text("studio.pageMenuSection"), icon: "menu" },
    { id: "search", label: text("studio.seo"), icon: "search" },
  ];
  const page = doc.pages?.find((p) => p.id === props.pageId);
  if (!page) return null;
  const locale = alternateLanguage(doc, page);
  const translations = (doc.pages ?? []).filter((p) => p.translationOf === page.id);
  const primary = doc.pages?.find((p) => p.id === page.translationOf);
  const requiredToPublish = translations.some((p) => p.status === "publish");
  const currentLayout = templateFor(doc, page);
  const automaticLayout = templateFor(doc, { ...page, template: undefined });
  const defaultLayouts = new Map([
    ["front-page", text("studio.layoutHome")],
    ["page", text("studio.layoutStandard")],
    ["index", text("studio.layoutFallback")],
  ]);
  const layoutLabel = ({ id, name }: Template) => defaultLayouts.get(id) ?? name;
  const choices = (doc.templates ?? []).filter((layout) => defaultLayouts.has(layout.id)
    || page.template === layout.id || !!findFirst(doc, `template:${layout.id}`, "content"));
  const builtIn = choices.filter((layout) => defaultLayouts.has(layout.id));
  const savedLayouts = choices.filter((layout) => !defaultLayouts.has(layout.id));
  const missing = missingLanguages(doc, page);
  // Languages that older projects keep on pages of their own, and the page's.
  const apart = (doc.site?.locales ?? []).filter(({ tag, onPage }) => !onPage || tag === locale);
  const seo = page.seo ?? {};
  const held = languagesOn(doc, page);
  const inLanguages = (fields: { field: string; label: string }[]) => held.map(({ tag, label }) =>
    <fieldset key={tag} className="language-words">
      <legend><bdi>{label}</bdi></legend>
      {fields.map(({ field, label }) => <WordField key={field} doc={doc} pageId={page.id} path="" field={field} tag={tag} label={label}
        edit={(change) => { const latest = props.latest(); if (latest) props.onChange(change(latest)); }} />)}
    </fieldset>);
  const setSEO = (patch: PageSEO) => props.onChange(updatePage(doc, page.id, { seo: { ...seo, ...patch } }));
  return (
    <div className="page-settings-fields">
      <SettingsTabs id={tabId} label={text("tool.pageSettings")} tabs={tabs} active={activeTab} onChoose={setActiveTab} listRef={tabList} />
      <section className="page-settings-pane" role="tabpanel" id={`${tabId}-page-panel`}
        aria-labelledby={`${tabId}-page`} hidden={activeTab !== "page"}>
        <PropertySection title={text("studio.pageDetails")} icon="page" open>
          <div className="field compact">
            <label htmlFor="pg-title">{text("studio.title")}</label>
            <input
              id="pg-title"
              value={page.title}
              onChange={(e) => props.onChange(updatePage(doc, page.id, { title: e.target.value }))}
            />
          </div>
          {!page.home && (
            <div className="field compact">
              <label htmlFor="pg-slug">{text("studio.address")}</label>
              <input
                id="pg-slug"
                value={page.slug}
                onChange={(e) => props.onChange(updatePage(doc, page.id, { slug: e.target.value }))}
              />
            </div>
          )}
          <div className="field compact">
            <label htmlFor="pg-status">{text("studio.status")}</label>
            <select
              id="pg-status"
              value={page.status}
              onChange={(e) =>
                props.onChange(
                  updatePage(doc, page.id, {
                    status: e.target.value as "draft" | "publish",
                  }),
                )
              }
            >
              <option value="draft" disabled={requiredToPublish}>{text("studio.draft")}</option>
              <option value="publish" disabled={!!primary && primary.status !== "publish"}>{text("studio.published")}</option>
            </select>
          </div>
          {inLanguages([{ field: "page:title", label: text("studio.title") }, ...(page.home ? [] : [{ field: "page:slug", label: text("studio.address") }])])}
        </PropertySection>
        <PropertySection title={text("studio.pageLayoutSettings")} icon="template" open>
          <div className="field compact">
            <SettingHelp label={text("studio.layoutHelpButton")} id={`${tabId}-layout-help`}
              help={text("studio.layoutWhatItControls")}>
              <label htmlFor="pg-template">{text("studio.layoutUse")}</label>
            </SettingHelp>
            <select
              id="pg-template"
              aria-describedby={`${tabId}-layout-help`}
              value={page.template ?? ""}
              onChange={(e) => props.onChange(updatePage(doc, page.id, { template: e.target.value }))}
            >
              <option value="">{automaticLayout
                ? text("studio.layoutUseDefault", { layout: layoutLabel(automaticLayout) })
                : text("studio.layoutUseDefaultOnly")}</option>
              {!!builtIn.length && <optgroup label={text("studio.layoutBuiltIns")}>
                {builtIn.map((layout) => <option key={layout.id} value={layout.id}>{layoutLabel(layout)}</option>)}
              </optgroup>}
              {!!savedLayouts.length && <optgroup label={text("studio.layoutSaved")}>
                {savedLayouts.map((layout) => <option key={layout.id} value={layout.id}>{layoutLabel(layout)}</option>)}
              </optgroup>}
            </select>
            {currentLayout && <small aria-live="polite">
              {text("studio.layoutCurrent", { layout: layoutLabel(currentLayout) })}
            </small>}
            <div className="tool-row">
              <SettingHelp label={text("studio.copyLayoutHelpButton")} id={`${tabId}-copy-layout-help`} help={text("studio.copyPageLayoutHelp")}>
              <button type="button" aria-describedby={`${tabId}-copy-layout-help`} disabled={!currentLayout} onClick={() => {
                const copy = copyPageLayout(doc, page.id, text("studio.pageLayoutName", { name: page.title }));
                if (copy) props.onChange(copy.doc);
              }}>{text("studio.copyPageLayout")}</button>
              </SettingHelp>
            </div>
            <div className="tool-row">
              <button type="button" aria-describedby={`${tabId}-own-regions`} disabled={!sharesRegions(doc, page)} onClick={() => {
                const own = ownRegions(doc, page.id, text("studio.pageLayoutName", { name: page.title }));
                if (own) props.onChange(own);
              }}>{text("studio.ownRegions")}</button>
            </div>
            <small id={`${tabId}-own-regions`} className="muted">{text("studio.ownRegionsHelp")}</small>
          </div>
        </PropertySection>
        {(!page.home && apart.length > 0 || missing.length > 0) && (
          <PropertySection title={text("studio.contentLanguage")} icon="defaults" open>
            {missing.length > 0 && <div className="field compact">
              <div className="tool-row">{missing.map(({ tag, label }) => <button key={tag} type="button" aria-describedby={`${tabId}-version-help`}
                onClick={() => {
                  const version = duplicatePage(doc, page.id, page.title, tag);
                  if (version) props.onOpen(version);
                }}>{text("studio.languageVersion", { language: label || tag })}</button>)}</div>
              <small id={`${tabId}-version-help`} className="muted">{text("studio.languageVersionHelp")}</small>
            </div>}
            {!page.home && <div className="field compact">
              <label htmlFor="pg-language">{text("studio.contentLanguage")}</label>
              <select id="pg-language" value={locale} disabled={translations.length > 0}
                onChange={(e) => props.onChange(updatePage(doc, page.id, { language: e.target.value, translationOf: "" }))}>
                <option value="">{text("studio.primaryLanguage", { language: primaryLanguage(doc) })}</option>
                {apart.map(({ tag, label }) => <option key={tag} value={tag}>{label}</option>)}
              </select>
              {!!translations.length && <small className="muted">{text("studio.languageHasTranslations")}</small>}
            </div>}
            {!!locale && (
              <div className="field compact">
                <label htmlFor="pg-translation-of">{text("studio.translationOf")}</label>
                <select id="pg-translation-of" value={page.translationOf ?? ""}
                  onChange={(e) => props.onChange(updatePage(doc, page.id, { translationOf: e.target.value }))}>
                  <option value="">{text("studio.noTranslationLink")}</option>
                  {translationParents(doc, page).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
                <small className="muted">{text("studio.translationHelp")}</small>
              </div>
            )}
          </PropertySection>
        )}
        {activeTab === "page" && <Suspense fallback={null}>
          <PageHealth key={page.id} doc={doc} pageId={page.id} projectId={props.projectId} latest={props.latest} onApply={props.onChange} />
        </Suspense>}
      </section>
      <section className="page-settings-pane" role="tabpanel" id={`${tabId}-navigation-panel`}
        aria-labelledby={`${tabId}-navigation`} hidden={activeTab !== "navigation"}>
        <div className="page-settings-form">
          <PageMenuPlacement key={page.id} doc={doc} page={page} onChange={props.onChange} />
        </div>
      </section>
      <section className="page-settings-pane" role="tabpanel" id={`${tabId}-search-panel`}
        aria-labelledby={`${tabId}-search`} hidden={activeTab !== "search"}>
        <div className="page-settings-form">
          <div className="field compact">
            <label htmlFor="pg-seo-title">{text("studio.seoTitle")}</label>
            <input
              id="pg-seo-title"
              maxLength={200}
              value={seo.title ?? ""}
              placeholder={page.title}
              onChange={(e) => setSEO({ title: e.target.value })}
            />
          </div>
          <div className="field compact">
            <label htmlFor="pg-seo-description">{text("studio.seoDescription")}</label>
            <input
              id="pg-seo-description"
              maxLength={500}
              value={seo.description ?? ""}
              onChange={(e) => setSEO({ description: e.target.value })}
            />
          </div>
          {(seo.title?.trim() || seo.description?.trim()) && inLanguages([
            ...(seo.title?.trim() ? [{ field: "page:seoTitle", label: text("studio.seoTitle") }] : []),
            ...(seo.description?.trim() ? [{ field: "page:seoDescription", label: text("studio.seoDescription") }] : [])])}
          <div className="field compact">
            <label htmlFor="pg-seo-image">{text("studio.seoImage")}</label>
            <ShareImageField id="pg-seo-image" value={seo.shareImage ?? ""} onChange={(shareImage) => setSEO({ shareImage })} />
            <small className="muted">{text("studio.seoImageHelp")}</small>
          </div>
          <div className="field compact">
            <label>
              <input type="checkbox" checked={!!seo.noIndex} onChange={(e) => setSEO({ noIndex: e.target.checked })} />{" "}
              {text("studio.hideSearch")}
            </label>
            <small className="muted">{text("studio.hideSearchHelp")}</small>
          </div>
        </div>
      </section>
    </div>
  );
}

export default PageSettings;
