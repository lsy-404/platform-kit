import { h, type VNode } from "vue";
import { iconData, iconSize } from "./icon-data.js";

export type FluentIconName = keyof typeof iconData;

export function fluentIcon(name: FluentIconName, className?: string): VNode {
  const size = iconSize[name];
  return h("svg", {
    class: ["fluent-icon", className],
    "data-icon": name,
    "aria-hidden": "true",
    xmlns: "http://www.w3.org/2000/svg",
    width: size,
    height: size,
    viewBox: `0 0 ${size} ${size}`,
    fill: "currentColor",
    focusable: "false",
  }, iconData[name].map(d => h("path", { d })));
}
