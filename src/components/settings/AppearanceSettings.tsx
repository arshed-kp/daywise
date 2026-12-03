"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const themes = [
  { value: "system", label: "System", description: "Match your OS preference", icon: Monitor },
  { value: "light", label: "Light", description: "Always use light mode", icon: Sun },
  { value: "dark", label: "Dark", description: "Always use dark mode", icon: Moon }
];

export function AppearanceSettings() {
  const { theme, setTheme } = useTheme();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Moon className="h-4 w-4 text-yellow-600" />
          Appearance
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Choose how DAYWISE looks. System follows your OS setting.
        </p>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {themes.map((t) => {
            const Icon = t.icon;
            return (
              <label
                key={t.value}
                className="flex items-center gap-3 rounded-xl border p-3 transition-colors hover:bg-muted/50 cursor-pointer"
              >
                <input
                  type="radio"
                  name="theme"
                  value={t.value}
                  checked={theme === t.value}
                  onChange={() => setTheme(t.value as "light" | "dark" | "system")}
                  className="sr-only"
                />
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-yellow-100 text-yellow-700">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-navy-950">{t.label}</p>
                  <p className="text-xs text-muted-foreground">{t.description}</p>
                </div>
              </label>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}