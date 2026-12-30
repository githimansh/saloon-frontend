import { useState, useRef, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { Printer } from "lucide-react";
import { Select, Modal, State } from "../components/Common";
import { useData } from "../api/client";
import { money } from "../utils";
import "./store.css";

function Invoice({ shop, r, thermal }) {
  const date = new Date(r.created_at);
  const subtotal =
    r.items.reduce((s, l) => s + Math.round(l.price * 100) * l.quantity, 0) /
    100;
  const links = ["website", "instagram", "facebook", "social"].filter(
    (k) => shop[k],
  );
  return (
    <div className="paper">
      <div className="mast">
        <div>
          <strong>{shop.name}</strong>
          {shop.mobile && <div>Mobile: +91 {shop.mobile}</div>}
          {shop.address && <div>Address: {shop.address}</div>}
          {shop.gstin && <div>GST No: {shop.gstin}</div>}
        </div>
        {shop.logo && <img src={shop.logo} alt="Salon logo" />}
      </div>
      <div className="meta">
        <b>Invoice: {r.number}</b>
        <b>{r.status}</b>
        <span>
          {date.toLocaleString("en-IN", {
            timeZone: shop.zone,
            dateStyle: "medium",
            timeStyle: "medium",
          })}
        </span>
      </div>
      <div className="buyer">
        {[
          ["Customer", r.customer],
          ["Mobile", r.mobile],
          ["Address", r.address || "—"],
        ].map(
          ([k, v]) =>
            v && (
              <div key={k}>
                <b>{k}</b>
                <br />
                {v}
              </div>
            ),
        )}
      </div>
      <table>
        <thead>
          <tr>
            {(thermal
              ? ["Service / Staff", "Amount"]
              : [
                  "#",
                  "Service Name",
                  "Staff Name",
                  "Qty",
                  "Price (₹)",
                  "Discount (₹)",
                  "Amount (₹)",
                ]
            ).map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {r.items.map((l, i) => (
            <tr key={i}>
              {thermal ? (
                <td>
                  {l.name} · {l.staff_name}
                  <br />
                  {l.quantity} × {money(l.price)}
                  {l.discount > 0 && " − " + money(l.discount)}
                </td>
              ) : (
                <>
                  <td>{i + 1}</td>
                  <td>{l.name}</td>
                  <td>{l.staff_name}</td>
                  <td>{l.quantity}</td>
                  <td>{money(l.price)}</td>
                  <td>{money(l.discount)}</td>
                </>
              )}
              <td>
                {money(
                  (Math.round(l.price * 100) * l.quantity -
                    Math.round(l.discount * 100)) /
                    100,
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <table>
        <thead>
          <tr>
            <th colSpan={2}>Payment Summary</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["Service Total", subtotal],
            ["Line Discounts", subtotal - r.net - r.discount],
            ["Bill Discount", r.discount],
            ["GST", r.gst],
            ["Net Payable", r.total],
            ["Paid Amount", r.paid],
            ["Balance Due", r.due],
          ].map(([key, v], i) => (
            <tr key={key} className={i === 4 || i === 6 ? "bold" : ""}>
              <td>{key}</td>
              <td>{money(Math.max(0, v))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {shop.terms && (
        <div className="terms">
          <b>Terms & Conditions</b>
          {shop.terms}
        </div>
      )}
      {shop.signature && (
        <div className="sign">
          <img src={shop.signature} alt="" />
          Authorized Signature
        </div>
      )}
      <div className="thanks">
        <b>Thank you for visiting {shop.name}</b>
        {links.map((k) => (
          <div key={k}>
            <a href={shop[k]}>{shop[k]}</a>
          </div>
        ))}
      </div>
    </div>
  );
}
function Preview({ cls, children }) {
  const frame = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState(true);
  useLayoutEffect(() => {
    const element = frame.current;
    const observer = new window.ResizeObserver(([entry]) => {
      const width = element.firstElementChild.offsetWidth;
      if (width) setZoom(Math.min(1, entry.contentRect.width / width));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [cls]);
  return (
    <>
      {zoom < 1 && (
        <button className="quiet zoom" onClick={() => setFit(!fit)}>
          {fit ? "Actual size" : "Fit to screen"}
        </button>
      )}
      <div ref={frame} className="preview">
        <div className={cls} style={{ zoom: fit ? zoom : 1 }}>
          {children}
        </div>
      </div>
    </>
  );
}
export default function Receipt({ shop, id, close }) {
  const { data: r, error } = useData("/salon/invoices/" + id);
  const [format, set] = useState("A4"),
    output = useRef(null);
  const thermal = format !== "A4";
  async function print() {
    const el = output.current;
    await Promise.all(
      [...el.querySelectorAll("img")].map((img) =>
        img.decode().catch(() => {}),
      ),
    );
    const style = document.createElement("style");
    style.textContent = thermal
      ? "@page {size:" +
        format +
        "mm " +
        Math.ceil((el.offsetHeight * 25.4) / 96 + 6) +
        "mm;margin:0}"
      : "@page {size:A4 portrait;margin:12mm}";
    document.head.appendChild(style);
    try {
      window.print();
    } finally {
      style.remove();
    }
  }
  const content = r && <Invoice shop={shop} r={r} thermal={thermal} />;
  const cls = "sheet " + (thermal ? "thermal roll" + format : "a4");
  return (
    <Modal title="Invoice preview" close={close}>
      {r ? (
        <>
          <div className="printtools">
            <Select
              aria-label="Paper size"
              value={format}
              onChange={(e) => set(e.target.value)}
            >
              <option>A4</option>
              <option value="80">Thermal · 80 mm</option>
              <option value="58">Thermal · 58 mm</option>
            </Select>
            <button onClick={print}>
              <Printer size={16} />
              Print {thermal ? format + " mm" : "A4"}
            </button>
          </div>
          <Preview key={format} cls={cls}>
            {content}
          </Preview>
          {createPortal(
            <div aria-hidden="true" ref={output} className={cls + " printcopy"}>
              {content}
            </div>,
            document.body,
          )}
        </>
      ) : (
        <State error={error} />
      )}
    </Modal>
  );
}
