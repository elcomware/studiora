import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { Studio } from "./studio/Studio";
import "./styles.css";

// One app, two kinds of window: the launcher, and Studio for one project
// (opened by the launcher at /?studio=<project folder>).
const studioDir = new URLSearchParams(window.location.search).get("studio");

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>{studioDir ? <Studio dir={studioDir} /> : <App />}</React.StrictMode>,
);
