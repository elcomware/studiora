import { useEffect, useId, useRef, useState } from "react";
import { Desktop, errorMessage, type AddOnOffer, type AddOnsState } from "./api";
import { addOnProblem, addOnText, licenceNotice } from "./addOnsCopy";
import { askConfirm } from "./dialogs";
import { useText } from "./i18n/InterfaceLanguage";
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

  useEffect(() => { if (state.online) void Desktop.AddOnOffer().then(setOffer, () => setOffer("none")); }, [state.online]);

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
  const money = (price: number) => new Intl.NumberFormat(locale, { style: "currency", currency: offer === "none" ? undefined : offer?.currency }).format(price);
  const plans = state.online && offer && (offer === "none" ? <p className="muted small">{t("noPlans")}</p> : offer.plans?.length ? <fieldset>
    <legend>{t("plans")}</legend>
    <ul className="settings-group addons-list">
      {offer.plans.map((plan) => <li className="settings-row addons-plan" key={plan.id}>
        <strong>{plan.title}</strong>
        <button type="button" disabled={busy} aria-label={`${t("buy")} ${plan.title}`} onClick={() => void buy(plan)}>{t("buy")}</button>
        <span>{t("year", { price: money(plan.price) })}{plan.computers && <span className="muted"> · {t(plan.computers === 1 ? "oneComputer" : "computers", { n: String(plan.computers) })}</span>}</span>
        {plan.description && <small>{plan.description}</small>}
        {plan.features && plan.features.length > 0 && <ul>{plan.features.map((line, index) => <li key={index}>{line.value ? `${line.title}: ${line.value}` : line.title}</li>)}</ul>}
      </li>)}
    </ul>
    <p className="muted small">{t("buyHelp")}</p>
  </fieldset> : null);
  return (
    <ToolDialog title={locale === "fr" ? "Extensions" : "Add-ons"} hint={t("hint")} icon="star" size="compact"
      focusId={!licences.length && state.online ? `${id}-key` : undefined} closeDisabled={busy} done onClose={() => { if (!busy) props.onClose(); }}>
      <div className="settings-groups" aria-busy={busy}>
        {state.online && <form className="settings-group" onSubmit={(event) => { event.preventDefault(); void activate(); }}>
          <div className="settings-row addons-key">
            <label htmlFor={`${id}-key`}>{t(licences.length ? "otherKey" : "key")}</label>
            <input id={`${id}-key`} value={key} autoComplete="off" spellCheck={false} disabled={busy}
              aria-describedby={`${id}-key-help`} onChange={(event) => setKey(event.target.value)} />
            <button type="submit" className="primary" disabled={busy || !key.trim()}>{busy ? t("working") : t("activate")}</button>
            <small id={`${id}-key-help`} className="muted">{t("keyHelp")}</small>
          </div>
        </form>}
        {!licences.length && plans}
        {licences.length > 0 && <fieldset>
          <legend>{t("licence")}</legend>
          <ul className="settings-group addons-list">
            {licences.map((licence) => {
              const name = licence.keyEnd ? t("keyEnding", { end: licence.keyEnd }) : t("fromFile");
              const names = covered(licence.addOns);
              return <li className="settings-row" key={licence.id}>
                <strong>{name}</strong>
                <button type="button" className="danger" disabled={busy} aria-label={`${t("remove")}: ${name}`} onClick={() => void remove(licence.id)}>{t("remove")}</button>
                {names.length > 0 && <small>{t("covers", { names: names.join(", ") })}</small>}
                <small className="muted">{t("updates")} {until(licence.updatesUntil)}</small>
                {licence.notice && <small className="addons-notice">{licenceNotice(locale, licence, date)}</small>}
              </li>;
            })}
          </ul>
          <p className="muted small">{t("updatesHelp")}</p>
          {state.online && licences.some((licence) => licence.keyEnd) &&
            <button type="button" disabled={busy} onClick={() => void refresh()}>{busy ? t("working") : t("refresh")}</button>}
        </fieldset>}
        {(licences.length > 0 || inUse.length > 0) && <fieldset>
          <legend>{t("installed")}</legend>
          {inUse.length ? <ul className="settings-group addons-list">
            {inUse.map((item) => <li className="settings-row" key={item.id}><span>{item.name?.[locale] ?? item.name?.en}</span><span className="muted">{item.version}</span></li>)}
          </ul> : <p className="muted small">{t("none")}</p>}
        </fieldset>}
        {leftOut.length > 0 && <fieldset>
          <legend>{t("leftOut")}</legend>
          <ul className="settings-group addons-list">
            {leftOut.map((item) => <li className="settings-row" key={item.file}><span>{item.name?.[locale] ?? item.name?.en ?? item.file}</span><small className="muted">{addOnProblem(locale, item.problem)}</small></li>)}
          </ul>
        </fieldset>}
        {licences.length > 0 && plans}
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
        <div aria-live="polite">{message && <p className={`banner small ${message.bad ? "error" : "ok"}`}>{message.text}</p>}</div>
      </div>
    </ToolDialog>
  );
}
