import { api, notificationApi } from "../utils/api";
import { SSE_URL } from "../config/env";
import { getToken } from "../utils/auth";

export function abrirStreamDeNotificacoes() {
  const controller = new AbortController();
  const stream = {
    onopen: null,
    onmessage: null,
    onerror: null,
    close: () => controller.abort(),
  };

  async function connect() {
    try {
      const response = await fetch(`${SSE_URL}/sse/stream`, {
        headers: {
          Accept: "text/event-stream",
          Authorization: `Bearer ${getToken()}`,
        },
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`Falha ao conectar ao SSE: HTTP ${response.status}`);
      }
      if (!response.body) {
        throw new Error("O navegador não disponibilizou o fluxo SSE.");
      }

      stream.onopen?.();
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split(/\r?\n\r?\n/);
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const data = frame
            .split(/\r?\n/)
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trimStart())
            .join("\n");
          if (data) stream.onmessage?.({ data });
        }
      }
      if (!controller.signal.aborted) {
        stream.onerror?.(new Error("O fluxo SSE foi encerrado."));
      }
    } catch (error) {
      if (!controller.signal.aborted) stream.onerror?.(error);
    }
  }

  void connect();
  return stream;
}

export async function listarNotificacoes() {
  const [koreResponse, notificationResponse] = await Promise.all([
    api.get("/notificacoes"),
    notificationApi.get("/notificacoes"),
  ]);
  const koreNotifications = Array.isArray(koreResponse.data)
    ? koreResponse.data.filter((notification) => !notification.lida)
    : [];
  const legacyAppointmentIds = new Set(
    koreNotifications
      .filter((notification) => notification.entidadeTipo === "APPOINTMENT")
      .map((notification) => String(notification.entidadeId)),
  );
  const serviceNotifications = Array.isArray(notificationResponse.data)
    ? notificationResponse.data
        .filter(
          (notification) =>
            !notification.lida &&
            (notification.eventType !== "APPOINTMENT_UPCOMING" ||
              !legacyAppointmentIds.has(String(notification.entidadeId))),
        )
        .map((notification) => ({
          ...notification,
          id: `notification-${notification.id}`,
        }))
    : [];

  return [...koreNotifications, ...serviceNotifications].sort(
    (left, right) =>
      new Date(right.criadaEm || 0).getTime() -
      new Date(left.criadaEm || 0).getTime(),
  );
}

export async function marcarComoLida(id) {
  const remote = String(id).startsWith("notification-");
  const endpoint = remote
    ? notificationApi
    : api;
  const notificationId = remote ? String(id).slice("notification-".length) : id;
  const response = await endpoint.patch(`/notificacoes/${notificationId}/lida`);
  return response.data;
}

export async function ignorarNotificacao(id) {
  const remote = String(id).startsWith("notification-");
  const endpoint = remote
    ? notificationApi
    : api;
  const notificationId = remote ? String(id).slice("notification-".length) : id;
  const response = await endpoint.patch(`/notificacoes/${notificationId}/ignorar`);
  return response.data;
}
