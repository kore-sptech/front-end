const MONTHS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];
const pad = (value) => String(value).padStart(2, "0");
const cents = (value) =>
  Number.isFinite(Number(value)) ? Math.round(Number(value) * 100) : 0;
const monthKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;

export function localDateTime(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function dashboardRanges(now) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const monthStart = new Date(year, month, 1);
  const previousMonthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month + 1, 1);
  const weekStart = new Date(year, month, now.getDate());
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);
  return {
    monthStart,
    monthEnd,
    previousMonthStart,
    weekStart,
    weekEnd,
    historyStart: new Date(year, month - 11, 1),
    scheduleStart: new Date(Math.min(previousMonthStart, weekStart)),
    scheduleEnd: new Date(Math.max(monthEnd, weekEnd)),
  };
}

export async function loadTransactionHistory(request, since, signal) {
  const transactions = [];
  const seen = new Set();
  let page = 0;
  while (true) {
    signal?.throwIfAborted();
    const response = await request({
      page,
      size: 100,
      sort: "dataCriacao,desc",
    });
    if (response.status === 204) break;
    const data = response.data;
    const items = Array.isArray(data) ? data : data?.content;
    if (!Array.isArray(items))
      throw new Error("Resposta inválida da listagem de transações.");
    if (
      !Array.isArray(data) &&
      data.number != null &&
      Number(data.number) !== page
    ) {
      throw new Error(
        "A paginação das transações não corresponde à página solicitada.",
      );
    }
    for (const item of items) {
      if (item.id != null && seen.has(String(item.id))) continue;
      if (item.id != null) seen.add(String(item.id));
      if (item.dataCriacao && new Date(item.dataCriacao) >= since)
        transactions.push(item);
    }
    const reachedStart = items.some(
      (item) => item.dataCriacao && new Date(item.dataCriacao) < since,
    );
    if (
      !items.length ||
      reachedStart ||
      Array.isArray(data) ||
      data.last === true
    )
      break;
    if (Number.isFinite(data.totalPages) && page + 1 >= data.totalPages) break;
    if (data.totalPages == null && items.length < Number(data.size ?? 100))
      break;
    page += 1;
  }
  return transactions;
}

export function summarizeFinances(transactions, now) {
  const ranges = dashboardRanges(now);
  const months = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 11 + index, 1);
    return {
      key: monthKey(date),
      mes: MONTHS[date.getMonth()],
      label: `${MONTHS[date.getMonth()]}/${date.getFullYear()}`,
      incomeCents: 0,
      expenseCents: 0,
    };
  });
  const byMonth = new Map(months.map((item) => [item.key, item]));
  for (const transaction of transactions) {
    if (!transaction.dataCriacao) continue;
    const date = new Date(transaction.dataCriacao);
    const bucket = byMonth.get(monthKey(date));
    if (!bucket) continue;
    if (transaction.tipo === "ENTRADA")
      bucket.incomeCents += cents(transaction.valor);
    if (transaction.tipo === "SAIDA")
      bucket.expenseCents += cents(transaction.valor);
  }
  const current = byMonth.get(monthKey(ranges.monthStart));
  const previous = byMonth.get(monthKey(ranges.previousMonthStart));
  const profitCents = current.incomeCents - current.expenseCents;
  const previousProfitCents = previous.incomeCents - previous.expenseCents;
  return {
    profit: profitCents / 100,
    previousProfit: previousProfitCents / 100,
    profitChange:
      previousProfitCents === 0
        ? profitCents === 0
          ? 0
          : null
        : ((profitCents - previousProfitCents) /
            Math.abs(previousProfitCents)) *
          100,
    revenue: months.map((item) => ({
      key: item.key,
      mes: item.mes,
      label: item.label,
      Ganhos: item.incomeCents / 100,
    })),
  };
}

export function summarizeSchedule(sessions, now) {
  const { monthStart, monthEnd, previousMonthStart, weekStart, weekEnd } =
    dashboardRanges(now);
  const active = sessions.filter((item) => item.status !== "CANCELADO");
  const inPeriod = (item, start, end) =>
    new Date(item.inicio) >= start && new Date(item.inicio) < end;
  const count = active.filter((item) =>
    inPeriod(item, monthStart, monthEnd),
  ).length;
  const previousCount = active.filter((item) =>
    inPeriod(item, previousMonthStart, monthStart),
  ).length;
  const intervals = active
    .map((item) => [
      Math.max(new Date(item.inicio), weekStart),
      Math.min(new Date(item.fim), weekEnd),
    ])
    .filter(
      ([start, end]) =>
        Number.isFinite(start) && Number.isFinite(end) && end > start,
    )
    .sort((a, b) => a[0] - b[0]);
  let busyMs = 0;
  let previousEnd = weekStart.getTime();
  for (const [start, end] of intervals) {
    busyMs += Math.max(0, end - Math.max(start, previousEnd));
    previousEnd = Math.max(previousEnd, end);
  }
  const capacityHours = (weekEnd - weekStart) / 3_600_000;
  return {
    count,
    previousCount,
    change: count - previousCount,
    busyHours: busyMs / 3_600_000,
    capacityHours,
    occupancy: Math.min(100, (busyMs / (weekEnd - weekStart)) * 100),
  };
}

export function nextDashboardSession(sessions, now) {
  const tomorrow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
  );
  return (
    sessions
      .filter(
        (item) =>
          item.id != null &&
          item.status !== "CANCELADO" &&
          new Date(item.inicio) < tomorrow &&
          new Date(item.fim) > now,
      )
      .sort((a, b) => new Date(a.inicio) - new Date(b.inicio))[0] ?? null
  );
}

export function criticalStock(products, now) {
  return products
    .flatMap((product) => {
      const items = Array.isArray(product.itens) ? product.itens : [];
      const active = items.filter(
        (item) =>
          item.seAtivo === true && item.ativo !== false && !item.dataSaida,
      );
      const expired = active.filter(
        (item) => item.dataValidade && new Date(item.dataValidade) < now,
      ).length;
      const quantity = active.length - expired;
      const minimum = Math.max(0, Number(product.qtdMinAlerta) || 0);
      if (quantity > minimum) return [];
      return [
        {
          id: product.id,
          title: product.nome,
          quantity,
          severity:
            quantity === 0 || quantity <= minimum / 2 ? "critical" : "warning",
          status: quantity === 0 ? "Esgotado" : "Estoque baixo",
          description: `${quantity} unidade${quantity === 1 ? "" : "s"} disponíve${quantity === 1 ? "l" : "is"} · mínimo: ${minimum}.${expired ? ` ${expired} vencida${expired === 1 ? "" : "s"}.` : ""}`,
          to: `/estoque/${product.id}/adicionar`,
        },
      ];
    })
    .sort(
      (a, b) =>
        Number(a.severity === "warning") - Number(b.severity === "warning") ||
        a.quantity - b.quantity ||
        a.title.localeCompare(b.title, "pt-BR"),
    );
}

export function sessionMaterialNames(items, products) {
  const names = new Set();
  let unidentified = 0;
  const nameByItem = new Map(
    products.flatMap((product) =>
      (product.itens ?? []).map((item) => [String(item.id), product.nome]),
    ),
  );
  for (const item of items) {
    const name =
      nameByItem.get(String(item.id)) ?? item.nomeProduto ?? item.produto?.nome;
    if (name) names.add(name);
    else unidentified += 1;
  }
  if (unidentified)
    names.add(
      `${unidentified} ite${unidentified === 1 ? "m vinculado" : "ns vinculados"}`,
    );
  return [...names].join(" · ") || "Nenhum material vinculado";
}
