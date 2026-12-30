import { api } from "../api/client";
export const options = {
  staff: "Staff Performance",
  invoices: "Invoice Details",
  payments: "Payment Summary",
  expenses: "Expense Summary",
};
export async function loadReport([startDate, endDate], sections, signal) {
  const params = {
    startDate,
    endDate,
    sections: ["summary", ...sections].join(","),
  };
  const { data } = await api.get("/salon/dashboard/export/pdf", {
    params,
    responseType: "blob",
    signal,
  });
  if (data.type !== "application/pdf" || !data.size)
    throw Error("The server did not return a PDF.");
  return data;
}
export function saveReport(url, range) {
  const link = document.createElement("a");
  link.href = url;
  link.download = "business-report-" + range.join("-to-") + ".pdf";
  link.click();
}
