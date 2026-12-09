import { useCallback, useEffect, useMemo, useState } from "react";

import { listarTransacoes } from "../../services/transacoes";
import { listarProdutos } from "../../services/produtos";
import { listarAgendamentos } from "../../services/agendamentos";
import { getSession } from "../../utils/auth";
import {
  criticalStock,
  dashboardRanges,
  loadTransactionHistory,
  localDateTime,
  summarizeFinances,
  summarizeSchedule,
} from "./dashboardData";

const EMPTY = { data: null, key: null, error: false, updatedAt: null };

export function useDashboardData(savedCount, notifications) {
  const [now, setNow] = useState(() => new Date());
  const [revision, setRevision] = useState(0);
  const [resources, setResources] = useState({
    transactions: EMPTY,
    schedule: EMPTY,
    products: EMPTY,
  });
  const { usuarioId } = getSession();
  const day = localDateTime(now).slice(0, 10);
  const notificationVersion = notifications
    .map(
      (item) =>
        item.notificacao?.id ?? item.id ?? item.agendamento?.id ?? "evento",
    )
    .join(",");
  const key = `${usuarioId}:${day}:${savedCount}:${revision}:${notificationVersion}`;
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    const clock = window.setInterval(() => setNow(new Date()), 30_000);
    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 60_000);
    const onFocus = () => {
      setNow(new Date());
      refresh();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onFocus);
    return () => {
      window.clearInterval(clock);
      window.clearInterval(poll);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onFocus);
    };
  }, [refresh]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const date = new Date(`${day}T12:00:00`);
    const ranges = dashboardRanges(date);
    const list = (response) => {
      if (response.status === 204) return [];
      if (!Array.isArray(response.data))
        throw new Error("Resposta inválida do servidor.");
      return response.data;
    };
    const requests = {
      transactions: () =>
        loadTransactionHistory(
          (params) => listarTransacoes(params, { signal: controller.signal }),
          ranges.historyStart,
          controller.signal,
        ),
      schedule: () =>
        listarAgendamentos(
          localDateTime(ranges.scheduleStart),
          localDateTime(ranges.scheduleEnd),
          { signal: controller.signal },
        ).then(list),
      products: () =>
        usuarioId
          ? listarProdutos(usuarioId, { signal: controller.signal }).then(list)
          : Promise.reject(new Error("Sessão sem usuário.")),
    };
    for (const [name, request] of Object.entries(requests)) {
      request()
        .then((data) => {
          if (active)
            setResources((previous) => ({
              ...previous,
              [name]: { data, key, error: false, updatedAt: new Date() },
            }));
        })
        .catch(() => {
          if (active)
            setResources((previous) => ({
              ...previous,
              [name]: { ...previous[name], key, error: true },
            }));
        });
    }
    return () => {
      active = false;
      controller.abort();
    };
  }, [day, key, usuarioId]);

  const financial = useMemo(
    () =>
      resources.transactions.data == null
        ? null
        : summarizeFinances(resources.transactions.data, now),
    [resources.transactions.data, now],
  );
  const agenda = useMemo(
    () =>
      resources.schedule.data == null
        ? null
        : summarizeSchedule(resources.schedule.data, now),
    [resources.schedule.data, now],
  );
  const alerts = useMemo(
    () =>
      resources.products.data == null
        ? null
        : criticalStock(resources.products.data, now),
    [resources.products.data, now],
  );
  const states = Object.fromEntries(
    Object.entries(resources).map(([name, state]) => [
      name,
      {
        ...state,
        loading: state.key !== key,
        error: state.key === key && state.error,
      },
    ]),
  );
  const dates = Object.values(resources)
    .map((item) => item.updatedAt)
    .filter(Boolean);
  return {
    now,
    key,
    financial,
    agenda,
    alerts,
    ...states,
    refresh,
    loading: Object.values(states).some((item) => item.loading),
    hasErrors: Object.values(states).some((item) => item.error),
    updatedAt: dates.length ? new Date(Math.max(...dates)) : null,
  };
}
