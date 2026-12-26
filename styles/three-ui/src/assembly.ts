import { Group, type Object3D, type Mesh } from "three";
import { ref, shallowRef } from "vue";
import { disposeModel, formats, readModel } from "./load.js";

export type PartGroup = {
  label: string;
  exclusive?: boolean;
  items: { label: string; nodes: Object3D[]; color?: string }[];
};
export type Preset = { name: string; selected: string[] };
export type Model = { name: string; root: Object3D; groups?: PartGroup[]; presets?: Preset[] };

export async function readAssembly(files: File[]): Promise<Model> {
  const models = files
    .filter((f) => formats.includes(f.name.split(".").pop()!.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (models.length < 2) return readModel(files);
  if (new Set(models.map((file) => file.name)).size !== models.length) throw Error("组件文件名不能重复");
  const resources = files.filter((f) => !models.includes(f));
  const root = new Group();
  const items: PartGroup["items"] = [];
  try {
    for (const file of models) {
      const stem = file.name.replace(/\.[^.]*$/, "");
      const materials = resources.filter((f) => /\.mtl$/i.test(f.name));
      const next = await readModel([
        file,
        ...resources.filter(
          (f) => materials.length < 2 || !materials.includes(f) || f.name === stem + ".mtl",
        ),
      ]);
      root.add(next.root);
      items.push({ label: file.name, nodes: [next.root] });
    }
  } catch (error) {
    disposeModel(root);
    throw error;
  }
  return { name: models.map((f) => f.name).join(" + "), root, groups: [{ label: "组件", items }] };
}

export function useAssembly(draw: (reset: boolean) => void) {
  const groups = shallowRef<PartGroup[]>([]);
  const selected = shallowRef(new Set<string>());
  const presets = shallowRef<Preset[]>([]);
  const custom = shallowRef<Preset[]>([]);
  const query = ref(""),
    editing = ref(false),
    draft = ref("");
  let storageKey = "";
  function apply(labels: string[], reset = true) {
    const next = new Set<string>();
    const active = new Set(labels);
    for (const group of groups.value) {
      const single = group.items.find((item) => active.has(item.label)) ?? group.items[0];
      for (const item of group.items) {
        const on = group.exclusive ? item === single : active.has(item.label);
        if (on) next.add(item.label);
        for (const node of item.nodes) node.visible = on;
      }
    }
    selected.value = next;
    draw(reset);
  }
  function toggle(group: PartGroup, label: string) {
    const next = new Set(selected.value);
    if (group.exclusive) group.items.forEach((item) => next.delete(item.label));
    if (next.has(label)) next.delete(label);
    else next.add(label);
    apply([...next], false);
  }
  function init(model: Model) {
    const items: PartGroup["items"] = [];
    const names = new Set<string>();
    if (!model.groups)
      model.root.traverse((node) => {
        if (!(node as Mesh).geometry) return;
        const name = node.name || "部件 " + (items.length + 1);
        let label = name;
        for (let n = 2; names.has(label); n++) label = name + " (" + n + ")";
        names.add(label);
        items.push({ label, nodes: [node] });
      });
    groups.value = model.groups ?? [{ label: "组件", items }];
    const all = groups.value.flatMap((g) => g.items);
    presets.value = model.presets?.length
      ? model.presets
      : [{ name: "初始", selected: all.filter((i) => i.nodes.some((n) => n.visible)).map((i) => i.label) }];
    storageKey = "three-ui:" + JSON.stringify([model.name, all.map((i) => i.label)]);
    query.value = draft.value = "";
    editing.value = false;
    try {
      custom.value = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    } catch {
      custom.value = [];
    }
    apply(presets.value[0]!.selected);
  }
  function persist(list: Preset[]) {
    localStorage.setItem(storageKey, JSON.stringify(list));
    custom.value = list;
    editing.value = false;
    draft.value = "";
  }
  return { groups, selected, presets, custom, query, editing, draft, init, apply, toggle, persist };
}
