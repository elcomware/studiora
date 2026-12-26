import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { CrashGuard } from "./CrashGuard";
import { DialogHost } from "./dialogs";
import { InterfaceLanguage } from "./i18n/InterfaceLanguage";
import { WindowBar, WindowControls } from "./WindowBar";
import { stayOnPage } from "./stayOnPage";
import "./styles.css";

stayOnPage();

// One window: App shows the project list or Studio (ADR 0010).
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <InterfaceLanguage>
      <WindowBar />
      <CrashGuard><App /></CrashGuard>
      <WindowControls />
      <DialogHost />
    </InterfaceLanguage>
  </React.StrictMode>,
);
