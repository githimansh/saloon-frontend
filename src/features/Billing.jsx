import { ReceiptText, Scissors, Trash2, Plus } from "lucide-react";
import { useState } from "react";
import { api, useCatalog, useData } from "../api/client";
import { Select, State } from "../components/Common";
import { money, totals } from "../utils";
export default function Billing({ shop, rev, show, done }) {
  const [cart, set] = useState([]),
    [customer, select] = useState({ name: "", mobile: "", address: "" }),
    [discount, off] = useState(0),
    [paid, pay] = useState(0),
    [method, via] = useState("UPI"),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [key, rekey] = useState(() => crypto.randomUUID());

  const [serviceId, choose] = useState(""),
    [staffId, assign] = useState(""),
    [lineOff, reduce] = useState("");
  const services = useCatalog("/salon/services", rev),
    staff = useCatalog("/salon/staff?active=true", rev);
  const lookup = useData(
    customer.mobile.length === 10
      ? "/salon/customers?search=" + customer.mobile
      : null,
    rev,
  );
  const matches =
    lookup.data?.filter((c) => c.mobile === customer.mobile) || [];
  const existing = matches.length === 1 ? matches[0] : null;
  const service = services.data?.find((s) => s.id === Number(serviceId));
  function add() {
    if (!service || !staffId || lineOff < 0 || Number(lineOff) > service.price)
      return fail("Choose a service, staff and valid discount");
    set([
      ...cart,
      {
        key: crypto.randomUUID(),
        item_id: service.id,
        kind: "SERVICE",
        name: service.name,
        price: service.price,
        staff_id: Number(staffId),
        discount: Number(lineOff),
        quantity: 1,
      },
    ]);
    choose("");
    reduce("");
    fail("");
  }
  function staffSelect(value, change) {
    return (
      <Select
        aria-label="Assigned Staff"
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        <option value="" disabled>
          Choose staff
        </option>
        {staff.data
          ?.filter((s) => s.status === "ACTIVE")
          .map((s) => (
            <option key={s.id} value={s.id}>
              {s.full_name}
            </option>
          ))}
      </Select>
    );
  }
  function update(l, k, v) {
    set(cart.map((x) => (x === l ? { ...x, [k]: v } : x)));
  }
  let amounts = totals(cart, discount, shop.gst);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    wait(true);
    fail("");
    try {
      let { data } = await api.post("/salon/invoices", {
        request_id: key,
        ...(existing ? { customer_id: existing.id } : { customer }),
        discount,
        paid,
        method,
        items: cart.map((l) => ({
          item_id: l.item_id,
          kind: l.kind,
          quantity: l.quantity,
          discount: l.discount,
          staff_id: l.staff_id,
        })),
      });
      show(data.id);
      done();
      set([]);
      select({ name: "", mobile: "", address: "" });
      assign("");
      choose("");
      reduce("");
      off(0);
      pay(0);
      rekey(crypto.randomUUID());
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }

  return (
    <form className="bill" onSubmit={submit}>
      <section>
        <h2>
          <ReceiptText />
          New Invoice
        </h2>
        <div className="client">
          {[
            ["name", "Customer Name", "Enter customer name"],
            ["mobile", "Mobile Number", "Enter 10 digit mobile"],
            ["address", "Address (Optional)", "Enter address"],
          ].map(([k, title, hint]) => (
            <label key={k}>
              {title}
              {k !== "address" && <em>*</em>}
              <input
                placeholder={hint}
                required={k !== "address"}
                maxLength={k === "mobile" ? 10 : k === "name" ? 100 : 300}
                pattern={k === "mobile" ? "[0-9]{10}" : undefined}
                readOnly={!!existing && k !== "mobile"}
                value={existing ? (existing[k] ?? "") : customer[k]}
                onChange={(e) => select({ ...customer, [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        {existing && <p>Saved customer · {existing.name}</p>}
        {matches.length > 1 && (
          <State error="Multiple customers share this number. Update the mobile in Customers before billing." />
        )}
        <h2>
          <Scissors />
          Services
        </h2>
        <div className="add">
          <label>
            Select Service<em>*</em>
            <Select value={serviceId} onChange={(e) => choose(e.target.value)}>
              <option value="">Choose service</option>
              {services.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.components ? " · Combo" : ""}
                </option>
              ))}
            </Select>
          </label>
          <label>
            Assigned Staff<em>*</em>
            {staffSelect(staffId, assign)}
          </label>
          <label>
            Price (₹)
            <input readOnly value={Number(service?.price || 0).toFixed(2)} />
          </label>
          <label>
            Line Discount (₹)
            <input
              type="number"
              step=".01"
              min="0"
              placeholder="0.00"
              value={lineOff}
              onChange={(e) => reduce(e.target.value)}
            />
          </label>
          <button type="button" onClick={add}>
            <Plus size={14} />
            Add Service
          </button>
        </div>
        {service?.included && <p>{service.included}</p>}
        <div className="scroll" tabIndex={0}>
          <table>
            <thead>
              <tr>
                {[
                  "#",
                  "Service Name",
                  "Assigned Staff",
                  "Qty",
                  "Price",
                  "Discount",
                  "Amount",
                  "Actions",
                ].map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cart.map((l, i) => (
                <tr key={l.key}>
                  <td>{i + 1}</td>
                  <td>{l.name}</td>
                  <td>
                    {staffSelect(l.staff_id, (v) =>
                      update(l, "staff_id", Number(v)),
                    )}
                  </td>
                  <td>
                    <input
                      aria-label="Quantity"
                      required
                      type="number"
                      min="1"
                      max="1000"
                      value={l.quantity}
                      onChange={(e) => update(l, "quantity", e.target.value)}
                    />
                  </td>
                  <td>{money(l.price)}</td>
                  <td>{money(l.discount)}</td>
                  <td>
                    <b>{money(l.price * l.quantity - l.discount)}</b>
                  </td>
                  <td>
                    <button
                      className="remove"
                      type="button"
                      aria-label="Remove service"
                      onClick={() => set(cart.filter((x) => x !== l))}
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {(error || services.error || staff.error || lookup.error) && (
          <State
            error={error || services.error || staff.error || lookup.error}
          />
        )}
      </section>
      <section className="summary">
        <h2>
          <ReceiptText />
          Invoice Summary
        </h2>
        <div>
          Service Total<b>{money(amounts.net + Number(discount))}</b>
        </div>
        <div>
          Bill Discount
          <input
            aria-label="Bill Discount"
            type="number"
            min="0"
            step=".01"
            value={discount}
            onChange={(e) => off(e.target.value)}
          />
        </div>
        <div>
          GST ({shop.gst}%)<b>{money(amounts.gst)}</b>
        </div>
        <div className="payable">
          Net Payable<b>{money(amounts.total)}</b>
        </div>
        <label>
          Payment Method<em>*</em>
          <Select value={method} onChange={(e) => via(e.target.value)}>
            {["UPI", "CASH", "CARD"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </label>
        <label>
          Amount Received<em>*</em>
          <input
            required
            type="number"
            min="0"
            max={amounts.total}
            step=".01"
            value={paid}
            onChange={(e) => pay(e.target.value)}
          />
        </label>
        <footer>
          <button
            type="button"
            className="quiet"
            onClick={() => pay(amounts.total)}
          >
            Pay in Full
          </button>
          <button
            disabled={
              busy ||
              !cart.length ||
              amounts.total < 0 ||
              !lookup.data ||
              matches.length > 1 ||
              !!serviceId
            }
          >
            <ReceiptText size={16} />
            Create Invoice · {money(amounts.total)}
          </button>
        </footer>
      </section>
    </form>
  );
}
