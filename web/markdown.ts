// A small Markdown renderer that builds DOM nodes. It never writes HTML
// text into the page, so a note can hold anything without it running as
// code. It knows headings, paragraphs, block quotes, lists, code blocks,
// and inside a line bold, italics, code and links.

function inline(text: string, into: Node): void {
  const pattern = /(\*\*([^*]+)\*\*)|(\*([^*]+)\*)|(`([^`]+)`)|(\[([^\]]+)\]\(([^)\s]+)\))/g;
  let at = 0;
  for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
    if (m.index > at) into.appendChild(document.createTextNode(text.slice(at, m.index)));
    let el: HTMLElement;
    if (m[2] !== undefined) {
      el = document.createElement("strong");
      el.textContent = m[2];
    } else if (m[4] !== undefined) {
      el = document.createElement("em");
      el.textContent = m[4];
    } else if (m[6] !== undefined) {
      el = document.createElement("code");
      el.textContent = m[6];
    } else {
      const a = document.createElement("a");
      a.textContent = m[8];
      a.href = m[9];
      el = a;
    }
    into.appendChild(el);
    at = m.index + m[0].length;
  }
  if (at < text.length) into.appendChild(document.createTextNode(text.slice(at)));
}

/** The note as elements, in a fragment. */
export function render(source: string): DocumentFragment {
  const out = document.createDocumentFragment();
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith("```")) {
      const pre = document.createElement("pre");
      const code = document.createElement("code");
      const body: string[] = [];
      for (i++; i < lines.length && !lines[i].startsWith("```"); i++) body.push(lines[i]);
      code.textContent = body.join("\n");
      pre.appendChild(code);
      out.appendChild(pre);
      i++;
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      const h = document.createElement(`h${heading[1].length}`);
      inline(heading[2], h);
      out.appendChild(h);
      i++;
      continue;
    }
    const bullet = /^\s*([-*]|\d+\.)\s+/;
    if (bullet.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const list = document.createElement(ordered ? "ol" : "ul");
      for (; i < lines.length && bullet.test(lines[i]); i++) {
        const li = document.createElement("li");
        inline(lines[i].replace(bullet, ""), li);
        list.appendChild(li);
      }
      out.appendChild(list);
      continue;
    }
    if (line.startsWith(">")) {
      const quote = document.createElement("blockquote");
      const body: string[] = [];
      for (; i < lines.length && lines[i].startsWith(">"); i++) body.push(lines[i].replace(/^>\s?/, ""));
      inline(body.join(" "), quote);
      out.appendChild(quote);
      continue;
    }
    if (!line.trim()) {
      i++;
      continue;
    }
    const p = document.createElement("p");
    const body: string[] = [];
    for (; i < lines.length && lines[i].trim() && !/^(#{1,3}\s|```|>|\s*([-*]|\d+\.)\s)/.test(lines[i]); i++) body.push(lines[i]);
    inline(body.join(" "), p);
    out.appendChild(p);
  }
  return out;
}

/** The text of the note's first heading, if it has one. */
export function firstHeading(source: string): string {
  const m = /^#{1,3}\s+(.+)$/m.exec(source);
  return m ? m[1].trim() : "";
}
