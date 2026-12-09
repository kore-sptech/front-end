import { useEffect, useState } from "react";
import { listarEstoqueDoAgendamento } from "../../services/estoque";
import { formatDuration } from "../scheduling/sessionFormatters";
import { nextDashboardSession, sessionMaterialNames } from "./dashboardData";

export function useDashboardSession(dashboard) {
  const { now, schedule, products, key, refresh } = dashboard;
  const session = nextDashboardSession(schedule.data ?? [], now);
  const sessionId = session?.id;
  const [stock, setStock] = useState({
    sessionId: null,
    items: null,
    error: false,
  });
  useEffect(() => {
    if (sessionId == null) return undefined;
    let active = true;
    listarEstoqueDoAgendamento(sessionId)
      .then(({ data, status }) => {
        if (status !== 204 && !Array.isArray(data))
          throw new Error("Materiais inválidos.");
        if (active)
          setStock({
            sessionId,
            items: Array.isArray(data) ? data : [],
            error: false,
          });
      })
      .catch(() => {
        if (active) setStock({ sessionId, items: null, error: true });
      });
    return () => {
      active = false;
    };
  }, [sessionId, key]);

  const minutes = session
    ? Math.max(0, Math.ceil((new Date(session.inicio) - now) / 60_000))
    : 0;
  const duration = session
    ? Math.round((new Date(session.fim) - new Date(session.inicio)) / 60_000)
    : 0;
  const materials =
    stock.sessionId !== sessionId
      ? "Carregando..."
      : stock.error
        ? "Não foi possível carregar os materiais"
        : sessionMaterialNames(stock.items ?? [], products.data ?? []);
  return {
    session,
    loading: schedule.loading && !schedule.data,
    error: schedule.error,
    countdown:
      minutes > 0
        ? `EM ${minutes} MINUTO${minutes === 1 ? "" : "S"}`
        : "HORÁRIO EM ANDAMENTO",
    duration: duration > 0 ? formatDuration(duration) : "Não informada",
    materials,
    retry: refresh,
  };
}
