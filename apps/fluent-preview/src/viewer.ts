import { createApp, h } from "vue";
import { ModelViewer, type Preset } from "@platform-kit/three-ui";
import "@platform-kit/fluent/style.css";
import "@platform-kit/three-ui/style.css";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

function sample() {
  const root = new T.Group();
  const cream = 0xffebc6,
    ink = 0x17252c,
    teal = 0x08736e,
    silver = 0xc1c6bd,
    amber = 0xf96528;
  function part(
    name: string,
    geometry: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    metalness = 0.12,
  ) {
    const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ color, metalness, roughness: 0.38 }));
    mesh.name = name;
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  }
  function box(
    name: string,
    color: number,
    w: number,
    h: number,
    d: number,
    r: number,
    x: number,
    y: number,
    z: number,
  ) {
    return part(name, new RoundedBoxGeometry(w, h, d, w < 0.1 ? 1 : 4, r), color, x, y, z);
  }
  function lens(name: string, color: number, r: number, z: number, d: number, m: number) {
    const ring = part(name, new T.CylinderGeometry(r, r, d, 96), color, 0.35, -0.1, z, m);
    ring.rotation.x = Math.PI / 2;
    return ring;
  }
  const bodies = [
    ["松绿", teal],
    ["炭黑", ink],
    ["赤陶", 0xb54930],
    ["雾蓝", 0x5489b7],
  ] as const;
  const shells = bodies.map(([label, color]) => ({
    label,
    color: new T.Color(color).getStyle(),
    nodes: [box(label, color, 4.6, 2.7, 1.54, 0.32, 0, 0, 0)],
  }));
  box("顶盖", cream, 4.62, 0.96, 1.56, 0.26, 0, 1.02, 0);
  box("底座", cream, 4.54, 0.32, 1.48, 0.15, 0, -1.26, 0);
  const grip = box("握柄", ink, 0.72, 1.78, 0.48, 0.21, -1.78, -0.28, 0.69);
  box("取景框", ink, 1.02, 0.56, 0.24, 0.13, 0.36, 1.13, 0.78);
  box("取景玻璃", 0x345469, 0.77, 0.36, 0.13, 0.07, 0.36, 1.13, 0.88);
  box("闪光灯", silver, 0.89, 0.46, 0.18, 0.09, 1.62, 1.09, 0.76);
  for (let i = 0; i < 8; i++)
    box("柔光片 " + (i + 1), 0xfff9e6, 0.075, 0.33, 0.04, 0.016, 1.29 + i * 0.094, 1.09, 0.86);
  part("快门", new T.CylinderGeometry(0.29, 0.29, 0.18, 48), amber, -1.54, 1.56, 0);
  part("拨轮", new T.CylinderGeometry(0.46, 0.46, 0.19, 64), ink, 1.4, 1.57, 0);
  lens("卡口", silver, 1.19, 0.85, 0.26, 0.72);
  lens("镜筒", ink, 1.1, 1.09, 0.47, 0.46);
  lens("橙色饰环", amber, 1.054, 1.35, 0.085, 0.3);
  const focus = lens("对焦环", 0x29343a, 1.028, 1.55, 0.34, 0.54);
  const opticsStart = root.children.length;
  lens("前环", ink, 0.96, 1.74, 0.1, 0.44);
  lens("内圈", silver, 0.77, 1.796, 0.03, 0.86);
  lens("遮光圈", ink, 0.73, 1.817, 0.04, 0.15);
  const glass = part("光学玻璃", new T.SphereGeometry(0.61, 64, 32), 0x193451, 0.35, -0.1, 1.83, 0.74);
  glass.scale.z = 0.34;
  glass.material.roughness = 0.12;
  const standard = root.children.slice(opticsStart);
  function attachment(label: string, r: number, length: number, color: number) {
    const start = root.children.length;
    const end = 1.7 + length;
    lens(label, ink, r, 1.7 + length / 2, length, 0.46);
    lens(label + "饰环", color, r + 0.012, end - 0.13, 0.08, 0.45);
    lens(label + "前环", 0x303940, r * 0.9, end, 0.055, 0.4);
    lens(label + "内圈", ink, r * 0.79, end + 0.04, 0.05, 0.25);
    const front = part(
      label + "玻璃",
      new T.SphereGeometry(r * 0.665, 64, 32),
      0x153454,
      0.35,
      -0.1,
      end + 0.065,
      0.76,
    );
    front.scale.z = 0.28;
    front.material.roughness = 0.1;
    return { label, nodes: root.children.slice(start) };
  }
  const lenses = [
    { label: "标准", nodes: standard },
    attachment("广角", 1.21, 0.42, silver),
    attachment("长焦", 0.92, 1.59, amber),
  ];
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30;
    const ridge = box(
      "防滑纹 " + (i + 1),
      ink,
      0.042,
      0.06,
      0.28,
      0.015,
      0.35 + 1.03 * Math.sin(a),
      -0.1 + 1.03 * Math.cos(a),
      1.55,
    );
    ridge.rotation.z = -a;
    focus.attach(ridge);
  }
  const indicator = part("指示灯", new T.SphereGeometry(0.108), amber, -1.6, 1.02, 0.78);
  indicator.scale.z = 0.6;
  root.animations = [
    new T.AnimationClip("调焦", 3, [
      new T.QuaternionKeyframeTrack(
        "对焦环.quaternion",
        [0, 1.5, 3],
        [0, 1.6, 0].flatMap((angle) =>
          new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, angle, 0)).toArray(),
        ),
      ),
      new T.VectorKeyframeTrack(
        "快门.position",
        [0, 1.5, 1.65, 1.8, 3],
        [-1.54, 1.56, 0, -1.54, 1.56, 0, -1.54, 1.45, 0, -1.54, 1.56, 0, -1.54, 1.56, 0],
      ),
    ]),
  ];
  const flash = [
    box("热靴", ink, 0.58, 0.28, 0.6, 0.05, 0.35, 1.63, 0),
    box("灯座", ink, 0.83, 0.42, 0.64, 0.1, 0.35, 1.88, 0),
    box("外闪", ink, 1.72, 0.88, 0.92, 0.16, 0.35, 2.38, 0.14),
    box("灯罩", cream, 1.53, 0.64, 0.12, 0.07, 0.35, 2.39, 0.59),
  ];
  for (let i = 0; i < 13; i++)
    flash.push(box("闪光条" + i, silver, 0.024, 0.52, 0.04, 0.008, -0.31 + i * 0.11, 2.39, 0.65));
  const base = [
    box("电池仓", ink, 4.43, 0.61, 1.5, 0.16, 0, -1.68, 0),
    box("仓盖", 0x354248, 1.27, 0.4, 0.12, 0.06, -1.36, -1.67, 0.74),
    box("锁扣", silver, 0.26, 0.12, 0.06, 0.02, -1.36, -1.67, 0.81),
  ];
  const strap = [-1, 1].flatMap((side) => {
    const loop = part("挂环", new T.TorusGeometry(0.17, 0.045, 10, 28), silver, side * 2.36, 0.42, 0, 0.8);
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(side * 2.39, 0.48, 0),
      new T.Vector3(side * 2.65, 0.27, -0.26),
      new T.Vector3(side * 2.86, -0.85, -1.35),
      new T.Vector3(side * 2.44, -1.42, -1.8),
      new T.Vector3(0, -1.42, -2.1),
    ]);
    return [loop, part("肩带", new T.TubeGeometry(curve, 42, 0.103, 10, false), 0x82412a, 0, 0, 0)];
  });
  const groups = [
    { label: "机身", exclusive: true, items: shells },
    { label: "镜头", exclusive: true, items: lenses },
    {
      label: "配件",
      items: [
        { label: "握柄", nodes: [grip] },
        { label: "肩带", nodes: strap },
        { label: "闪光灯", nodes: flash },
        { label: "电池仓", nodes: base },
      ],
    },
  ];
  const presets = [
    { name: "经典", selected: ["松绿", "标准", "握柄"] },
    { name: "街拍", selected: ["赤陶", "广角", "肩带"] },
    { name: "影棚", selected: ["雾蓝", "标准", "握柄", "闪光灯"] },
    { name: "远摄", selected: ["炭黑", "长焦", "握柄", "肩带", "电池仓"] },
  ];
  return { root, name: "Pocket 35", groups, presets };
}
function thumbnail({ preset }: { preset: Preset }) {
  const has = (label: string) => preset.selected.includes(label);
  const color = has("松绿")
    ? "teal"
    : has("炭黑")
      ? "rgb(23,37,44)"
      : has("赤陶")
        ? "rgb(181,73,48)"
        : "rgb(84,137,183)";
  const r = has("广角") ? 11 : has("长焦") ? 9 : 8;
  const dark = "rgb(35,49,58)";
  return h("svg", { width: 49, height: 42, viewBox: "0 0 60 48", "aria-hidden": true }, [
    has("肩带") &&
      h("path", { d: "M7 23Q-4 40 9 40H51Q64 40 53 23", stroke: "sienna", "stroke-width": 2, fill: "none" }),
    has("闪光灯") &&
      h("rect", {
        x: 24,
        y: 1,
        width: 18,
        height: 10,
        rx: 2,
        fill: "ivory",
        stroke: dark,
        "stroke-width": 3,
      }),
    has("电池仓") && h("rect", { x: 8, y: 36, width: 44, height: 7, rx: 2, fill: dark }),
    h("rect", { x: 7, y: 11, width: 46, height: 28, rx: 5, fill: "bisque", stroke: "rgba(0,0,0,.16)" }),
    h("rect", { x: 7, y: 20, width: 46, height: 17, rx: 2, fill: color }),
    h("rect", { x: 27, y: 13, width: 10, height: 5, rx: 1, fill: dark }),
    h("rect", { x: 13, y: 9, width: 6, height: 3, rx: 1, fill: "coral" }),
    has("握柄") && h("rect", { x: 10, y: 20, width: 7, height: 17, rx: 2, fill: dark }),
    h("circle", { cx: 33, cy: 27, r, fill: dark, stroke: "silver" }),
    h("circle", {
      cx: 33,
      cy: 27,
      r: r * 0.62,
      fill: "midnightblue",
      stroke: has("长焦") ? "coral" : "slategray",
    }),
    h("circle", { cx: 35, cy: 25, r: 1.6, fill: "lightblue" }),
  ]);
}
createApp(() => h(ModelViewer, { sample }, { preset: thumbnail })).mount("#app");
