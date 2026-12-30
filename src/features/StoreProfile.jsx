import { useState } from "react";
import { Store, Upload, Globe, Save } from "lucide-react";
import { api } from "../api/client";

async function imageData(file, limit) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > limit * 1048576
  )
    throw Error("Choose a PNG, JPG or WebP up to " + limit + " MB");
  const img = await window.createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    for (let width = 1024; width >= 128; width /= 2) {
      const scale = Math.min(1, width / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      const result = canvas.toDataURL("image/png");
      if (result.length <= 400000) return result;
    }
    throw Error("Choose a simpler image");
  } finally {
    img.close();
  }
}
export default function StoreProfile({ shop, refresh }) {
  const [form, set] = useState(shop),
    [message, tell] = useState(""),
    [busy, wait] = useState(false);
  function change(k, v) {
    tell("");
    set((old) => ({ ...old, [k]: v }));
  }
  function field(k, title, props = {}) {
    return (
      <label>
        {title}
        {props.required && <em>*</em>}
        <input
          {...props}
          value={form[k] ?? ""}
          onChange={(e) =>
            change(
              k,
              k === "gstin" ? e.target.value.toUpperCase() : e.target.value,
            )
          }
        />
      </label>
    );
  }
  async function save(e) {
    e.preventDefault();
    wait(true);
    tell("");
    try {
      const { data } = await api.put("/salon/settings", form);
      set(data);
      tell("Changes saved");
      refresh(data);
    } catch (err) {
      tell(err.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="profile">
      <header>
        <Store />
        <div>
          <h2>Store Profile</h2>
          <small>Manage salon details, branding and invoice information</small>
        </div>
      </header>
      <form onSubmit={save}>
        <fieldset disabled={busy}>
          {field("name", "Salon Name", { required: true, maxLength: 100 })}
          {field("mobile", "Mobile Number", {
            required: true,
            pattern: "[0-9]{10}",
            maxLength: 10,
            placeholder: "10-digit billing contact",
          })}
          <label className="wide">
            Address
            <textarea
              rows={2}
              maxLength={300}
              value={form.address || ""}
              onChange={(e) => change("address", e.target.value)}
            />
          </label>
          {field("prefix", "Invoice Prefix", {
            required: true,
            pattern: "[A-Za-z0-9]{1,12}",
          })}
          {field("gstin", "GST Number", {
            pattern: "[A-Z0-9]{15}",
            maxLength: 15,
            placeholder: "15-character GSTIN",
          })}
          {field("gst", "GST %", {
            type: "number",
            min: 0,
            max: 100,
            step: 0.01,
            required: true,
          })}
          {field("zone", "Time Zone", { required: true })}
          {[
            ["logo", "Salon Logo", 2],
            ["signature", "Authorized Signature", 1],
          ].map(([k, label, limit]) => (
            <div key={k}>
              {label}
              <div className="upload">
                {form[k] ? (
                  <img src={form[k]} alt={label} />
                ) : (
                  <span>No image</span>
                )}
                <div>
                  <label>
                    <Upload size={15} />
                    {form[k] ? "Change" : "Upload"} {label}
                    <input
                      className="sr-only"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={async (e) => {
                        const file = e.target.files[0];
                        if (!file) return;
                        e.target.value = "";
                        wait(true);
                        try {
                          change(k, await imageData(file, limit));
                        } catch (err) {
                          tell(err.message);
                        } finally {
                          wait(false);
                        }
                      }}
                    />
                  </label>
                  <small>PNG, JPG, WebP · {limit} MB</small>
                  {form[k] && (
                    <button
                      type="button"
                      className="quiet"
                      onClick={() => change(k, "")}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
          <h2 className="wide">
            <Globe size={20} />
            Invoice footer
          </h2>
          {["website", "instagram", "facebook", "social"].map((k, i) => (
            <div key={k}>
              {field(
                k,
                [
                  "Website URL",
                  "Instagram URL",
                  "Facebook URL",
                  "Other Social Media URL",
                ][i],
                { type: "url", placeholder: "https://", maxLength: 500 },
              )}
            </div>
          ))}
          <label className="wide">
            Terms & Conditions
            <textarea
              rows={3}
              maxLength={3000}
              placeholder="Enter your salon’s terms and conditions…"
              value={form.terms || ""}
              onChange={(e) => change("terms", e.target.value)}
            />
            <small>
              Terms and links appear at the bottom of A4 and thermal invoices.
            </small>
          </label>
        </fieldset>
        <footer>
          <p role="status">{message}</p>
          <button
            type="button"
            disabled={busy}
            className="quiet"
            onClick={() => {
              set(shop);
              tell("");
            }}
          >
            Cancel
          </button>
          <button disabled={busy}>
            <Save size={16} />
            Save Changes
          </button>
        </footer>
      </form>
    </section>
  );
}
