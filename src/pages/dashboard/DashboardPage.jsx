import { CalendarDays } from "lucide-react";
import { useDashboardData } from "../../features/dashboard/useDashboardData";
import { useNotifications } from "../../providers/useNotifications";
import { useSchedulingModal } from "../../providers/useSchedulingModal";

import {
  DashboardActivityFeed,
  DashboardCriticalStock,
  DashboardKpis,
  DashboardNextSession,
  DashboardRevenue,
} from "../../ui/organisms/DashboardSections";
import "./dashboard.css";

export default function DashboardPage() {
  const { savedCount } = useSchedulingModal();
  const { notifications } = useNotifications();
  const dashboard = useDashboardData(savedCount, notifications);
  const { updatedAt } = dashboard;

  return (
    <main className="dashboard-page">
      <div className="dashboard-content">
        <header className="dashboard-header">
          <div>
            <h1>DASHBOARD GERAL</h1>
            <span className="block h-1 w-12 rounded-3xl bg-[#48DCFC]" />
          </div>
          <div className="dashboard-updated">
            <CalendarDays size={17} aria-hidden="true" />
            <div>
              <span>
                {dashboard.hasErrors
                  ? "Atualização parcial"
                  : "Última atualização"}
              </span>
              {updatedAt ? (
                <time dateTime={updatedAt.toISOString()}>
                  {updatedAt.toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                  {" · "}
                  {updatedAt.toLocaleDateString("pt-BR", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                  })}
                </time>
              ) : (
                <span>
                  {dashboard.loading
                    ? "Consultando dados..."
                    : "Sem atualização disponível"}
                </span>
              )}
            </div>
            <button
              type="button"
              className="dashboard-text-link"
              onClick={dashboard.refresh}
              disabled={dashboard.loading}
            >
              {dashboard.loading ? "Atualizando..." : "Atualizar"}
            </button>
          </div>
        </header>

        <DashboardKpis dashboard={dashboard} />

        <div className="dashboard-columns">
          <div className="dashboard-column">
            <DashboardNextSession dashboard={dashboard} />
            <DashboardRevenue dashboard={dashboard} />
          </div>
          <div className="dashboard-column">
            <DashboardCriticalStock dashboard={dashboard} />
            <DashboardActivityFeed />
          </div>
        </div>
      </div>
    </main>
  );
}
