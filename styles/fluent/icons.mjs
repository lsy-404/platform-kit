import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const source = join(dirname(createRequire(import.meta.url).resolve("@fluentui/svg-icons/package.json")), "icons");
const icons = {
  "check": ["checkmark", 16],
  "chevron-down": ["chevron_down", 16],
  "chevron-up": ["chevron_up", 16],
  "upload": ["arrow_upload", 16],
  "home": ["home", 20],
  "chat": ["chat", 20],
  "globe": ["globe", 20],
  "settings": ["settings", 20],
  "people": ["people", 20],
  "receipt": ["receipt", 20],
  "route": ["arrow_routing", 20],
  "panel-collapse": ["panel_left_contract", 20],
  "panel-expand": ["panel_left_expand", 20],
  "key": ["key", 20],
  "book": ["book", 20],
  "code": ["code", 20],
  "play": ["play", 20],
  "shield": ["shield", 20],
  "person": ["person", 20],
  "music-note": ["music_note_1", 20],
  "games": ["games", 20],
  "plug": ["plug_connected", 20],
  "data-usage": ["data_usage", 20],
  "beaker": ["beaker", 20],
  "document": ["document", 20],
  "translate": ["translate", 20],
};
const data = {};
for (const [name, [file, size]] of Object.entries(icons)) {
  const svg = await readFile(join(source, `${file}_${size}_regular.svg`), "utf8");
  data[name] = [...svg.matchAll(/<path d="([^"]+)"/g)].map(match => match[1]);
}
const body = Object.entries(data).map(([name, paths]) => `  ${JSON.stringify(name)}: ${JSON.stringify(paths)},`).join("\n");
const sizes = Object.entries(icons).map(([name, [, size]]) => `  ${JSON.stringify(name)}: ${size},`).join("\n");
await writeFile(new URL("src/vue/icon-data.ts", import.meta.url), `export const iconData = {\n${body}\n} as const;\n\nexport const iconSize: Record<keyof typeof iconData, number> = {\n${sizes}\n};\n`);
