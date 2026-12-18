// Stand-in for the design canvas runtime that design/source/*.html expects as
// ./support.js. It renders each artboard once, with the sample data in its own
// <script data-dc-script>, so the designs can be screenshotted for comparison.
// Handles <helmet>, <sc-for list as>, <sc-if value> and {{expressions}}.
// Interactive handlers (onClick) are dropped: this is a still picture.

(function () {
  class DCLogic {
    constructor(props) {
      this.props = props || {};
      this.state = {};
    }
    setState(next) {
      Object.assign(this.state, typeof next === "function" ? next(this.state) : next);
    }
  }
  window.DCLogic = DCLogic;

  const strip = (s) => s.trim().replace(/^\{\{/, "").replace(/\}\}$/, "");

  function evaluate(expr, ctx) {
    try {
      return new Function(...Object.keys(ctx), `return (${expr});`)(...Object.values(ctx));
    } catch {
      return "";
    }
  }

  function interpolate(text, ctx) {
    return text.replace(/\{\{([\s\S]+?)\}\}/g, (_, e) => {
      const v = evaluate(e.trim(), ctx);
      return v == null || v === false ? "" : String(v);
    });
  }

  function render(node, ctx) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.textContent.includes("{{")) node.textContent = interpolate(node.textContent, ctx);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.tagName.toLowerCase();

    // Inside a table the loops arrive as <template data-sc="for|if"> (see below).
    const sc = tag === "template" ? node.dataset.sc : tag.startsWith("sc-") ? tag.slice(3) : null;
    const kidsOf = (n) => (n.tagName.toLowerCase() === "template" ? [...n.content.childNodes].map((k) => document.importNode(k, true)) : [...n.childNodes]);

    if (sc === "for") {
      const list = evaluate(strip(node.getAttribute("list") || ""), ctx) || [];
      const as = node.getAttribute("as") || "item";
      const out = document.createDocumentFragment();
      list.forEach((item, index) => {
        for (const child of kidsOf(node)) {
          const copy = child.cloneNode(true);
          out.appendChild(copy);
          render(copy, { ...ctx, [as]: item, index });
        }
      });
      node.replaceWith(out);
      return;
    }

    if (sc === "if") {
      if (!evaluate(strip(node.getAttribute("value") || ""), ctx)) {
        node.remove();
        return;
      }
      const kids = kidsOf(node);
      node.replaceWith(...kids);
      kids.forEach((k) => render(k, ctx));
      return;
    }

    for (const attr of [...node.attributes]) {
      if (/^on/i.test(attr.name)) node.removeAttribute(attr.name);
      else if (attr.value.includes("{{")) node.setAttribute(attr.name, interpolate(attr.value, ctx));
    }
    [...node.childNodes].forEach((c) => render(c, ctx));
  }

  document.addEventListener("DOMContentLoaded", async () => {
    const script = document.querySelector("script[data-dc-script]");
    const root = document.querySelector("x-dc");
    if (!script || !root) return;
    // The HTML parser moves an unknown <sc-for> out of a <tbody>, leaving its
    // rows behind. Where a board has a table, read the board again with each
    // loop as a <template>, which a table may hold.
    if (root.querySelector("table")) {
      const source = await (await fetch(location.href)).text();
      const inner = /<x-dc>([\s\S]*)<\/x-dc>/.exec(source)?.[1];
      if (inner)
        root.innerHTML = inner
          .replace(/<sc-(for|if)\b/g, '<template data-sc="$1"')
          .replace(/<\/sc-(for|if)>/g, "</template>");
    }
    const Component = new Function("DCLogic", `${script.textContent}; return Component;`)(DCLogic);
    // Props a board offers (Signin's "screen") can be set from the address: ?screen=Login%20closed
    const props = Object.fromEntries(new URLSearchParams(location.search));
    const instance = new Component(props);
    const vals = instance.renderVals();

    const helmet = root.querySelector("helmet");
    if (helmet) {
      [...helmet.childNodes].forEach((n) => document.head.appendChild(n));
      helmet.remove();
    }
    const base = document.createElement("style");
    base.textContent = "x-dc{display:block}";
    document.head.appendChild(base);

    [...root.childNodes].forEach((c) => render(c, vals));
    document.documentElement.dataset.rendered = "true";
  });
})();
