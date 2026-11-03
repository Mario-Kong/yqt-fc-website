import { useEffect, useState } from 'react';
import data from '../data/training.json';
import club from '../data/club.json';
import type { Season } from '../lib/content';
import {
  archiveActivities,
  seasonActivities,
  monthCells,
  isoDate,
  weekday,
  shanghaiToday,
  type Activity,
} from '../lib/training';

const weekdays = ['一', '二', '三', '四', '五', '六', '日'];
const statuses = { recorded: '已记录', confirmed: '已确认计划', regular: '常规计划' };
const dateLabel = (date: string) =>
  `${Number(date.slice(5, 7))} 月 ${Number(date.slice(8))} 日 · 周${['日', '一', '二', '三', '四', '五', '六'][weekday(date)]}`;

export default function ActivityCalendar({
  initialToday,
  seasons,
}: {
  initialToday: string;
  seasons: Season[];
}) {
  // 首次渲染沿用构建时日期，避免静态 HTML 与 React 水合不一致；
  // 挂载后刷新为上海“今天”，使长期部署的静态页面也能排除已经过去的常规计划。
  const [today, setToday] = useState(initialToday);
  const [year, setYear] = useState(2025);
  const [view, setView] = useState<'year' | 'month'>('year');
  const [month, setMonth] = useState(0);
  const [filter, setFilter] = useState('all');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  useEffect(() => setToday(shanghaiToday()), []);
  const archive = year === 2025;
  const season = seasons.find((s) => s.year === year);
  // 2025 原图只有日期标记；新年度才有逐次记录与计划，二者不能套用相同统计口径。
  const allEvents = archive ? archiveActivities : season ? seasonActivities(today, season) : [];
  // 只有维护者确认明细完整后，才能由明细自动计数。否则保留手工核实总数，
  // null/undefined 显示“待补充”，不能把尚未录入的记录解释成 0 场。
  const completedCount = season?.recordsComplete
    ? season.completed.filter((e) => e.kind === 'training').length
    : season?.completedSessions;
  const camps = club.camps.filter((c) => c.enabled);
  const events = allEvents.filter(
    (event) => filter === 'all' || (archive ? event.kind === filter : event.camp === filter),
  );
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthEvents = events.filter((event) => event.date.startsWith(monthPrefix));
  const visibleEvents = selectedDate
    ? monthEvents.filter((event) => event.date === selectedDate)
    : monthEvents;
  const forDate = (date: string) => events.filter((event) => event.date === date);
  const changeYear = (value: number) => {
    // 两类年度的筛选维度不同（活动类型 / 训练营），切换时清理旧条件和选中日期。
    setYear(value);
    setMonth(value === Number(today.slice(0, 4)) ? Number(today.slice(5, 7)) - 1 : 0);
    setFilter('all');
    setSelectedDate(null);
  };
  const openMonth = (value: number) => {
    setMonth(value);
    setSelectedDate(null);
    setView('month');
  };
  // 缩略月历的历史说明显示“日期数”，顶部年度汇总显示“场次数”。同一天可有多场。
  const count = (list: Activity[], kind: string) =>
    new Set(list.filter((event) => event.kind === kind).map((event) => event.date)).size;
  const dotClass = (list: Activity[]) =>
    list.some((event) => event.status === 'regular')
      ? 'regular'
      : list.some((event) => event.kind === 'training')
        ? 'training'
        : list.length
          ? 'match'
          : '';

  return (
    <div className="activity-calendar">
      <div className="activity-toolbar">
        <div className="year-switch" aria-label="选择活动年份">
          <button aria-pressed={archive} onClick={() => changeYear(2025)}>
            2025 <span>年度回顾</span>
          </button>
          {seasons.map((s) => (
            <button key={s.year} aria-pressed={year === s.year} onClick={() => changeYear(s.year)}>
              {s.year} <span>记录与计划</span>
            </button>
          ))}
        </div>
        <div className="segmented" aria-label="日历视图">
          <button aria-pressed={view === 'year'} onClick={() => setView('year')}>
            全年一览
          </button>
          <button aria-pressed={view === 'month'} onClick={() => setView('month')}>
            月历与日程
          </button>
        </div>
      </div>
      <div className="activity-summary" aria-live="polite">
        {archive ? (
          <>
            <div>
              <span>全年训练</span>
              <strong>
                {data.archive2025.trainingSessions}
                <small>场</small>
              </strong>
              <p>把喜欢，练成习惯</p>
            </div>
            <div>
              <span>西丽训练</span>
              <strong>
                {data.archive2025.xiliSessions}
                <small>场</small>
              </strong>
              <p>每次相聚，都有进步</p>
            </div>
            <div>
              <span>坂田训练</span>
              <strong>
                {data.archive2025.bantianSessions}
                <small>场</small>
              </strong>
              <p>下班以后，球场见</p>
            </div>
            <div>
              <span>全年比赛</span>
              <strong>
                {data.archive2025.matches}
                <small>场</small>
              </strong>
              <p>从训练走到比赛</p>
            </div>
          </>
        ) : (
          <>
            <div>
              <span>已完成训练</span>
              <strong className={completedCount == null ? 'pending-value' : ''}>
                {completedCount ?? '待补充'}
              </strong>
              <p>
                {season?.recordsCompleteThrough
                  ? `统计至 ${season?.recordsCompleteThrough}`
                  : '实际次数整理后公布'}
              </p>
            </div>
            <div>
              <span>本年后续常规计划</span>
              <strong>
                {allEvents.filter((event) => event.status === 'regular').length}
                <small>次</small>
              </strong>
              <p>按每周安排，非已确认场次</p>
            </div>
            {camps.map((camp) => (
              <div key={camp.id}>
                <span>{camp.name}</span>
                <strong className="weekday-value">{camp.frequency}</strong>
                <p>{camp.time}</p>
              </div>
            ))}
          </>
        )}
      </div>
      {!archive && (
        <div
          className="calendar-notice markdown-body"
          dangerouslySetInnerHTML={{ __html: season?.noteHtml || '' }}
        />
      )}
      <div className="activity-filter-row">
        <div className="activity-filters" aria-label={archive ? '筛选活动类型' : '筛选训练营'}>
          {(archive
            ? [
                ['all', '全部活动'],
                ['training', '训练'],
                ['match', '比赛'],
              ]
            : [['all', '全部训练营'], ...camps.map((c) => [c.id, c.name])]
          ).map(([value, label]) => (
            <button
              key={value}
              aria-pressed={filter === value}
              onClick={() => {
                setFilter(value);
                setSelectedDate(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="calendar-legend">
          {archive ? (
            <>
              <span>
                <i className="training" />
                训练日
              </span>
              <span>
                <i className="match" />
                比赛日
              </span>
            </>
          ) : (
            <>
              <span>
                <i className="training" />
                已记录 / 已确认
              </span>
              <span>
                <i className="regular" />
                常规计划
              </span>
            </>
          )}
        </div>
      </div>
      {view === 'year' ? (
        <>
          <div className="year-calendar-grid">
            {Array.from({ length: 12 }, (_, m) => {
              const list = events.filter((event) =>
                event.date.startsWith(`${year}-${String(m + 1).padStart(2, '0')}`),
              );
              return (
                <button
                  className="month-tile"
                  key={m}
                  onClick={() => openMonth(m)}
                  aria-label={`查看 ${year} 年 ${m + 1} 月日程`}
                >
                  <span className="month-tile-heading">
                    <strong>
                      {String(m + 1).padStart(2, '0')}
                      <small>月</small>
                    </strong>
                    <span aria-hidden="true">↗</span>
                  </span>
                  <span className="mini-weekdays" aria-hidden="true">
                    {weekdays.map((d) => (
                      <span key={d}>{d}</span>
                    ))}
                  </span>
                  <span className="mini-days" aria-hidden="true">
                    {monthCells(year, m).map((day, i) => {
                      const date = day ? isoDate(year, m, day) : '';
                      return (
                        <span
                          key={i}
                          className={`${dotClass(forDate(date))} ${date === today ? 'today' : ''}`}
                        >
                          {day}
                        </span>
                      );
                    })}
                  </span>
                  <span className="month-tile-total">
                    {list.length
                      ? archive
                        ? `${count(list, 'training')} 个训练日 · ${count(list, 'match')} 个比赛日`
                        : `${list.length} 项训练安排`
                      : archive
                        ? '本月无所选类型标记'
                        : `${year}-${String(m + 1).padStart(2, '0')}` < today.slice(0, 7)
                          ? '历史记录待补充'
                          : '暂无所选训练安排'}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="section-note">点击月份，查看具体日期和日程。</p>
        </>
      ) : (
        <div className="activity-month-view">
          <div>
            <div className="calendar-heading">
              <h3 aria-live="polite">
                {year} 年 {month + 1} 月
              </h3>
              <div className="calendar-controls">
                <button
                  aria-label="上一个月"
                  disabled={month === 0}
                  onClick={() => openMonth(month - 1)}
                >
                  ←
                </button>
                <button
                  aria-label="下一个月"
                  disabled={month === 11}
                  onClick={() => openMonth(month + 1)}
                >
                  →
                </button>
              </div>
            </div>
            <div className="training-month-grid">
              {weekdays.map((d) => (
                <span className="training-weekday" key={d}>
                  周{d}
                </span>
              ))}
              {monthCells(year, month).map((day, i) => {
                if (!day) return <span className="training-day blank" key={`blank-${i}`} />;
                const date = isoDate(year, month, day);
                const items = forDate(date);
                return (
                  <button
                    key={date}
                    className={`training-day ${dotClass(items)} ${date === today ? 'today' : ''}`}
                    aria-pressed={selectedDate === date}
                    aria-label={`${dateLabel(date)}，${items.length ? items.map((event) => event.title).join('、') : archive ? '无活动标记' : '暂无已录入日程'}`}
                    onClick={() => setSelectedDate(date)}
                  >
                    <span>{day}</span>
                    {items.length > 0 && (
                      <small>
                        {items.some((event) => event.status === 'regular')
                          ? '计划'
                          : items.some((event) => event.kind === 'training')
                            ? '训练'
                            : '比赛'}
                      </small>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="activity-agenda" aria-live="polite">
            <div className="agenda-heading">
              <h4>{selectedDate ? dateLabel(selectedDate) : `${month + 1} 月日程`}</h4>
              {selectedDate && <button onClick={() => setSelectedDate(null)}>整月日程</button>}
            </div>
            {visibleEvents.length ? (
              <ul>
                {visibleEvents.map((event) => (
                  <li key={event.id}>
                    <div className="agenda-date">
                      {dateLabel(event.date)}
                      <span className={`activity-status ${event.status}`}>
                        {statuses[event.status]}
                      </span>
                    </div>
                    <strong>{event.title}</strong>
                    <p>
                      {event.time
                        ? `${event.time} · ${event.venue}`
                        : '依据 2025 年活动日历，原图未注明时间和训练点。'}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="agenda-empty">
                <strong>{archive ? '原图没有所选活动标记' : '这段日程还没有录入'}</strong>
                <p>
                  {archive
                    ? '可以切换月份或活动类型，继续查看。'
                    : '历史训练记录正在整理，未录入不代表没有训练。未来常规计划以队长当次通知为准。'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
      <div className="activity-source">
        {archive ? (
          <>
            <details>
              <summary>日期与统计说明</summary>
              <p>{data.archive2025.note}</p>
            </details>
            <a href={data.archive2025.source} target="_blank" rel="noreferrer">
              核对 2025 原始日历 ↗
            </a>
          </>
        ) : (
          <>
            <p>
              常规安排：{camps.map((c) => `${c.name}${c.frequency}`).join('、')}
              。计划过期后不会自动计入已完成训练。
            </p>
            <a href="#contact">联系队长确认安排 ↗</a>
          </>
        )}
      </div>
    </div>
  );
}
