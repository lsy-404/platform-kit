import {
  Float32BufferAttribute,
  LoadingManager,
  Mesh,
  MeshStandardMaterial,
  Points,
  PointsMaterial,
  type Object3D,
} from "three";

export const formats = ["glb", "gltf", "obj", "fbx", "stl", "ply"];
const suffix = (file: File) => file.name.split(".").pop()?.toLowerCase();
export async function readModel(files: File[]) {
  const models = files.filter((file) => formats.includes(suffix(file)!));
  if (models.length !== 1) throw Error("请选择一个模型，可同时选择贴图和关联文件");
  const file = models[0]!;
  const manager = new LoadingManager();
  const urls = new Map<File, string>();
  const errors: string[] = [];
  let done = Promise.resolve();
  let finish: () => void;
  manager.onStart = () => {
    done = new Promise((resolve) => {
      finish = resolve;
    });
  };
  manager.onLoad = () => finish();
  manager.onError = (url) => errors.push(url);
  manager.setURLModifier((path) => {
    if (/^(data|blob):/i.test(path)) return path;
    const name = decodeURIComponent(path.replaceAll("\\", "/").split("/").pop()!);
    const matches = files.filter((f) => f.name === name);
    if (matches.length !== 1) {
      errors.push(name);
      return "data:application/octet-stream;base64,";
    }
    const f = matches[0]!;
    if (!urls.has(f)) urls.set(f, URL.createObjectURL(f));
    return urls.get(f)!;
  });
  async function parse(): Promise<Object3D> {
    switch (suffix(file)) {
      case "obj": {
        const { OBJLoader } = await import("three/addons/loaders/OBJLoader.js");
        const loader = new OBJLoader(manager);
        const mtl = files.find((f) => suffix(f) === "mtl");
        if (mtl) {
          const { MTLLoader } = await import("three/addons/loaders/MTLLoader.js");
          loader.setMaterials(new MTLLoader(manager).parse(await mtl.text(), ""));
        }
        return loader.parse(await file.text());
      }
      case "fbx": {
        const { FBXLoader } = await import("three/addons/loaders/FBXLoader.js");
        return new FBXLoader(manager).parse(await file.arrayBuffer(), "");
      }
      case "ply":
      case "stl": {
        const Loader =
          suffix(file) === "stl"
            ? (await import("three/addons/loaders/STLLoader.js")).STLLoader
            : (await import("three/addons/loaders/PLYLoader.js")).PLYLoader;
        const geometry = new Loader(manager).parse(await file.arrayBuffer());
        for (const [name, attribute] of Object.entries(geometry.attributes)) {
          if (attribute.array instanceof Float64Array)
            geometry.setAttribute(
              name,
              new Float32BufferAttribute(attribute.array, attribute.itemSize, attribute.normalized),
            );
        }
        const vertexColors = !!geometry.attributes.color;
        if (suffix(file) === "ply" && !geometry.index)
          return new Points(geometry, new PointsMaterial({ vertexColors, size: 2, sizeAttenuation: false }));
        if (!geometry.attributes.normal) geometry.computeVertexNormals();
        return new Mesh(geometry, new MeshStandardMaterial({ vertexColors }));
      }
      default: {
        const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
        const { MeshoptDecoder } = await import("three/addons/libs/meshopt_decoder.module.js");
        const gltf = await new GLTFLoader(manager)
          .setMeshoptDecoder(MeshoptDecoder)
          .parseAsync(await file.arrayBuffer(), "");
        gltf.scene.animations = gltf.animations;
        return gltf.scene;
      }
    }
  }
  try {
    const root = await parse();
    await done;
    if (errors.length) {
      disposeModel(root);
      throw Error("关联文件缺失或无法读取，请与模型一起选择");
    }
    return { root, name: file.name };
  } finally {
    urls.forEach((url) => URL.revokeObjectURL(url));
  }
}

export function disposeModel(root: Object3D) {
  root.traverse((node) => {
    const mesh = node as Mesh;
    mesh.geometry?.dispose();
    for (const mat of [mesh.material].flat()) {
      if (!mat) continue;
      for (const value of Object.values(mat)) {
        if (value?.isTexture) {
          value.image?.close?.();
          value.dispose();
        }
      }
      mat.dispose();
    }
    if ("skeleton" in node) (node as import("three").SkinnedMesh).skeleton.dispose();
  });
}
