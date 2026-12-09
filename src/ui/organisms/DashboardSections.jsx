import { CalendarDays, Check, CircleDollarSign, Clock3 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { useDashboardSession } from "../../features/dashboard/useDashboardSession";
import { normalizeNotification } from "../../features/notifications/notifications";
import { useNotifications } from "../../providers/useNotifications";
import { useSchedulingModal } from "../../providers/useSchedulingModal";
import { formatCurrency } from "../../utils/formatters";
import Spinner from "../atoms/Spinner";
import ActivityNotification from "../molecules/ActivityNotification";
import CriticalStockAlert from "../molecules/CriticalStockAlert";
import DashboardSessionCard from "../molecules/DashboardSessionCard";
import MetricCard from "../molecules/MetricCard";
import Modal from "../molecules/Modal";
import RevenueChart from "./RevenueChart";

const number = (value) =>
  new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(value);
const signed = (value) =>
  new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 1,
    signDisplay: "exceptZero",
  }).format(value);

function ResourceNotice({ state, onRetry, label }) {
  if (!state.error) return null;
  return (
    <div className="dashboard-resource-error" role="status">
      <span>
        {state.data == null
          ? `Não foi possível carregar ${label}.`
          : `${label}: exibindo a última consulta; atualização indisponível.`}
      </span>
      <button type="button" onClick={onRetry}>
        Tentar novamente
      </button>
    </div>
  );
}

export function DashboardKpis({ dashboard }) {
  const { financial, agenda, transactions, schedule, refresh } = dashboard;
  const metrics = [
    {
      id: "lucro",
      label: "LUCRO LÍQUIDO",
      value: financial ? formatCurrency(financial.profit) : "—",
      icon: <CircleDollarSign size={17} />,
      change:
        financial?.profitChange == null
          ? null
          : `${signed(financial.profitChange)}%`,
      description: !financial
        ? transactions.error
          ? "Resultado financeiro indisponível"
          : "Carregando resultado do mês"
        : financial.profitChange == null
          ? "Sem base de comparação no mês anterior"
          : "em relação ao mês passado",
    },
    {
      id: "agendamentos",
      label: "AGENDAMENTOS",
      value: agenda ? number(agenda.count) : "—",
      icon: <CalendarDays size={17} />,
      change: agenda ? `${signed(agenda.change)}` : null,
      description: agenda
        ? "no mês · diferença em relação ao anterior"
        : schedule.error
          ? "Agendamentos indisponíveis"
          : "Carregando agendamentos do mês",
    },
    {
      id: "ocupacao",
      label: "OCUPAÇÃO",
      value: agenda ? `${number(agenda.occupancy)}%` : "—",
      icon: <Clock3 size={17} />,
    },
  ];
  return (
    <>
      <div className="dashboard-kpis">
        {metrics.map(({ id, icon, label, value, change, description }) => (
          <MetricCard
            key={id}
            label={label}
            value={value}
            className="dashboard-metric"
            tone="neutral"
            icon={icon}
            description={
              id !== "ocupacao" && (
                <>
                  {change != null && (
                    <span
                      className="dashboard-metric-change"
                      data-negative={change.startsWith("-")}
                    >
                      {change}
                    </span>
                  )}
                  {description}
                </>
              )
            }
            footer={
              id === "ocupacao" && (
                <div
                  className="dashboard-occupancy"
                  title="Tempo reservado na agenda de 24 horas, de segunda-feira a domingo. Agendamentos cancelados não ocupam a agenda."
                >
                  <div
                    role="progressbar"
                    aria-label="Tempo reservado na semana"
                    aria-valuenow={agenda?.occupancy}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <span style={{ width: `${agenda?.occupancy ?? 0}%` }} />
                  </div>
                  <p>
                    <span>Tempo reservado na semana</span>
                    <strong>
                      {agenda
                        ? `${number(agenda.busyHours)}h / ${number(agenda.capacityHours)}h`
                        : schedule.error
                          ? "Indisponível"
                          : "Carregando"}
                    </strong>
                  </p>
                </div>
              )
            }
          />
        ))}
      </div>
      <ResourceNotice
        state={transactions}
        onRetry={refresh}
        label="o resultado financeiro"
      />
      <ResourceNotice state={schedule} onRetry={refresh} label="a agenda" />
    </>
  );
}

export function DashboardNextSession({ dashboard }) {
  const { openExisting } = useSchedulingModal();
  const data = useDashboardSession(dashboard);
  const [clientOpen, setClientOpen] = useState(false);
  return (
    <>
      <DashboardSessionCard
        {...data}
        onRetry={data.retry}
        onOpen={() => openExisting(data.session)}
        onClient={() => setClientOpen(true)}
      />
      <Modal
        isOpen={clientOpen && Boolean(data.session)}
        onClose={() => setClientOpen(false)}
        title="Ficha do cliente"
        description="Informações do agendamento selecionado"
        size="md"
      >
        <dl className="dashboard-client-record">
          <div>
            <dt>Cliente</dt>
            <dd>{data.session?.cliente}</dd>
          </div>
          <div>
            <dt>Telefone</dt>
            <dd>{data.session?.telefone || "Não informado"}</dd>
          </div>
          <div>
            <dt>Valor da sessão</dt>
            <dd>{formatCurrency(data.session?.preco)}</dd>
          </div>
          <div>
            <dt>Forma de pagamento</dt>
            <dd>{data.session?.formaPagamento || "Não informada"}</dd>
          </div>
          <div>
            <dt>Materiais</dt>
            <dd>{data.materials}</dd>
          </div>
        </dl>
      </Modal>
    </>
  );
}

export function DashboardRevenue({ dashboard }) {
  const [period, setPeriod] = useState("5");
  const { financial, transactions, refresh } = dashboard;
  const data = financial?.revenue.slice(-Number(period)) ?? [];
  const total =
    Math.round(
      data.reduce((sum, item) => sum + Math.round(item.Ganhos * 100), 0),
    ) / 100;
  return (
    <section
      className="dashboard-panel dashboard-revenue"
      aria-labelledby="dashboard-revenue-title"
      aria-busy={transactions.loading}
    >
      <header className="dashboard-panel-header">
        <div>
          <h2 id="dashboard-revenue-title">Receita por mês</h2>
          <p>Entradas financeiras registradas por período</p>
        </div>
        <div className="dashboard-revenue-controls">
          <select
            aria-label="Período da receita"
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
          >
            <option value="5">Últimos 5 meses</option>
            <option value="12">Últimos 12 meses</option>
          </select>
          <span className="dashboard-revenue-total">
            Total: {financial ? formatCurrency(total) : "—"}
          </span>
        </div>
      </header>
      <ResourceNotice
        state={transactions}
        onRetry={refresh}
        label="a receita"
      />
      {financial ? (
        <>
          <RevenueChart data={data} />
          {total === 0 && (
            <p className="dashboard-feed-empty">
              Nenhuma receita registrada neste período.
            </p>
          )}
          <footer className="dashboard-chart-legend">
            <span>
              <i aria-hidden="true" /> Receita registrada
            </span>
            <span>
              {data[0]?.label} – {data.at(-1)?.label}
            </span>
          </footer>
        </>
      ) : (
        transactions.loading && (
          <div className="dashboard-resource-loading" role="status">
            <Spinner label="Carregando receita" /> Carregando receita...
          </div>
        )
      )}
    </section>
  );
}

export function DashboardCriticalStock({ dashboard }) {
  const { alerts, products, refresh } = dashboard;
  const criticalCount = alerts?.filter(
    (item) => item.severity === "critical",
  ).length;
  return (
    <section
      className="dashboard-panel dashboard-stock"
      aria-labelledby="dashboard-stock-title"
      aria-busy={products.loading}
    >
      <header className="dashboard-panel-header">
        <div>
          <h2 id="dashboard-stock-title">
            Itens críticos{" "}
            <span className="dashboard-critical-count">
              {criticalCount ?? "—"}
            </span>
          </h2>
          <p>Estoque disponível em relação à quantidade mínima cadastrada.</p>
        </div>
        <Link to="/produtos" className="dashboard-text-link">
          Gerenciar →
        </Link>
      </header>
      <ResourceNotice state={products} onRetry={refresh} label="o estoque" />
      {alerts ? (
        <div className="dashboard-alert-list">
          {alerts.length ? (
            alerts.map((alert) => (
              <CriticalStockAlert key={alert.id} {...alert} />
            ))
          ) : (
            <p className="dashboard-feed-empty" role="status">
              {products.data.length
                ? "Nenhum produto abaixo da reserva mínima."
                : "Nenhum produto cadastrado."}
            </p>
          )}
        </div>
      ) : (
        products.loading && (
          <div className="dashboard-resource-loading" role="status">
            <Spinner label="Carregando estoque" /> Carregando estoque...
          </div>
        )
      )}
    </section>
  );
}

export function DashboardActivityFeed() {
  const { notifications, setNotifications, dismissAll, connectionStatus } =
    useNotifications();
  const activities = notifications.map((item, index) => {
    const normalized = normalizeNotification(item, index);
    const appointment = normalized.entidadeTipo === "APPOINTMENT";
    return {
      id: normalized.id,
      icon: appointment ? CalendarDays : Clock3,
      title: normalized.titulo,
      description: normalized.descricao,
      time: normalized.tempo,
      to: appointment
        ? "/agendamentos"
        : normalized.entidadeTipo === "STOCK" && normalized.entidadeId
          ? `/estoque/${normalized.entidadeId}`
          : "/notificacoes",
    };
  });
  const clear = () => {
    setNotifications([]);
    dismissAll();
  };
  return (
    <section
      className="dashboard-panel dashboard-notifications"
      aria-labelledby="dashboard-notifications-title"
    >
      <header className="dashboard-panel-header">
        <div>
          <h2 id="dashboard-notifications-title">Notificações</h2>
          <p>Atualizações em tempo real recebidas nesta sessão.</p>
        </div>
        <button
          type="button"
          onClick={clear}
          disabled={!activities.length}
          className="dashboard-text-link"
          title="Limpar as notificações recebidas nesta sessão"
        >
          <Check size={12} aria-hidden="true" /> Limpar notificações
        </button>
      </header>
      {connectionStatus !== "connected" && (
        <p className="dashboard-stream-status" role="status">
          {connectionStatus === "reconnecting"
            ? "Reconectando às notificações..."
            : "Conectando às notificações..."}
        </p>
      )}
      <div className="dashboard-activity-list">
        {activities.length ? (
          activities.map((activity) => (
            <ActivityNotification key={activity.id} {...activity} />
          ))
        ) : (
          <p className="dashboard-feed-empty" role="status">
            Nenhuma notificação recebida nesta sessão.
          </p>
        )}
      </div>
    </section>
  );
}
