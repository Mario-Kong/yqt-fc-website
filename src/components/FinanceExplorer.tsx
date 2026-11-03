import { useState } from 'react';
import type { FinanceReport } from '../lib/content';
// 数据和合计始终使用整数分；只在渲染边界转换为元，保留两位小数。
const money = (cents: number | null) =>
  cents === null
    ? '待补充'
    : (cents / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
type Row = { label: string; cents: number | null; note?: string };

function SignedAmount({ cents }: { cents: number | null }) {
  if (cents === null) return <span>待补充</span>;
  // 符号独立成元素，CSS 可明确控制它与数字的间距；数字自身仍使用等宽数字排版。
  const sign = cents < 0 ? '−' : cents > 0 ? '+' : '';
  return (
    <span className="signed-amount">
      {sign && <span className="amount-sign">{sign}</span>}
      <span>{money(Math.abs(cents))}</span>
    </span>
  );
}

function Breakdown({
  title,
  rows,
  total,
  type,
}: {
  title: string;
  rows: Row[];
  total: number;
  type: 'income' | 'expense';
}) {
  if (!rows.length)
    return (
      <section className={`finance-breakdown ${type}`}>
        <h4>{title}</h4>
        <p>明细待补充。</p>
      </section>
    );
  return (
    <section className={`finance-breakdown ${type}`}>
      <div className="breakdown-heading">
        <h4>{title}</h4>
        <span>人民币 / 元</span>
      </div>
      <table className="finance-table">
        <caption className="sr-only">{title}分类明细</caption>
        <thead>
          <tr>
            <th scope="col">项目</th>
            <th scope="col">金额</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">
                <span>{row.label}</span>
                {row.note && <small>{row.note}</small>}
                {row.cents !== null && (
                  <span className="amount-bar" aria-hidden="true">
                    <i style={{ width: `${total ? (row.cents / total) * 100 : 0}%` }} />
                  </span>
                )}
              </th>
              <td>
                {/* 原表空白与明确的零金额不同；空白不画占比条，也不显示成 0.00。 */}
                {row.cents === null ? <span className="muted">未填写</span> : money(row.cents)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">小计</th>
            <td>{money(total)}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}

export default function FinanceExplorer({ reports }: { reports: FinanceReport[] }) {
  // content.ts 已按年份降序汇集，新增年度后自动默认最新报告；空库保留说明而不崩溃。
  const [year, setYear] = useState(reports[0]?.year ?? 2025);
  const [view, setView] = useState<'breakdown' | 'quarter'>('breakdown');
  const report = reports.find((item) => item.year === year);
  if (!report) return <p>财务报告整理中。</p>;
  const quarterView = view === 'quarter' && Boolean(report.quarters?.length);
  // 分类表与季度表分别求合计，保留原始口径：2025 两者的收入、支出各差 680 元。
  // 年度收支继续展示报告中的当年净额；差异说明和原图入口供维护者、访客核对。
  const income = quarterView
    ? report.quarters!.some((row) => row.income === null)
      ? null
      : report.quarters!.reduce((sum, row) => sum + (row.income ?? 0), 0)
    : report.income.length
      ? report.reportedIncome
      : null;
  const expense = quarterView
    ? report.quarters!.some((row) => row.expense === null)
      ? null
      : report.quarters!.reduce((sum, row) => sum + (row.expense ?? 0), 0)
    : report.expense.length
      ? report.reportedExpense
      : null;
  const balance = income === null || expense === null ? null : report.reportedBalance;
  return (
    <div className="finance-explorer">
      <div className="finance-years" aria-label="选择报告年份">
        {reports.map((item) => (
          <button
            key={item.year}
            aria-pressed={year === item.year}
            onClick={() => {
              setYear(item.year);
              setView('breakdown');
            }}
          >
            {item.year}
          </button>
        ))}
      </div>
      <div className="report-frame">
        <div className="report-top">
          <div>
            <span className="eyebrow">EVERY CONTRIBUTION COUNTS</span>
            <h3 aria-live="polite">{year} · 年度财务报告</h3>
          </div>
          {report.source && (
            <a href={report.source} target="_blank" rel="noreferrer">
              核对原始财报 ↗
            </a>
          )}
        </div>
        {Boolean(report.quarters?.length) && (
          <div className="segmented finance-view" aria-label="财报统计口径">
            <button aria-pressed={!quarterView} onClick={() => setView('breakdown')}>
              分类明细
            </button>
            <button aria-pressed={quarterView} onClick={() => setView('quarter')}>
              季度收支
            </button>
          </div>
        )}
        <div className="finance-summary" aria-live="polite">
          <div>
            <span>年度收入</span>
            <strong>
              <small>¥</small>
              {money(income)}
            </strong>
            <p>{quarterView ? '按原图季度汇总' : '按原图分类明细'}</p>
          </div>
          <div>
            <span>年度支出</span>
            <strong>
              <small>¥</small>
              {money(expense)}
            </strong>
            <p>用于训练与球队运营</p>
          </div>
          <div className={report.reportedBalance < 0 ? 'negative' : 'positive'}>
            <span>年度收支</span>
            <strong>
              <small>¥</small>
              <SignedAmount cents={balance} />
            </strong>
            <p>收入 − 支出 · 非累计余额</p>
          </div>
        </div>
        {quarterView ? (
          <div className="quarter-cards" aria-label={`${year} 年各季度收支`}>
            {report.quarters!.map((row) => (
              <section key={row.label}>
                <span className="eyebrow">{row.label}</span>
                <h4>{row.period}</h4>
                <dl>
                  <div>
                    <dt>收入</dt>
                    <dd>¥ {money(row.income)}</dd>
                  </div>
                  <div>
                    <dt>支出</dt>
                    <dd>¥ {money(row.expense)}</dd>
                  </div>
                  <div
                    className={row.balance !== null && row.balance < 0 ? 'negative' : 'positive'}
                  >
                    <dt>收支结余</dt>
                    <dd>
                      ¥ <SignedAmount cents={row.balance} />
                    </dd>
                  </div>
                </dl>
              </section>
            ))}
          </div>
        ) : (
          <div className="finance-details">
            <Breakdown
              title="收入从哪里来"
              type="income"
              rows={report.income}
              total={report.reportedIncome}
            />
            <Breakdown
              title="支出用在了哪里"
              type="expense"
              rows={report.expense}
              total={report.reportedExpense}
            />
          </div>
        )}
        {report.note && (
          <div className="finance-data-note">
            <strong>原始数据说明</strong>
            <div
              className="markdown-body"
              dangerouslySetInnerHTML={{ __html: report.noteHtml || '' }}
            />
          </div>
        )}
        <div className="finance-footnote">
          <p>金额逐项转录自球队公开财报。横条表示该项目在本组收支中的占比。</p>
          <a
            href={year === 2025 ? '/join/#calendar' : `/media/${year}-event.png`}
            target={year === 2025 ? undefined : '_blank'}
            rel="noreferrer"
          >
            {year === 2025 ? '查看这一年的活动日历' : '查看本年活动原图'} ↗
          </a>
        </div>
      </div>
    </div>
  );
}
