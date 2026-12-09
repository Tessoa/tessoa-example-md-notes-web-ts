// Example plugin: Markdown notes, made as a web page.
//
// The page is a web page (`web` in plugin.toml): an editor on the left and
// the rendered note on the right, written with HTML, CSS and TypeScript in
// web/. The web content reaches tessoa through the SDK's web library, and
// most of what it needs is one of the common errands `defineWebPage` carries
// out here with the plugin's permissions: the note is kept in the plugin's
// storage (`storage.get`, `storage.set`), files dropped on the editor are
// read (`refs.read`, which needs `files.read-selected`), and links open in
// the browser after tessoa asks (`openUrl`).
//
// What is left for this file: the tab is named after the note's first
// heading, and when one window's page saves the note, the pages in the other
// windows read it again.

import { defineWebPage, type WebPage } from "@tessoa/plugin-sdk";

const TITLE = "Markdown notes";

/** Every open notes page: one per window. */
const open = new Set<WebPage>();

defineWebPage("notes", {
  open(page) {
    open.add(page);
  },
  close(page) {
    open.delete(page);
  },
  onMessage(page, message) {
    switch (message?.type) {
      case "title":
        page.setTitle(typeof message.title === "string" && message.title.trim() ? message.title.trim() : TITLE);
        break;
      case "saved":
        for (const other of open) {
          if (other !== page && other.ready) other.post({ type: "reload" });
        }
        break;
      default:
        tessoa.log.warn(`notes: unknown message ${JSON.stringify(message)}`);
    }
  },
});
