import { useState, useEffect, useRef } from "react";
import { useData } from "../api/client";
import { money, label } from "../utils";
import { X } from "lucide-react";
const supportsPicker = window.CSS.supports("appearance", "base-select");
export function Select({ children, ...props }) {
  return (
    <select {...props}>
      {supportsPicker && (
        <button type="button">
          <selectedcontent />
        </button>
      )}
      {children}
    </select>
  );
}
export function Modal({ title, close, children }) {
  let dialog = useRef();
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  return (
    <dialog ref={dialog} onCancel={close}>
      <header>
        <h2>{title}</h2>
        <button className="quiet" aria-label="Close" onClick={close}>
          <X size={18} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function State({ error }) {
  return (
    <p role="status" className={error ? "error" : ""}>
      {error || "Loading…"}
    </p>
  );
}
export function Table({ rows, cols, actions, zone, foot, onStaff }) {
  const scroller = useRef(null);
  const [wide, setWide] = useState(false);
  const populated = !!rows?.length;
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const observer = new window.ResizeObserver(() =>
      setWide(el.scrollWidth > el.clientWidth + 1),
    );
    observer.observe(el);
    observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [populated]);
  if (!rows?.length) return <p className="empty">No records to show</p>;
  let keys = cols?.split(" ") || Object.keys(rows[0]);
  function show(k, v, row) {
    if (v == null) return "—";
    if (
      "price discount paid total amount gst net due share revenue sales expenses collected billed"
        .split(" ")
        .includes(k)
    )
      return money(v);
    if (k === "starts" || k === "created_at" || k === "updated_at")
      return new Date(v).toLocaleString("en-IN", {
        timeZone: zone,
        dateStyle: "medium",
        timeStyle: "short",
      });
    if (k === "joining_date") return v.split("-").reverse().join("/");
    if (k === "status" || k === "active")
      return (
        <span className="badge">
          {typeof v === "boolean" ? (v ? "Active" : "Inactive") : v}
        </span>
      );
    if (k === "stock" && v <= row.threshold)
      return <strong className="error">{v} · Low</strong>;
    return String(v);
  }
  function heading(k) {
    return (
      {
        number: "Invoice No.",
        created_at: "Date & Time",
        index: "#",
        full_name: "Full Name",
      }[k] || label(k)
    );
  }
  return (
    <>
      {wide && (
        <div className="table-pan no-print">
          <button
            type="button"
            className="quiet"
            aria-label="First column"
            onClick={() => (scroller.current.scrollLeft = 0)}
          >
            ← Start
          </button>
          <button
            type="button"
            className="quiet"
            onClick={() =>
              (scroller.current.scrollLeft = scroller.current.scrollWidth)
            }
          >
            {actions ? "Actions" : "End"} →
          </button>
        </div>
      )}
      <div
        ref={scroller}
        className="scroll"
        tabIndex={0}
        role="region"
        aria-label="Scrollable table"
      >
        <table>
          <thead>
            <tr>
              {keys.map((k) => (
                <th key={k}>{heading(k)}</th>
              ))}
              {actions && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {[...rows, ...(foot ? [foot] : [])].map((row, i) => (
              <tr
                key={i}
                className={
                  onStaff && row.id > 0 && row !== foot
                    ? "staff-click"
                    : undefined
                }
                onClick={
                  onStaff && row.id > 0 && row !== foot
                    ? (e) => {
                        if (!e.target.closest("button,a,.actions"))
                          onStaff(row);
                      }
                    : undefined
                }
              >
                {keys.map((k) => (
                  <td key={k}>
                    {onStaff &&
                    row.id > 0 &&
                    row !== foot &&
                    k === "full_name" ? (
                      <button
                        className="staff-link"
                        type="button"
                        onClick={() => onStaff(row)}
                      >
                        {row[k]}
                      </button>
                    ) : (
                      show(k, row[k], row)
                    )}
                  </td>
                ))}
                {actions && (
                  <td className="actions">
                    {row !== foot && (
                      <div className="flex gap-2">{actions(row)}</div>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
export function Pick({
  type,
  title,
  choose,
  initial = "",
  optional = false,
  reset = false,
}) {
  const [q, set] = useState(""),
    [value, select] = useState(initial);
  const { data, error } = useData(
    "/salon/" + type + "?active=true&search=" + encodeURIComponent(q),
  );
  return (
    <fieldset>
      <legend>{title || label(type)}</legend>
      <input
        aria-label={"Search " + type}
        placeholder={"Search " + type}
        value={q}
        onChange={(e) => {
          set(e.target.value);
          select("");
          choose(null);
        }}
      />
      <Select
        aria-label={title || type}
        required={!optional}
        value={value}
        onChange={(e) => {
          let id = e.target.value;
          select(reset ? "" : id);
          choose(data.find((r) => r.id === Number(id)) || null);
          if (reset) set("");
        }}
      >
        <option value="">Choose…</option>
        {initial && !data?.some((r) => r.id === Number(initial)) && (
          <option value={initial}>Current #{initial}</option>
        )}
        {data?.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name || r.full_name} ·{" "}
            {r.mobile || r.mobile_number || money(r.price)}{" "}
            {r.stock != null ? " · " + r.stock + " left" : ""}
          </option>
        ))}
      </Select>
      {error && <State error={error} />}
    </fieldset>
  );
}
export function Cards({ values, counts = [] }) {
  return (
    <div className="cards">
      {Object.entries(values).map(([k, v]) => (
        <section key={k}>
          <small>{label(k)}</small>
          <strong>{counts.includes(k) ? v : money(v)}</strong>
        </section>
      ))}
    </div>
  );
}
