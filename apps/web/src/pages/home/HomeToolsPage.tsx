import { Link } from "react-router-dom";

export function HomeToolsPage() {
  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">Tools hub</p>
          <h1>CYVRA Erase™ &amp; XCQC™</h1>
          <p className="portal-lead">
            Binaries ship in a later release. For Phase 1, download placeholders below, run your
            existing certified wipe/audit workflow, then upload the audit PDF on the device page.
          </p>
        </div>
      </header>

      <div className="tools-grid">
        <section className="tools-block">
          <h2>CYVRA Erase™</h2>
          <p>Secure data erasure toolkit — coming soon.</p>
          <button type="button" className="portal__btn portal__btn--ghost" disabled>
            Download (coming soon)
          </button>
        </section>
        <section className="tools-block">
          <h2>XCQC™</h2>
          <p>Extended condition &amp; quality check — coming soon.</p>
          <button type="button" className="portal__btn portal__btn--ghost" disabled>
            Download (coming soon)
          </button>
        </section>
      </div>

      <p className="portal-lead">
        Next: open a device and upload your <strong>audit PDF</strong> plus photos/video reference.
      </p>
      <Link className="portal__btn portal__btn--primary" to="/app/devices">
        Go to my devices
      </Link>
    </div>
  );
}
