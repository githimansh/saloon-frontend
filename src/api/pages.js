export async function allPages(fetchPage, size = 500) {
  const rows = [];
  for (let page = 0; ; page++) {
    const batch = await fetchPage(page, size);
    if (!Array.isArray(batch)) throw Error("Invalid list response");
    rows.push(...batch);
    if (batch.length < size) return rows;
  }
}
