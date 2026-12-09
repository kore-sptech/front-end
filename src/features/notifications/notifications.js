import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

export const NOTIFICATION_SEVERITIES = ["CRITICO", "ATENCAO", "INFORMATIVO"];

export const NOTIFICATION_FILTERS = [
  { value: "TODAS", label: "TODAS" },
  { value: "ESTOQUE", label: "ESTOQUE" },
  { value: "SESSÕES", label: "SESSÕES" },
  { value: "VALIDADE", label: "VALIDADE" },
];

/**
 * Normaliza o payload recebido do SSE ou da API em um alerta exibível.
 *
 * @param {object} notification Evento bruto do servidor.
 * @param {number} index Índice do evento (fallback de id).
 * @returns {{id: string|number, tipo: string, titulo: string, descricao: string, tempo: string, acaoTipo: string, entidadeTipo: string, entidadeId: number}}
 */
export function normalizeNotification(notification, index = 0) {
  const data = notification.notificacao ?? notification;
  const session = notification.agendamento;
  const rawSev = data.severidade ?? data.tipo ?? "INFORMATIVO";
  const mapped = { NORMAL: "INFORMATIVO", ALERTA: "ATENCAO" }[rawSev] ?? rawSev;
  const severidade = NOTIFICATION_SEVERITIES.includes(mapped)
    ? mapped
    : "INFORMATIVO";
  const date = data.criadaEm ? new Date(data.criadaEm) : null;

  return {
    id: data.id ?? session?.id ?? `evento-${index}`,
    tipo: severidade,
    titulo:
      data.titulo ||
      (session?.cliente
        ? `Próxima Sessão: ${session.cliente}`
        : "Nova notificação"),
    descricao: data.mensagem || data.descricao || "",
    tempo:
      date && Number.isFinite(date.getTime())
        ? formatDistanceToNow(date, { addSuffix: true, locale: ptBR })
        : "",
    acaoTipo: data.acaoTipo ?? (session ? "VER_AGENDAMENTO" : null),
    entidadeTipo: data.entidadeTipo ?? (session ? "APPOINTMENT" : null),
    entidadeId: data.entidadeId ?? session?.id ?? null,
    eventType: data.eventType ?? null,
  };
}

/**
 * Aplica o filtro de aba ativo.
 *
 * @param {object[]} notifications
 * @param {string} filter Valor de `NOTIFICATION_FILTERS`.
 * @returns {object[]}
 */
export function filterNotifications(notifications, filter) {
  if (filter === "ESTOQUE") {
    return notifications.filter(
      (item) =>
        item.entidadeTipo === "STOCK" &&
        !["ITEM_EXPIRING_SOON", "ITEM_EXPIRED_ACTIVE"].includes(item.eventType),
    );
  }
  if (filter === "SESSÕES") {
    return notifications.filter((item) => item.entidadeTipo === "APPOINTMENT");
  }
  if (filter === "VALIDADE") {
    return notifications.filter((item) =>
      ["ITEM_EXPIRING_SOON", "ITEM_EXPIRED_ACTIVE"].includes(item.eventType),
    );
  }
  return notifications;
}

/**
 * Conta os alertas por severidade.
 *
 * @param {object[]} notifications
 * @returns {{CRITICO: number, ATENCAO: number, INFORMATIVO: number}}
 */
export function summarizeNotifications(notifications) {
  return notifications.reduce(
    (summary, item) => ({
      ...summary,
      [item.tipo]: (summary[item.tipo] || 0) + 1,
    }),
    { CRITICO: 0, ATENCAO: 0, INFORMATIVO: 0 },
  );
}
