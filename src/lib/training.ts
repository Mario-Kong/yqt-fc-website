import data from '../data/training.json';
import club from '../data/club.json';
import type { Season } from './content';

// 日期是深圳本地的日历日，不是带时区的瞬间。recorded 代表已核实记录；
// confirmed 代表已确认计划；regular 只是由每周安排推导出的候选日期。
// 这三种状态不能通过“日期已经过去”互相转换，否则会把计划算成实际出勤。
export type Activity = {
  id: string;
  date: string;
  kind: 'training' | 'match';
  status: 'recorded' | 'confirmed' | 'regular';
  title: string;
  camp?: string;
  time?: string;
  venue?: string;
};
export const pad = (n: number) => String(n).padStart(2, '0');
export const isoDate = (year: number, month: number, day: number) =>
  `${year}-${pad(month + 1)}-${pad(day)}`;
export const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
// 用 UTC 计算纯日期的星期，避免构建机器或访问者所在时区导致日期偏移。
export const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
export function shanghaiToday() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
// 2025 原图只有日期标记，没有每场的训练点或时间，因此不补推这些字段。
// 此数组有 70 个训练日期；原报告的 71 场训练总数单独保留，不能用数组长度覆盖。
export const archiveActivities: Activity[] = [
  ...data.archive2025.trainingDaysByMonth.flatMap((days, month) =>
    days.map((day) => ({
      id: `training-${month}-${day}`,
      date: isoDate(2025, month, day),
      kind: 'training' as const,
      status: 'recorded' as const,
      title: '训练日',
    })),
  ),
  ...data.archive2025.matchDaysByMonth.flatMap((days, month) =>
    days.map((day) => ({
      id: `match-${month}-${day}`,
      date: isoDate(2025, month, day),
      kind: 'match' as const,
      status: 'recorded' as const,
      title: '比赛日',
    })),
  ),
].sort((a, b) => a.date.localeCompare(b.date));

// 输出 = 手工录入的完成记录 + 已确认计划 + 本年尚未过去的常规计划。
// 调用方传入 today 便于按上海日期刷新，也便于以固定日期验证跨年边界。
export function seasonActivities(today: string, season: Season): Activity[] {
  const completed = season.completed as Activity[];
  const confirmed = season.confirmedPlans as Activity[];
  const cancelled = season.cancelledDates as string[]; // 日期 + 训练营，如 2026-11-05:bantian；只排除自动计划。
  const regular: Activity[] = [];
  // YYYY-MM-DD 固定宽度，字符串比较即日期顺序。生效前的日程不会被自动补造。
  const from = today > season.recurringEffectiveFrom ? today : season.recurringEffectiveFrom;
  for (let month = 0; month < 12; month++) {
    for (let day = 1; day <= daysInMonth(season.year, month); day++) {
      const date = isoDate(season.year, month, day);
      if (date < from) continue;
      for (const camp of club.camps.filter((c) => c.enabled)) {
        if (weekday(date) !== camp.weekday || cancelled.includes(`${date}:${camp.id}`)) continue;
        // 同日同营已有明确记录时，让该记录覆盖推导计划；不同营仍可在同一天训练。
        if (
          [...completed, ...confirmed].some(
            (event) => event.date === date && event.camp === camp.id,
          )
        )
          continue;
        regular.push({
          id: `regular-${date}-${camp.id}`,
          date,
          camp: camp.id,
          kind: 'training',
          status: 'regular',
          title: `${camp.name} · 常规计划`,
          time: camp.time,
          venue: camp.venue,
        });
      }
    }
  }
  return [...completed, ...confirmed, ...regular].sort((a, b) => a.date.localeCompare(b.date));
}

export function monthCells(year: number, month: number) {
  // month 使用 JS 的 0–11；日历以周一开始，固定六行使全年缩略月历高度一致。
  const offset = (weekday(isoDate(year, month, 1)) + 6) % 7;
  return Array.from({ length: 42 }, (_, i) =>
    i >= offset && i < offset + daysInMonth(year, month) ? i - offset + 1 : null,
  );
}
