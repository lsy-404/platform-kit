import { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

type ViewportOptions = { fov?: number; near?: number; far?: number; stencil?: boolean; pixelRatio?: number };
export function createViewport(element: HTMLElement, options: ViewportOptions = {}) {
  const scene = new Scene();
  const camera = new PerspectiveCamera(options.fov ?? 34, 1, options.near ?? 0.1, options.far ?? 2000);
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, stencil: options.stencil ?? false });
  const canvas = renderer.domElement;
  element.append(canvas);
  const controls = new OrbitControls(camera, canvas);
  function resize() {
    const width = element.clientWidth,
      height = element.clientHeight;
    if (!width || !height) return false;
    renderer.setPixelRatio(options.pixelRatio ?? Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    return true;
  }
  resize();
  function dispose() {
    controls.dispose();
    renderer.dispose();
    canvas.remove();
  }
  return { scene, camera, renderer, controls, resize, dispose };
}

type StudioOptions = {
  root: HTMLElement;
  title: string;
  stage: HTMLElement;
  toolbar?: HTMLElement;
  tools?: HTMLElement;
  panels: { label: string; content: HTMLElement }[];
};
export function mountStudio(options: StudioOptions) {
  const { root, toolbar, stage, tools, panels } = options;
  const header = document.createElement("header");
  header.className = "tu-bar";
  const title = document.createElement("h1");
  title.textContent = options.title;
  const modes = document.createElement("nav");
  modes.setAttribute("aria-label", "视图");
  header.append(title, modes);
  if (toolbar) {
    toolbar.classList.add("tu-actions-host");
    header.append(toolbar);
  }
  const workspace = document.createElement("div");
  workspace.className = "tu-workspace";
  const viewer = document.createElement("div");
  viewer.className = "tu-canvas-wrap";
  stage.classList.add("tu-viewport");
  viewer.append(stage);
  if (tools) {
    tools.classList.add("tu-camera");
    viewer.append(tools);
  }
  workspace.append(viewer);
  const buttons = new Map<string, HTMLButtonElement>();
  function select(label: string) {
    if (!buttons.has(label)) return;
    for (const [name, button] of buttons) button.setAttribute("aria-pressed", String(name === label));
    for (const panel of panels) panel.content.hidden = panel.label !== label;
  }
  for (const panel of panels) {
    panel.content.classList.add("tu-panel");
    panel.content.setAttribute("aria-label", panel.label);
    workspace.append(panel.content);
  }
  for (const label of [...panels.map((panel) => panel.label), "沉浸"]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.onclick = () => select(label);
    modes.append(button);
    buttons.set(label, button);
  }
  root.classList.add("tu-studio");
  root.setAttribute("data-fluent-theme", "light");
  root.append(header, workspace);
  select(panels[0]?.label ?? "沉浸");
  function dispose() {
    for (const button of buttons.values()) button.onclick = null;
    header.remove();
    workspace.remove();
    root.classList.remove("tu-studio");
    root.removeAttribute("data-fluent-theme");
  }
  return { title, select, dispose };
}
