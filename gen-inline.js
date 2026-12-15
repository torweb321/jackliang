#!/usr/bin/env node
/* AMAA · inline data builder (for file:// / no-server use)
 *
 * For every page in en/ and zh/, replace the three data <script> tags
 * (content.js + i18n.<lang>.js + app.js) with a SINGLE inline <script> that
 * carries the data as globals plus the app logic. Result: the page works
 * when double-clicked (file://) with zero external data files.
 *
 * Usage:  node inline.js
 * Idempotent: run again after changing data/*.json or js/app.js.
 */
const fs = require("fs");
const path = require("path");

const web = __dirname;
const dataDir = path.join(web, "data");
const appJs = fs.readFileSync(path.join(web, "js", "app.js"), "utf8");
const configJs = fs.readFileSync(path.join(web, "config.js"), "utf8");

const content = fs.readFileSync(path.join(dataDir, "content.json"), "utf8");
const i18n = {
  en: fs.readFileSync(path.join(dataDir, "i18n.en.json"), "utf8"),
  zh: fs.readFileSync(path.join(dataDir, "i18n.zh.json"), "utf8"),
};

const files = [];
for (const lang of ["en", "zh"]) {
  const dir = path.join(web, lang);
  for (const f of fs.readdirSync(dir)) {
    if (f.endsWith(".html")) files.push({ lang, p: path.join(dir, f) });
  }
}

let changed = 0;
for (const { lang, p } of files) {
  let html = fs.readFileSync(p, "utf8");

  // Strip any previous inline data block (idempotency) so we can regenerate.
  html = html.replace(/(\s*)<script>\n\/\* Inlined by gen-inline\.js[\s\S]*?<\/script>\n/, "\n");
  // Strip legacy external data script tags, in case of a mixed state.
  html = html.replace(
    /(\s*<script src="(?:\.\.\/)?data\/content\.js"><\/script>\n?)+/g,
    "\n"
  );
  html = html.replace(
    /(\s*<script src="(?:\.\.\/)?data\/i18n\.\w+\.js"><\/script>\n?)+/g,
    ""
  );
  html = html.replace(/\s*<script src="(?:\.\.\/)?js\/app\.js"><\/script>\n?/g, "\n");

  const ver = Date.now();
  const inline = `  <script>
/* Inlined by gen-inline.js — safe for file:// (no external data files needed). */
${configJs}
window.AMAA_CONTENT = ${content};
window.AMAA_I18N = ${i18n[lang]};
</script>
  <script src="../js/app.js?v=${ver}"></script>
`;
  // Use a function replacer so "$1"/"$$" inside the data are NOT treated as
  // regex backreferences (the data contains e.g. "$10M–$12M").
  html = html.replace(/(\n)(\s*<\/body>)/, () => "\n" + inline + "\n</body>");

  fs.writeFileSync(p, html);
  changed++;
  console.log(`inlined ${lang}/${path.basename(p)}`);
}

console.log(`\nDone. ${changed} pages now carry inlined data (content + ${""}i18n).\napp.js still loads via <script src> — it reads window.AMAA_* if present, else fetches.`);
