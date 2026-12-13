import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { DialogHost } from "./dialogs";
import "./styles.css";

// One window: App shows the project list or Studio (ADR 0010).
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
    <DialogHost />
  </React.StrictMode>,
);
