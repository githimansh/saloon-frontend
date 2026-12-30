import StaffDetails from "./StaffDetails";
import { useState } from "react";
import { useData, api } from "../api/client";
import { Select, Table, State, Modal } from "../components/Common";
import Billing from "./Billing";
import DashboardReportPreview from "./DashboardReportPreview";
import Receipt from "./Receipt";
import { dates, local, label, rangeError } from "../utils";
import { createPortal } from "react-dom";
import { money } from "../utils";
import {
  Download,
  IndianRupee,
  Coins,
  ReceiptText,
  Wallet,
  Users,
  Scissors,
} from "lucide-react";
export default function Dashboard({ target, shop, reports = false, fixed }) {
  const [person, view] = useState(null);
  const [preview, openPreview] = useState(false);
  const [billing, setBilling] = useState(false);
  const [receipt, showReceipt] = useState(null);
  const [revision, refresh] = useState(0);
  let today = local(Date.now(), shop.zone).slice(0, 10);
  const [mode, choose] = useState("Today"),
    [range, set] = useState([today, today]),
    [staff, filter] = useState(fixed || ""),
    [busy, wait] = useState(false),
    [msg, tell] = useState("");
  let query = "?fromDate=" + range[0] + "&toDate=" + range[1],
    zone = shop.zone;
  const invalid = rangeError(...range);
  const { data: d, error } = useData(
    invalid ? null : "/salon/reports/staff-performance" + query,
    revision,
  );
  const detail = useData(
    staff && !invalid ? "/salon/reports/staff-performance/" + staff + query : null,
    revision,
  );
  async function download(type) {
    wait(true);
    tell("Generating report…");
    try {
      let r = await api.get("/salon/dashboard/export/" + type + query, {
        responseType: "blob",
      });
      let link = document.createElement("a");
      link.href = URL.createObjectURL(r.data);
      link.download = r.headers["content-disposition"]?.match(/filename="([^"]+)"/i)?.[1]
        || "dashboard-" + range.join("-") + ".xlsx";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 3000);
      tell("Download started");
    } catch (e) {
      tell(e.message);
    } finally {
      wait(false);
    }
  }
  const controls = (
    <header>
      <Select
        aria-label="Period"
        value={mode}
        onChange={(e) => {
          let v = e.target.value;
          choose(v);
          if (v !== "Custom") set(dates(today, v));
        }}
      >
        {[
          "Today",
          "Yesterday",
          "Last 7 days",
          "Last 30 days",
          "This month",
          "Last month",
          "Custom",
        ].map((x) => (
          <option key={x}>{x}</option>
        ))}
      </Select>
      {range.map((v, i) => (
        <input
          key={i}
          type="date"
          aria-label={i ? "To" : "From"}
          value={v}
          onChange={(e) => {
            choose("Custom");
            set(range.map((x, j) => (j === i ? e.target.value : x)));
          }}
        />
      ))}
    </header>
  );
  const days = 1 + (Date.parse(range[1]) - Date.parse(range[0])) / 86400000;
  const before = (date) =>
    new Date(Date.parse(date) - days * 86400000).toISOString().slice(0, 10);
  const previous = useData(
    !fixed && !invalid
      ? "/salon/reports/staff-performance?fromDate=" +
          before(range[0]) +
          "&toDate=" +
          before(range[1])
      : null,
  );
  const selected = staff ? detail.data : d;
  return (
    <>
      {person && (
        <StaffDetails
          person={person}
          zone={zone}
          initialMode={mode}
          initialRange={range}
          close={() => view(null)}
        />
      )}
      {target ? createPortal(controls, target) : controls}
      <header className="downloads">
        {!fixed && !reports && (
          <button className="new-invoice" onClick={() => setBilling(true)}>
            <ReceiptText size={17} /> Create Invoice
          </button>
        )}
        {!fixed && (
          <div className="flex gap-2 flex-wrap ml-auto">
            <button
              className="quiet"
              disabled={busy || !d}
              onClick={() => download("excel")}
            >
              <Download size={15} />
              Download Excel
            </button>
            <button
              className="quiet"
              disabled={!!invalid}
              onClick={() => openPreview(true)}
            >
              Preview / PDF
            </button>
          </div>
        )}
      </header>
      {preview && (
        <DashboardReportPreview
          range={range}
          close={() => openPreview(false)}
        />
      )}
      {billing && (
        <Modal title="Create Invoice" close={() => setBilling(false)}>
          <Billing
            shop={shop}
            rev={revision}
            show={showReceipt}
            done={() => {
              setBilling(false);
              refresh((current) => current + 1);
            }}
          />
        </Modal>
      )}
      {receipt && (
        <Receipt shop={shop} id={receipt} close={() => showReceipt(null)} />
      )}
      {msg && <p role="status">{msg}</p>}
      {!d ? (
        <State error={invalid || error} />
      ) : (
        <>
          {!fixed && (
            <Overview
              d={d}
              previous={previous.data?.summary}
              days={days}
              start={range[0]}
              zone={zone}
              mode={mode}
            />
          )}
          <div className={fixed ? "" : "performance"}>
            <section>
              <header>
                <h2>
                  {mode === "Today" && !reports && !fixed
                    ? "Today’s staff performance"
                    : "Staff performance"}
                </h2>
                {!fixed && (
                  <Select
                    aria-label="Staff filter"
                    value={staff}
                    onChange={(e) => filter(e.target.value)}
                  >
                    <option value="">All staff</option>
                    {d.staff.map((x) => (
                      <option value={x.id} key={x.id}>
                        {x.full_name}
                      </option>
                    ))}
                  </Select>
                )}
              </header>
              {selected ? (
                <>
                  <Table
                    rows={selected.staff.map((s, i) => ({
                      ...s,
                      index: i + 1,
                    }))}
                    onStaff={view}
                    cols="index full_name status customers services revenue"
                    foot={{ ...selected.summary, full_name: "Total" }}
                    actions={
                      reports
                        ? (r) =>
                            r.id > 0 && (
                              <button onClick={() => view(r)}>Details</button>
                            )
                        : null
                    }
                  />

                  {(staff || reports) && (
                    <>
                      <h3>Service history</h3>
                      <Table
                        zone={zone}
                        rows={selected.services}
                        cols="created_at number customer staff_name name quantity net"
                      />
                      <h3>Customers served</h3>
                      <Table rows={selected.customers} />
                    </>
                  )}
                </>
              ) : (
                <State error={detail.error} />
              )}
            </section>
            {!fixed && <Popular rows={d.services} mode={mode} />}
          </div>
          {!fixed && reports && (
            <>
              {d.low.length > 0 && (
                <section>
                  <h2>Low stock</h2>
                  <Table rows={d.low} />
                </section>
              )}
              {["sales", "payments", "expenses"].map((k) => (
                <section key={k}>
                  <h2>{label(k)}</h2>
                  <Table zone={zone} rows={d[k]} />
                </section>
              ))}
            </>
          )}
        </>
      )}
    </>
  );
}

function Overview({ d, previous, days, start, zone, mode }) {
  const [units, toggle] = useState(false);
  const s = d.summary;
  const count = days === 1 ? 12 : Math.min(days, 12);
  const points = Array.from({ length: count }, (_, i) => ({
    label:
      days === 1
        ? ((i * 2) % 12 || 12) + (i < 6 ? " AM" : " PM")
        : new Date(
            Date.parse(start) + Math.ceil((i * days) / count) * 86400000,
          ).toLocaleDateString("en-GB", {
            timeZone: "UTC",
            day: "numeric",
            month: "short",
          }),
    value: 0,
  }));
  for (let r of units ? d.services : d.sales) {
    let date = local(r.created_at, zone);
    let i =
      days === 1
        ? Math.floor(Number(date.slice(11, 13)) / 2)
        : Math.floor(
            (((Date.parse(date.slice(0, 10)) - Date.parse(start)) / 86400000) *
              count) /
              days,
          );
    if (points[i]) points[i].value += Number(units ? r.quantity : r.net);
  }
  const peak = Math.max(4, ...points.map((p) => p.value)),
    max = Math.ceil(peak / 4) * 4;
  let path = "";
  points.forEach(({ value }, i) => {
    let x = (i * 600) / (count - 1),
      y = 110 - (value * 106) / max,
      mid = x - 300 / (count - 1);
    path += i
      ? " C" +
        mid +
        " " +
        (110 - (points[i - 1].value * 106) / max) +
        " " +
        mid +
        " " +
        y +
        " " +
        x +
        " " +
        y
      : "M0 " + y;
  });
  return (
    <>
      <div className="metrics">
        {[
          ["Net Sales", "sales", IndianRupee, "No prior sales"],
          ["Collected", "collected", Coins, "No prior collections"],
          ["Outstanding", "due", ReceiptText, "No dues"],
          ["Expenses", "expenses", Wallet, "No expenses"],
        ].map(([name, k, Icon, none]) => (
          <section key={k}>
            <i>
              <Icon />
            </i>
            <div>
              {name}
              <strong>{money(s[k])}</strong>
              <small>
                {previous?.[k]
                  ? (s[k] >= previous[k] ? "↑ " : "↓ ") +
                    Math.abs((s[k] / previous[k] - 1) * 100).toFixed(0) +
                    "% vs previous " +
                    (days === 1 ? "day" : "period")
                  : s[k] && ["due", "expenses"].includes(k)
                    ? k === "due"
                      ? "Pending payment"
                      : "Recorded"
                    : none}
              </small>
            </div>
          </section>
        ))}
      </div>
      <div className="overview">
        <section>
          <header>
            <h2>{units ? "Services" : "Sales"} Overview</h2>
            <div className="switch">
              {["Sales", "Services"].map((t, i) => (
                <button
                  key={t}
                  aria-pressed={units === !!i}
                  onClick={() => toggle(!!i)}
                >
                  {t}
                </button>
              ))}
            </div>
          </header>
          <strong>{units ? s.services : money(s.sales)}</strong>
          <small>{units ? "Services done" : "Total net sales"}</small>
          <div className="plot">
            <div>
              {[4, 3, 2, 1, 0].map((x) => (
                <small key={x}>{(max * x) / 4}</small>
              ))}
            </div>
            <svg
              viewBox="0 0 600 112"
              preserveAspectRatio="none"
              role="img"
              aria-label={units ? "Services by period" : "Sales by period"}
            >
              <defs>
                <linearGradient id="shade" x2="0" y2="1">
                  <stop stopColor="#67ad88" stopOpacity=".55" />
                  <stop offset="1" stopColor="#67ad88" stopOpacity=".05" />
                </linearGradient>
              </defs>
              {[4, 30.5, 57, 83.5, 110].map((y) => (
                <path key={y} d={"M0 " + y + "H600"} stroke="var(--line)" />
              ))}
              <path d={path + " L600 110 H0 Z"} fill="url(#shade)" />
              <path d={path} fill="none" stroke="#3a946d" strokeWidth="3" />
              {points.map((p, i) => (
                <circle
                  key={i}
                  cx={(i * 600) / (count - 1)}
                  cy={110 - (p.value * 106) / max}
                  r="3"
                  strokeWidth="2"
                  stroke="#3a946d"
                  fill="white"
                >
                  <title>
                    {p.label} · {units ? p.value : money(p.value)}
                  </title>
                </circle>
              ))}
            </svg>
            <footer>
              {points.map((p, i) => (
                <small key={i}>{p.label}</small>
              ))}
            </footer>
          </div>
        </section>
        <section>
          <h2>{mode === "Today" ? "Today’s " : ""}Summary</h2>
          {[
            ["Total Customers", s.customers, Users],
            ["Services Done", s.services, Scissors],
            ["Invoices", d.sales.length, ReceiptText],
          ].map(([name, n, Icon]) => (
            <div className="stat" key={name}>
              <i>
                <Icon size={19} />
              </i>
              {name}
              <b>{n}</b>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
function Popular({ rows, mode }) {
  let counts = new Map(),
    total = 0;
  for (let r of rows) {
    counts.set(r.name, (counts.get(r.name) || 0) + r.quantity);
    total += r.quantity;
  }
  let items = [...counts].sort((a, b) => b[1] - a[1]);
  if (items.length > 4)
    items.push(["Others", items.splice(3).reduce((a, r) => a + r[1], 0)]);
  let angle = 0,
    colors = ["#327659", "#68ac88", "#deb673", "#e99876"];
  const gradient = items.map(
    ([, n], i) =>
      colors[i] + " " + angle + "% " + (angle += (100 * n) / total) + "%",
  );
  return (
    <section>
      <h2>Popular Services {mode === "Today" ? "(Today)" : ""}</h2>
      <div className="popular">
        <div
          className="ring"
          style={{
            background: total
              ? "conic-gradient(" + gradient.join(",") + ")"
              : "var(--line)",
          }}
        >
          <div>
            <strong>{total}</strong>Services
          </div>
        </div>
        <div>
          {!total && <p>No services billed</p>}
          {items.map(([name, n], i) => (
            <div className="legend" key={i}>
              <i style={{ background: colors[i] }} />
              {name}
              <b>
                {n} ({Math.round((n * 100) / total)}%)
              </b>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
