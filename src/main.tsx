import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { Overlay } from "./components/Overlay";
import "./index.css";
import "./theme.css";

if (new URLSearchParams(window.location.search).has("overlay")) document.documentElement.classList.add("overlay-mode");


const isOverlay = new URLSearchParams(window.location.search).has("overlay");

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>{isOverlay ? <Overlay /> : <App />}</React.StrictMode>
);
