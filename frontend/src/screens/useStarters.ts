import { useEffect, useMemo, useState } from "react";
import { Desktop, type StarterInfo } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { starterCopy } from "./starterCopy";

// The website starters in this build, in gallery order and in the interface
// language. The list is undefined until it has loaded.
export function useStarters() {
  const { locale } = useText();
  const [catalog, setCatalog] = useState<StarterInfo[]>();
  const [failed, setFailed] = useState(false);
  const [retries, setRetries] = useState(0);
  useEffect(() => {
    let active = true;
    setFailed(false);
    Desktop.Starters().then((list) => {
      if (active) setCatalog((list ?? []).filter((item) => item.id !== "blank" && item.kinds?.some((kind) => kind === "site") && !item.targets?.length));
    }, () => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [retries]);
  const starters = useMemo(() => catalog?.map((item) => starterCopy(locale, item)), [catalog, locale]);
  return { starters, failed, retry: () => setRetries((value) => value + 1) };
}
