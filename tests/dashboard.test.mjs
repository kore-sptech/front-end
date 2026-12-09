import test from "node:test";
import assert from "node:assert/strict";
import {
  criticalStock,
  dashboardRanges,
  loadTransactionHistory,
  localDateTime,
  nextDashboardSession,
  sessionMaterialNames,
  summarizeFinances,
  summarizeSchedule,
} from "../src/features/dashboard/dashboardData.js";
import {
  filterNotifications,
  normalizeNotification,
} from "../src/features/notifications/notifications.js";
import { groupStockByProduct } from "../src/features/scheduling/materials.js";

const now = new Date(2026, 11, 8, 14, 10);
const transaction = (id, date, tipo, valor) => ({
  id,
  dataCriacao: date,
  tipo,
  valor,
});
const session = (id, inicio, fim, status = "CONFIRMADO") => ({
  id,
  inicio,
  fim,
  status,
});

test("ranges use Java local datetimes and Monday through Sunday", () => {
  const range = dashboardRanges(now);
  assert.equal(localDateTime(range.weekStart), "2026-12-07T00:00:00");
  assert.equal(localDateTime(range.weekEnd), "2026-12-14T00:00:00");
  assert.equal(localDateTime(range.scheduleStart), "2026-11-01T00:00:00");
  assert.equal(localDateTime(range.historyStart), "2026-01-01T00:00:00");
  const january = dashboardRanges(new Date(2027, 0, 1));
  assert.equal(
    localDateTime(january.previousMonthStart),
    "2026-12-01T00:00:00",
  );
  assert.equal(localDateTime(january.weekStart), "2026-12-28T00:00:00");
});

test("financial totals use cents, current-month income minus expenses, and real profit comparison", () => {
  const result = summarizeFinances(
    [
      transaction(1, "2026-12-01T00:00:00", "ENTRADA", "1000.10"),
      transaction(2, "2026-12-08T10:00:00", "ENTRADA", "0.20"),
      transaction(3, "2026-12-08T12:00:00", "SAIDA", "500.10"),
      transaction(4, "2026-11-02T10:00:00", "ENTRADA", 400),
      transaction(5, "2026-11-03T10:00:00", "SAIDA", 150),
      transaction(6, "2027-01-01T00:00:00", "ENTRADA", 9999),
    ],
    now,
  );
  assert.equal(result.profit, 500.2);
  assert.equal(result.previousProfit, 250);
  assert.ok(Math.abs(result.profitChange - 100.08) < 1e-8);
  assert.equal(result.revenue.at(-1).Ganhos, 1000.3);
  assert.equal(result.revenue.length, 12);
  assert.equal(result.revenue[0].Ganhos, 0);
});

test("missing comparison base is not invented as a 100% increase; losses compare in the right direction", () => {
  assert.equal(summarizeFinances([], now).profitChange, 0);
  assert.equal(
    summarizeFinances([transaction(1, "2026-12-08", "ENTRADA", 100)], now)
      .profitChange,
    null,
  );
  const loss = summarizeFinances(
    [
      transaction(1, "2026-11-08", "SAIDA", 200),
      transaction(2, "2026-12-08", "SAIDA", 100),
    ],
    now,
  );
  assert.equal(loss.profitChange, 50);
});

test("rolling revenue crosses years without conflating December or adding future months", () => {
  const result = summarizeFinances(
    [
      transaction(1, "2026-12-31T12:00:00", "ENTRADA", 500),
      transaction(2, "2027-01-01T00:00:00", "ENTRADA", 800),
    ],
    new Date(2027, 0, 8),
  );
  assert.equal(result.revenue[0].key, "2026-02");
  assert.equal(result.revenue.at(-2).Ganhos, 500);
  assert.equal(result.revenue.at(-1).Ganhos, 800);
});

test("pagination loads every relevant page, deduplicates ids, and stops at the history boundary", async () => {
  const pages = [
    [
      transaction(1, "2026-12-08", "ENTRADA", 10),
      transaction(2, "2026-11-08", "ENTRADA", 20),
    ],
    [
      transaction(2, "2026-11-08", "ENTRADA", 20),
      transaction(3, "2026-01-01T00:00:00", "SAIDA", 5),
    ],
    [transaction(4, "2025-12-31T00:00:00", "ENTRADA", 9999)],
  ];
  const calls = [];
  const result = await loadTransactionHistory(
    async (params) => {
      calls.push(params);
      return {
        status: 200,
        data: {
          content: pages[params.page],
          number: params.page,
          size: 2,
          totalPages: 20,
        },
      };
    },
    new Date(2026, 0, 1),
  );
  assert.deepEqual(
    result.map((item) => item.id),
    [1, 2, 3],
  );
  assert.equal(calls.length, 3);
  assert.equal(calls[0].size, 100);
  assert.equal(calls[0].sort, "dataCriacao,desc");
});

test("204 and empty pages are valid; malformed or repeated pages fail instead of displaying incomplete totals", async () => {
  assert.deepEqual(
    await loadTransactionHistory(async () => ({ status: 204 }), now),
    [],
  );
  assert.deepEqual(
    await loadTransactionHistory(
      async () => ({
        status: 200,
        data: { content: [], number: 0, totalPages: 0 },
      }),
      now,
    ),
    [],
  );
  await assert.rejects(
    loadTransactionHistory(async () => ({ status: 200, data: {} }), now),
    /inválida/,
  );
  await assert.rejects(
    loadTransactionHistory(
      async () => ({
        status: 200,
        data: {
          content: [transaction(1, "2026-12-08", "ENTRADA", 1)],
          number: 0,
          totalPages: 2,
        },
      }),
      new Date(2026, 0, 1),
    ),
    /paginação/,
  );
});

test("aborting history loading prevents further pages", async () => {
  const controller = new AbortController();
  let calls = 0;
  await assert.rejects(
    loadTransactionHistory(
      async () => {
        calls += 1;
        controller.abort();
        return {
          status: 200,
          data: {
            content: [transaction(1, "2026-12-08", "ENTRADA", 1)],
            number: 0,
            totalPages: 2,
          },
        };
      },
      new Date(2026, 0, 1),
      controller.signal,
    ),
    { name: "AbortError" },
  );
  assert.equal(calls, 1);
});

test("occupancy merges overlapping intervals, clips week boundaries, and excludes cancellations", () => {
  const result = summarizeSchedule(
    [
      session(1, "2026-12-07T10:00:00", "2026-12-07T12:00:00"),
      session(2, "2026-12-07T11:00:00", "2026-12-07T13:00:00"),
      session(3, "2026-12-06T23:00:00", "2026-12-07T01:00:00"),
      session(4, "2026-12-13T23:00:00", "2026-12-14T02:00:00"),
      session(5, "2026-12-08T10:00:00", "2026-12-08T20:00:00", "CANCELADO"),
      session(6, "2026-11-01T00:00:00", "2026-11-01T01:00:00"),
      session(7, "2027-01-01T00:00:00", "2027-01-01T01:00:00"),
    ],
    now,
  );
  assert.equal(result.count, 4);
  assert.equal(result.previousCount, 1);
  assert.equal(result.change, 3);
  assert.equal(result.busyHours, 5);
  assert.equal(result.capacityHours, 168);
  assert.equal(result.occupancy, (5 / 168) * 100);
});

test("next session can be in progress across midnight and ignores cancelled or ended sessions", () => {
  const midnight = new Date(2026, 11, 8, 0, 15);
  const items = [
    session(1, "2026-12-07T23:00:00", "2026-12-08T01:00:00"),
    session(2, "2026-12-08T00:00:00", "2026-12-08T00:10:00"),
    session(3, "2026-12-08T00:16:00", "2026-12-08T01:00:00", "CANCELADO"),
  ];
  assert.equal(nextDashboardSession(items, midnight).id, 1);
  assert.equal(nextDashboardSession(items, now), null);
});

test("stock uses Java seAtivo, expiry, departure, and configured minimum; replenish links target the actual product", () => {
  const alerts = criticalStock(
    [
      {
        id: 1,
        nome: "Tintas",
        qtdMinAlerta: 4,
        itens: [
          { seAtivo: true },
          { seAtivo: false },
          { seAtivo: true, dataValidade: "2026-01-01T00:00:00" },
          { seAtivo: true, dataSaida: "2026-12-08" },
        ],
      },
      {
        id: 2,
        nome: "Luvas",
        qtdMinAlerta: 3,
        itens: [{ seAtivo: true }, { seAtivo: true }, { seAtivo: true }],
      },
      { id: 3, nome: "Agulhas", qtdMinAlerta: 0, itens: [] },
      { id: 4, nome: "Saudável", qtdMinAlerta: 0, itens: [{ seAtivo: true }] },
    ],
    now,
  );
  assert.deepEqual(
    alerts.map((item) => item.id),
    [3, 1, 2],
  );
  assert.equal(alerts.find((item) => item.id === 1).quantity, 1);
  assert.match(alerts.find((item) => item.id === 1).description, /1 vencida/);
  assert.equal(alerts[2].severity, "warning");
  assert.equal(alerts[1].to, "/estoque/1/adicionar");
});

test("materials resolve product names even when associated items are inactive and product is JsonIgnore", () => {
  assert.equal(
    sessionMaterialNames(
      [
        { id: 1, seAtivo: false },
        { id: 2, seAtivo: false },
      ],
      [{ nome: "Agulhas", itens: [{ id: 1 }, { id: 2 }] }],
    ),
    "Agulhas",
  );
  assert.equal(sessionMaterialNames([{ id: 99 }], []), "1 item vinculado");
  assert.equal(sessionMaterialNames([], []), "Nenhum material vinculado");
});

test("nested Java SSE metadata keeps notification id, title and message instead of the appointment id", () => {
  const result = normalizeNotification({
    notificacao: {
      id: 501,
      titulo: "Agendamento Próximo",
      mensagem: "A sessão começa em 10 minutos.",
      tipo: "NORMAL",
    },
    agendamento: { id: 11, cliente: "Vitor" },
  });
  assert.equal(result.id, 501);
  assert.equal(result.titulo, "Agendamento Próximo");
  assert.equal(result.descricao, "A sessão começa em 10 minutos.");
  assert.equal(result.tipo, "INFORMATIVO");
  assert.equal(result.entidadeId, 11);
  assert.equal(result.entidadeTipo, "APPOINTMENT");
  assert.equal(result.tempo, "");
  assert.equal(normalizeNotification({ tipo: "ALERTA" }).tipo, "ATENCAO");
});

test("notification filters use the event scenario, not severity", () => {
  const notifications = [
    normalizeNotification({
      severidade: "CRITICO",
      entidadeTipo: "STOCK",
      eventType: "ITEM_EXPIRED_ACTIVE",
    }),
    normalizeNotification({
      severidade: "CRITICO",
      entidadeTipo: "STOCK",
      eventType: "STOCK_BELOW_THRESHOLD",
    }),
  ];

  assert.equal(filterNotifications(notifications, "VALIDADE").length, 1);
  assert.equal(filterNotifications(notifications, "ESTOQUE").length, 1);
  assert.equal(filterNotifications(notifications, "VALIDADE")[0].eventType, "ITEM_EXPIRED_ACTIVE");
});

test("session form resolves actual product ids for Java items with JsonIgnore and rejects unidentified associations", () => {
  const items = [
    { id: 101, seAtivo: false },
    { id: 102, seAtivo: false },
    { id: 201, seAtivo: false },
  ];
  const products = [
    { id: 1, nome: "Tintas", itens: [{ id: 101 }, { id: 102 }] },
    { id: 2, nome: "Luvas", itens: [{ id: 201 }] },
  ];
  const groups = groupStockByProduct(items, products);
  assert.deepEqual(
    groups.map((group) => [group.produtoId, group.nome, group.itens.length]),
    [
      [1, "Tintas", 2],
      [2, "Luvas", 1],
    ],
  );
  assert.equal(
    groupStockByProduct([{ id: 1, produtoId: 9, nomeProduto: "Agulhas" }])[0]
      .produtoId,
    9,
  );
  assert.throws(
    () => groupStockByProduct([{ id: 999 }], products),
    /identificar/,
  );
});
