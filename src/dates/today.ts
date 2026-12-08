export const today = (): string => dateString(new Date());

export const dateString = (day: Date): string =>
  `${day.getFullYear()}-${padDate(day.getMonth() + 1)}-${padDate(day.getDate())}`;

const padDate = (n: number) => String(n).padStart(2, '0');
