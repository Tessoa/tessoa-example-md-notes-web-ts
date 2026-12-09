// The web content of the notes page. It talks to tessoa through the SDK's
// web library: the note is in the plugin's storage, the layout is the page's
// own state (tessoa keeps it with the session), links open in the browser
// after tessoa asks, and text files dropped on the editor are read in.
//
// The layout picker is a <t-select> and the buttons have data-tip: their
// pop-ups are tessoa's menu and tooltip, drawn above the page, never under
// tessoa's own menus as a native select or a title would be.

import "@tessoa/plugin-sdk/kit.css";
import "./notes.css";
import { tessoa } from "@tessoa/plugin-sdk/web";
import { firstHeading, render } from "./markdown";

const NOTE = "note";
const LAYOUTS = ["both", "editor", "preview"];

const editor = document.querySelector<HTMLTextAreaElement>("#editor")!;
const preview = document.querySelector<HTMLElement>("#preview")!;
const main = document.querySelector<HTMLElement>("#main")!;
const layout = document.querySelector("t-select")!;
const status = document.querySelector<HTMLElement>("#status")!;

let saveTimer: number | undefined;
let title = "";

function show(): void {
  preview.replaceChildren(render(editor.value));
  const words = editor.value.trim() ? editor.value.trim().split(/\s+/).length : 0;
  status.textContent = `${words} ${words === 1 ? "word" : "words"}`;
  const heading = firstHeading(editor.value);
  if (heading !== title) {
    title = heading;
    tessoa.send({ type: "title", title });
  }
}

function setLayout(value: string): void {
  const v = LAYOUTS.includes(value) ? value : "both";
  main.className = v;
  layout.value = v;
}

async function load(): Promise<void> {
  editor.value = (await tessoa.storage.get(NOTE)) ?? "";
  show();
}

function save(): void {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(async () => {
    await tessoa.storage.set(NOTE, editor.value);
    tessoa.send({ type: "saved" });
  }, 400);
}

function insert(text: string): void {
  const { selectionStart: from, selectionEnd: to, value } = editor;
  editor.value = value.slice(0, from) + text + value.slice(to);
  editor.selectionStart = editor.selectionEnd = from + text.length;
  editor.focus();
  show();
  save();
}

editor.addEventListener("input", () => {
  show();
  save();
});

layout.addEventListener("change", () => {
  setLayout(layout.value);
  tessoa.page.setState({ layout: layout.value });
});

document.querySelector("#link")!.addEventListener("click", () => insert("[text](https://)"));

document.querySelector("#copy")!.addEventListener("click", async () => {
  await tessoa.clipboard.writeText(editor.value).catch((e) => tessoa.log.warn("copy failed:", e.message));
});

// Links open in the browser only after tessoa asks: the page itself is
// offline, and a link it followed would be stopped anyway.
preview.addEventListener("click", (e) => {
  const a = (e.target as Element).closest("a");
  if (!a) return;
  e.preventDefault();
  void tessoa.openUrl(a.href);
});

// Files dropped on the editor (it has data-drop-files) arrive as references;
// their text goes in where the drop was.
tessoa.onFilesDropped(async ({ files }) => {
  for (const f of files) {
    if (f.isDir) continue;
    try {
      insert(await tessoa.refs.read(f.ref));
    } catch (e) {
      status.textContent = `${f.name}: ${(e as Error).message}`;
    }
  }
});

// Another window saved the note.
tessoa.onMessage((m) => {
  if (m?.type === "reload") void load();
});

tessoa.ready.then(() => {
  const state = tessoa.page.state as { layout?: string } | null;
  setLayout(state?.layout ?? "both");
  void load();
});
