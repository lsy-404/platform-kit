import { defineComponent, h, onBeforeUnmount, onMounted, ref, shallowRef, type PropType } from "vue";
import { FluentButton, FluentSlider, FluentSwitch, FluentTheme } from "@platform-kit/fluent/vue";
import { Vector3, type Mesh } from "three";
import { disposeModel } from "./load.js";
import { stage } from "./stage.js";

export { readModel, formats, disposeModel } from "./load.js";
import { readAssembly, useAssembly, type Model, type Preset } from "./assembly.js";
export { readAssembly, type Model, type PartGroup, type Preset } from "./assembly.js";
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
  setup(props, { expose, slots }) {
    const surface = ref<HTMLElement>(),
      picker = ref<HTMLInputElement>();
    const model = shallowRef<Model>();
    const error = ref(""),
      busy = ref(false),
      layout = ref("搭配"),
      mode = ref("材质");
    const spin = ref(false),
      grid = ref(true),
      light = ref(100),
      playing = ref(false),
      clip = ref(0);
    const background = ref(0);
    const kit = useAssembly((reset) => view?.frameVisible(reset));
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
      kit.init(next);
      shapeSearch.value = error.value = "";
      page.value = 0;

      const keys = new Map<string, Target[]>();
      next.root.traverse((node) => {
        const mesh = node as Mesh;
        for (const [name, index] of Object.entries(mesh.morphTargetDictionary ?? {}))
          if (mesh.morphTargetInfluences) {
            const values = mesh.morphTargetInfluences;
            const targets = keys.get(name) ?? [];
            targets.push({ values, index, initial: values[index]! });
            keys.set(name, targets);
          }
      });

      morphs.value = keys;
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
    const open = (files: File[]) => run(async () => show(await readAssembly(files)));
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
    function panel() {
      const { groups, selected, presets, custom, editing, draft, query } = kit;
      const saved = [...presets.value, ...custom.value];
      function store(list: Preset[]) {
        try {
          kit.persist(list);
        } catch {
          error.value = "浏览器不允许保存预设";
        }
      }
      const choice = (preset: Preset) =>
        h(
          "button",
          {
            key: preset.name,
            "aria-pressed":
              preset.selected.length === selected.value.size &&
              preset.selected.every((v) => selected.value.has(v)),
            onClick: () => kit.apply(preset.selected),
          },
          [model.value?.presets && slots.preset?.({ preset }), preset.name],
        );
      const search = query.value.toLowerCase();
      const many = groups.value.reduce((n, g) => n + g.items.length, 0) > 16;
      return h("div", { class: "tu-kit" }, [
        h("div", { class: "tu-row" }, [
          h("h3", "预设"),
          button("另存", () => (editing.value = true), false, !selected.value.size),
        ]),
        h("div", { class: "tu-options tu-presets" }, presets.value.map(choice)),
        ...custom.value.map((preset) =>
          h("div", { class: "tu-options tu-saved", key: preset.name }, [
            choice(preset),
            h(
              "button",
              {
                "aria-label": "删除 " + preset.name,
                onClick: () => store(custom.value.filter((p) => p !== preset)),
              },
              "×",
            ),
          ]),
        ),
        editing.value &&
          h(
            "form",
            {
              class: "tu-row",
              onSubmit: (e: Event) => {
                e.preventDefault();
                const name = draft.value.trim();
                if (!name || !selected.value.size) return;
                if (saved.some((p) => p.name === name)) {
                  error.value = "预设名称已存在";
                  return;
                }
                store([...custom.value, { name, selected: [...selected.value] }]);
              },
            },
            [
              h("input", {
                type: "text",
                placeholder: "预设名称",
                maxlength: 32,
                value: draft.value,
                onInput: (e: Event) => (draft.value = (e.target as HTMLInputElement).value),
              }),
              h("button", { type: "submit" }, "保存"),
              h("button", { type: "button", onClick: () => (editing.value = false) }, "取消"),
            ],
          ),
        h("hr"),
        many &&
          h("input", {
            type: "search",
            placeholder: "搜索组件",
            value: query.value,
            onInput: (e: Event) => (query.value = (e.target as HTMLInputElement).value),
          }),
        ...groups.value.map((group) => {
          const items = group.items.filter((item) => item.label.toLowerCase().includes(search));
          return items.length
            ? h("section", { key: group.label }, [
                h("h3", group.label),
                h(
                  "div",
                  { class: ["tu-options", many && "tu-list"] },
                  items.map((item) =>
                    h(
                      "button",
                      {
                        key: item.label,
                        "aria-pressed": selected.value.has(item.label),
                        onClick: () => kit.toggle(group, item.label),
                      },
                      [item.color && h("span", { style: { background: item.color } }), item.label],
                    ),
                  ),
                ),
              ])
            : null;
        }),
      ]);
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
          const assembly = layout.value === "搭配";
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
                h("strong", { title: current?.name }, [h("i", "◇"), current?.name ?? "3D 预览"]),
                tabs(["搭配", "视图", "沉浸"], layout.value, (v) => (layout.value = v)),
                h("div", { class: "tu-actions" }, [
                  props.sample && button("示例", () => show(props.sample!()), false, busy.value || !view),
                  button("打开模型", pick, true, busy.value),
                  button("截图", () => save(view!.capture(), "preview.png"), false, !current),
                  button("导出 GLB", exportModel, false, !current || busy.value || !kit.selected.value.size),
                ]),
              ]),
              h("main", [
                h("section", { class: "tu-stage", "data-bg": background.value }, [
                  h("div", { ref: surface, class: "tu-surface" }),
                  !current &&
                    !error.value &&
                    h("div", { class: "tu-empty" }, [button("选择模型", pick, true)]),
                  h("div", { class: "tu-tools" }, [
                    tabs(Object.keys(views), "", (v) => view?.fit(new Vector3(...views[v]!))),
                    button("居中", () => view?.fit()),
                  ]),

                  (busy.value || error.value) &&
                    h("div", { class: "tu-alert", role: "status" }, [
                      busy.value ? "处理中…" : error.value,
                      error.value && h("button", { onClick: () => (error.value = "") }, "关闭"),
                    ]),
                ]),
                !focus &&
                  h("aside", [
                    assembly
                      ? panel()
                      : h("div", [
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
                  ]),
              ]),
            ],
          );
        },
      );
  },
});
