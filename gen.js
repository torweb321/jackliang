#!/usr/bin/env node
/* AMAA · generate inline data modules from JSON
 *
 * Pages load i18n + content via inlined <script src="../data/*.js"> so the
 * site works both over http AND when the folder is opened directly (file://).
 * These .js files are generated from the JSON sources — after editing any
 * data/*.json, run this to keep the .js in sync:
 *
 *     node gen.js
 *
 * Outputs (all in data/):
 *   content.js        -> window.AMAA_CONTENT
 *   i18n.en.js        -> window.AMAA_I18N
 *   i18n.zh.js        -> window.AMAA_I18N
 */
const fs = require("fs");
const path = require("path");

const DATA = __dirname; // this script lives next to data/ ... actually in web/
// web/gen.js -> data dir is ./data
const outDir = path.join(DATA, "data");

const jobs = [
  { in: "content.json", out: "content.js", global: "window.AMAA_CONTENT" },
  { in: "i18n.en.json", out: "i18n.en.js", global: "window.AMAA_I18N" },
  { in: "i18n.zh.json", out: "i18n.zh.js", global: "window.AMAA_I18N" },
];

let ok = true;
for (const j of jobs) {
  const src = path.join(outDir, j.in);
  if (!fs.existsSync(src)) {
    console.error(`✗ missing source ${src}`);
    ok = false;
    continue;
  }
  const raw = fs.readFileSync(src, "utf8");
  let json;
  try {
    json = JSON.parse(raw); // validate
  } catch (e) {
    console.error(`✗ invalid JSON in ${j.in}: ${e.message}`);
    ok = false;
    continue;
  }
  const dest = path.join(outDir, j.out);
  // Pretty JSON (2-space) so the generated .js stays readable.
  const body = JSON.stringify(json, null, 2);
  fs.writeFileSync(dest, `${j.global} = ${body};\n`);
  console.log(`✓ ${j.in}  ->  ${j.out}  (${j.global})`);
}

if (!ok) {
  process.exit(1);
}
console.log("\nDone. Data modules are in sync with the JSON sources.");
console.log("Tip: commit data/*.js to version control so the site works without a build step.");
