import { parseYuan, yuan, generatePlans } from './normalize.mjs';
export function registerWidgets(CMS) {
  const { createElement: h, useState, useEffect, useImperativeHandle } = CMS.React;
  const raw = (v) => (v?.toJS ? v.toJS() : v);
  // 原生日期选择器在部分内嵌浏览器仅派发 input；同步监听，避免界面日期与表单值脱节。
  const input = (props) =>
    h('input', {
      className: 'yqt-input',
      ...props,
      ...(props.type === 'date' ? { onInput: props.onChange } : {}),
    });
  function RecordId({ value, onChange }) {
    // 编号与显示名称分开；新记录自动生成一次，重命名队员不会重命名源文件。
    useEffect(() => {
      if (!value) onChange(crypto.randomUUID());
    }, [value]);
    return h('small', {}, value || '正在生成编号…');
  }
  // 无效输入也进入 draft，保证 CMS 阻止保存，不能悄悄保留上一次合法金额。
  function Money({ value, onChange, forID, label, ref }) {
    const display = (v) => (typeof v === 'string' ? v : yuan(v));
    const [draft, setDraft] = useState(display(value));
    const invalid = typeof value === 'string';
    useEffect(() => {
      try {
        if (parseYuan(draft) !== value) setDraft(display(value));
      } catch {
        if (draft !== value) setDraft(display(value));
      }
    }, [value]);
    useImperativeHandle(
      ref,
      () => ({
        isValid: (v) =>
          v == null || Number.isSafeInteger(v) || { error: { message: '金额最多保留两位小数' } },
      }),
      [],
    );
    return h(
      'div',
      {},
      input({
        id: forID,
        'aria-label': label,
        inputMode: 'decimal',
        value: draft,
        placeholder: '0.00',
        onChange: (e) => {
          setDraft(e.target.value);
          try {
            onChange(parseYuan(e.target.value));
          } catch {
            onChange(e.target.value);
          }
        },
      }),
      invalid && h('small', { role: 'alert' }, '金额最多保留两位小数'),
    );
  }
  function Rows({ value, onChange, forID, ref }) {
    const rows = raw(value) || [];
    useImperativeHandle(
      ref,
      () => ({
        isValid: (v) =>
          (raw(v) || []).every(
            (r) =>
              r.label?.trim() &&
              (r.cents == null || (Number.isSafeInteger(r.cents) && r.cents >= 0)),
          ) || { error: { message: '请填写项目名称，金额须为非负数且最多两位小数' } },
      }),
      [],
    );
    const edit = (i, key, v) => onChange(rows.map((r, n) => (n === i ? { ...r, [key]: v } : r)));
    return h(
      'div',
      { id: forID, className: 'yqt-ledger' },
      h(
        'table',
        {},
        h(
          'thead',
          {},
          h(
            'tr',
            {},
            ['项目', '金额（元）', '备注', ''].map((x) => h('th', { key: x }, x)),
          ),
        ),
        h(
          'tbody',
          {},
          rows.map((row, i) =>
            h(
              'tr',
              { key: i },
              h(
                'td',
                {},
                input({
                  'aria-label': `第 ${i + 1} 行项目`,
                  value: row.label,
                  onChange: (e) => edit(i, 'label', e.target.value),
                }),
              ),
              h(
                'td',
                {},
                h(Money, {
                  value: row.cents,
                  forID: `${forID}-${i}`,
                  label: `第 ${i + 1} 行金额（元）`,
                  onChange: (v) => edit(i, 'cents', v),
                }),
              ),
              h(
                'td',
                {},
                input({
                  'aria-label': `第 ${i + 1} 行备注`,
                  value: row.note || '',
                  onChange: (e) => edit(i, 'note', e.target.value),
                }),
              ),
              h(
                'td',
                {},
                h(
                  'button',
                  {
                    type: 'button',
                    'aria-label': `移除第 ${i + 1} 行`,
                    onClick: () => {
                      onChange(rows.filter((_, n) => n !== i));
                    },
                  },
                  '×',
                ),
              ),
            ),
          ),
        ),
      ),
      h(
        'div',
        { className: 'yqt-total' },
        h(
          'button',
          {
            type: 'button',
            onClick: () => onChange([...rows, { label: '', cents: null, note: '' }]),
          },
          '＋ 增加项目',
        ),
        h(
          'strong',
          {},
          `合计 ¥ ${yuan(rows.reduce((s, r) => s + (Number.isSafeInteger(r.cents) ? r.cents : 0), 0))}`,
        ),
      ),
      h('small', {}, '空金额保留为未填写；0 表示已确认金额为零。'),
    );
  }
  function Records({ value, onChange, forID, field, entry }) {
    const rows = raw(value) || [],
      status = field.get('record_status'),
      camps = raw(field.get('camps')) || [],
      year = entry?.getIn(['data', 'year']) || new Date().getFullYear();
    const [batch, setBatch] = useState({
        from: `${year}-01-01`,
        to: `${year}-12-31`,
        weekday: 6,
        camp: 'xili',
        title: '西丽训练营',
        time: '20:30–22:30',
        venue: '',
      }),
      [message, setMessage] = useState('');
    useEffect(
      () => setBatch((b) => ({ ...b, from: `${year}-01-01`, to: `${year}-12-31` })),
      [year],
    );
    const edit = (i, key, v) => onChange(rows.map((r, n) => (n === i ? { ...r, [key]: v } : r)));
    const campOptions = () => [
      h('option', { key: '', value: '' }, '待确定'),
      ...camps.map((c) => h('option', { key: c.id, value: c.id }, c.name)),
    ];
    const control = (label, kind, key) =>
      h(
        'label',
        {},
        label,
        input({
          type: kind,
          value: batch[key],
          onChange: (e) => {
            const value = e.target.value;
            setBatch((current) => ({ ...current, [key]: value }));
          },
        }),
      );
    return h(
      'div',
      { id: forID, className: 'yqt-records' },
      status === 'confirmed' &&
        h(
          'details',
          {},
          h('summary', {}, '批量生成每周计划'),
          h(
            'div',
            { className: 'yqt-batch' },
            control('开始日期', 'date', 'from'),
            control('结束日期', 'date', 'to'),
            h(
              'label',
              {},
              '星期',
              h(
                'select',
                {
                  value: batch.weekday,
                  onChange: (e) => setBatch({ ...batch, weekday: Number(e.target.value) }),
                },
                [0, 1, 2, 3, 4, 5, 6].map((i) =>
                  h('option', { key: i, value: i }, `周${'日一二三四五六'[i]}`),
                ),
              ),
            ),
            h(
              'label',
              {},
              '训练营',
              h(
                'select',
                {
                  value: batch.camp,
                  onChange: (e) => {
                    const c = camps.find((c) => c.id === e.target.value);
                    setBatch({
                      ...batch,
                      camp: e.target.value,
                      ...(c
                        ? { weekday: c.weekday, title: c.name, time: c.time, venue: c.venue }
                        : {}),
                    });
                  },
                },
                campOptions(),
              ),
            ),
            control('活动标题', 'text', 'title'),
            control('时间', 'text', 'time'),
            control('场地', 'text', 'venue'),
          ),
          h(
            'button',
            {
              type: 'button',
              onClick: () => {
                try {
                  const next = generatePlans(batch, rows);
                  onChange(next);
                  setMessage(`已增加 ${next.length - rows.length} 条计划，请核对后保存草稿。`);
                } catch (e) {
                  setMessage(e.message);
                }
              },
            },
            '生成到表单',
          ),
          h('p', { role: 'status' }, message),
        ),
      h(
        'p',
        {},
        `${rows.length} 条记录 · ${status === 'recorded' ? '仅填写实际举行的活动' : '保存前请核实每次计划'}`,
      ),
      rows.map((row, i) =>
        h(
          'fieldset',
          { key: row.id || i },
          h('legend', {}, `${i + 1}. ${row.title || '新活动'}`),
          h(
            'div',
            { className: 'yqt-batch' },
            [
              ['date', '日期', 'date'],
              ['title', '标题', 'text'],
              ['time', '时间', 'text'],
              ['venue', '场地', 'text'],
            ].map(([key, label, type]) =>
              h(
                'label',
                { key },
                label,
                input({
                  type,
                  value: row[key] || '',
                  onChange: (e) => edit(i, key, e.target.value),
                }),
              ),
            ),
            h(
              'label',
              {},
              '训练营',
              h(
                'select',
                { value: row.camp || '', onChange: (e) => edit(i, 'camp', e.target.value) },
                campOptions(),
              ),
            ),
            h(
              'label',
              {},
              '活动类型',
              h(
                'select',
                { value: row.kind || 'training', onChange: (e) => edit(i, 'kind', e.target.value) },
                h('option', { value: 'training' }, '训练'),
                h('option', { value: 'match' }, '比赛'),
              ),
            ),
          ),
          h(
            'button',
            { type: 'button', onClick: () => onChange(rows.filter((_, n) => n !== i)) },
            '移除此条',
          ),
        ),
      ),
      h(
        'button',
        {
          type: 'button',
          onClick: () =>
            onChange([
              ...rows,
              {
                id: crypto.randomUUID(),
                date: `${year}-01-01`,
                kind: 'training',
                status,
                title: '训练',
                camp: '',
                time: '',
                venue: '',
              },
            ]),
        },
        '＋ 增加活动',
      ),
    );
  }
  CMS.registerFieldType('money', Money);
  CMS.registerFieldType('record-id', RecordId);
  CMS.registerFieldType('money-rows', Rows);
  CMS.registerFieldType('training-records', Records);
}
