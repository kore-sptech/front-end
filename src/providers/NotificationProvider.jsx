import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { NotificationsContext } from "./notificationsContext";
import { useAuthToken } from "../features/auth/useAuthToken";
import { normalizeNotification } from "../features/notifications/notifications";
import { buildSessionToastPayload } from "../features/notifications/sessionToast";
import {
  cancelarAgendamento,
  confirmarAgendamento,
  listarAgendamentos,
} from "../services/agendamentos";
import { abrirStreamDeNotificacoes } from "../services/notificacoes";
import SessionToast from "../ui/organisms/SessionToast";
import { isTokenValido } from "../utils/auth";
import { handleApiError } from "../utils/errorHandler";

const EMPTY = [];

export function NotificationProvider({ children, onSessionChanged }) {
  const storedToken = useAuthToken();
  const token = isTokenValido(storedToken) ? storedToken : null;
  const [feed, setFeed] = useState({ token: null, items: EMPTY });
  const [stream, setStream] = useState({ token: null, status: "disconnected" });
  const reloadRef = useRef(onSessionChanged);
  const notifications = feed.token === token ? feed.items : EMPTY;
  const connectionStatus = !token
    ? "disconnected"
    : stream.token === token
      ? stream.status
      : "connecting";

  useEffect(() => {
    reloadRef.current = onSessionChanged;
  }, [onSessionChanged]);

  const setNotifications = useCallback(
    (value) => {
      setFeed((previous) => ({
        token,
        items:
          typeof value === "function"
            ? value(previous.token === token ? previous.items : EMPTY)
            : value,
      }));
    },
    [token],
  );
  const dismissToast = useCallback((id) => toast.dismiss(id), []);
  const dismissAll = useCallback(() => toast.dismiss(), []);
  const dismissNotification = useCallback(
    (id) => {
      setNotifications((previous) =>
        previous.filter(
          (item, index) => normalizeNotification(item, index).id !== id,
        ),
      );
    },
    [setNotifications],
  );

  const runSessionAction = useCallback(
    ({ successMessage, errorMessage, action }) =>
      action()
        .then(() => {
          toast.success(successMessage);
          reloadRef.current?.();
        })
        .catch((error) => handleApiError(error, errorMessage)),
    [],
  );

  const showSessionToast = useCallback(
    (session, notification = {}) => {
      toast.custom(
        (toastId) => (
          <SessionToast
            id={toastId}
            {...buildSessionToastPayload(session, notification)}
            onConfirm={() =>
              runSessionAction({
                successMessage: "Agendamento confirmado com sucesso!",
                errorMessage: "Não foi possível confirmar a sessão.",
                action: () => confirmarAgendamento(session.id),
              })
            }
            onCancel={() =>
              runSessionAction({
                successMessage: "Agendamento cancelado com sucesso!",
                errorMessage: "Não foi possível cancelar o agendamento.",
                action: () => cancelarAgendamento(session.id),
              })
            }
          />
        ),
        {
          id: crypto.randomUUID(),
          duration: Infinity,
          position: "bottom-right",
          unstyled: true,
          classNames: { toast: "!bg-transparent !border-0 !shadow-none !p-0" },
        },
      );
    },
    [runSessionAction],
  );

  useEffect(() => {
    if (!token) return undefined;
    let active = true;
    let eventSource;
    let retry;
    const seen = new Set();
    function connect() {
      if (!active) return;
      eventSource = abrirStreamDeNotificacoes();
      eventSource.onopen = () => {
        if (active) setStream({ token, status: "connected" });
      };
      eventSource.onmessage = async (event) => {
        if (!active || event.data === "heartbeat") return;
        try {
          const parsed = JSON.parse(event.data);
          const session = parsed?.agendamento;
          if (!session?.id || !session.inicio || !session.fim) return;
          const id = String(normalizeNotification(parsed).id);
          if (seen.has(id)) return;
          const { data } = await listarAgendamentos(
            session.inicio,
            session.fim,
          );
          if (
            !active ||
            !Array.isArray(data) ||
            !data.some((item) => String(item.id) === String(session.id)) ||
            seen.has(id)
          )
            return;
          seen.add(id);
          setNotifications((previous) => [parsed, ...previous].slice(0, 100));
          showSessionToast(session, parsed.notificacao ?? parsed);
        } catch {
          return;
        }
      };
      eventSource.onerror = () => {
        eventSource.close();
        if (!active) return;
        setStream({ token, status: "reconnecting" });
        retry = window.setTimeout(connect, 5000);
      };
    }
    connect();
    return () => {
      active = false;
      eventSource?.close();
      window.clearTimeout(retry);
      toast.dismiss();
    };
  }, [token, setNotifications, showSessionToast]);

  const value = useMemo(
    () => ({
      notifications,
      setNotifications,
      isLoading: false,
      connectionStatus,
      dismissNotification,
      showSessionToast,
      dismissToast,
      dismissAll,
    }),
    [
      notifications,
      setNotifications,
      connectionStatus,
      dismissNotification,
      showSessionToast,
      dismissToast,
      dismissAll,
    ],
  );
  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
}
