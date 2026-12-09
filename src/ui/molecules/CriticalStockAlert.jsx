import { AlertTriangle } from "lucide-react";
import { Link } from "react-router-dom";

export default function CriticalStockAlert({
  title,
  description,
  status = "Acabando",
  severity = "critical",
  to = "/produtos",
}) {
  return (
    <article
      className={`dashboard-stock-alert ${severity === "warning" ? "is-warning" : ""}`}
    >
      <span className="dashboard-stock-icon" aria-hidden="true">
        <AlertTriangle size={16} />
      </span>
      <div className="dashboard-stock-copy">
        <h3>
          {title} <span>• {status}</span>
        </h3>
        <p>{description}</p>
      </div>
      <div className="dashboard-stock-actions">
        <span className="dashboard-severity">
          {severity === "warning" ? "ATENÇÃO" : "CRÍTICO"}
        </span>
        <Link
          to={to}
          className="dashboard-small-button"
          aria-label={`Repor ${title}`}
        >
          Repor
        </Link>
      </div>
    </article>
  );
}
