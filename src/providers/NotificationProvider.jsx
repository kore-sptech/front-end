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
import {
  abrirStreamDeNotificacoes,
  listarNotificacoes,
} from "../services/notificacoes";
import SessionToast from "../ui/organisms/SessionToast";
import { isTokenValido } from "../utils/auth";
import { handleApiError } from "../utils/errorHandler";

const EMPTY = [];

function getNotificationKey(notification, index = 0) {
  return String(normalizeNotification(notification, index).id);
}

export function NotificationProvider({ children, onSessionChanged }) {
  const storedToken = useAuthToken();
  const token = isTokenValido(storedToken) ? storedToken : null;
  const [feed, setFeed] = useState({ token: null, items: EMPTY });
  const [historyToken, setHistoryToken] = useState(null);
  const [unreadState, setUnreadState] = useState({ token: null, count: 0 });
  const [stream, setStream] = useState({ token: null, status: "disconnected" });
  const reloadRef = useRef(onSessionChanged);
  const knownNotificationIds = useRef(new Set());
  const toastedNotificationIds = useRef(new Set());
  const dismissedNotificationIds = useRef(new Set());
  const historyLoaded = useRef(false);
  const notifications = feed.token === token ? feed.items : EMPTY;
  const unreadCount = unreadState.token === token ? unreadState.count : 0;
  const isLoading = Boolean(token && historyToken !== token);
  const connectionStatus = !token
    ? "disconnected"
    : stream.token === token
      ? stream.status
      : "connecting";

  const updateUnreadCount = useCallback(
    (value) => {
      setUnreadState((previous) => {
        const previousCount =
          previous.token === token ? previous.count : 0;
        return {
          token,
          count:
            typeof value === "function" ? value(previousCount) : value,
        };
      });
    },
    [token],
  );

  useEffect(() => {
    reloadRef.current = onSessionChanged;
  }, [onSessionChanged]);

  useEffect(() => {
    knownNotificationIds.current.clear();
    toastedNotificationIds.current.clear();
    dismissedNotificationIds.current.clear();
    historyLoaded.current = false;
  }, [token]);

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
  const showNotificationToast = useCallback((notification, index = 0) => {
    const alert = normalizeNotification(notification, index);
    const id = String(alert.id);
    if (toastedNotificationIds.current.has(id)) return;

    toastedNotificationIds.current.add(id);
    toast.info(alert.titulo, {
      id: `notification-feedback-${id}`,
      description: alert.descricao || "Uma nova notificação foi registrada.",
      action: {
        label: "Ver",
        onClick: () => window.location.assign("/notificacoes"),
      },
      duration: 6000,
      position: "bottom-right",
      className:
        "!rounded-xl !border !border-[#16324A] !bg-[#061639] !text-[#E6FBFF] !shadow-xl",
      descriptionClassName: "!text-[#9BABC1]",
    });
  }, []);
  const dismissNotification = useCallback(
    (id) => {
      const key = String(id);
      const wasUnread = notifications.some(
        (item, index) => getNotificationKey(item, index) === key,
      );
      setNotifications((previous) =>
        previous.filter(
          (item, index) => getNotificationKey(item, index) !== key,
        ),
      );
      if (wasUnread && !dismissedNotificationIds.current.has(key)) {
        dismissedNotificationIds.current.add(key);
        updateUnreadCount((count) => Math.max(0, count - 1));
      }
    },
    [notifications, setNotifications, updateUnreadCount],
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
    let loadingHistory = false;
    let historyErrorReported = false;

    async function loadHistory() {
      if (loadingHistory) return;
      loadingHistory = true;
      try {
        const historicalNotifications = await listarNotificacoes();
        if (!Array.isArray(historicalNotifications)) {
          throw new TypeError("A API retornou uma lista de notificações inválida.");
        }
        if (!active) return;

        historyErrorReported = false;
        const newlyDiscovered = [];
        historicalNotifications.forEach((notification, index) => {
          const id = getNotificationKey(notification, index);
          if (!knownNotificationIds.current.has(id)) {
            if (historyLoaded.current) newlyDiscovered.push(notification);
            knownNotificationIds.current.add(id);
          }
        });
        historyLoaded.current = true;
        updateUnreadCount(historicalNotifications.length);
        setNotifications(historicalNotifications.slice(0, 100));
        newlyDiscovered.forEach((notification, index) =>
          showNotificationToast(notification, index),
        );
      } catch (error) {
        if (active && !historyErrorReported) {
          handleApiError(
            error,
            "Não foi possível carregar as notificações.",
          );
          historyErrorReported = true;
        }
      } finally {
        loadingHistory = false;
        if (active) setHistoryToken(token);
      }
    }

    void loadHistory();
    const refresh = window.setInterval(() => {
      void loadHistory();
    }, 15000);
    return () => {
      active = false;
      window.clearInterval(refresh);
    };
  }, [token, setNotifications, showNotificationToast, updateUnreadCount]);

  useEffect(() => {
    if (!token) return undefined;
    let active = true;
    let eventSource;
    let retry;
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
          const id = getNotificationKey(parsed);
          if (knownNotificationIds.current.has(id)) return;
          if (!session?.id || !session.inicio || !session.fim) {
            knownNotificationIds.current.add(id);
            updateUnreadCount((count) => count + 1);
            setNotifications((previous) => [parsed, ...previous].slice(0, 100));
            showNotificationToast(parsed);
            return;
          }
          const { data } = await listarAgendamentos(
            session.inicio,
            session.fim,
          );
          if (
            !active ||
            !Array.isArray(data) ||
            !data.some((item) => String(item.id) === String(session.id)) ||
            knownNotificationIds.current.has(id)
          )
            return;
          knownNotificationIds.current.add(id);
          toastedNotificationIds.current.add(id);
          updateUnreadCount((count) => count + 1);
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
  }, [
    token,
    setNotifications,
    showNotificationToast,
    showSessionToast,
    updateUnreadCount,
  ]);

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      setNotifications,
      isLoading,
      connectionStatus,
      dismissNotification,
      showSessionToast,
      dismissToast,
      dismissAll,
    }),
    [
      notifications,
      unreadCount,
      setNotifications,
      isLoading,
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
