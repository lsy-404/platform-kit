import { copyFile, readFile, writeFile } from "node:fs/promises";
await copyFile("../../LICENSE", "dist/LICENSE");
const files = ["../fluent/src/styles/tokens.css", "src/host.css"];
const styles = await Promise.all(files.map((file) => readFile(file, "utf8")));
await writeFile("dist/host.css", styles.join("\n"));
