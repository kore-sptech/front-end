import { Clock3, Play } from "lucide-react";
import { Link } from "react-router-dom";

import Button from "../atoms/Button";
import Spinner from "../atoms/Spinner";

const clockTime = (value) =>
  new Date(value).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });

export default function DashboardSessionCard({
  session,
  loading,
  error,
  countdown,
  duration,
  materials,
  onOpen,
  onClient,
  onRetry,
}) {
  return (
    <section
      className="dashboard-panel dashboard-session"
      aria-label="Próxima sessão"
    >
      {session ? (
        <>
          <header className="dashboard-session-header">
            <span className="dashboard-countdown">{countdown}</span>
            <div className="dashboard-session-time">
              <span>HORÁRIO ESTIMADO</span>
              <strong>
                {clockTime(session.inicio)} – {clockTime(session.fim)}
              </strong>
            </div>
          </header>
          <div className="dashboard-session-client">
            <span className="dashboard-icon-tile">
              <Clock3 size={22} aria-hidden="true" />
            </span>
            <div>
              <h2>{session.cliente}</h2>
              <p>{session.descricao || "Atendimento agendado"}</p>
            </div>
          </div>
          <dl className="dashboard-session-details">
            <div>
              <dt>DURAÇÃO</dt>
              <dd>{duration} (sessão)</dd>
            </div>
            <div>
              <dt>PAGAMENTO</dt>
              <dd>
                {session.status === "CONFIRMADO_PAGAMENTO"
                  ? "Pago"
                  : "A confirmar"}
                {session.formaPagamento ? ` (${session.formaPagamento})` : ""}
              </dd>
            </div>
            <div>
              <dt>MATERIAIS</dt>
              <dd title={materials}>{materials}</dd>
            </div>
          </dl>
          <div className="dashboard-session-actions">
            <Button
              onClick={onOpen}
              title="Abrir o agendamento para gerenciar o atendimento"
              className="dashboard-start-button"
            >
              <Play size={15} fill="currentColor" aria-hidden="true" />{" "}
              GERENCIAR SESSÃO
            </Button>
            <Button
              variant="subtle"
              onClick={onClient}
              className="dashboard-client-button"
            >
              Ver ficha do cliente
            </Button>
          </div>
        </>
      ) : (
        <div className="dashboard-session-empty" role="status">
          {loading ? (
            <Spinner label="Carregando próxima sessão" />
          ) : (
            <Clock3 size={30} aria-hidden="true" />
          )}
          <h2>
            {loading
              ? "Buscando sua próxima sessão"
              : error
                ? "Não foi possível carregar a agenda"
                : "Tudo em dia por aqui"}
          </h2>
          <p>
            {loading
              ? "Consultando os agendamentos de hoje."
              : error
                ? "Tente novamente para consultar seus atendimentos."
                : "Nenhuma sessão prevista para o restante de hoje."}
          </p>
          {error && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              Tentar novamente
            </Button>
          )}
        </div>
      )}
      <Link to="/agendamentos" className="dashboard-agenda-link">
        Ver todos os agendamentos de hoje →
      </Link>
    </section>
  );
}
