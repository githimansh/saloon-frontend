import { useEffect, useRef, useState } from "react";
import { State } from "../components/Common";

// Render one page at a time to keep memory bounded on phones. The PDF remains the source of every page.
export default function DashboardReport({ url }) {
  const canvas = useRef(null);
  const text = useRef(null);
  const [pdf, setPdf] = useState(null),
    [page, setPage] = useState(1),
    [zoom, setZoom] = useState(1),
    [error, fail] = useState("");
  useEffect(() => {
    let disposed = false,
      task;
    async function open() {
      const [viewer, worker] = await Promise.all([
        import("pdfjs-dist"),
        import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
      ]);
      if (disposed) return;
      viewer.GlobalWorkerOptions.workerSrc = worker.default;
      task = viewer.getDocument({ url, isEvalSupported: false });
      const doc = await task.promise;
      if (!disposed) setPdf(doc);
    }
    open().catch(() => {
      if (!disposed)
        fail(
          "Preview unavailable. Open the PDF in your browser or download it.",
        );
    });
    return () => {
      disposed = true;
      task?.destroy();
    };
  }, [url]);
  useEffect(() => {
    if (!pdf || !canvas.current) return;
    let disposed = false,
      task,
      layer,
      observer;
    async function draw() {
      const [item, { TextLayer }] = await Promise.all([
        pdf.getPage(page),
        import("pdfjs-dist"),
      ]);
      if (disposed) return;
      const node = canvas.current;
      const viewport = item.getViewport({ scale: Math.min(3, 2 * zoom) });
      node.width = viewport.width;
      node.height = viewport.height;
      const container = text.current;
      container.replaceChildren();
      const pageWidth = item.getViewport({ scale: 1 }).width;
      observer = new window.ResizeObserver(([entry]) => {
        container.style.setProperty(
          "--total-scale-factor",
          entry.contentRect.width / pageWidth,
        );
      });
      observer.observe(node);
      layer = new TextLayer({
        textContentSource: item.streamTextContent(),
        container,
        viewport,
      });
      task = item.render({ canvasContext: node.getContext("2d"), viewport });
      await Promise.all([task.promise, layer.render()]);
      node.closest(".pdf-page").scrollTo(0, 0);
    }
    draw().catch(() => {
      if (!disposed) fail("Could not display this page. Open PDF to view it.");
    });
    return () => {
      disposed = true;
      task?.cancel();
      layer?.cancel();
      observer?.disconnect();
    };
  }, [pdf, page, zoom]);
  if (error || !pdf) return <State error={error} />;
  return (
    <>
      <div className="page-controls">
        <button
          className="quiet"
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
        >
          Previous
        </button>
        <span>
          Page {page} of {pdf.numPages}
        </span>
        <button
          className="quiet"
          disabled={page === pdf.numPages}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
        <button className="quiet" onClick={() => setZoom(zoom === 1 ? 2.5 : 1)}>
          {zoom === 1 ? "Zoom in" : "Fit page"}
        </button>
      </div>
      <div className="pdf-page">
        <div className="pdf-sheet" style={{ width: zoom * 100 + "%" }}>
          <canvas aria-label={"Report page " + page} ref={canvas} />
          <div ref={text} className="pdf-text" />
        </div>
      </div>
    </>
  );
}
