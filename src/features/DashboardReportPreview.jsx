import { useState, useRef, useEffect } from "react";
import { Modal, State } from "../components/Common";
import DashboardReport from "./DashboardReport";
import { options, loadReport, saveReport } from "./dashboardReportUtils";
import "./DashboardReport.css";

function DocumentView({ range, sections }) {
  const [url, setUrl] = useState(""),
    [error, fail] = useState(""),
    [ready, setReady] = useState(false);
  const frame = useRef(null);
  useEffect(() => {
    const controller = new window.AbortController();
    let current;
    loadReport(range, sections, controller.signal)
      .then((blob) => {
        if (!controller.signal.aborted) {
          current = URL.createObjectURL(blob);
          setUrl(current);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) fail(err.message);
      });
    return () => {
      controller.abort();
      if (current) URL.revokeObjectURL(current);
    };
  }, [range, sections]);
  if (!url) return <State error={error} />;
  return (
    <>
      <div className="report-actions no-print">
        <button onClick={() => saveReport(url, range)}>Download PDF</button>
        <button
          className="quiet"
          disabled={!ready}
          onClick={() => {
            try {
              frame.current.contentWindow.print();
            } catch {
              window.open(url, "_blank", "noopener");
            }
          }}
        >
          Print
        </button>
        <a target="_blank" rel="noreferrer" href={url}>
          Open PDF
        </a>
      </div>
      <iframe
        className="pdf-print"
        ref={frame}
        title="Print report"
        src={url}
        onLoad={() => setReady(true)}
        tabIndex={-1}
        aria-hidden="true"
      />
      <DashboardReport url={url} />
    </>
  );
}

export default function DashboardReportPreview({ range, close }) {
  const [selected, select] = useState(Object.keys(options)),
    [generated, generate] = useState(null);
  return (
    <Modal title="Business Performance Report" close={close}>
      <div className="business-report">
        <p>{range.join(" – ")} · All staff · INR</p>
        <fieldset className="report-options no-print">
          <legend>Include in report</legend>
          {Object.entries(options).map(([id, text]) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={selected.includes(id)}
                onChange={(e) => {
                  generate(null);
                  select(
                    e.target.checked
                      ? [...selected, id]
                      : selected.filter((x) => x !== id),
                  );
                }}
              />
              {text}
            </label>
          ))}
        </fieldset>
        {generated ? (
          <DocumentView range={range} sections={generated} />
        ) : (
          <button onClick={() => generate(selected)}>Generate preview</button>
        )}
      </div>
    </Modal>
  );
}
