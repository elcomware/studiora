import { useEffect, useId, useRef, useState } from "react";
import { Desktop, errorMessage, type AddOnOffer, type AddOnsState } from "./api";
import { addOnProblem, addOnText, licenceNotice } from "./addOnsCopy";
import { askConfirm } from "./dialogs";
import { useText } from "./i18n/InterfaceLanguage";
import { Plans } from "./Plans";
import { shell } from "./shell";
import { ToolDialog } from "./studio/ToolDialog";

type Message = { text: string; bad?: boolean };
const maxFile = 64 << 20;

const base64 = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});

// Paid add-ons: the licence keys, what is in use, and the way for a computer
// without internet. Only builds that accept add-ons offer this screen.
export default function AddOnsDialog(props: { state: AddOnsState; onState: (state: AddOnsState) => void; onClose: () => void }) {
  const { state } = props;
  const { locale, date } = useText();
  const id = useId();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  // null while the shop is asked, "none" when it gave no answer.
  const [offer, setOffer] = useState<AddOnOffer | "none" | null>(null);
  const files = useRef<HTMLInputElement>(null);
  const t = (name: Parameters<typeof addOnText>[1], values?: Record<string, string>) => addOnText(locale, name, values);

  // The background refresh may have finished since the app started.
  const { onState } = props;
  useEffect(() => { void Desktop.AddOns().then(onState, () => undefined); }, [onState]);

  // What is bought can lower the other prices.
  const bought = (state.licences ?? []).map((licence) => licence.id).join();
  useEffect(() => {
    let left = false;
    const show = (answer: AddOnOffer | "none") => { if (!left) setOffer(answer); };
    if (state.online) void Desktop.AddOnOffer().then(show, () => show("none"));
    return () => { left = true; };
  }, [state.online, bought]);

  async function run(action: () => Promise<Message | null>) {
    setBusy(true);
    setMessage(null);
    try {
      setMessage(await action());
    } catch (cause) {
      setMessage({ text: errorMessage(cause), bad: true });
    } finally {
      setBusy(false);
    }
  }
  const finish = (next: AddOnsState, done: string): Message => {
    onState(next);
    return next.problem ? { text: addOnProblem(locale, next.problem), bad: true } : { text: done };
  };

  const activate = () => run(async () => {
    const next = await Desktop.ActivateAddOns(key);
    // With packs_failed the key is in use all the same.
    if (!next.problem || next.problem === "packs_failed") setKey("");
    return finish(next, t("activated"));
  });
  const refresh = () => run(async () => finish(await Desktop.RefreshAddOns(), t("upToDate")));
  const remove = async (licence: string) => {
    if (await askConfirm(t("removeAsk"), { ok: t("remove"), danger: true })) {
      await run(async () => finish(await Desktop.RemoveAddOnLicence(licence), t("removed")));
    }
  };
  const addFiles = (chosen: File[]) => run(async () => {
    let bad: Message | null = null;
    // The licence goes first, so that it already covers the add-ons.
    for (const file of chosen.sort((a, b) => Number(b.name.endsWith(".json")) - Number(a.name.endsWith(".json")))) {
      if (file.size > maxFile) {
        bad ??= { text: t("tooLarge", { name: file.name }), bad: true };
        continue;
      }
      const next = await Desktop.AddAddOnFile(await base64(file));
      onState(next);
      if (next.problem) bad ??= { text: `${file.name}: ${addOnProblem(locale, next.problem)}`, bad: true };
    }
    return bad ?? { text: t("added") };
  });
  const saveRequest = () => run(async () => {
    if ((await shell()).browser) {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([await Desktop.AddOnRequest()], { type: "application/json" }));
      link.download = "studiora-request.json";
      link.click();
      URL.revokeObjectURL(link.href);
      return null;
    }
    const path = await Desktop.SaveAddOnRequest(t("saveWhere"));
    return path ? { text: t("saved", { path }) } : null;
  });

  const buy = (plan: { id: string; buy: string }) => run(async () => {
    if ((await shell()).browser) window.open(plan.buy, "_blank", "noopener");
    else await Desktop.BuyAddOnPlan(plan.id);
    return null;
  });

  const [inUse, leftOut] = [state.addOns ?? [], state.leftOut ?? []];
  const licences = state.licences ?? [];
  const until = (day: string) => day >= "9999" ? t("always") : date.format(new Date(`${day}T12:00:00`));
  const covered = (ids: string[] | null) => inUse.filter((item) => ids?.includes(item.id)).map((item) => item.name?.[locale] ?? item.name?.en ?? item.id);
  const owned = [...new Set(licences.flatMap((licence) => licence.products ?? []))];
  const plans = state.online && offer && (offer === "none" ? <p className="muted small">{t("noPlans")}</p>
    : <Plans offer={offer} owned={owned} busy={busy} onBuy={(plan) => void buy(plan)} />);
  // A licence goes by the name of the plan it was bought as.
  const planOf = (products: string[]) => offer && offer !== "none" ? offer.plans?.find((plan) => plan.products?.length === products.length && plan.products.every((one) => products.includes(one)))?.title : undefined;
  const shop = state.online && offer !== "none" && !!offer?.plans?.length;
  return (
    <ToolDialog title={t(licences.length ? "yours" : "title")} hint={t(licences.length ? "yoursHint" : "hint")} icon="star" size={shop ? "gallery" : "compact"} className={shop ? "addons-shop" : undefined}
      closeDisabled={busy} done onClose={() => { if (!busy) props.onClose(); }}>
      <div className="settings-groups" aria-busy={busy}>
        {!licences.length && plans}
        {licences.length > 0 && <fieldset>
          <legend>{t("licence")}</legend>
          <ul className="settings-group addons-list">
            {licences.map((licence) => {
              const name = licence.keyEnd ? t("keyEnding", { end: licence.keyEnd }) : t("fromFile");
              const names = covered(licence.addOns);
              return <li className="settings-row" key={licence.id}>
                <strong>{planOf(licence.products ?? []) ?? (names.join(", ") || name)}</strong>
                <button type="button" className="danger" disabled={busy} aria-label={`${t("remove")}: ${name}`} onClick={() => void remove(licence.id)}>{t("remove")}</button>
                <small className="muted">{t("updates")} {until(licence.updatesUntil)} · {name}</small>
                {licence.notice && <small className="addons-notice">{licenceNotice(locale, licence, date)}</small>}
              </li>;
            })}
          </ul>
          <p className="muted small">{t("updatesHelp")}</p>
        </fieldset>}
        {leftOut.length > 0 && <fieldset>
          <legend>{t("leftOut")}</legend>
          <ul className="settings-group addons-list">
            {leftOut.map((item) => <li className="settings-row" key={item.file}><span>{item.name?.[locale] ?? item.name?.en ?? item.file}</span><small className="muted">{addOnProblem(locale, item.problem)}</small></li>)}
          </ul>
        </fieldset>}
        {licences.length > 0 && plans}
        {state.online && <form className="settings-group" onSubmit={(event) => { event.preventDefault(); void activate(); }}>
          <div className="settings-row addons-key">
            <label htmlFor={`${id}-key`}>{t(licences.length ? "otherKey" : "haveKey")}</label>
            <input id={`${id}-key`} value={key} autoComplete="off" spellCheck={false} disabled={busy}
              aria-describedby={`${id}-key-help`} onChange={(event) => setKey(event.target.value)} />
            <button type="submit" className="primary" disabled={busy || !key.trim()}>{busy ? t("working") : t("activate")}</button>
            <small id={`${id}-key-help`} className="muted">{t("keyHelp")}</small>
          </div>
        </form>}
        <details className="addons-more">
          <summary>{t("details")}</summary>
          {state.online && licences.some((licence) => licence.keyEnd) &&
            <button type="button" disabled={busy} onClick={() => void refresh()}>{busy ? t("working") : t("refresh")}</button>}
        {(licences.length > 0 || inUse.length > 0) && <fieldset>
          <legend>{t("installed")}</legend>
          {inUse.length ? <ul className="settings-group addons-list">
            {inUse.map((item) => <li className="settings-row" key={item.id}><span>{item.name?.[locale] ?? item.name?.en}</span><span className="muted">{item.version}</span></li>)}
          </ul> : <p className="muted small">{t("none")}</p>}
        </fieldset>}
        <fieldset>
          <legend>{t("offline")}</legend>
          <div className="settings-group">
            <div className="settings-row addons-actions">
              {state.page && <>
                <small className="muted">{t("offlineHelp", { page: state.page })}</small>
                <button type="button" disabled={busy} onClick={() => void saveRequest()}>{t("saveRequest")}</button>
              </>}
              <button type="button" disabled={busy} onClick={() => files.current?.click()}>{t("addFile")}</button>
              <input ref={files} type="file" hidden multiple accept=".studiora-addon,.json" aria-label={t("addFile")} onChange={(event) => {
                const chosen = [...event.target.files ?? []];
                event.target.value = "";
                if (chosen.length) void addFiles(chosen);
              }} />
            </div>
          </div>
        </fieldset>
        </details>
        <div aria-live="polite">{message && <p className={`banner small ${message.bad ? "error" : "ok"}`}>{message.text}</p>}</div>
      </div>
    </ToolDialog>
  );
}
