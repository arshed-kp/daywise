"use client";

import { useState } from "react";
import { Calculator, TrendingUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCurrency } from "@/lib/utils";

export function InvestmentCalculators({ currency }: { currency: string }) {
  const [sipMonthly, setSipMonthly] = useState("5000");
  const [sipRate, setSipRate] = useState("12");
  const [sipYears, setSipYears] = useState("10");

  const [principal, setPrincipal] = useState("100000");
  const [compoundRate, setCompoundRate] = useState("8");
  const [compoundYears, setCompoundYears] = useState("10");
  const [frequency, setFrequency] = useState("4");

  const monthly = Math.max(0, Number(sipMonthly) || 0);
  const annualRate = Math.max(0, Number(sipRate) || 0);
  const years = Math.max(0, Number(sipYears) || 0);
  const months = Math.round(years * 12);
  const monthlyRate = annualRate / 100 / 12;
  const sipInvested = monthly * months;
  const sipMaturity =
    monthlyRate > 0
      ? monthly *
        ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate) *
        (1 + monthlyRate)
      : sipInvested;
  const sipReturns = sipMaturity - sipInvested;

  const base = Math.max(0, Number(principal) || 0);
  const cRate = Math.max(0, Number(compoundRate) || 0);
  const cYears = Math.max(0, Number(compoundYears) || 0);
  const times = Math.max(1, Number(frequency) || 1);
  const compoundMaturity =
    base * Math.pow(1 + cRate / 100 / times, times * cYears);
  const compoundInterest = compoundMaturity - base;

  return (
    <Tabs defaultValue="sip">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="sip">SIP calculator</TabsTrigger>
        <TabsTrigger value="compound">Compound interest</TabsTrigger>
      </TabsList>

      <TabsContent value="sip" className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="sip-monthly">Monthly investment</Label>
            <Input
              id="sip-monthly"
              type="number"
              min="0"
              value={sipMonthly}
              onChange={(event) => setSipMonthly(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sip-rate">Expected return %</Label>
            <Input
              id="sip-rate"
              type="number"
              min="0"
              step="0.1"
              value={sipRate}
              onChange={(event) => setSipRate(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sip-years">Years</Label>
            <Input
              id="sip-years"
              type="number"
              min="0"
              value={sipYears}
              onChange={(event) => setSipYears(event.target.value)}
            />
          </div>
        </div>
        <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-800">
            <Calculator className="h-3.5 w-3.5" />
            Estimated maturity
          </div>
          <p className="mt-2 text-2xl font-semibold text-navy-950">
            {formatCurrency(sipMaturity, currency, { maximumFractionDigits: 0 })}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-muted-foreground">Invested</p>
              <p className="mt-0.5 font-medium text-navy-950">
                {formatCurrency(sipInvested, currency, { maximumFractionDigits: 0 })}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Estimated returns</p>
              <p className="mt-0.5 font-medium text-emerald-700">
                {formatCurrency(sipReturns, currency, { maximumFractionDigits: 0 })}
              </p>
            </div>
          </div>
        </div>
      </TabsContent>

      <TabsContent value="compound" className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="compound-principal">Principal</Label>
            <Input
              id="compound-principal"
              type="number"
              min="0"
              value={principal}
              onChange={(event) => setPrincipal(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="compound-rate">Annual rate %</Label>
            <Input
              id="compound-rate"
              type="number"
              min="0"
              step="0.1"
              value={compoundRate}
              onChange={(event) => setCompoundRate(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="compound-years">Years</Label>
            <Input
              id="compound-years"
              type="number"
              min="0"
              value={compoundYears}
              onChange={(event) => setCompoundYears(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="compound-frequency">Compounds / year</Label>
            <Input
              id="compound-frequency"
              type="number"
              min="1"
              max="365"
              value={frequency}
              onChange={(event) => setFrequency(event.target.value)}
            />
          </div>
        </div>
        <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-800">
            <TrendingUp className="h-3.5 w-3.5" />
            Future value
          </div>
          <p className="mt-2 text-2xl font-semibold text-navy-950">
            {formatCurrency(compoundMaturity, currency, { maximumFractionDigits: 0 })}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-muted-foreground">Principal</p>
              <p className="mt-0.5 font-medium text-navy-950">
                {formatCurrency(base, currency, { maximumFractionDigits: 0 })}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Interest earned</p>
              <p className="mt-0.5 font-medium text-emerald-700">
                {formatCurrency(compoundInterest, currency, { maximumFractionDigits: 0 })}
              </p>
            </div>
          </div>
        </div>
      </TabsContent>
      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        These are mathematical estimates, not investment advice. DAYWISE does not
        fetch live market data.
      </p>
    </Tabs>
  );
}
