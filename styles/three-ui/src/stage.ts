import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { disposeModel } from "./load.js";

export function stage(host: HTMLElement) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 0.79;
  const canvas = renderer.domElement;
  host.append(canvas);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(34);
  const controls = new OrbitControls(camera, canvas);
  const grid = new T.GridHelper(16, 40, 0xa2b0ba, 0xb6c2ca);
  grid.material.transparent = true;
  grid.material.opacity = 0.35;
  const room = new RoomEnvironment();
  const generator = new T.PMREMGenerator(renderer);
  const env = generator.fromScene(room, 0.04);
  generator.dispose();
  room.dispose();
  scene.environment = env.texture;
  const sun = new T.DirectionalLight(0xfff6eb, 1.7);
  sun.position.set(4, 7, 3);
  const fill = new T.HemisphereLight(0xffffff, 0xdce4ff, 0.75);
  const wire = new T.MeshBasicMaterial({ color: 0x186699, wireframe: true });
  const clay = new T.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.85 });
  scene.add(sun, fill, grid);
  let root: T.Object3D | undefined;
  let mixer: T.AnimationMixer | undefined;
  let action: T.AnimationAction | undefined;
  let radius = 1;
  let center = new T.Vector3();
  const draw = () => renderer.render(scene, camera);
  controls.addEventListener("change", draw);
  function fit(direction = camera.position.clone().sub(controls.target)) {
    const half = T.MathUtils.degToRad(camera.fov / 2);
    const distance = (radius * 1.09) / Math.sin(Math.min(half, Math.atan(Math.tan(half) * camera.aspect)));
    controls.target.copy(center);
    camera.position.copy(center).addScaledVector(direction.normalize(), distance);
    camera.near = radius / 1000;
    camera.far = Math.max(distance * 5, radius * 150);
    controls.maxDistance = camera.far * 0.7;
    camera.updateProjectionMatrix();
    controls.update();
    draw();
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    fit();
  }
  camera.position.set(0.55, 0.34, 1);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  let frame = 0,
    last = 0,
    spin = false,
    playing = false;
  function tick(time: number) {
    const dt = Math.min(0.1, (time - last) / 1000);
    last = time;
    if (playing) mixer?.update(dt);
    if (spin) controls.update(dt);
    else draw();
    frame = spin || playing ? requestAnimationFrame(tick) : 0;
  }
  function animate() {
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function clip(index: number) {
    mixer?.stopAllAction();
    const next = root?.animations[index];
    action = next ? mixer?.clipAction(next).play() : undefined;
    mixer?.update(0);
    playing = false;
    draw();
  }
  function frameVisible(reset: boolean) {
    if (!root) return;
    const bounds = new T.Box3(),
      local = new T.Box3();
    root.updateMatrixWorld(true);
    root.traverseVisible((node) => {
      const mesh = node as T.Mesh;
      if (!mesh.geometry) return;
      const source = mesh instanceof T.SkinnedMesh || mesh instanceof T.InstancedMesh ? mesh : mesh.geometry;
      if (!source.boundingBox) source.computeBoundingBox();
      if (source.boundingBox) bounds.union(local.copy(source.boundingBox).applyMatrix4(mesh.matrixWorld));
    });
    const sphere = bounds.getBoundingSphere(new T.Sphere());
    if (sphere.radius > 0 && Number.isFinite(sphere.radius)) {
      radius = sphere.radius;
      center = sphere.center;
      grid.scale.setScalar(radius);
      grid.position.set(center.x, bounds.min.y - radius * 0.01, center.z);
      if (reset) return fit();
    }
    draw();
  }
  function set(model: T.Object3D) {
    const box = new T.Box3().setFromObject(model, true);
    const sphere = box.getBoundingSphere(new T.Sphere());
    if (!(sphere.radius > 0 && Number.isFinite(sphere.radius))) {
      disposeModel(model);
      throw Error("模型没有有效的空间范围");
    }
    if (root) scene.remove(root);
    scene.add(model);
    try {
      draw();
    } catch (error) {
      scene.remove(model);
      disposeModel(model);
      if (root) scene.add(root);
      draw();
      console.error(error);
      throw Error("图形设备无法显示该模型");
    }
    if (root) {
      mixer?.stopAllAction();
      disposeModel(root);
    }
    root = model;
    mixer = new T.AnimationMixer(root);
    radius = sphere.radius;
    center = sphere.center;
    grid.scale.setScalar(radius);
    grid.position.set(center.x, box.min.y - radius * 0.01, center.z);
    clip(0);
    fit(new T.Vector3(0.55, 0.34, 1));
  }
  return {
    set,
    frameVisible,
    draw,
    fit,
    clip,
    play(on: boolean) {
      playing = on && !!action;
      animate();
    },
    spin(on: boolean) {
      controls.autoRotate = spin = on;
      animate();
    },
    grid(on: boolean) {
      grid.visible = on;
      draw();
    },
    light(power: number) {
      scene.environmentIntensity = power;
      sun.intensity = 1.7 * power;
      fill.intensity = 0.75 * power;
      draw();
    },
    mode(value: string) {
      scene.overrideMaterial = value === "线框" ? wire : value === "白模" ? clay : null;
      draw();
    },
    capture() {
      draw();
      return canvas.toDataURL("image/png");
    },
    destroy() {
      observer.disconnect();
      cancelAnimationFrame(frame);
      controls.dispose();
      if (root) disposeModel(root);
      grid.dispose();
      env.dispose();
      wire.dispose();
      clay.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
