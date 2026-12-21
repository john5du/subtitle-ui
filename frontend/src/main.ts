import { mount } from "svelte";
import "./app.css";
import { initLocaleDocument } from "@/lib/i18n";
import App from "./App.svelte";

initLocaleDocument();

mount(App, {
  target: document.getElementById("app")!
});
