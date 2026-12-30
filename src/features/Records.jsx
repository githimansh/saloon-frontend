import { useState } from "react";
import { useCatalog, useData, api } from "../api/client";
import { local, label } from "../utils";
import { Select, Modal, Pick, State, Table, Cards } from "../components/Common";
import StaffDetails from "./StaffDetails";
import Receipt from "./Receipt";
import StoreProfile from "./StoreProfile";
import Billing from "./Billing";
import { Plus, Search, History, Eye, Printer } from "lucide-react";
const forms = {
  salons: "name mobile password active",
  customers: "name mobile address",
  staff: "full_name mobile_number address specialization joining_date",
  services: "name price",
  supplies: "name threshold",
  appointments: "customer_id service_id staff_id starts status",
  expenses: "name amount",
  inventory: "product_id quantity reason",
  payments: "invoice_id amount method",
};
const columns = {
  salons: "name mobile active bills",
  staff: "full_name mobile_number specialization joining_date status",
  customers: "name mobile address",
  services: "name price included",
  supplies: "name stock threshold",
  appointments: "starts customer service staff status",
  expenses: "created_at name amount",
  inventory: "created_at name quantity reason",
  payments: "created_at number method amount",
  invoices: "number created_at customer mobile services total paid due status",
};
const titles = {
  full_name: "Full name",
  starts: "Start · salon time",
  threshold: "Low stock at",
  quantity: "Stock change (+ or −)",
  prefix: "Invoice prefix",
  zone: "IANA time zone",
  gst: "GST %",
  mobile: "Mobile number",
  password: "Password · 10+ characters",
};
function Editor({ type, row, url, done, shop }) {
  const [combo, toggle] = useState(!!row.components);
  const [ids, pick] = useState(row.components?.split(",").map(Number) || []);
  const choices = useCatalog(
    type === "services" && combo ? "/salon/services" : null,
  );
  const keys = forms[type].split(" ");
  const [form, set] = useState(() =>
    Object.fromEntries(
      keys.map((k) => [
        k,
        k === "starts" && row.starts
          ? local(row.starts, shop.zone)
          : (row[k] ??
            {
              active: true,
              method: "CASH",
              threshold: 5,
              status: "BOOKED",
              joining_date: local(Date.now(), shop.zone).slice(0, 10),
            }[k] ??
            ""),
      ]),
    ),
  );
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  function change(k, v) {
    set((old) => ({ ...old, [k]: v }));
  }
  async function save(e) {
    e.preventDefault();
    if (combo && ids.length < 2) return fail("Select at least two services");
    const payload =
      type === "services" ? { ...form, component_ids: combo ? ids : [] } : form;
    wait(true);
    fail("");
    try {
      if (row.id) await api.put(url + (row.id ? "/" + row.id : ""), payload);
      else await api.post(url, payload);
      done();
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  function field(k) {
    if (k === "invoice_id") return <p key={k}>Invoice #{row[k]}</p>;
    if (k.endsWith("_id"))
      return (
        <Pick
          key={k}
          type={
            k === "product_id"
              ? "inventory/supplies"
              : k === "staff_id"
                ? "staff"
                : k.slice(0, -3) + "s"
          }
          initial={row[k]}
          title={
            row[k]
              ? label(k.slice(0, -3)) + " · " + (row[k.slice(0, -3)] || row[k])
              : undefined
          }
          choose={(x) => change(k, x?.id)}
        />
      );
    let numeric = ["gst", "threshold", "quantity", "price", "amount"].includes(
      k,
    );
    let options = {
      status: ["BOOKED", "COMPLETED", "CANCELLED"],
      method: ["CASH", "UPI", "CARD"],
    }[k];
    return (
      <label key={k}>
        {titles[k] || label(k)}
        {k === "password" && row.id ? " (blank keeps existing)" : ""}
        {k === "active" ? (
          <input
            type="checkbox"
            checked={form[k]}
            onChange={(e) => change(k, e.target.checked)}
          />
        ) : options ? (
          <Select value={form[k]} onChange={(e) => change(k, e.target.value)}>
            {options.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        ) : (
          <input
            required={
              !["address", "specialization"].includes(k) &&
              !(k === "password" && row.id)
            }
            pattern={k.startsWith("mobile") ? "[0-9]{10}" : undefined}
            minLength={k === "password" ? 10 : undefined}
            type={
              numeric
                ? "number"
                : {
                    starts: "datetime-local",
                    joining_date: "date",
                    password: "password",
                  }[k] || "text"
            }
            min={k === "quantity" ? undefined : k === "amount" ? 0.01 : 0}
            step={["threshold", "quantity"].includes(k) ? 1 : 0.01}
            value={form[k]}
            onChange={(e) => change(k, e.target.value)}
          />
        )}
      </label>
    );
  }
  return (
    <form onSubmit={save}>
      {type === "services" && (
        <>
          <label className="check">
            <input
              type="checkbox"
              checked={combo}
              onChange={(e) => toggle(e.target.checked)}
            />{" "}
            Combo service
          </label>
          {combo && (
            <fieldset>
              <legend>Included services · choose at least two</legend>
              {choices.data
                ?.filter((s) => !s.components && s.id !== row.id)
                .map((s) => (
                  <label key={s.id} className="check">
                    <input
                      type="checkbox"
                      checked={ids.includes(s.id)}
                      onChange={(e) =>
                        pick(
                          e.target.checked
                            ? [...ids, s.id]
                            : ids.filter((id) => id !== s.id),
                        )
                      }
                    />
                    {s.name} · ₹{s.price}
                  </label>
                ))}
              {choices.error && <State error={choices.error} />}
            </fieldset>
          )}
        </>
      )}
      <div className="fields">{keys.map(field)}</div>
      {error && <State error={error} />}
      <button disabled={busy}>Save changes</button>
    </form>
  );
}
export default function Records({ type, shop, refresh }) {
  const [query, search] = useState(""),
    [page, go] = useState(0),
    [edit, open] = useState(null),
    [rev, bump] = useState(0),
    [profile, view] = useState(null),
    [receipt, show] = useState(null),
    [msg, tell] = useState("");
  const admin = type === "salons",
    url =
      (admin ? "/admin/" : "/salon/") +
      (type === "supplies" ? "inventory/supplies" : type);
  const { data, error } = useData(
    type === "settings"
      ? null
      : url +
          (admin
            ? ""
            : "?size=20&page=" + page + "&search=" + encodeURIComponent(query)),
    rev,
  );
  const dues = useCatalog(
    type === "payments"
      ? "/salon/invoices?active=true&search=" + encodeURIComponent(query)
      : null,
    rev,
  );
  function done() {
    open(null);
    bump((v) => v + 1);
    tell("Changes saved");
  }
  async function action(r, verb) {
    if (
      !confirm(
        verb +
          " " +
          (r.name || r.full_name || r.number) +
          "?" +
          (type === "invoices"
            ? " This reverses stock and records a refund. Return funds separately."
            : ""),
      )
    )
      return;
    try {
      if (type === "staff")
        await api.patch(url + "/" + r.id + "/status", {
          status: r.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
        });
      else if (type === "invoices")
        await api.patch(url + "/" + r.id + "/cancel");
      else await api.delete(url + "/" + r.id);
      done();
    } catch (e) {
      tell(e.message);
    }
  }
  function actions(r) {
    let verb = r.status === "ACTIVE" ? "Deactivate" : "Activate";
    return (
      <>
        {forms[type] && !["inventory", "payments"].includes(type) && (
          <button onClick={() => open(r)}>Edit</button>
        )}
        {type === "staff" && (
          <>
            <button onClick={() => view(r)}>Profile</button>
            <button onClick={() => action(r, verb)}>{verb}</button>
          </>
        )}
        {["supplies", "services", "customers"].includes(type) && (
          <button disabled={r.stock > 0} onClick={() => action(r, "Archive")}>
            Archive
          </button>
        )}
        {type === "invoices" && (
          <>
            <button onClick={() => show(r.id)}>
              <Eye size={14} />
              View
            </button>
            <button onClick={() => show(r.id)}>
              <Printer size={14} />
              Print
            </button>
            {r.status === "COMPLETED" && (
              <button onClick={() => action(r, "Cancel")}>Cancel</button>
            )}
          </>
        )}
      </>
    );
  }
  if (type === "settings")
    return <StoreProfile shop={shop} refresh={refresh} />;
  return (
    <>
      {type === "inventory" && (
        <Records type="supplies" shop={shop} key={rev} />
      )}
      {admin && data && (
        <Cards
          values={{
            salons: data.length,
            active: data.filter((x) => x.active).length,
            invoices: data.reduce((s, x) => s + x.bills, 0),
          }}
          counts={["salons", "active", "invoices"]}
        />
      )}
      {type === "invoices" && <Billing {...{ shop, done, show, rev }} />}
      {type === "payments" && (
        <section>
          <h2>Outstanding invoices</h2>
          {dues.data ? (
            <Table
              rows={dues.data}
              cols="number customer due"
              actions={(r) => (
                <button
                  onClick={() => open({ invoice_id: r.id, amount: r.due })}
                >
                  Collect
                </button>
              )}
            />
          ) : (
            <State error={dues.error} />
          )}
        </section>
      )}
      <section className={type === "invoices" ? "history" : ""}>
        <header>
          <h2>
            {type === "invoices" ? (
              <>
                <History />
                Invoice History
              </>
            ) : type === "inventory" ? (
              "Stock movements"
            ) : type === "payments" ? (
              "Collections"
            ) : admin ? (
              "Salon owners"
            ) : type === "supplies" ? (
              "Inventory supplies"
            ) : (
              "Directory"
            )}
          </h2>
          {!admin && (
            <div className="search">
              <Search size={16} />
              <input
                aria-label="Search"
                placeholder={
                  type === "invoices"
                    ? "Search by invoice no., customer or mobile"
                    : "Search records"
                }
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  go(0);
                }}
              />
            </div>
          )}
          {!["payments", "invoices"].includes(type) && (
            <button onClick={() => open({})}>
              <Plus size={16} />
              {type === "inventory"
                ? "Adjust stock"
                : type === "services"
                  ? "Add service"
                  : "Add new"}
            </button>
          )}
        </header>
        {msg && <p role="status">{msg}</p>}
        {data ? (
          <Table
            rows={data}
            zone={shop.zone}
            cols={columns[type]}
            onStaff={type === "staff" ? view : undefined}
            actions={["payments", "inventory"].includes(type) ? null : actions}
          />
        ) : (
          <State error={error} />
        )}
        {!admin && (page > 0 || data?.length === 20) && (
          <footer>
            <button disabled={!page} onClick={() => go(page - 1)}>
              Previous
            </button>{" "}
            {page + 1}{" "}
            <button disabled={data?.length !== 20} onClick={() => go(page + 1)}>
              Next
            </button>
          </footer>
        )}
      </section>
      {edit && (
        <Modal
          title={(edit.id ? "Edit " : "New ") + label(type)}
          close={() => open(null)}
        >
          <Editor {...{ type, url, shop, done }} row={edit} />
        </Modal>
      )}
      {profile && (
        <StaffDetails
          person={profile}
          zone={shop.zone}
          close={() => view(null)}
        />
      )}
      {receipt && (
        <Receipt
          shop={shop}
          id={receipt}

          close={() => show(null)}
        />
      )}
    </>
  );
}
