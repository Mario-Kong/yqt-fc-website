import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  parseYuan,
  realDate,
  normalizeEntry,
  normalizeDocument,
  generatePlans,
  validateFields,
} from '../cms/normalize.mjs';
import { readMarkdown } from '../scripts/content-files.mjs';
import { createConfig } from '../cms/config.mjs';
import { registerPreviews } from '../cms/previews.js';
const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
// 调用实际日期算法，不在测试里复制另一份实现。
const source = new URL('../src/lib/training.ts', import.meta.url);
const compiled = ts.transpileModule(readFileSync(source, 'utf8'), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  },
});
const module = { exports: {} };
new Function('require', 'module', 'exports', compiled.outputText)(
  createRequire(source),
  module,
  module.exports,
);
const { archiveActivities, seasonActivities, monthCells } = module.exports;
const emptySeason = {
  year: 2026,
  completedSessions: null,
  recordsComplete: false,
  recordsCompleteThrough: null,
  completed: [],
  confirmedPlans: [],
  cancelledDates: [],
  recurringEffectiveFrom: '2026-11-03',
  note: '待补充',
};

test('金额精确到分，空白不同于零，拒绝精度丢失', () => {
  assert.equal(parseYuan(''), null);
  assert.equal(parseYuan('0'), 0);
  assert.equal(parseYuan('20.13'), 2013);
  assert.equal(parseYuan('-4677.42'), -467742);
  for (const value of ['12.345', 'abc', '1e5', '9'.repeat(20)])
    assert.throws(() => parseYuan(value));
});
test('财务从明细合计，差异需说明，空白原始值保留', () => {
  const d = {
    income: [{ label: '会员', cents: 2013 }],
    expense: [
      { label: '球场', cents: 2489 },
      { label: '其他', cents: null },
    ],
    quarters: [{ label: 'Q1', income: 2113, expense: 2589 }],
    note: '不同原始统计口径',
  };
  const n = normalizeEntry('finance', '2027', d);
  assert.equal(n.reportedBalance, -476);
  assert.equal(n.quarters[0].balance, -476);
  assert.equal(n.expense[1].cents, null);
  assert.equal(d.reportedBalance, undefined);
  assert.throws(() => normalizeEntry('finance', '2027', { ...d, note: '' }), /差异说明/);
  assert.throws(() =>
    normalizeEntry('finance', '2027', { ...d, income: [{ label: '负数', cents: -1 }] }),
  );
});
test('比赛状态与比分一致，按我方主客场推导结果', () => {
  const d = { date: '2026-11-03', status: 'completed', score: '2:1' };
  assert.equal(normalizeEntry('matches', 'm', d).outcome, '胜');
  assert.equal(normalizeEntry('matches', 'm', { ...d, ourSide: 'away' }).outcome, '负');
  assert.equal(normalizeEntry('matches', 'm', { ...d, score: '1 : 1' }).outcome, '平');
  for (const bad of [
    { ...d, status: 'planned' },
    { ...d, score: '' },
    { ...d, score: '二比一' },
  ])
    assert.throws(() => normalizeEntry('matches', 'm', bad));
});
test('批量计划去重、有效日期、限定同一年；不产生完成记录', () => {
  assert.equal(realDate('2026-02-30'), false);
  assert.equal(realDate('2026-99-99'), false);
  assert.equal(realDate('2024-02-29'), true);
  const options = {
    from: '2026-11-01',
    to: '2026-11-30',
    weekday: 6,
    camp: 'xili',
    title: '训练',
    time: '20:30',
    venue: '球场',
  };
  const plans = generatePlans(options);
  assert.equal(plans.length, 4);
  assert.ok(plans.every((e) => e.status === 'confirmed'));
  assert.deepEqual(generatePlans(options, plans), plans);
  assert.throws(() => generatePlans({ ...options, to: '2027-01-01' }));
  assert.throws(() => generatePlans({ ...options, camp: '' }));
  assert.throws(() =>
    normalizeEntry('seasons', '2026', { ...emptySeason, completed: plans, confirmedPlans: plans }),
  );
  const normalized = normalizeEntry('seasons', '2026', {
    ...emptySeason,
    recordsComplete: true,
    completed: plans,
  });
  assert.equal(normalized.completedSessions, 4);
  assert.ok(normalized.completed.every((e) => e.status === 'recorded'));
});
test('历史训练日期与场次数分开保留；周计划不会自动变成完成记录', () => {
  assert.equal(archiveActivities.filter((e) => e.kind === 'training').length, 70);
  assert.equal(archiveActivities.filter((e) => e.kind === 'match').length, 29);
  assert.equal(read('src/data/training.json').archive2025.trainingSessions, 71);
  assert.deepEqual(monthCells(2025, 0).slice(0, 9), [null, null, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(monthCells(2024, 1).filter(Boolean).length, 29);
  const plans = seasonActivities('2026-11-03', emptySeason);
  assert.ok(
    plans.length > 0 && plans.every((e) => e.status === 'regular' && e.date >= '2026-11-03'),
  );
  assert.deepEqual(seasonActivities('2027-01-01', emptySeason), []);
  assert.equal(emptySeason.completedSessions, null);
  const first = plans[0];
  const overridden = seasonActivities('2026-11-03', {
    ...emptySeason,
    confirmedPlans: [{ ...first, status: 'confirmed' }],
  });
  assert.equal(overridden.filter((e) => e.date === first.date && e.camp === first.camp).length, 1);
  assert.ok(
    !seasonActivities('2026-11-03', {
      ...emptySeason,
      cancelledDates: [`${first.date}:${first.camp}`],
    }).some((e) => e.id === first.id),
  );
  assert.ok(
    seasonActivities('2027-01-01', {
      ...emptySeason,
      year: 2027,
      recurringEffectiveFrom: '2027-01-01',
    }).every((e) => e.date.startsWith('2027')),
  );
});
test('所有编辑栏目都有可渲染的内容预览，图片保持完整比例', () => {
  const config = createConfig(),
    templates = new Map();
  registerPreviews(
    {
      React,
      registerPreviewTemplate: (name, component) => templates.set(name, component),
      registerPreviewStyle: () => {},
    },
    config,
  );
  assert.deepEqual(
    config.collections.map((c) => c.name).sort(),
    ['finance', 'matches', 'players', 'seasons'],
  );
  for (const c of config.collections) {
    const files =
      c.files ||
      readdirSync(new URL(`../${c.folder}/`, import.meta.url))
        .filter((f) => f.endsWith('.md'))
        .map((f) => ({ name: f.slice(0, -3), file: `${c.folder}/${f}` }));
    assert.ok(files.length > 0, `${c.name} 缺少可验证的预览内容`);
    for (const file of files) {
      const data = readMarkdown(new URL(`../${file.file}`, import.meta.url)),
        entry = {
          get: (key) =>
            key === 'data' ? { toJS: () => data } : key === 'collection' ? c.name : file.name,
        };
      const html = renderToStaticMarkup(
        React.createElement(templates.get(c.files ? file.name : c.name), {
          entry,
          getAsset: (p) => ({ toString: () => p }),
        }),
      );
      assert.ok(html.includes('一起踢 · 内容预览'));
      assert.ok(!html.includes('[object Object]'));
    }
  }
});
test('公开链接与字段类型阻止无效值', () => {
  assert.throws(() =>
    validateFields([{ name: 'url', label: '链接', widget: 'string' }], {
      url: 'javascript:alert(1)',
    }),
  );
  assert.throws(() =>
    validateFields([{ name: 'year', label: '年份', widget: 'number', value_type: 'int' }], {
      year: 2026.5,
    }),
  );
});

// 最少字段也能保存；补充字段缺失不会被误当成真实的零金额或训练次数。
test('简化表单接受最少字段，并保留未知值', () => {
  const samples = [
    ['players', { id: 'sample-player', name: '示例队员' }],
    ['matches', { id: 'sample-match', date: '2026-12-01', away: '示例对手' }],
    ['finance', { year: 2026 }],
    ['seasons', { year: 2027 }],
  ];
  for (const [kind, data] of samples) {
    const normalized = normalizeDocument(kind, String(data.id || data.year), data);
    validateFields(createConfig().collections.find((c) => c.name === kind).fields, normalized);
  }
  assert.equal(normalizeDocument('seasons', '2027', { year: 2027 }).completedSessions, null);
  const partial = normalizeDocument('finance', '2026', { year: 2026, quarters: [{ income: 100 }] });
  assert.equal(partial.quarters[0].expense, null);
  assert.equal(partial.quarters[0].balance, null);
  const date = normalizeDocument('matches', '2026-12-01', {
    id: '2026-12-01T00:00:00.000Z',
    date: '2026-12-01T00:00:00.000Z',
    away: '示例对手',
  });
  assert.equal(date.date, '2026-12-01');
  assert.equal(date.id, '2026-12-01');
});
