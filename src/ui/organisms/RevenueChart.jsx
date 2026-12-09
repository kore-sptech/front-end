import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency } from "../../utils/formatters";
import { useReducedMotion } from "../../hooks/useReducedMotion";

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

const BAR = "#0db8d2";
const BAR_CURRENT = "#48dcfc";

/**
 * Organism: gráfico de barras de ganhos por mês, destacando o mês atual.
 *
 * @param {object} props
 * @param {Array<{mes: string, Ganhos: number}>} props.data Série exibida.
 */
export default function RevenueChart({ data = [] }) {
  const reducedMotion = useReducedMotion();
  const currentMonth = MONTHS[new Date().getMonth()];
  const currentKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;

  return (
    <div
      className="dashboard-revenue-chart"
      role="img"
      aria-label={`Receita por mês: ${data.map((item) => `${item.mes}: ${formatCurrency(item.Ganhos)}`).join("; ")}`}
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart
          data={data}
          margin={{ top: 16, right: 0, bottom: 0, left: 0 }}
          barCategoryGap="40%"
        >
          <XAxis
            dataKey="mes"
            axisLine={false}
            tickLine={false}
            tickFormatter={(value) => value.toUpperCase()}
            tick={{ fill: "#e0e8f1", fontSize: 10 }}
            interval={0}
          />
          <CartesianGrid vertical={false} stroke="rgba(148, 163, 184, 0.16)" />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={44}
            tickCount={5}
            tickFormatter={(value) =>
              new Intl.NumberFormat("pt-BR", {
                notation: "compact",
                maximumFractionDigits: 1,
              }).format(value)
            }
            tick={{ fill: "#a7b5c9", fontSize: 10 }}
          />
          <Tooltip
            cursor={false}
            contentStyle={{
              backgroundColor: "#0b1e34",
              border: "1px solid #16435a",
              boxShadow: "none",
              borderRadius: "10px",
            }}
            itemStyle={{ color: "#FFFFFF", fontWeight: "bold" }}
            labelStyle={{ color: "#FFFFFF" }}
            formatter={(value) => [formatCurrency(value), "Receita"]}
            labelFormatter={(label, payload) =>
              payload[0]?.payload?.label ?? label
            }
          />

          <Bar
            dataKey="Ganhos"
            radius={[7, 7, 0, 0]}
            maxBarSize={58}
            isAnimationActive={!reducedMotion}
            animationDuration={650}
            animationEasing="ease-out"
          >
            {data.map((entry, index) => (
              <Cell
                key={entry.key ?? `${entry.mes}-${index}`}
                fill={
                  (
                    entry.key
                      ? entry.key === currentKey
                      : entry.mes === currentMonth
                  )
                    ? BAR_CURRENT
                    : BAR
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
