import { createApp, h } from "vue";
import { ModelViewer } from "@platform-kit/three-ui";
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
  box("机身", teal, 4.6, 2.7, 1.54, 0.32, 0, 0, 0);
  box("顶盖", cream, 4.62, 0.96, 1.56, 0.26, 0, 1.02, 0);
  box("底座", cream, 4.54, 0.32, 1.48, 0.15, 0, -1.26, 0);
  box("握柄", ink, 0.72, 1.78, 0.48, 0.21, -1.78, -0.28, 0.69);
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
  lens("前环", ink, 0.96, 1.74, 0.1, 0.44);
  lens("内圈", silver, 0.77, 1.796, 0.03, 0.86);
  lens("遮光圈", ink, 0.73, 1.817, 0.04, 0.15);
  const glass = part("光学玻璃", new T.SphereGeometry(0.61, 64, 32), 0x193451, 0.35, -0.1, 1.83, 0.74);
  glass.scale.z = 0.34;
  glass.material.roughness = 0.12;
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
  return { root, name: "Pocket 35 · 复古相机" };
}
createApp(() => h(ModelViewer, { sample })).mount("#app");
