export const today = () => {
  const localDate = new Date();
  return `${localDate.getFullYear()}-${padDate(localDate.getMonth() + 1)}-${padDate(localDate.getDate())}`;
};

const padDate = (n: number) => String(n).padStart(2, '0');
