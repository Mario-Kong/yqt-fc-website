/** 页面 Markdown 的 frontmatter 类型；正文由 Astro 原生 Markdown 渲染。 */
export type HomePage = {
  title: string;
  highlight: string;
  eyebrow: string;
  sloganEnglish: string;
  intro: string;
  note: string;
  heroImage: string;
  heroAlt: string;
  heroCaption: string;
  statsTitle: string;
  statsIntro: string;
  storyTitle: string;
  values: Array<string>;
  storyImage: string;
  storyAlt: string;
  storyCaption: string;
  matchTitle: string;
  campsTitle: string;
  playersTitle: string;
  joinTitle: string;
  joinIntro: string;
};
export type JoinPage = {
  title: string;
  intro: string;
  trainingTitle: string;
  requirements: Array<string>;
  calendarTitle: string;
  calendarIntro: string;
  feesNote: string;
  faq: Array<{ question: string; answer: string }>;
};
export type TeamPage = {
  title: string;
  directors: Array<string>;
  history: Array<{ name: string; info: string }>;
};
export type SchedulePage = { title: string; intro: string; season: number; updatedThrough: string };
export type FinancePage = {
  title: string;
  intro: string;
  reviewTitle: string;
  reviewYear: number;
  achievement: string;
  achievementUnit: string;
  achievementLabel: string;
};
export type AboutPage = {
  title: string;
  intro: string;
  image: string;
  imageAlt: string;
  imageCaption: string;
  operationIntro: string;
  jobsIntro: string;
  jobs: Array<{ name: string; english: string; items: Array<string> }>;
};
