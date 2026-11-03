/** CLI 使用的 Markdown 读写规则；日期按字符串读，金额保留整数“分”。 */
import { readFileSync } from 'node:fs';
import YAML from 'yaml';
export function readMarkdown(path) {
  const text = readFileSync(path, 'utf8');
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/);
  if (!match) throw new Error(`${path}: 缺少 YAML frontmatter`);
  const data = YAML.parse(match[1], { uniqueKeys: true });
  if (!data || typeof data !== 'object' || Array.isArray(data))
    throw new Error(`${path}: frontmatter 须为对象`);
  return { ...data, body: match[2].trim() };
}
export const markdownFile = (data, body = '') =>
  `---\n${YAML.stringify(data, { lineWidth: 0 })}---\n\n${body.trim()}\n`;
