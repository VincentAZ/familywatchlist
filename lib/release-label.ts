/** Display partial release dates without inventing a day or applying a timezone. */
export function releaseLabel(value: string): string {
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  if (!month) return year;
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const name = months[Number(month) - 1];
  if (!name || (day && (Number(day) < 1 || Number(day) > 31))) return value;
  return day ? `${name} ${Number(day)}, ${year}` : `${name} ${year}`;
}
