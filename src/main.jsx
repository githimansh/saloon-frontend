import { createRoot } from "react-dom/client";
import { useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  useLocation,
  Navigate,
} from "react-router-dom";
import {
  Flower2,
  LayoutDashboard,
  Users,
  Contact,
  Scissors,
  Sun,
  Moon,
  CalendarDays,
  ReceiptText,
  Wallet,
  Package,
  CreditCard,
  ChartColumn,
  Settings,
  Menu,
  LogOut,
} from "lucide-react";
import { api, leave, useData } from "./api/client";
import { State } from "./components/Common";
import Dashboard from "./features/Dashboard";
import Records from "./features/Records";
import "./styles/index.css";
import "./styles/mobile.css";
const pages = [
  ["dashboard", "Dashboard", LayoutDashboard],
  ["customers", "Customers", Users],
  ["staff", "Staff Management", Contact],
  ["services", "Services", Scissors],
  ["appointments", "Appointments", CalendarDays],
  ["invoices", "Billing", ReceiptText],
  ["expenses", "Expenses", Wallet],
  ["inventory", "Inventory", Package],
  ["payments", "Payments", CreditCard],
  ["reports", "Reports", ChartColumn],
  ["settings", "Settings", Settings],
];
const brand = (
  <div className="brand">
    <Flower2 size={38} />
    <div>
      Salon<small>Salon Management</small>
    </div>
  </div>
);
document.documentElement.dataset.theme = window.localStorage.theme || "light";
function Theme() {
  const [mode, setMode] = useState(document.documentElement.dataset.theme);
  return (
    <div className="theme">
      {[
        ["light", Sun],
        ["dark", Moon],
      ].map(([name, Icon]) => (
        <button
          key={name}
          aria-label={name + " theme"}
          aria-pressed={mode === name}
          type="button"
          onClick={() => {
            document.documentElement.dataset.theme = window.localStorage.theme =
              name;
            setMode(name);
          }}
        >
          <Icon size={17} />
        </button>
      ))}
    </div>
  );
}
function Login() {
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  async function submit(e) {
    e.preventDefault();
    wait(true);
    try {
      const { data } = await api.post(
        "/auth/login",
        Object.fromEntries(new FormData(e.target)),
      );
      sessionStorage.token = data.token;
      sessionStorage.role = data.role;
      location.replace("/");
    } catch (e) {
      fail(e.message);
      wait(false);
    }
  }
  return (
    <main className="login">
      <div className="welcome">
        {brand}
        <h1>
          Good days
          <br />
          start here.
        </h1>
        <p>Your salon, in one place.</p>
        <Flower2 className="flower" strokeWidth={0.4} />
      </div>
      <form onSubmit={submit}>
        <Theme />
        <small>Salon management</small>
        <h1>Welcome back</h1>
        <label>
          Mobile number
          <input
            name="mobile"
            autoComplete="username"
            inputMode="numeric"
            pattern="[0-9]{10}"
            required
            placeholder="10-digit number"
          />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        {error && <State error={error} />}
        <button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </main>
  );
}
function App() {
  const admin = sessionStorage.role === "SUPER_ADMIN",
    links = admin ? [["salons", "Platform overview", LayoutDashboard]] : pages;
  const [savedShop, setShop] = useState(null),
    [open, toggle] = useState(false);
  const { data, error } = useData(admin ? null : "/salon/settings");
  const page = useLocation().pathname.slice(1);
  const [target, setTarget] = useState(null);
  let shop = admin ? { name: "Platform admin" } : (savedShop ?? data);
  return (
    <div className={open ? "layout expanded" : "layout"}>
      {open && (
        <button
          className="scrim"
          aria-label="Close menu"
          onClick={() => toggle(false)}
        />
      )}
      <aside className={open ? "open" : ""}>
        {brand}
        <nav>
          {links.map(([path, title, Icon]) => (
            <NavLink key={path} to={"/" + path} onClick={() => toggle(false)}>
              <Icon size={18} />
              {title}
            </NavLink>
          ))}
        </nav>
        <button
          className="quiet"
          onClick={() => api.post("/auth/logout").then(leave, leave)}
        >
          <LogOut size={16} />
          Sign out
        </button>
      </aside>
      <main>
        <div className="top">
          <button
            aria-label="Navigation"
            className="mobile"
            onClick={() => toggle(!open)}
          >
            <Menu />
          </button>
          <div className="heading">
            <h1>{links.find((x) => x[0] === page)?.[1]}</h1>
            {page === "dashboard" ? (
              <small>Overview of your salon business performance</small>
            ) : page === "invoices" ? (
              <small>Create new invoice and manage invoice history</small>
            ) : null}
          </div>
          <div ref={setTarget} className="tools" />
          <Theme />
          <details>
            <summary>
              {shop?.logo ? (
                <img width="32" src={shop.logo} alt="" />
              ) : (
                <b>
                  {shop?.name
                    .split(" ")
                    .map((s) => s[0])
                    .join("")
                    .slice(0, 2)}
                </b>
              )}
              <strong>{shop?.name}</strong>⌄
            </summary>
            <button onClick={() => api.post("/auth/logout").then(leave, leave)}>
              Sign out
            </button>
          </details>
        </div>
        {!shop ? (
          <State error={error} />
        ) : (
          <Routes>
            {links.map(([type]) => (
              <Route
                key={type}
                path={"/" + type}
                element={
                  <article key={type}>
                    {["dashboard", "reports"].includes(type) ? (
                      <Dashboard
                        target={target}
                        shop={shop}
                        reports={type === "reports"}
                      />
                    ) : (
                      <Records shop={shop} type={type} refresh={setShop} />
                    )}
                  </article>
                }
              />
            ))}
            <Route
              path="*"
              element={<Navigate replace to={"/" + links[0][0]} />}
            />
          </Routes>
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>{sessionStorage.token ? <App /> : <Login />}</BrowserRouter>,
);
