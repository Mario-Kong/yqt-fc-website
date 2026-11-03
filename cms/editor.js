import { enablePreviewCompatibility } from './iframe-compat.js';
import { registerWidgets } from './widgets.js';
import { registerPreviews } from './previews.js';
import { normalizeDocument, validateFields } from './normalize.mjs';
// 单独路径避免 CMS 路由更新清除查询参数后，把体验模式误切成 GitHub 模式。
const mode = location.pathname.startsWith('/admin/demo') ? 'demo' : 'github';
const settings = await fetch('/admin/settings.json').then((r) => r.json());
const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const demo = mode === 'demo';
if (!demo && !isLocal && (!settings.configured || !settings.authConfigured)) {
  document.getElementById('status').textContent =
    'GitHub 登录尚未接通，请先完成仓库和 OAuth 授权配置。';
} else {
  const config = await fetch(`/admin/config${demo ? '.demo' : ''}.json`).then((r) => r.json());
  const notice = document.getElementById('status');
  notice.textContent = demo
    ? '后台体验模式 · 修改仅保存在此浏览器，不会发布到网站'
    : settings.configured
      ? '一起踢内容管理 · 保存草稿后可预览或发布'
      : '本地编辑模式 · 连接本机 Git 仓库；线上登录待新仓库接入';
  if (demo) {
    const seed = document.createElement('link');
    seed.rel = 'cms-seed-url';
    seed.href = '/admin/seed/manifest.json';
    document.head.append(seed);
  }
  const CMS = window.CMS;
  registerWidgets(CMS);
  registerPreviews(CMS, config);
  const validate = ({ entry }) => {
    const collection = config.collections.find((c) => c.name === entry.get('collection'));
    const fields =
      collection.files?.find((f) => f.name === entry.get('slug'))?.fields || collection.fields;
    const data = normalizeDocument(
      entry.get('collection'),
      entry.get('slug'),
      entry.get('data').toJS(),
    );
    validateFields(fields, data);
    if (!entry.get('newRecord') && collection.folder) {
      const identifier = ['finance', 'seasons'].includes(collection.name) ? data.year : data.id;
      if (String(identifier) !== entry.get('slug'))
        throw new Error('已有条目的编号或年份不能更改；请新建条目。');
    }
    // 替换每个顶层字段，避免深合并把用户移除的列表项重新带回来。
    return entry.get('data').merge(data);
  };
  CMS.registerEventListener({ name: 'preSave', handler: validate });
  CMS.registerEventListener({ name: 'prePublish', handler: validate });
  enablePreviewCompatibility();
  CMS.init({ config });
}
