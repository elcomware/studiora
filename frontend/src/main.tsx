import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { DialogHost } from "./dialogs";
import { InterfaceLanguage } from "./i18n/InterfaceLanguage";
import { WindowBar, WindowControls } from "./WindowBar";
import "./styles.css";

// One window: App shows the project list or Studio (ADR 0010).
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <InterfaceLanguage>
      <WindowBar />
      <App />
      <WindowControls />
      <DialogHost />
    </InterfaceLanguage>
  </React.StrictMode>,
);
