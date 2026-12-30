import { useState } from "react";
import { Scissors, Users, IndianRupee } from "lucide-react";
import { Modal, State, Table } from "../components/Common";
import { useData } from "../api/client";
import { dates, local, money, rangeError } from "../utils";
import "./StaffDetails.css";

const periods = ["Today", "Yesterday", "Last 7 days", "Last 30 days", "Custom"];
const showDate = (date) =>
  new Date(date + "T00:00:00Z").toLocaleDateString("en-IN", {
    dateStyle: "medium",
    timeZone: "UTC",
  });

export default function StaffDetails({
  person,
  zone,
  close,
  initialMode = "Today",
  initialRange,
}) {
  const today = local(Date.now(), zone).slice(0, 10);
  const [mode, choose] = useState(
    periods.includes(initialMode) ? initialMode : "Custom",
  );
  const [custom, setCustom] = useState(initialRange || [today, today]);
  const [from, to] = mode === "Custom" ? custom : dates(today, mode);
  const invalid = rangeError(from, to);
  const profile = useData(
    "mobile_number" in person ? null : "/salon/staff/" + person.id,
  );
  const staff = profile.data || person;
  const query = "?fromDate=" + from + "&toDate=" + to;
  const path = "/salon/reports/staff-performance/" + staff.id;
  const { data, error } = useData(
    invalid ? null : path + query + "&page=0&size=20",
  );
  const summary = data?.staff.find((row) => row.id === staff.id);
  return (
    <Modal title={staff.full_name} close={close}>
      <div className="staff-view">
        <div className="staff-bio">
          <span className="badge">{staff.status}</span>
          <strong>{staff.specialization}</strong>
          <span>{staff.mobile_number}</span>
          {staff.joining_date && (
            <span>Joined {showDate(staff.joining_date)}</span>
          )}
          {staff.address && <span>{staff.address}</span>}
        </div>
        {profile.error && <State error={profile.error} />}
        <div
          className="staff-periods"
          role="group"
          aria-label="Staff performance period"
        >
          {periods.map((label) => (
            <button
              key={label}
              aria-pressed={mode === label}
              onClick={() => {
                if (label === "Custom" && mode !== "Custom")
                  setCustom([from, to]);
                choose(label);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {mode === "Custom" ? (
          <div className="staff-dates">
            {["From", "To"].map((label, i) => (
              <label key={label}>
                {label}
                <input
                  type="date"
                  value={custom[i]}
                  onChange={(e) =>
                    setCustom(
                      custom.map((date, j) =>
                        i === j ? e.target.value : date,
                      ),
                    )
                  }
                />
              </label>
            ))}
          </div>
        ) : (
          <p>
            {showDate(from)}
            {from !== to && " – " + showDate(to)}
          </p>
        )}
        {invalid || error ? (
          <State error={invalid || error} />
        ) : !data ? (
          <State />
        ) : !summary ? (
          <State error="Staff record unavailable." />
        ) : (
          <>
            <div className="staff-numbers" aria-live="polite">
              {[
                [Scissors, "Services", summary.services],
                [Users, "Unique customers", summary.customers],
                [IndianRupee, "Revenue", money(summary.revenue)],
              ].map(([Icon, label, value]) => (
                <div key={label}>
                  <Icon size={18} />
                  {label}
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            <p>
              Completed services after discounts, excluding GST and product
              sales.
            </p>
            {summary.services === 0 ? (
              <p className="empty">No completed services in this period.</p>
            ) : (
              <History
                key={query}
                path={path}
                query={query}
                first={data}
                zone={zone}
              />
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

function History({ path, query, first, zone }) {
  const [tab, change] = useState("services");
  const [page, setPage] = useState(0);
  const { data, error } = useData(
    page ? path + "/" + tab + query + "&page=" + page + "&size=20" : null,
  );
  const rows = page ? data : first[tab];
  return (
    <>
      <div className="staff-periods" role="group" aria-label="History">
        {["services", "customers"].map((key) => (
          <button
            key={key}
            aria-pressed={tab === key}
            onClick={() => {
              change(key);
              setPage(0);
            }}
          >
            {key === "services" ? "Service history" : "Customers served"}
          </button>
        ))}
      </div>
      {rows ? (
        <Table
          rows={rows}
          zone={zone}
          cols={
            tab === "services"
              ? "created_at number customer name quantity net"
              : "name"
          }
        />
      ) : (
        <State error={error} />
      )}
      {(page > 0 || rows?.length === 20) && (
        <footer>
          <button disabled={!page} onClick={() => setPage(page - 1)}>
            Previous
          </button>{" "}
          Page {page + 1}{" "}
          <button
            disabled={rows?.length !== 20}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </footer>
      )}
    </>
  );
}
