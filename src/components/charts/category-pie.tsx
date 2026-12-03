"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatCurrency } from "@/lib/utils";

const COLORS = ["#32669d", "#60a5fa", "#93c5fd", "#7dd3fc", "#a5b4fc", "#fbbf24", "#f9a8d4"];

export function CategoryPie({
  data,
  currency
}: {
  data: { name: string; value: number }[];
  currency: string;
}) {
  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={54}
            outerRadius={82}
            paddingAngle={2}
            strokeWidth={0}
            isAnimationActive={false}
          >
            {data.map((entry, index) => (
              <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: "1px solid #e2e8f0",
              boxShadow: "0 8px 24px rgba(15, 23, 42, 0.08)",
              fontSize: 12
            }}
            formatter={(value) => formatCurrency(Number(value), currency)}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
