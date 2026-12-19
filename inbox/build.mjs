import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";

mkdirSync("dist/server", {recursive: true});
mkdirSync("dist/.openai", {recursive: true});
copyFileSync(".openai/hosting.json", "dist/.openai/hosting.json");
const files = {};
for (const name of ["index.html", "live.js", "recordings.js", "capture.js", "rumble.js", "predict.js", "app.js", "style.css", "timing.js", "probe.js"]) {
  files["/" + name] = readFileSync("web/" + name, "utf8");
}
files["/index.html"] = files["/index.html"].replace('<html lang="en">', '<html lang="en" data-inbox>');
const worker = readFileSync("worker.mjs", "utf8");
writeFileSync("dist/server/index.js", "const files = " + JSON.stringify(files) + ";\n" + worker);
