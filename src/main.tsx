import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { Overlay } from "./components/Overlay";
import { IS_PRO } from "./lib/edition";
import "./index.css";
import "./theme.css";

if (IS_PRO) document.documentElement.dataset.edition = "pro";

const isOverlay = new URLSearchParams(window.location.search).has("overlay");

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>{isOverlay ? <Overlay /> : <App />}</React.StrictMode>
);
