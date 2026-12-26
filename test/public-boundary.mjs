import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const files=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const roots=['styles/three-ui/','styles/fluent/','styles/ui-tokens/','styles/toast/','styles/liquid-glass/','styles/non-anthropic/','tooling/appearance-check/','tooling/visual-center/','tooling/ffmpeg-lgpl/','model-auth/','apps/fluent-preview/','test/','scripts/','.github/'];
const top=new Set(['.gitleaks.toml','.gitignore','LICENSE','NOTICE','README.md','SECURITY.md','package.json','pnpm-lock.yaml','pnpm-workspace.yaml','tsconfig.json','vitest.config.ts']);
for(const file of files){
 assert.ok(top.has(file)||roots.some(root=>file.startsWith(root)),`Unexpected public path: ${file}`);
 assert.ok(!/(?:^|\/)(?:agents|inventory|node_modules|\.env|\.dev.vars)(?:\/|$)|IRIS-LICENSE|TOOLBOX-LICENSE/.test(file),`Internal path: ${file}`);
}
console.log('Public source allowlist passed.');
