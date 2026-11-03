/** 内容发布前的完整性检查。与后台共用规则，也覆盖直接修改 JSON 的提交。 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collections } from '../cms/config.mjs';
import { normalizeDocument, validateFields } from '../cms/normalize.mjs';
import { readMarkdown } from './content-files.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'));
const club = read('src/data/club.json');
const camps = new Set(club.camps.map((c) => c.id));
let count = 0;
function inspectAssets(value, path) {
  if (typeof value === 'string' && /^\/(media|brand)\//.test(value)) {
    assert.ok(
      !value.includes('..') && existsSync(resolve(root, `public${value}`)),
      `${path}: 图片不存在 ${value}`,
    );
  } else if (Array.isArray(value)) value.forEach((v) => inspectAssets(v, path));
  else if (value && typeof value === 'object')
    Object.values(value).forEach((v) => inspectAssets(v, path));
}
for (const collection of collections) {
  const files =
    collection.files ||
    readdirSync(resolve(root, collection.folder))
      .filter((n) => n.endsWith('.md'))
      .map((name) => ({
        name: basename(name, '.md'),
        file: `${collection.folder}/${name}`,
        fields: collection.fields,
      }));
  for (const file of files) {
    const data = readMarkdown(resolve(root, file.file));
    try {
      const normalized = normalizeDocument(collection.name, file.name, data);
      validateFields(file.fields, normalized);
      inspectAssets(data, file.file);
      if (collection.folder)
        assert.equal(String(data.id ?? data.year), file.name, '文件名须与固定编号/年份一致');
      if (collection.name === 'seasons') {
        for (const e of [...data.completed, ...data.confirmedPlans])
          assert.ok(!e.camp || camps.has(e.camp), `未知训练营 ${e.camp}`);
        for (const key of data.cancelledDates)
          assert.ok(camps.has(key.slice(11)), `未知排除训练营 ${key}`);
      }
      if (file.name === 'links')
        for (const url of Object.values(data))
          assert.match(url, /^(https?:|webcal:)\/\/[^\s]+$/, '外部链接协议无效');
      count++;
    } catch (error) {
      throw new Error(`${file.file}: ${error.message}`, { cause: error });
    }
  }
}
for (const name of readdirSync(resolve(root, 'src/content/pages')).filter((n) =>
  n.endsWith('.md'),
)) {
  const page = readMarkdown(resolve(root, 'src/content/pages', name));
  assert.ok(page.title?.trim(), `${name}: 页面需要标题`);
  inspectAssets(page, name);
}
console.log(
  `Validated ${count} editable content files, derived totals, record identifiers, camp references and local image paths.`,
);
