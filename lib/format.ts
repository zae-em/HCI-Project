export const clock = new Intl.DateTimeFormat("en-PK", {
  timeZone: "Asia/Karachi", hour: "numeric", minute: "2-digit", hour12: true,
});
const dayKey = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit",
});
const rupees = new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 });

export const money = (amount: number) => "Rs " + rupees.format(amount);
export const dayStart = (stamp: number) => Date.parse(dayKey.format(stamp) + "T00:00:00+05:00");
export const hourOf = (stamp: number, today: number) => (stamp - today) / 3_600_000;
