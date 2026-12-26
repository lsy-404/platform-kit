# Fluent 3D viewer

Build the workspace with `pnpm build`, then run `pnpm --filter @platform-kit/fluent-preview dev` and open `/viewer.html`.

```vue
<script setup lang="ts">
import { ModelViewer } from '@platform-kit/three-ui'
import '@platform-kit/fluent/style.css'
import '@platform-kit/three-ui/style.css'
</script>

<template>
  <div style="height: 80dvh"><ModelViewer /></div>
</template>
```

The viewer requires WebGL 2. Pass an optional `sample` factory returning a fresh `{ name, root }` with a Three.js Object3D. The viewer owns this tree and disposes it on replacement or unmount. A template ref exposes `open(files: File[])`. For a custom host, `readModel(files)` returns the same model shape. Release its resources with `disposeModel(root)`.

Select one or more GLB, glTF, OBJ, FBX, STL or PLY together with its local textures, BIN and optional OBJ material library. Use unique filenames. External resources are resolved by basename from the selection. Meshopt is supported. Draco and KTX2 require conversion before import. PLY without face indices displays as points.

The workspace links identically named morphs across meshes. Animation tracks can override manual adjustments. The assembly panel controls visibility per drawable or file. PNG captures the WebGL canvas with a transparent background. GLB exports visible geometry and supported animation tracks, excluding the viewer grid, environment and display overrides. Format conversion can lose source-specific materials and rig behavior.

## Assemblies

`readAssembly(files)` loads multiple models in their authored coordinate systems. Each file becomes a toggle. Use matching OBJ and MTL stems when selecting several material libraries. Independent files retain their own rigs. Animation playback is available for a single animated model.

For curated combinations, return a `Model` from the sample factory. Keep item labels unique across groups. Each item references one or more nodes in the same root. Leave common geometry outside the groups. The first preset opens by default.

```ts
const model: Model = {
  name: "Studio",
  root,
  groups: [
    { label: "Lens", exclusive: true, items: [
      { label: "Wide", nodes: [wide] },
      { label: "Prime", nodes: [prime] }
    ] },
    { label: "Accessories", items: [{ label: "Grip", nodes: [grip] }] }
  ],
  presets: [
    { name: "Travel", selected: ["Wide"] },
    { name: "Portrait", selected: ["Prime", "Grip"] }
  ]
}
```

Saved presets contain part selections in browser local storage, scoped by model name and item labels. Reopen the same files to access them. GLB export includes the visible combination.

## Custom character previews

Import `createViewport` and `mountStudio` from `@platform-kit/three-ui/host`. Include `@platform-kit/three-ui/host.css` once. The host entry uses Three.js and DOM nodes. The CSS includes Fluent tokens.

```ts
const studio = mountStudio({
  root, title: 'Studio', stage, toolbar, tools,
  panels: [{ label: 'Parts', content: parts }, { label: 'Pose', content: pose }]
})
const viewport = createViewport(stage, { fov: 32, near: 0.01, far: 100 })
const { scene, camera, renderer, controls } = viewport
const observer = new ResizeObserver(() => {
  if (viewport.resize()) renderer.render(scene, camera)
})
observer.observe(stage)
studio.select('Pose')
```

Pass an empty root and existing elements. The host moves these elements into a responsive workspace. It adds a focus mode and returns a title element and a panel selector. Use unique panel labels and reserve 沉浸 for focus mode. The project owns scene assets, lighting, presets, animation, and rendering. On teardown, disconnect the observer, release model resources, and call `viewport.dispose()` followed by `studio.dispose()`.
