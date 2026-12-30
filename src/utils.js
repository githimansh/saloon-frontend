export function rangeError(from, to) {
  if (!from || !to) return "Choose both dates.";
  const span = Date.parse(to) - Date.parse(from);
  if (!Number.isFinite(span)) return "Choose valid dates.";
  if (span < 0) return "From date must be on or before To date.";
  return span >= 366 * 86400000 ? "Choose up to 366 days." : "";
}

export const money = (n) =>
  Number(n).toLocaleString("en-IN", { style: "currency", currency: "INR" });
export const label = (k) =>
  k.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
export function local(value, zone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(value))
      .map((p) => [p.type, p.value]),
  );
  return (
    parts.year +
    "-" +
    parts.month +
    "-" +
    parts.day +
    "T" +
    parts.hour +
    ":" +
    parts.minute
  );
}
export function dates(today, mode) {
  let d = new Date(today + "T00:00Z");
  if (mode === "Last month") {
    d.setUTCDate(0);
    const last = d.toISOString().slice(0, 10);
    d.setUTCDate(1);
    return [d.toISOString().slice(0, 10), last];
  }
  if (mode === "This month" || mode === "Current month") d.setUTCDate(1);
  else
    d.setUTCDate(
      d.getUTCDate() -
        ({ Yesterday: 1, "Last 7 days": 6, "Last 30 days": 29 }[mode] || 0),
    );
  let first = d.toISOString().slice(0, 10);
  return [first, mode === "Yesterday" ? first : today];
}
export function totals(items, discount, gst) {
  let net =
    items.reduce(
      (s, l) =>
        s +
        Math.round(l.price * 100) * l.quantity -
        Math.round(l.discount * 100),
      0,
    ) - Math.round(discount * 100);
  let tax = Math.round((net * Math.round(gst * 100)) / 10000);
  return { net: net / 100, gst: tax / 100, total: (net + tax) / 100 };
}
