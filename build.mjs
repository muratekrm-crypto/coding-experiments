// Inlines CSS + JS into a single self-contained file (dist/index.html)
// used for the shareable preview. The canonical site remains the
// multi-file build at ./index.html.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const html = readFileSync("index.html", "utf8");
const css  = readFileSync("assets/css/styles.css", "utf8");
const js   = readFileSync("assets/js/main.js", "utf8");

// Grab everything inside <body>…</body>
const body = html.slice(html.indexOf("<body>") + 6, html.lastIndexOf("</body>"));

// Drop the external script tag; we inline it instead.
const bodyClean = body.replace(/\s*<script src="assets\/js\/main\.js"[^>]*><\/script>/, "");

const out =
`<style>\n${css}\n</style>\n${bodyClean}\n<script>\n${js}\n</script>\n`;

mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", out);
console.log("Built dist/index.html — " + (out.length / 1024).toFixed(1) + " KB");
