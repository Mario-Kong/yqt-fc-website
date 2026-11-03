/** 生成静态后台；不写密钥、不连接 GitHub、不改变已发布内容。 */
import { mkdir, cp, copyFile, writeFile, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createConfig } from '../cms/config.mjs';
const root = fileURLToPath(new URL('../', import.meta.url)),
  out = resolve(root, 'public/admin');
// Node 22+ 原生加载 .env；Actions 注入的变量优先，不需要把配置提交到仓库。
try {
  process.loadEnvFile(resolve(root, '.env'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
await mkdir(out, { recursive: true });
const repo = process.env.PUBLIC_CMS_REPO || '',
  auth = process.env.PUBLIC_CMS_AUTH_URL || '',
  branch = process.env.PUBLIC_CMS_BRANCH || 'main';
const settings = { configured: !!repo, repo, branch, authConfigured: !!auth };
const config = createConfig({ repo, branch, auth, siteUrl: process.env.PUBLIC_SITE_URL });
for (const [name, data] of [
  ['config.json', config],
  ['config.demo.json', createConfig({ demo: true })],
  ['settings.json', settings],
])
  await writeFile(resolve(out, name), JSON.stringify(data, null, 2));
for (const name of [
  'editor.js',
  'iframe-compat.js',
  'widgets.js',
  'previews.js',
  'preview.css',
  'normalize.mjs',
])
  await copyFile(resolve(root, 'cms', name), resolve(out, name));
await rm(resolve(out, 'editor'), { recursive: true, force: true });
await rm(resolve(out, 'index.html'), { force: true });
await mkdir(resolve(out, 'vendor'), { recursive: true });
await copyFile(
  resolve(root, 'node_modules/@sveltia/cms/dist/sveltia-cms.js'),
  resolve(out, 'vendor/sveltia-cms.js'),
);
await cp(resolve(root, 'node_modules/@sveltia/cms/dist/chunks'), resolve(out, 'vendor/chunks'), {
  recursive: true,
  filter: (src) => !src.endsWith('.map'),
});
await copyFile(
  resolve(root, 'node_modules/@sveltia/cms/LICENSE.txt'),
  resolve(out, 'vendor/LICENSE.txt'),
);
// 演示副本只包含公开内容和图片；测试编辑不触碰真实 JSON。
const seed = resolve(out, 'seed');
await rm(seed, { recursive: true, force: true });
await mkdir(seed, { recursive: true });
const files = [];
async function include(dir) {
  for (const entry of await readdir(resolve(root, dir), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) await include(path);
    else if (!entry.name.startsWith('.') && entry.name !== 'logo.json') {
      const dest = resolve(seed, path);
      await mkdir(resolve(dest, '..'), { recursive: true });
      await copyFile(resolve(root, path), dest);
      files.push(path);
    }
  }
}
for (const dir of ['src/content', 'src/data', 'public/media']) await include(dir);
await writeFile(resolve(seed, 'manifest.json'), JSON.stringify({ files }));

console.log(
  `CMS prepared: ${config.collections.length} collections; ${repo ? 'GitHub configured' : 'awaiting repository'}; ${files.length} demo files.`,
);
