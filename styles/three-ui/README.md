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

Select one GLB, glTF, OBJ, FBX, STL or PLY together with its local textures, BIN and optional OBJ material library. Use unique filenames. External resources are resolved by basename from the selection. Meshopt is supported. Draco and KTX2 require conversion before import. PLY without face indices displays as points.

The workspace links identically named morphs across meshes. Animation tracks can override manual adjustments. Structure controls visibility per drawable. PNG captures the WebGL canvas with a transparent background. GLB exports visible geometry and supported animation tracks, excluding the viewer grid, environment and display overrides. Format conversion can lose source-specific materials and rig behavior.
