import { defineComponent, h, onBeforeUnmount, onMounted, ref, shallowRef, type PropType } from "vue";
import { FluentButton, FluentSlider, FluentSwitch, FluentTheme } from "@platform-kit/fluent/vue";
import { Vector3, type Mesh, type Object3D } from "three";
import { readModel, formats, disposeModel } from "./load.js";
import { stage } from "./stage.js";

export { readModel, formats, disposeModel };
type Model = { name: string; root: Object3D };
const views: Record<string, number[]> = {
  斜视: [0.55, 0.34, 1],
  正面: [0, 0, 1],
  侧面: [1, 0, 0],
  背面: [0, 0, -1],
  俯视: [0, 1, 0.0001],
};
function save(href: string, name: string) {
  const link = document.createElement("a");
  link.href = href;
  link.download = name;
  link.click();
}
export const ModelViewer = defineComponent({
  name: "ModelViewer",
  props: { sample: Function as PropType<() => Model> },
  setup(props, { expose }) {
    const surface = ref<HTMLElement>(),
      picker = ref<HTMLInputElement>();
    const model = shallowRef<Model>();
    const error = ref(""),
      busy = ref(false),
      layout = ref("工作台"),
      mode = ref("材质");
    const spin = ref(false),
      grid = ref(true),
      light = ref(100),
      playing = ref(false),
      clip = ref(0);
    const hidden = ref(new Set<number>()),
      search = ref(""),
      background = ref(0);
    const parts = shallowRef<Object3D[]>([]),
      triangles = ref(0),
      vertices = ref(0);
    type Target = { values: number[]; index: number; initial: number };
    const morphs = shallowRef(new Map<string, Target[]>());
    const shapeSearch = ref(""),
      page = ref(0);
    const pageSize = 16;
    function changeShape(targets: Target[], percent?: number) {
      for (const target of targets)
        target.values[target.index] = percent === undefined ? target.initial : percent / 100;
      morphs.value = new Map(morphs.value);
      view?.draw();
    }
    let view: ReturnType<typeof stage> | undefined;
    let closed = false;
    function show(next: Model) {
      if (!view || closed) {
        disposeModel(next.root);
        return;
      }
      view.set(next.root);
      model.value = next;
      playing.value = false;
      clip.value = 0;
      hidden.value.clear();
      search.value = shapeSearch.value = error.value = "";
      page.value = 0;
      const list: Object3D[] = [];
      const keys = new Map<string, Target[]>();
      let faces = 0,
        points = 0;
      next.root.traverse((node) => {
        const mesh = node as Mesh;
        if (mesh.geometry) {
          list.push(node);
          const count = mesh.geometry.attributes.position?.count ?? 0;
          points += count;
          if (mesh.isMesh) faces += Math.floor((mesh.geometry.index?.count ?? count) / 3);
          if (!node.visible) hidden.value.add(node.id);
        }
        for (const [name, index] of Object.entries(mesh.morphTargetDictionary ?? {}))
          if (mesh.morphTargetInfluences) {
            const values = mesh.morphTargetInfluences;
            const targets = keys.get(name) ?? [];
            targets.push({ values, index, initial: values[index]! });
            keys.set(name, targets);
          }
      });
      parts.value = list;
      morphs.value = keys;
      triangles.value = faces;
      vertices.value = points;
    }
    async function run(job: () => Promise<void>) {
      if (busy.value || !view) return;
      busy.value = true;
      error.value = "";
      try {
        await job();
      } catch (e) {
        error.value = e instanceof Error ? e.message : "无法处理此模型";
      } finally {
        busy.value = false;
      }
    }
    const open = (files: File[]) => run(async () => show(await readModel(files)));
    expose({ open });
    onMounted(() => {
      try {
        view = stage(surface.value!);
        if (props.sample) show(props.sample());
      } catch (e) {
        error.value = view ? String(e) : "无法创建 WebGL 视口，请检查浏览器图形加速";
      }
    });
    onBeforeUnmount(() => {
      closed = true;
      view?.destroy();
    });
    function exportModel() {
      return run(async () => {
        const { GLTFExporter } = await import("three/addons/exporters/GLTFExporter.js");
        const { root, name } = model.value!;
        const data = await new GLTFExporter().parseAsync(root, {
          binary: true,
          onlyVisible: true,
          animations: root.animations,
        });
        const url = URL.createObjectURL(new Blob([data as ArrayBuffer], { type: "model/gltf-binary" }));
        save(url, name.replace(/\.[^.]+$/, "") + ".glb");
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
    }
    function button(label: string, onClick: () => void, primary = false, disabled = false) {
      return h(FluentButton, { tone: primary ? "primary" : "secondary", disabled, onClick }, () => label);
    }
    function tabs(items: string[], selected: string, change: (v: string) => void) {
      return h(
        "div",
        { class: "tu-tabs" },
        items.map((item) =>
          h("button", { "aria-pressed": item === selected, onClick: () => change(item) }, item),
        ),
      );
    }
    function toggle(label: string, value: boolean, set: (on: boolean) => void) {
      return h(FluentSwitch, { label, modelValue: value, "onUpdate:modelValue": set });
    }
    function slider(label: string, value: number, max: number, set: (v: number) => void) {
      return h(FluentSlider, {
        label,
        modelValue: value,
        min: 0,
        max,
        formatValue: (v: number) => Math.round(v) + "%",
        "onUpdate:modelValue": set,
      });
    }
    const pick = () => picker.value?.click();
    return () =>
      h(
        FluentTheme,
        { mode: "light", accent: "rgb(8, 105, 95)", accentText: "white", class: "tu-theme" },
        () => {
          const current = model.value;
          const filtered = [...morphs.value].filter(([label]) =>
            label.toLowerCase().includes(shapeSearch.value.toLowerCase()),
          );
          const pages = Math.ceil(filtered.length / pageSize);
          const clips = current?.root.animations ?? [];
          const focus = layout.value === "沉浸";
          const structure = layout.value === "结构";
          return h(
            "div",
            {
              class: ["tu", focus && "tu-focus"],
              onDragover: (e: DragEvent) => e.preventDefault(),
              onDrop: (e: DragEvent) => {
                e.preventDefault();
                if (e.dataTransfer?.files.length) void open([...e.dataTransfer.files]);
              },
            },
            [
              h("input", {
                hidden: true,
                type: "file",
                multiple: true,
                ref: picker,
                onChange: (e: Event) => {
                  const input = e.target as HTMLInputElement;
                  if (input.files?.length) void open([...input.files]);
                  input.value = "";
                },
              }),
              h("header", [
                h("strong", [h("i", "◇"), "3D 预览"]),
                tabs(["工作台", "结构", "沉浸"], layout.value, (v) => (layout.value = v)),
                h("div", { class: "tu-actions" }, [
                  props.sample && button("示例", () => show(props.sample!()), false, busy.value || !view),
                  button("打开模型", pick, true, busy.value),
                  button("截图", () => save(view!.capture(), "preview.png"), false, !current),
                  button(
                    "导出 GLB",
                    exportModel,
                    false,
                    !current || busy.value || hidden.value.size === parts.value.length,
                  ),
                ]),
              ]),
              h("main", [
                h("section", { class: "tu-stage", "data-bg": background.value }, [
                  h("div", { ref: surface, class: "tu-surface" }),
                  h("div", { class: "tu-info" }, [
                    h("b", current?.name ?? "本地文件"),
                    h(
                      "small",
                      current
                        ? vertices.value.toLocaleString() +
                            " 顶点　" +
                            triangles.value.toLocaleString() +
                            " 三角面"
                        : formats.join(" · ").toUpperCase(),
                    ),
                  ]),
                  !current &&
                    !error.value &&
                    h("div", { class: "tu-empty" }, [
                      button("选择模型", pick, true),
                      h("p", "拖入模型和关联文件"),
                    ]),
                  h("div", { class: "tu-tools" }, [
                    tabs(Object.keys(views), "", (v) => view?.fit(new Vector3(...views[v]!))),
                    button("居中", () => view?.fit()),
                  ]),
                  h("small", { class: "tu-hint" }, "拖动旋转　·　右键平移　·　滚轮缩放"),
                  (busy.value || error.value) &&
                    h("div", { class: "tu-alert", role: "status" }, [
                      busy.value ? "处理中…" : error.value,
                      error.value && h("button", { onClick: () => (error.value = "") }, "关闭"),
                    ]),
                ]),
                !focus &&
                  h("aside", [
                    structure
                      ? h("div", [
                          h("h3", "模型部件 · " + parts.value.length),
                          h("input", {
                            type: "search",
                            placeholder: "搜索部件",
                            value: search.value,
                            onInput: (e: Event) => (search.value = (e.target as HTMLInputElement).value),
                          }),
                          button("全部显示", () => {
                            parts.value.forEach((n) => (n.visible = true));
                            hidden.value.clear();
                            view?.draw();
                          }),
                          ...parts.value.map((node, i) => {
                            const label = node.name || "部件 " + (i + 1);
                            return (
                              label.toLowerCase().includes(search.value.toLowerCase()) &&
                              h("label", { class: "tu-part", key: node.id }, [
                                h("input", {
                                  type: "checkbox",
                                  checked: !hidden.value.has(node.id),
                                  onChange: () => {
                                    node.visible = !node.visible;
                                    if (node.visible) hidden.value.delete(node.id);
                                    else hidden.value.add(node.id);
                                    view?.draw();
                                  },
                                }),
                                label,
                              ])
                            );
                          }),
                        ])
                      : h("div", [
                          h("h3", "视口"),
                          tabs(["材质", "白模", "线框"], mode.value, (v) => {
                            mode.value = v;
                            view?.mode(v);
                          }),
                          toggle("地面网格", grid.value, (v) => {
                            grid.value = v;
                            view?.grid(v);
                          }),
                          toggle("自动旋转", spin.value, (v) => {
                            spin.value = v;
                            view?.spin(v);
                          }),
                          h("hr"),
                          h("h3", "环境"),
                          slider("光照强度", light.value, 200, (v) => {
                            light.value = v;
                            view?.light(v / 100);
                          }),
                          h(
                            "div",
                            { class: "tu-colors" },
                            ["雾灰", "暖白", "深蓝", "浅绿"].map((label, i) =>
                              h("button", {
                                title: label,
                                "aria-label": label,
                                "aria-pressed": background.value === i,
                                "data-bg": i,
                                onClick: () => (background.value = i),
                              }),
                            ),
                          ),
                          clips.length > 0 &&
                            h("div", { class: "tu-motion" }, [
                              h("hr"),
                              h("h3", "动画"),
                              h(
                                "select",
                                {
                                  "aria-label": "动画片段",
                                  value: clip.value,
                                  onChange: (e: Event) => {
                                    clip.value = Number((e.target as HTMLSelectElement).value);
                                    view?.clip(clip.value);
                                    playing.value = false;
                                  },
                                },
                                clips.map((a, i) => h("option", { value: i }, a.name || "片段 " + (i + 1))),
                              ),
                              button(playing.value ? "暂停" : "播放", () => {
                                playing.value = !playing.value;
                                view?.play(playing.value);
                              }),
                            ]),
                          morphs.value.size > 0 &&
                            h("div", { class: "tu-motion" }, [
                              h("hr"),
                              h("h3", "形态 · " + morphs.value.size),
                              button("还原形态", () => changeShape([...morphs.value.values()].flat())),
                              h("input", {
                                type: "search",
                                value: shapeSearch.value,
                                placeholder: "搜索形态",
                                onInput: (e: Event) => {
                                  shapeSearch.value = (e.target as HTMLInputElement).value;
                                  page.value = 0;
                                },
                              }),
                              !filtered.length && h("small", "没有匹配的形态"),
                              pages > 1 &&
                                h("div", { class: "tu-actions" }, [
                                  button("上一页", () => page.value--, false, page.value === 0),
                                  h("span", page.value + 1 + " / " + pages),
                                  button("下一页", () => page.value++, false, page.value === pages - 1),
                                ]),
                              ...filtered
                                .slice(page.value * pageSize, (page.value + 1) * pageSize)
                                .map(([label, targets]) => {
                                  const first = targets[0]!;
                                  return h("div", { key: label }, [
                                    slider(label, first.values[first.index]! * 100, 100, (v) =>
                                      changeShape(targets, v),
                                    ),
                                  ]);
                                }),
                            ]),
                        ]),
                    h("footer", [
                      "拖入 " + formats.join(" / ").toUpperCase(),
                      h("br"),
                      "请同时选择贴图、BIN 或 MTL 文件",
                    ]),
                  ]),
              ]),
            ],
          );
        },
      );
  },
});
