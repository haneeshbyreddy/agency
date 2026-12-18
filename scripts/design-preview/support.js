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

    if (tag === "sc-for") {
      const list = evaluate(strip(node.getAttribute("list") || ""), ctx) || [];
      const as = node.getAttribute("as") || "item";
      const out = document.createDocumentFragment();
      list.forEach((item, index) => {
        for (const child of node.childNodes) {
          const copy = child.cloneNode(true);
          out.appendChild(copy);
          render(copy, { ...ctx, [as]: item, index });
        }
      });
      node.replaceWith(out);
      return;
    }

    if (tag === "sc-if") {
      if (!evaluate(strip(node.getAttribute("value") || ""), ctx)) {
        node.remove();
        return;
      }
      const kids = [...node.childNodes];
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

  document.addEventListener("DOMContentLoaded", () => {
    const script = document.querySelector("script[data-dc-script]");
    const root = document.querySelector("x-dc");
    if (!script || !root) return;
    const Component = new Function("DCLogic", `${script.textContent}; return Component;`)(DCLogic);
    const instance = new Component({});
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
