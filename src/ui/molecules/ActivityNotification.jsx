import { Link } from "react-router-dom";

export default function ActivityNotification({
  icon: Icon,
  title,
  description,
  time,
  to = "/notificacoes",
}) {
  return (
    <article className="dashboard-activity">
      <span className="dashboard-icon-tile" aria-hidden="true">
        {Icon && <Icon size={15} />}
      </span>
      <div className="dashboard-activity-copy">
        <p>
          {title} {description && <span>{description}</span>}
        </p>
        <time>{time}</time>
      </div>
      <Link
        to={to}
        className="dashboard-small-button"
        aria-label={`Ver: ${title}`}
      >
        Ver
      </Link>
    </article>
  );
}
