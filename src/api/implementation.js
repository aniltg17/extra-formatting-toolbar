/* SPDX-License-Identifier: MIT
 *
 * This file runs with full Thunderbird privileges, so it keeps to these rules:
 *  - no network access, file access, preferences or stored data
 *  - never evaluates code and never parses HTML from strings
 *  - only touches compose windows
 */
/* global ExtensionAPI, Services, ChromeUtils, Cc, Ci */
"use strict";

var { ExtensionSupport } = ChromeUtils.importESModule(
  "resource:///modules/ExtensionSupport.sys.mjs"
);

const COMPOSE_URL =
  "chrome://messenger/content/messengercompose/messengercompose.xhtml";
const HTML = "http://www.w3.org/1999/xhtml";
const SVG = "http://www.w3.org/2000/svg";
const BAR_ID = "extraFormatToolbar";

// Shown first because most recipients have them; the fallback covers the rest.
const COMMON_FONTS = [
  ["Arial", "sans-serif"], ["Calibri", "sans-serif"], ["Helvetica", "sans-serif"],
  ["Segoe UI", "sans-serif"], ["Tahoma", "sans-serif"], ["Trebuchet MS", "sans-serif"],
  ["Verdana", "sans-serif"], ["Cambria", "serif"], ["Garamond", "serif"],
  ["Georgia", "serif"], ["Times New Roman", "serif"], ["Consolas", "monospace"],
  ["Courier New", "monospace"],
];
const GENERIC_FONTS = ["serif", "sans-serif", "monospace"];
// Old-style <font> attributes that do the same job as a CSS property.
const FONT_ATTRIBUTES = { color: "color", "font-family": "face", "font-size": "size" };
const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48];
const LINE_SPACINGS = ["1", "1.15", "1.5", "2", "2.5", "3"];
const TEXT_COLORS = [
  "#000000", "#434343", "#666666", "#999999", "#cccccc", "#ffffff",
  "#980000", "#e03131", "#e8590c", "#f08c00", "#2f9e44", "#0c8599",
  "#1971c2", "#3b5bdb", "#6741d9", "#c2255c", "#7f4f24", "#1b4332",
];
const HIGHLIGHTS = [
  "#fff59d", "#ffe066", "#ffd8a8", "#ffc9c9", "#fcc2d7", "#eebefa",
  "#d0bfff", "#bac8ff", "#a5d8ff", "#99e9f2", "#b2f2bb", "#e9ecef",
];
const BLOCKS = "p,div,li,h1,h2,h3,h4,h5,h6,pre,td,th,address,blockquote,body";
const TABLE_COLS = 8;
const TABLE_ROWS = 6;

// 16x16 stroke icons.
const ICONS = {
  painter: "M3 2.500h8v3.500H3zM11 4h2.500v4H8v2M6.800 10h2.400v4H6.800z",
  textColor: "M4 10 8 1.500 12 10M5.400 7h5.200",
  highlight: "M5 7.200 10.500 1.300l2.800 2.800L7.800 10H5zM5 10H2.800",
  strike: "M2 8h12M11.500 4.500C11 3 9.700 2.300 8 2.300 6 2.300 4.700 3.300 4.700 4.800c0 .8.300 1.400.900 1.900M4.300 11c.4 1.700 1.800 2.700 3.800 2.700s3.500-1 3.500-2.700c0-.4-.1-.800-.3-1.100",
  sup: "M2 5l6.500 8M8.500 5 2 13M11 3.200c0-1.600 3-1.600 3 0C14 4.500 11 5.200 11 6.500h3",
  sub: "M2 3l6.500 8M8.500 3 2 11M11 10.700c0-1.600 3-1.600 3 0 0 1.300-3 2-3 3.300h3",
  case: "M1.500 12.500 5 3.500l3.500 9M2.700 9.500h4.600M14 7.500v5M14 10a2 2.500 0 1 1-4 0 2 2.500 0 1 1 4 0",
  spacing: "M7.500 3.500H14M7.500 8H14M7.500 12.500H14M3.500 2.500v11M1.700 4.500l1.800-2 1.800 2M1.700 11.500l1.800 2 1.800-2",
  left: "M2 3h12M2 6.300h7M2 9.700h12M2 13h7",
  center: "M2 3h12M4.500 6.300h7M2 9.700h12M4.500 13h7",
  right: "M2 3h12M7 6.300h7M2 9.700h12M7 13h7",
  justify: "M2 3h12M2 6.300h12M2 9.700h12M2 13h12",
  code: "M5.500 4 1.500 8l4 4M10.500 4l4 4-4 4",
  codeBlock: "M1.500 2.500h13v11h-13zM4.500 6l2 2-2 2M8 10.500h3.500",
  table: "M1.500 2.500h13v11h-13zM1.500 6h13M1.500 9.800h13M6 2.500v11M10.300 2.500v11",
  rule: "M1.500 8h13",
  clear: "M4 3h9M8.500 3 7 9.500M9.500 10l4 4M13.500 10l-4 4M4.500 13H7",
};

const CSS = `
#${BAR_ID} { display:flex; flex-wrap:wrap; align-items:center; gap:2px;
  padding:3px 6px; border-top:1px solid color-mix(in srgb, currentColor 15%, transparent); }
#${BAR_ID}[hidden] { display:none; }
#${BAR_ID} button { appearance:none; display:inline-flex; align-items:center;
  justify-content:center; gap:3px; min-width:26px; height:26px; margin:0; padding:0 5px;
  border:1px solid transparent; border-radius:4px; background:transparent;
  color:inherit; font:inherit; font-size:12px; }
#${BAR_ID} button:hover { background:color-mix(in srgb, currentColor 12%, transparent); }
#${BAR_ID} button:active, #${BAR_ID} button[aria-pressed="true"] {
  background:color-mix(in srgb, currentColor 22%, transparent); }
#${BAR_ID} svg { width:16px; height:16px; fill:none; stroke:currentColor;
  stroke-width:1.300; stroke-linecap:round; stroke-linejoin:round; pointer-events:none; }
#${BAR_ID} .eft-sep { width:1px; height:18px; margin:0 4px;
  background:color-mix(in srgb, currentColor 25%, transparent); }
#${BAR_ID} .eft-arrow { font-size:8px; opacity:.7; pointer-events:none; }
#${BAR_ID} .eft-font { width:104px; overflow:hidden; text-overflow:ellipsis;
  white-space:nowrap; text-align:start; pointer-events:none; }
#${BAR_ID} .eft-swatch { stroke:color-mix(in srgb, currentColor 45%, transparent); stroke-width:.5; }
#${BAR_ID} .eft-size { min-width:44px; text-align:start; pointer-events:none; }
.eft-grid { display:grid; gap:4px; padding:8px; }
.eft-grid button { appearance:none; min-width:0; width:22px; height:22px; margin:0;
  padding:0; border:1px solid color-mix(in srgb, currentColor 35%, transparent); border-radius:3px; }
.eft-grid button:hover { outline:2px solid AccentColor; }
.eft-grid.eft-table { gap:2px; }
.eft-grid.eft-table button { width:18px; height:18px; background:transparent; border-radius:1px; }
.eft-grid.eft-table button.on { background:AccentColor; }
.eft-grid.eft-table button:hover { outline:none; }
.eft-grid .eft-wide { grid-column:1 / -1; width:auto; height:26px; background:transparent;
  color:inherit; font:inherit; text-align:center; }
.eft-grid div.eft-wide { height:auto; }
`;

class ComposeToolbar {
  constructor(win) {
    this.win = win;
    this.doc = win.document;
    this.popups = [];
    this.pendingStyles = null; // styles chosen with no selection, used on next typing
    this.painter = null;
    this.toggles = new Map();
    this.onEditorEvent = this.onEditorEvent.bind(this);
    this.build();
  }

  // ---------- editor access ----------

  get editorElement() {
    return this.doc.getElementById("messageEditor");
  }
  get mailDoc() {
    return this.editorElement.contentDocument;
  }
  get editor() {
    const el = this.editorElement;
    return el.getHTMLEditor(el.contentWindow);
  }
  get selection() {
    return this.editorElement.contentWindow.getSelection();
  }

  /** Runs fn as one undo step, then gives focus back to the message. */
  edit(fn) {
    const editor = this.editor;
    if (!editor) {
      return;
    }
    // Work with plain HTML tags; mail clients handle them most reliably.
    const css = editor.isCSSEnabled;
    editor.beginTransaction();
    try {
      editor.isCSSEnabled = false;
      fn(editor, this.mailDoc);
    } catch (e) {
      console.error("Extra Formatting Toolbar:", e);
    } finally {
      editor.isCSSEnabled = css;
      editor.endTransaction();
    }
    this.editorElement.contentWindow.focus();
    this.update();
  }

  command(name, value = null) {
    this.edit((_editor, doc) => doc.execCommand(name, false, value));
  }

  // ---------- inline styles ----------

  /**
   * Applies CSS to the selection. The editor first wraps the selection in
   * <font lang="x-eft"> (handling all the splitting), and those marker elements
   * are then turned into real styles.
   */
  applyStyles(styles) {
    this.edit(editor => {
      const collapsed = this.selection.isCollapsed;
      if (collapsed) {
        this.pendingStyles = { ...this.pendingStyles, ...styles };
      }
      editor.setInlineProperty("font", "lang", "x-eft");
      if (!collapsed) {
        this.convertMarkers(editor, styles);
      }
    });
  }

  convertMarkers(editor, styles) {
    for (const el of this.mailDoc.querySelectorAll('font[lang="x-eft"]')) {
      editor.removeAttribute(el, "lang");
      // Styles deeper inside the selection would win, so drop them first.
      for (const inner of el.querySelectorAll("[style], font")) {
        this.setStyles(editor, inner, styles, true);
        this.dropFontAttributes(editor, inner, styles);
      }
      this.dropFontAttributes(editor, el, styles);
      this.setStyles(editor, el, styles, false);
    }
  }

  dropFontAttributes(editor, el, styles) {
    for (const [prop, attribute] of Object.entries(FONT_ATTRIBUTES)) {
      if (styles[prop] && el.nodeName == "FONT" && el.hasAttribute(attribute)) {
        editor.removeAttribute(el, attribute);
      }
    }
  }

  setStyles(editor, el, styles, remove) {
    const probe = this.mailDoc.createElement("span");
    probe.style.cssText = el.getAttribute("style") || "";
    for (const [prop, value] of Object.entries(styles)) {
      if (remove) {
        probe.style.removeProperty(prop);
      } else {
        probe.style.setProperty(prop, value);
      }
    }
    const text = probe.style.cssText;
    if (text) {
      editor.setAttribute(el, "style", text);
    } else if (el.hasAttribute("style")) {
      editor.removeAttribute(el, "style");
    }
  }

  setFont(name, fallback) {
    if (name) {
      // Generic families only work without quotes.
      const family = GENERIC_FONTS.includes(name) ? name : `"${name.replace(/["\\]/g, "")}"`;
      this.applyStyles({ "font-family": fallback ? `${family}, ${fallback}` : family });
      return;
    }
    if (this.pendingStyles) {
      delete this.pendingStyles["font-family"];
    }
    this.edit(editor => editor.removeInlineProperty("font", "face"));
  }

  setHighlight(color) {
    if (color) {
      this.applyStyles({ "background-color": color });
      return;
    }
    if (this.pendingStyles) {
      delete this.pendingStyles["background-color"];
    }
    // "bgcolor" is the editor's internal name for text highlighting.
    this.edit(editor => editor.removeInlineProperty("font", "bgcolor"));
  }

  toggleCode() {
    this.edit(editor => {
      if (this.insideTag("CODE")) {
        editor.removeInlineProperty("code", "");
      } else {
        editor.setInlineProperty("code", "", "");
      }
    });
  }

  insideTag(tag) {
    let node = this.selection.focusNode;
    for (; node; node = node.parentNode) {
      if (node.nodeName == tag) {
        return true;
      }
    }
    return false;
  }

  // ---------- text and paragraphs ----------

  selectedTextNodes() {
    const sel = this.selection;
    if (!sel.rangeCount || sel.isCollapsed) {
      return [];
    }
    const range = sel.getRangeAt(0);
    const walker = this.mailDoc.createTreeWalker(
      this.mailDoc.body,
      this.win.NodeFilter.SHOW_TEXT
    );
    const nodes = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!range.intersectsNode(node)) {
        continue;
      }
      const start = node == range.startContainer ? range.startOffset : 0;
      const end = node == range.endContainer ? range.endOffset : node.length;
      if (end > start) {
        nodes.push({ node, start, end });
      }
    }
    return nodes;
  }

  changeCase(mode) {
    this.edit(editor => {
      const parts = this.selectedTextNodes();
      if (!parts.length) {
        return;
      }
      let fresh = true; // next letter starts a word / sentence
      const convert = text => {
        if (mode == "upper") {
          return text.toLocaleUpperCase();
        }
        if (mode == "lower") {
          return text.toLocaleLowerCase();
        }
        let out = "";
        for (const ch of text.toLocaleLowerCase()) {
          if (/[\p{L}\p{N}]/u.test(ch)) {
            out += fresh ? ch.toLocaleUpperCase() : ch;
            fresh = false;
          } else {
            out += ch;
            if (mode == "title" ? !/['’]/.test(ch) : /[.!?\n]/.test(ch)) {
              fresh = true;
            }
          }
        }
        return out;
      };
      let block = null;
      const replaced = parts.map(({ node, start, end }) => {
        const parentBlock = node.parentElement.closest(BLOCKS);
        if (parentBlock != block || node.previousSibling?.nodeName == "BR") {
          fresh = true;
          block = parentBlock;
        }
        const middle = convert(node.data.slice(start, end));
        const copy = this.mailDoc.createTextNode(
          node.data.slice(0, start) + middle + node.data.slice(end)
        );
        editor.insertNode(copy, node.parentNode, [...node.parentNode.childNodes].indexOf(node));
        editor.deleteNode(node);
        return { copy, start, end: start + middle.length };
      });
      const last = replaced.at(-1);
      this.selection.setBaseAndExtent(replaced[0].copy, replaced[0].start, last.copy, last.end);
    });
  }

  selectedBlocks() {
    const sel = this.selection;
    if (!sel.rangeCount) {
      return [];
    }
    const range = sel.getRangeAt(0);
    return [...this.mailDoc.body.querySelectorAll(BLOCKS)].filter(
      el => range.intersectsNode(el) && !el.querySelector(BLOCKS)
    );
  }

  setLineSpacing(value) {
    this.edit((editor, doc) => {
      let blocks = this.selectedBlocks();
      if (!blocks.length) {
        // "Body text" has no block of its own, so make one.
        doc.execCommand("formatBlock", false, "p");
        blocks = this.selectedBlocks();
      }
      for (const el of blocks) {
        this.setStyles(editor, el, { "line-height": value }, false);
      }
    });
  }

  // ---------- inserting ----------

  /**
   * Inserts an element built with DOM calls. Text from the message is only ever
   * added as text, so it can never turn into markup.
   */
  insertBlock(editor, el) {
    editor.insertElementAtSelection(el, true);
    // Leave somewhere to keep typing when it lands at the very end.
    if (!el.nextElementSibling && !el.nextSibling?.data?.trim()) {
      const p = this.mailDoc.createElement("p");
      p.append(this.mailDoc.createElement("br"));
      editor.insertNode(p, el.parentNode, [...el.parentNode.childNodes].indexOf(el) + 1);
    }
  }

  insertTable(rows, cols) {
    this.edit((editor, doc) => {
      const table = doc.createElement("table");
      table.setAttribute("cellspacing", "0");
      table.setAttribute("cellpadding", "4");
      table.setAttribute("style", "border-collapse:collapse;width:100%");
      const body = table.appendChild(doc.createElement("tbody"));
      for (let r = 0; r < rows; r++) {
        const row = body.appendChild(doc.createElement("tr"));
        for (let c = 0; c < cols; c++) {
          const cell = row.appendChild(doc.createElement("td"));
          cell.setAttribute(
            "style",
            "border:1px solid #999999;padding:4px 8px;vertical-align:top"
          );
          cell.append(doc.createElement("br"));
        }
      }
      this.insertBlock(editor, table);
      this.selection.collapse(table.querySelector("td"), 0);
    });
  }

  insertCodeBlock() {
    this.edit((editor, doc) => {
      const text = this.selection.isCollapsed ? "" : this.selection.toString();
      const pre = doc.createElement("pre");
      pre.setAttribute(
        "style",
        "background-color:#f4f4f4;color:#222222;border:1px solid #dddddd;padding:8px;" +
          "font-family:Consolas,Menlo,monospace;white-space:pre-wrap"
      );
      pre.append(text || doc.createElement("br"));
      this.insertBlock(editor, pre);
      if (text) {
        this.selection.selectAllChildren(pre);
        this.selection.collapseToEnd();
      } else {
        this.selection.collapse(pre, 0);
      }
    });
  }

  // ---------- format painter ----------

  togglePainter() {
    if (this.painter) {
      this.painter = null;
      this.update();
      return;
    }
    const sel = this.selection;
    if (!sel.rangeCount) {
      return;
    }
    const first = this.selectedTextNodes()[0]?.node ?? sel.focusNode;
    const el = first.nodeType == 1 ? first : first.parentElement;
    const cs = this.editorElement.contentWindow.getComputedStyle(el);
    let background = "transparent";
    for (let n = el; n && n != this.mailDoc.body; n = n.parentElement) {
      if (n.style.backgroundColor && !/^(P|DIV|TD|PRE)$/.test(n.nodeName)) {
        background = n.style.backgroundColor;
        break;
      }
    }
    const has = tags => !!el.closest(tags);
    const bodyFont = this.editorElement.contentWindow.getComputedStyle(this.mailDoc.body).fontFamily;
    this.painter = {
      styles: {
        ...(cs.fontFamily != bodyFont && { "font-family": cs.fontFamily }),
        "font-size": `${Math.round(parseFloat(cs.fontSize) * 7.5) / 10}pt`,
        color: cs.color,
        "background-color": background,
      },
      tags: {
        b: parseInt(cs.fontWeight) >= 600,
        i: cs.fontStyle == "italic",
        u: has("u"),
        strike: has("s,strike,del"),
      },
    };
    this.update();
  }

  paint() {
    const { styles, tags } = this.painter;
    this.painter = null;
    this.edit((editor, doc) => {
      const commands = { b: "bold", i: "italic", u: "underline", strike: "strikeThrough" };
      for (const [tag, wanted] of Object.entries(tags)) {
        if (doc.queryCommandState(commands[tag]) != wanted) {
          doc.execCommand(commands[tag]);
        }
      }
      editor.setInlineProperty("font", "lang", "x-eft");
      this.convertMarkers(editor, styles);
    });
  }

  clearFormatting() {
    this.edit((editor, doc) => {
      doc.execCommand("removeFormat");
      for (const el of this.selectedBlocks()) {
        if (el.style.lineHeight) {
          this.setStyles(editor, el, { "line-height": "" }, true);
        }
      }
    });
  }

  // ---------- events ----------

  onEditorEvent(event) {
    if (event.type == "input" && this.pendingStyles) {
      const styles = this.pendingStyles;
      if (this.mailDoc.querySelector('font[lang="x-eft"]')) {
        this.pendingStyles = null;
        const editor = this.editor;
        editor.beginTransaction();
        try {
          this.convertMarkers(editor, styles);
        } finally {
          editor.endTransaction();
        }
      }
    }
    if (event.type == "keydown" && event.key == "Escape" && this.painter) {
      this.painter = null;
    }
    if (
      event.type == "mousedown" ||
      (event.type == "keydown" && /^(Arrow|Home|End|Page)/.test(event.key))
    ) {
      this.pendingStyles = null; // caret moved away
    }
    if (event.type == "mouseup" && this.painter && !this.selection.isCollapsed) {
      this.paint();
    }
    if (event.type != "mousedown") {
      this.update();
    }
  }

  update() {
    const compose = this.win.gMsgCompose;
    this.bar.hidden = !!compose && !compose.composeHTML;
    let doc;
    try {
      doc = this.mailDoc;
      if (this.bar.hidden || !doc?.body || !this.selection?.rangeCount) {
        return;
      }
      for (const [name, button] of this.toggles) {
        let on;
        if (name == "code") {
          on = this.insideTag("CODE");
        } else if (name == "painter") {
          on = !!this.painter;
        } else {
          on = doc.queryCommandState(name);
        }
        button.setAttribute("aria-pressed", on ? "true" : "false");
      }
      const node = this.selection.focusNode;
      const el = node.nodeType == 1 ? node : node.parentElement;
      const px = parseFloat(this.editorElement.contentWindow.getComputedStyle(el).fontSize);
      const pt = this.pendingStyles?.["font-size"] ?? `${Math.round(px * 7.5) / 10}pt`;
      const view = this.editorElement.contentWindow;
      const family = this.pendingStyles?.["font-family"] ?? view.getComputedStyle(el).fontFamily;
      this.fontLabel.textContent =
        family == view.getComputedStyle(doc.body).fontFamily
          ? "Default font"
          : family.split(",")[0].replace(/["']/g, "").trim();
      this.sizeLabel.textContent = pt.replace("pt", " pt");
    } catch (e) {
      // The message is still loading.
    }
  }

  // ---------- building the toolbar ----------

  html(tag, attrs = {}, ...children) {
    const el = this.doc.createElementNS(HTML, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    el.append(...children);
    return el;
  }

  icon(name, color) {
    const svg = this.doc.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    const path = this.doc.createElementNS(SVG, "path");
    path.setAttribute("d", ICONS[name]);
    svg.append(path);
    if (color) {
      // A color bar under the icon, showing the last color used.
      const bar = this.doc.createElementNS(SVG, "rect");
      for (const [k, v] of Object.entries({ x: 1.5, y: 12, width: 13, height: 3.2, rx: 0.8 })) {
        bar.setAttribute(k, v);
      }
      bar.classList.add("eft-swatch");
      bar.style.fill = color;
      svg.append(bar);
    }
    return svg;
  }

  button(id, title, action, ...content) {
    const b = this.html("button", {
      type: "button", id: `eft-${id}`, title, "aria-label": title, tabindex: "-1",
    });
    b.append(...(content.length ? content : [this.icon(id)]));
    // Keep the cursor and selection in the message.
    b.addEventListener("mousedown", e => e.preventDefault());
    b.addEventListener("click", () => action(b));
    this.bar.append(b);
    return b;
  }

  toggle(id, title, commandName, action) {
    const b = this.button(id, title, action ?? (() => this.command(commandName)));
    this.toggles.set(commandName, b);
  }

  arrow() {
    return this.html("span", { class: "eft-arrow", "aria-hidden": "true" }, "▼");
  }

  separator() {
    this.bar.append(this.html("span", { class: "eft-sep" }));
  }

  menu(id, title, items, ...content) {
    const popup = this.doc.createXULElement("menupopup");
    for (const [label, action] of items) {
      const item = this.doc.createXULElement("menuitem");
      item.setAttribute("label", label);
      item.addEventListener("command", action);
      popup.append(item);
    }
    this.attachPopup(id, title, popup, content);
  }

  attachPopup(id, title, popup, content) {
    popup.id = `eft-${id}-popup`;
    this.doc.getElementById("mainPopupSet").append(popup);
    this.popups.push(popup);
    const b = this.button(
      id, title, btn => popup.openPopup(btn, "after_start"),
      ...(content.length ? content : [this.icon(id)]), this.arrow()
    );
    b.setAttribute("aria-haspopup", "true");
  }

  panel(id, title, grid, ...content) {
    const panel = this.doc.createXULElement("panel");
    panel.setAttribute("noautofocus", "true");
    panel.append(grid);
    grid.addEventListener("mousedown", e => e.preventDefault());
    this.attachPopup(id, title, panel, content);
    return panel;
  }

  palette(id, title, colors, startColor, noneLabel, apply) {
    const icon = this.icon(id, startColor);
    const grid = this.html("div", { class: "eft-grid" });
    grid.style.gridTemplateColumns = "repeat(6, 22px)";
    const add = (color, button) => {
      button.addEventListener("click", () => {
        panel.hidePopup();
        if (color) {
          icon.querySelector(".eft-swatch").style.fill = color;
        }
        apply(color);
      });
      grid.append(button);
    };
    for (const color of colors) {
      const b = this.html("button", { type: "button", title: color, "aria-label": color });
      b.style.backgroundColor = color;
      add(color, b);
    }
    if (noneLabel) {
      add(null, this.html("button", { type: "button", class: "eft-wide" }, noneLabel));
    }
    const panel = this.panel(id, title, grid, icon);
  }

  fontMenu() {
    const popup = this.doc.createXULElement("menupopup");
    const add = (label, name, fallback) => {
      const item = this.doc.createXULElement("menuitem");
      item.setAttribute("label", label);
      if (name) {
        item.style.fontFamily = `"${name}"`;
      }
      item.addEventListener("command", () => this.setFont(name, fallback));
      popup.append(item);
    };
    add("Default font", null);
    popup.append(this.doc.createXULElement("menuseparator"));
    // Reading the installed fonts takes a moment, so do it in the background.
    this.fontsReady = Cc["@mozilla.org/gfx/fontenumerator;1"]
      .createInstance(Ci.nsIFontEnumerator)
      .EnumerateAllFontsAsync()
      .catch(() => [])
      .then(installed => {
        const have = new Set(installed);
        const common = COMMON_FONTS.filter(([name]) => !have.size || have.has(name));
        common.forEach(([name, fallback]) => add(name, name, fallback));
        const shown = new Set(common.map(([name]) => name));
        const rest = installed.filter(name => !shown.has(name));
        if (common.length && rest.length) {
          popup.append(this.doc.createXULElement("menuseparator"));
        }
        rest.forEach(name => add(name, name));
      });
    this.fontLabel = this.html("span", { class: "eft-font" }, "Default font");
    this.attachPopup("font", "Font", popup, [this.fontLabel]);
  }

  tablePicker() {
    const grid = this.html("div", { class: "eft-grid eft-table" });
    grid.style.gridTemplateColumns = `repeat(${TABLE_COLS}, 18px)`;
    const label = this.html("div", { class: "eft-wide" }, "Insert table");
    const cells = [];
    for (let r = 1; r <= TABLE_ROWS; r++) {
      for (let c = 1; c <= TABLE_COLS; c++) {
        const text = `${r} × ${c}`;
        const b = this.html("button", { type: "button", "aria-label": `${text} table` });
        b.addEventListener("mouseenter", () => {
          label.textContent = `${text} table`;
          for (const cell of cells) {
            cell.b.classList.toggle("on", cell.r <= r && cell.c <= c);
          }
        });
        b.addEventListener("click", () => {
          panel.hidePopup();
          this.insertTable(r, c);
        });
        cells.push({ b, r, c });
        grid.append(b);
      }
    }
    grid.append(label);
    const panel = this.panel("table", "Insert table", grid);
  }

  build() {
    this.sheet = "data:text/css;charset=utf-8," + encodeURIComponent(CSS);
    this.win.windowUtils.loadSheetUsingURIString(this.sheet, this.win.windowUtils.AUTHOR_SHEET);
    this.bar = this.html("div", {
      id: BAR_ID, role: "toolbar", "aria-label": "Extra formatting",
    });

    this.fontMenu();
    this.sizeLabel = this.html("span", { class: "eft-size" }, "Size");
    this.menu(
      "size", "Font size",
      FONT_SIZES.map(s => [`${s} pt`, () => this.applyStyles({ "font-size": `${s}pt` })]),
      this.sizeLabel
    );
    this.palette("textColor", "Text color", TEXT_COLORS, "#e03131", null, c => this.applyStyles({ color: c }));
    this.palette("highlight", "Highlight", HIGHLIGHTS, "#ffe066", "No highlight", c => this.setHighlight(c));
    this.separator();
    this.toggle("strike", "Strikethrough", "strikeThrough");
    this.toggle("sup", "Superscript", "superscript");
    this.toggle("sub", "Subscript", "subscript");
    this.menu("case", "Change case", [
      ["UPPERCASE", () => this.changeCase("upper")],
      ["lowercase", () => this.changeCase("lower")],
      ["Title Case", () => this.changeCase("title")],
      ["Sentence case", () => this.changeCase("sentence")],
    ]);
    this.separator();
    this.toggle("left", "Align left", "justifyLeft");
    this.toggle("center", "Center", "justifyCenter");
    this.toggle("right", "Align right", "justifyRight");
    this.toggle("justify", "Justify", "justifyFull");
    this.menu("spacing", "Line spacing", LINE_SPACINGS.map(v => [v, () => this.setLineSpacing(v)]));
    this.separator();
    this.tablePicker();
    this.button("rule", "Horizontal line", () => this.command("insertHorizontalRule"));
    this.toggle("code", "Inline code", "code", () => this.toggleCode());
    this.button("codeBlock", "Code block", () => this.insertCodeBlock());
    this.separator();
    this.toggle(
      "painter", "Copy formatting: click, then select the text to format",
      "painter", () => this.togglePainter()
    );
    this.button("clear", "Clear formatting", () => this.clearFormatting());

    this.doc.getElementById("FormatToolbox").append(this.bar);
    this.events = ["input", "keydown", "keyup", "mousedown", "mouseup"];
    for (const type of this.events) {
      this.editorElement.addEventListener(type, this.onEditorEvent, true);
    }
    this.onReady = () => this.update();
    this.win.addEventListener("compose-editor-ready", this.onReady);
    this.update();
  }

  destroy() {
    for (const type of this.events) {
      this.editorElement?.removeEventListener(type, this.onEditorEvent, true);
    }
    this.win.removeEventListener("compose-editor-ready", this.onReady);
    this.win.windowUtils.removeSheetUsingURIString(this.sheet, this.win.windowUtils.AUTHOR_SHEET);
    this.popups.forEach(p => p.remove());
    this.bar.remove();
  }
}

var formatToolbar = class extends ExtensionAPI {
  getAPI(context) {
    const { extension } = context;
    const toolbars = new Map();
    const listenerId = `${extension.id}-compose`;
    context.callOnClose({
      close() {
        ExtensionSupport.unregisterWindowListener(listenerId);
        for (const toolbar of toolbars.values()) {
          toolbar.destroy();
        }
        toolbars.clear();
      },
    });
    return {
      formatToolbar: {
        async start() {
          ExtensionSupport.registerWindowListener(listenerId, {
            chromeURLs: [COMPOSE_URL],
            onLoadWindow(win) {
              try {
                toolbars.set(win, new ComposeToolbar(win));
              } catch (e) {
                console.error("Extra Formatting Toolbar could not start:", e);
              }
            },
            onUnloadWindow(win) {
              toolbars.delete(win);
            },
          });
        },
      },
    };
  }

  onShutdown(isAppShutdown) {
    if (!isAppShutdown) {
      // Make sure an updated version is not served from the cache.
      Services.obs.notifyObservers(null, "startupcache-invalidate");
    }
  }
};
