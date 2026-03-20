/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

/**
 * Calculary — Stock Strategy Builder
 * 3-column layout: Ticker sidebar | Chart area | Config panel
 */

import {
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
  type InputHTMLAttributes,
  useMemo,
} from "react";
import {
  Search,
  X,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Plus,
  Lock,
  FlaskConical,
  BarChart2,
  Loader2,
  AlertCircle,
  Check,
  Zap,
  RefreshCw,
  TrendingUp,
  Activity,
  AlertTriangle,
} from "lucide-react";
import { ALL_STOCKS } from "./constants";
// import { ChartPoint, ExperimentResult } from "../experiments/types";

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTS & TYPES
// ─────────────────────────────────────────────────────────────────────────────

const API = process.env.NEXT_PUBLIC_API_URL;

type ToolId = "rsi" | "sma" | "ema" | "macd" | "bollinger" | "stochastic";
type RuleType = "entry" | "exit";
type Operator = "cross_above" | "cross_below" | "greater_than" | "less_than";
type RiskMethod = "volatility" | "atr" | "drawdown";
type RunMode = "run" | "backtest";

interface APIRule {
  id: string;
  tool: ToolId;
  type: RuleType;
  operator: Operator;
  lhs: string;
  rhs: number | string;
  protected: boolean;
}

// The global strategy state that drives the payload
interface Strategy {
  initialInvestment: number;
  ticker: string;
  tool: ToolId;
  startDate: string;
  endDate: string;
  // Tool-specific config
  rsiPeriod: number;
  smaPeriod: number;
  emaSpan: number;
  macdFast: number;
  macdSlow: number;
  macdSignal: number;
  bollPeriod: number;
  bollStdDev: number;
  stochK: number;
  stochD: number;
  // Rules
  useRules: string[];
  // Score
  score: boolean;
  maxCapital: number | null;
  // Risk
  risk: boolean;
  riskMethod: RiskMethod;
  targetRisk: number | null;
  riskWindow: number | null;
  maxDrawdown: number | null;
}

interface RunResult {
  plot: string; // base64 PNG
  raw: { results: Record<string, unknown>[] }; // full API response
}

interface ChartPoint {
  date: string;
  price: number;
  entry?: boolean;
  exit?: boolean;
}

interface ExperimentResult {
  totalReturn: number;
  winRate: number;
  totalTrades: number;
  avgHoldDays: number;
  bestTrade: number;
  worstTrade: number;
  sharpeRatio: number;
  maxDrawdown: number;
  finalValue: number;
  benchmarkReturn?: number; // SPY return for comparison
}

// ─────────────────────────────────────────────────────────────────────────────
// DEFAULTS
// ─────────────────────────────────────────────────────────────────────────────

const DEFAULT_STRATEGY: Strategy = {
  initialInvestment: 100000,
  ticker: "",
  tool: "rsi",
  startDate: "2020-01-01",
  endDate: "2023-01-01",
  rsiPeriod: 14,
  smaPeriod: 50,
  emaSpan: 20,
  macdFast: 12,
  macdSlow: 26,
  macdSignal: 9,
  bollPeriod: 20,
  bollStdDev: 2,
  stochK: 14,
  stochD: 3,
  useRules: [],
  score: false,
  maxCapital: null,
  risk: false,
  riskMethod: "volatility",
  targetRisk: null,
  riskWindow: null,
  maxDrawdown: null,
};

const TOOL_LABELS: Record<ToolId, string> = {
  rsi: "RSI",
  sma: "SMA",
  ema: "EMA",
  macd: "MACD",
  bollinger: "Bollinger",
  stochastic: "Stochastic",
};

// LHS is auto-set per tool (not user-editable)
const TOOL_LHS: Record<ToolId, string> = {
  rsi: "RSI",
  sma: "Close",
  ema: "Close",
  macd: "MACD",
  bollinger: "Close",
  stochastic: "%K",
};

const OPERATORS: { value: Operator; label: string }[] = [
  { value: "cross_above", label: "Crosses above" },
  { value: "cross_below", label: "Crosses below" },
  { value: "greater_than", label: "Greater than" },
  { value: "less_than", label: "Less than" },
];

const POPULAR: ToolId[] = []; // compiler needs ToolId elsewhere; this is string[]
const POPULAR_TICKERS = [
  "AAPL",
  "MSFT",
  "NVDA",
  "TSLA",
  "AMZN",
  "GOOGL",
  "META",
  "JPM",
  "NFLX",
  "AMD",
];

const RISK_METHODS: { value: RiskMethod; label: string }[] = [
  { value: "volatility", label: "Volatility-based" },
  { value: "atr", label: "ATR-based" },
  { value: "drawdown", label: "Drawdown dampening" },
];

// ─────────────────────────────────────────────────────────────────────────────
// PAYLOAD BUILDER
// ─────────────────────────────────────────────────────────────────────────────

function buildConfig(s: Strategy): Record<string, number> {
  switch (s.tool) {
    case "rsi":
      return { period: s.rsiPeriod };
    case "sma":
      return { period: s.smaPeriod };
    case "ema":
      return { period: s.emaSpan };
    case "macd":
      return {
        fast_period: s.macdFast,
        slow_period: s.macdSlow,
        signal_period: s.macdSignal,
      };
    case "bollinger":
      return { period: s.bollPeriod, std_dev: s.bollStdDev };
    case "stochastic":
      return { k_period: s.stochK, d_period: s.stochD };
  }
}

function buildPayload(s: Strategy): Record<string, unknown> {
  const p: Record<string, unknown> = {
    ticker: s.ticker,
    tool: s.tool,
    start_date: s.startDate,
    end_date: s.endDate,
    config: buildConfig(s),
  };
  if (s.initialInvestment) p.initial_capital = s.initialInvestment;
  if (s.useRules.length > 0) p.use_rules = s.useRules;
  if (s.score) p.score = true;
  if (s.score && s.maxCapital) p.max_capital = s.maxCapital;
  if (s.risk) {
    p.risk = true;
    if (s.riskMethod !== "volatility") p.risk_method = s.riskMethod;
    if (s.riskMethod === "volatility" && s.targetRisk)
      p.target_risk = s.targetRisk;
    if (s.riskMethod === "atr" && s.riskWindow) p.risk_window = s.riskWindow;
    if (s.riskMethod === "drawdown" && s.maxDrawdown)
      p.max_drawdown = s.maxDrawdown;
  }
  return p;
}

// ─────────────────────────────────────────────────────────────────────────────
// ── INPUTS COMPONENTS ────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

// Shared field wrapper: label + children + help/error
function Field({
  label,
  help,
  error,
  children,
}: {
  label?: string;
  help?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      {label && (
        <label className="text-xs font-semibold text-[#999] uppercase tracking-wider">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs text-[#e07070] leading-relaxed">{error}</p>
      ) : help ? (
        <p className="text-xs text-[#bbb] leading-relaxed">{help}</p>
      ) : null}
    </div>
  );
}

const inputBase =
  "w-full bg-white border border-[#e8e8e8] rounded-xl px-3.5 py-2.5 text-sm text-[#333] " +
  "placeholder-[#ccc] outline-none transition-colors focus:border-[#aac4e0] " +
  "disabled:bg-[#f8f8f8] disabled:text-[#bbb] disabled:cursor-not-allowed";

function TextInput({
  label,
  help,
  error,
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  help?: string;
  error?: string;
}) {
  return (
    <Field label={label} help={help} error={error}>
      <input
        {...props}
        className={`${inputBase} ${
          error ? "border-[#f5c0c0]" : ""
        } ${className}`}
        style={{ boxShadow: "inset 0 1px 2px rgba(0,0,0,0.03)" }}
      />
    </Field>
  );
}

function NumberInput({
  label,
  help,
  error,
  prefix,
  suffix,
  value,
  onChange,
  ...rest
}: {
  label?: string;
  help?: string;
  error?: string;
  prefix?: string;
  suffix?: string;
  value: number | null;
  onChange: (v: number | null) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <Field label={label} help={help} error={error}>
      <div
        className={`flex items-center bg-white border rounded-xl overflow-hidden transition-colors ${
          error
            ? "border-[#f5c0c0]"
            : "border-[#e8e8e8] focus-within:border-[#aac4e0]"
        }`}
        style={{ boxShadow: "inset 0 1px 2px rgba(0,0,0,0.03)" }}
      >
        {prefix && (
          <span className="px-3 py-2.5 text-sm text-[#bbb] border-r border-[#f0f0f0] bg-[#fafafa] select-none">
            {prefix}
          </span>
        )}
        <input
          type="number"
          value={value ?? ""}
          onChange={(e) =>
            onChange(e.target.value === "" ? null : parseFloat(e.target.value))
          }
          {...rest}
          className="flex-1 px-3.5 py-2.5 text-sm text-[#333] font-mono outline-none bg-transparent placeholder-[#ccc]"
        />
        {suffix && (
          <span className="px-3 py-2.5 text-sm text-[#bbb] border-l border-[#f0f0f0] bg-[#fafafa] select-none">
            {suffix}
          </span>
        )}
      </div>
    </Field>
  );
}

function SelectInput({
  label,
  help,
  error,
  value,
  options,
  onChange,
  disabled,
}: {
  label?: string;
  help?: string;
  error?: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <Field label={label} help={help} error={error}>
      <div ref={ref} className="relative">
        <button
          type="button"
          disabled={disabled}
          onClick={() => !disabled && setOpen((v) => !v)}
          className={`w-full flex items-center justify-between px-3.5 py-2.5 bg-white border rounded-xl text-sm transition-colors ${
            disabled
              ? "border-[#eee] text-[#bbb] cursor-not-allowed bg-[#fafafa]"
              : open
              ? "border-[#aac4e0] text-[#333]"
              : "border-[#e8e8e8] text-[#333] hover:border-[#d0d0d0] cursor-pointer"
          }`}
          style={{ boxShadow: "inset 0 1px 2px rgba(0,0,0,0.03)" }}
        >
          <span className={current ? "text-[#333]" : "text-[#ccc]"}>
            {current?.label ?? "Select…"}
          </span>
          <ChevronDown
            size={13}
            className={`text-[#bbb] shrink-0 transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>

        {open && (
          <div
            className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-xl z-50 overflow-hidden border border-[#ebebeb]"
            style={{
              boxShadow:
                "0 8px 30px rgba(0,0,0,0.10), 0 2px 8px rgba(0,0,0,0.06)",
            }}
          >
            {options.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                className={`w-full text-left px-3.5 py-2.5 text-sm transition-colors ${
                  o.value === value
                    ? "bg-[#edf4fc] text-[#4a7ab0] font-medium"
                    : "text-[#444] hover:bg-[#f8f8f8]"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </Field>
  );
}

function Toggle({
  label,
  help,
  checked,
  onChange,
}: {
  label?: string;
  help?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <Field label={label} help={help}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className="flex items-center gap-3 w-fit cursor-pointer group"
      >
        <div
          className={`w-10 h-[22px] rounded-full transition-colors duration-200 relative shrink-0 ${
            checked ? "bg-[#6090c0]" : "bg-[#ddd]"
          }`}
        >
          <div
            className={`absolute top-[3px] w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${
              checked ? "translate-x-[22px]" : "translate-x-[3px]"
            }`}
          />
        </div>
        <span
          className={`text-sm transition-colors ${
            checked ? "text-[#4a7ab0] font-medium" : "text-[#888]"
          }`}
        >
          {checked ? "Enabled" : "Disabled"}
        </span>
      </button>
    </Field>
  );
}

function SliderInput({
  label,
  help,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label?: string;
  help?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <Field label={label} help={help}>
      <div className="flex items-center gap-3">
        <div className="flex-1 relative h-[6px] rounded-full bg-[#eee]">
          <div
            className="absolute left-0 top-0 h-full rounded-full bg-[#6090c0] transition-all"
            style={{ width: `${Math.min(pct, 100)}%` }}
          />
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={Math.min(value, max)}
            onChange={(e) => onChange(Number(e.target.value) || 0)}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </div>
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => {
            const n = parseFloat(e.target.value);

            if (!isNaN(n)) {
              onChange(n);
            } else onChange(0);
          }}
          className="w-16 border border-[#e8e8e8] rounded-lg px-2 py-1.5 text-xs font-mono text-[#444] text-center outline-none focus:border-[#aac4e0] bg-white"
        />
      </div>
    </Field>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ── LAYOUT COMPONENTS ────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

function Section({
  title,
  accent = "#6090c0",
  badge,
  children,
  defaultOpen = false,
}: {
  title: string;
  accent?: string;
  badge?: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div
      className="border border-[#efefef] rounded-2xl bg-white"
      style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-[#fafafa] transition-colors"
      >
        <span
          className="w-[3px] h-[18px] rounded-full shrink-0"
          style={{ background: accent }}
        />
        <span className="text-sm font-semibold text-[#2a2a2a] flex-1">
          {title}
        </span>
        {badge && (
          <span
            className="text-xs px-2 py-0.5 rounded-full font-medium"
            style={{ background: `${accent}18`, color: accent }}
          >
            {badge}
          </span>
        )}
        {open ? (
          <ChevronUp size={14} className="text-[#ccc] shrink-0" />
        ) : (
          <ChevronDown size={14} className="text-[#ccc] shrink-0" />
        )}
      </button>
      {open && (
        <div className="px-4 pb-5 pt-2 border-t border-[#f5f5f5] flex flex-col gap-4">
          {children}
        </div>
      )}
    </div>
  );
}

function Toast({ msg, ok }: { msg: string; ok: boolean }) {
  return (
    <div
      className={`fixed bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2.5 px-4 py-3 rounded-2xl text-sm font-medium z-50 transition-all ${
        ok ? "bg-[#222d22] text-[#80d090]" : "bg-[#2d2222] text-[#e08888]"
      }`}
      style={{ boxShadow: "0 8px 28px rgba(0,0,0,0.25)" }}
    >
      {ok ? <Check size={14} /> : <AlertTriangle size={14} />}
      {msg}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ── SECTION CONTENTS ─────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────

// Indicators section
function IndicatorsSection({
  s,
  set,
}: {
  s: Strategy;
  set: (p: Partial<Strategy>) => void;
}) {
  const toolOptions = (Object.entries(TOOL_LABELS) as [ToolId, string][]).map(
    ([v, l]) => ({ value: v, label: l })
  );

  return (
    <Section
      title="Indicators"
      accent="#6090c0"
      badge={TOOL_LABELS[s.tool]}
      defaultOpen
    >
      <SelectInput
        label="Tool"
        value={s.tool}
        options={toolOptions}
        onChange={(v) => set({ tool: v as ToolId, useRules: [] })}
      />

      {/* Tool-specific config */}
      {s.tool === "rsi" && (
        <SliderInput
          label="Period"
          value={s.rsiPeriod}
          min={2}
          max={50}
          onChange={(v) => set({ rsiPeriod: v })}
        />
      )}
      {s.tool === "sma" && (
        <SliderInput
          label="Period"
          value={s.smaPeriod}
          min={5}
          max={200}
          onChange={(v) => set({ smaPeriod: v })}
        />
      )}
      {s.tool === "ema" && (
        <SliderInput
          label="Span"
          value={s.emaSpan}
          min={5}
          max={200}
          onChange={(v) => set({ emaSpan: v })}
        />
      )}
      {s.tool === "macd" && (
        <>
          <SliderInput
            label="Fast period"
            value={s.macdFast}
            min={2}
            max={50}
            onChange={(v) => set({ macdFast: v })}
          />
          <SliderInput
            label="Slow period"
            value={s.macdSlow}
            min={5}
            max={100}
            onChange={(v) => set({ macdSlow: v })}
          />
          <SliderInput
            label="Signal period"
            value={s.macdSignal}
            min={2}
            max={50}
            onChange={(v) => set({ macdSignal: v })}
          />
        </>
      )}
      {s.tool === "bollinger" && (
        <>
          <SliderInput
            label="Period"
            value={s.bollPeriod}
            min={5}
            max={100}
            onChange={(v) => set({ bollPeriod: v })}
          />
          <SliderInput
            label="Std Dev"
            value={s.bollStdDev}
            min={0.5}
            max={5}
            step={0.5}
            onChange={(v) => set({ bollStdDev: v })}
          />
        </>
      )}
      {s.tool === "stochastic" && (
        <>
          <SliderInput
            label="%K period"
            value={s.stochK}
            min={2}
            max={50}
            onChange={(v) => set({ stochK: v })}
          />
          <SliderInput
            label="%D period"
            value={s.stochD}
            min={2}
            max={20}
            onChange={(v) => set({ stochD: v })}
          />
        </>
      )}
    </Section>
  );
}

// Rules section
function RulesSection({
  s,
  set,
  rules,
  onRefresh,
}: {
  s: Strategy;
  set: (p: Partial<Strategy>) => void;
  rules: APIRule[];
  onRefresh: () => void;
}) {
  const [showModal, setShowModal] = useState(false);

  const toolRules = rules.filter((r) => r.tool?.toLowerCase() === s.tool);
  const selectedCount = s.useRules.length;

  function toggleRule(id: string) {
    set({
      useRules: s.useRules.includes(id)
        ? s.useRules.filter((r) => r !== id)
        : [...s.useRules, id],
    });
  }

  function handleCreated(rule: APIRule) {
    setShowModal(false);
    onRefresh();
    set({ useRules: [...s.useRules, rule.id] });
  }

  return (
    <Section
      title="Rules"
      accent="#4caf82"
      badge={selectedCount > 0 ? `${selectedCount} selected` : undefined}
      defaultOpen
    >
      {toolRules.length === 0 ? (
        <p className="text-xs text-[#ccc] text-center py-3">
          No rules for{" "}
          <span className="font-mono font-semibold">{TOOL_LABELS[s.tool]}</span>
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {toolRules.map((rule) => {
            const isOn = s.useRules.includes(rule.id);
            const opLabel =
              OPERATORS.find(
                (o) => o.value === rule.operator
              )?.label.toLowerCase() ?? rule.operator;
            const rhsDisplay =
              typeof rule.rhs === "number"
                ? rule.rhs
                : String(rule.rhs).replace("_", " ");
            return (
              <button
                key={rule.id}
                type="button"
                onClick={() => toggleRule(rule.id)}
                className={`flex cursor-pointer items-start gap-3 px-3.5 py-3 rounded-xl border text-left transition-all ${
                  isOn
                    ? "border-[#b8d8c0] bg-[#f2faf5]"
                    : "border-[#ebebeb] hover:border-[#d8d8d8] bg-white"
                }`}
              >
                {/* Checkbox */}
                <div
                  className={`w-4 h-4 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                    isOn ? "bg-[#4caf82] border-[#4caf82]" : "border-[#ddd]"
                  }`}
                >
                  {isOn && (
                    <Check size={9} className="text-white" strokeWidth={3} />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  {/* Type badge + lock */}
                  <div className="flex items-center gap-1.5 mb-1">
                    <span
                      className={`text-xs font-semibold px-1.5 py-0.5 rounded-full ${
                        rule.type === "entry"
                          ? "bg-[#e8f5ee] text-[#4caf82]"
                          : "bg-[#fdeaea] text-[#e07070]"
                      }`}
                    >
                      {rule.type === "entry" ? "▲ Entry" : "▼ Exit"}
                    </span>
                    {rule.protected && (
                      <Lock size={9} className="text-[#ccc]" />
                    )}
                  </div>
                  {/* Expression */}
                  <div className="text-xs font-mono text-[#666]">
                    {rule.lhs} <span className="text-[#aaa]">{opLabel}</span>{" "}
                    {rhsDisplay}
                  </div>
                  {/* ID */}
                  {/* <div className="text-xs text-[#c0c0c0] mt-0.5 truncate">
                    {rule.id}
                  </div> */}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 [&>button]:cursor-pointer">
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl bg-[#edf9f2] text-[#4caf82] hover:bg-[#e0f4ea] transition-colors font-medium"
        >
          <Plus size={11} /> Create rule
        </button>
        <button
          type="button"
          onClick={onRefresh}
          className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl bg-[#f5f5f5] text-[#999] hover:bg-[#eeeeee] transition-colors"
        >
          <RefreshCw size={11} /> Refresh
        </button>
        {selectedCount > 0 && (
          <button
            type="button"
            onClick={() => set({ useRules: [] })}
            className="ml-auto flex-1 text-xs text-[#ccc] hover:text-[#999] transition-colors"
          >
            Clear all
          </button>
        )}
      </div>

      {showModal && (
        <CreateRuleModal
          tool={s.tool}
          onClose={() => setShowModal(false)}
          onCreated={handleCreated}
        />
      )}
    </Section>
  );
}

// Score section
function ScoreSection({
  s,
  set,
}: {
  s: Strategy;
  set: (p: Partial<Strategy>) => void;
}) {
  return (
    <Section title="Score" accent="#e0a040" badge={s.score ? "On" : undefined}>
      <Toggle
        label="Signal confidence scoring"
        help="Weighs signal strength before triggering trades. Weaker signals are filtered out."
        checked={s.score}
        onChange={(v) => set({ score: v })}
      />
      {s.score && (
        <NumberInput
          label="Max capital"
          help="Optional. Omit to use default allocation."
          prefix="$"
          value={s.maxCapital}
          onChange={(v) => set({ maxCapital: v })}
          placeholder="e.g. 100000"
          min={0}
        />
      )}
    </Section>
  );
}

// Risk section
function RiskSection({
  s,
  set,
}: {
  s: Strategy;
  set: (p: Partial<Strategy>) => void;
}) {
  return (
    <Section
      title="Risk"
      accent="#e07070"
      badge={s.risk ? s.riskMethod : undefined}
    >
      <Toggle
        label="Position size risk management"
        checked={s.risk}
        onChange={(v) => set({ risk: v })}
      />
      {s.risk && (
        <>
          <SelectInput
            label="Method"
            value={s.riskMethod}
            options={RISK_METHODS}
            onChange={(v) => set({ riskMethod: v as RiskMethod })}
          />
          {s.riskMethod === "volatility" && (
            <NumberInput
              label="Target risk"
              help="Optional. e.g. 0.02 for 2% volatility target."
              value={s.targetRisk}
              onChange={(v) => set({ targetRisk: v })}
              placeholder="e.g. 0.02"
              step={0.005}
              min={0}
            />
          )}
          {s.riskMethod === "atr" && (
            <NumberInput
              label="Risk window"
              help="ATR lookback window in days."
              value={s.riskWindow}
              onChange={(v) => set({ riskWindow: v })}
              placeholder="e.g. 14"
              min={1}
            />
          )}
          {s.riskMethod === "drawdown" && (
            <NumberInput
              label="Max drawdown"
              help="e.g. 0.20 for 20% max drawdown dampening."
              value={s.maxDrawdown}
              onChange={(v) => set({ maxDrawdown: v })}
              placeholder="e.g. 0.20"
              step={0.05}
              min={0}
            />
          )}
        </>
      )}
    </Section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CREATE RULE MODAL
// ─────────────────────────────────────────────────────────────────────────────

function CreateRuleModal({
  tool,
  onClose,
  onCreated,
}: {
  tool: ToolId;
  onClose: () => void;
  onCreated: (rule: APIRule) => void;
}) {
  const [ruleType, setRuleType] = useState<RuleType>("entry");
  const [operator, setOperator] = useState<Operator>("cross_above");
  const [rhs, setRhs] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const trimmed = rhs.trim();
    if (!trimmed) {
      setError("RHS is required");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const rhsVal: number | string =
        !isNaN(parseFloat(trimmed)) && isFinite(+trimmed)
          ? parseFloat(trimmed)
          : trimmed;
      const res = await fetch(`${API}/rules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool,
          rule_type: ruleType,
          operator,
          lhs: TOOL_LHS[tool],
          rhs: rhsVal,
        }),
      });
      if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
      const created: APIRule = await res.json();
      onCreated(created);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  // Close on backdrop click
  function handleBackdrop(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 backdrop-blur-sm"
      onClick={handleBackdrop}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-sm mx-4 overflow-hidden"
        style={{ boxShadow: "0 24px 64px rgba(0,0,0,0.18)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#f0f0f0]">
          <div>
            <div className="text-sm font-bold text-[#2a2a2a]">
              Create new rule
            </div>
            <div className="text-xs text-[#bbb] mt-0.5">
              Tool:{" "}
              <span className="font-mono font-semibold text-[#6090c0]">
                {TOOL_LABELS[tool]}
              </span>
              {"  ·  "}
              LHS:{" "}
              <span className="font-mono font-semibold text-[#6090c0]">
                {TOOL_LHS[tool]}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#ccc] hover:text-[#888] transition-colors p-1"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-5 flex flex-col gap-4">
          <SelectInput
            label="Rule type"
            value={ruleType}
            options={[
              { value: "entry", label: "▲ Entry" },
              { value: "exit", label: "▼ Exit" },
            ]}
            onChange={(v) => setRuleType(v as RuleType)}
          />
          <SelectInput
            label="Operator"
            value={operator}
            options={OPERATORS.map((o) => ({ value: o.value, label: o.label }))}
            onChange={(v) => setOperator(v as Operator)}
          />
          {/* LHS display-only */}
          <div>
            <label className="text-xs font-semibold text-[#999] uppercase tracking-wider block mb-1.5">
              LHS
            </label>
            <div className="px-3.5 py-2.5 bg-[#f8f8f8] border border-[#ebebeb] rounded-xl text-sm font-mono text-[#aaa] flex items-center gap-2">
              {TOOL_LHS[tool]}
              <span className="text-xs text-[#d0d0d0]">(auto)</span>
            </div>
          </div>
          <TextInput
            label="RHS (threshold or series name)"
            value={rhs}
            onChange={(e) => setRhs(e.target.value)}
            placeholder="e.g. 30  or  Signal_Line"
            error={error ?? undefined}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
          />
        </div>

        {/* Footer */}
        <div className="px-5 pb-5 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-[#ebebeb] text-sm text-[#888] hover:bg-[#fafafa] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={saving || !rhs.trim()}
            className="flex-1 py-2.5 rounded-xl bg-[#6090c0] text-white text-sm font-semibold hover:bg-[#5080b0] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {saving && <Loader2 size={13} className="animate-spin" />}
            {saving ? "Saving…" : "Create rule"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// LEFT SIDEBAR — TICKER
// ─────────────────────────────────────────────────────────────────────────────

function TickerSidebar({
  ticker,
  onChange,
}: {
  ticker: string;
  onChange: (t: string) => void;
}) {
  const [query, setQuery] = useState(ticker);
  const inputRef = useRef<HTMLInputElement>(null);

  function commit(t: string) {
    const upper = t.trim().toUpperCase();
    if (upper) {
      onChange(upper);
      setQuery(upper);
    }
  }

  const results = useMemo(() => {
    return ALL_STOCKS.filter((s) => s.ticker?.includes(query)) || [];
  }, [query]);

  return (
    <aside className="flex flex-col h-full bg-white overflow-y-hidden border-r border-[#f0f0f0]">
      {/* Logo */}
      <div className="px-5 flex items-center py-4 border-b border-[#f5f5f5] h-18">
        <div className="flex items-center my-auto gap-2.5">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: "linear-gradient(135deg, #5888c8, #3eb898)" }}
          >
            <TrendingUp size={13} className="text-white" />
          </div>
          <span className="text-sm font-bold text-[#2a2a2a] tracking-tight">
            Calculary
          </span>
        </div>
      </div>

      {/* Search */}
      <div className="relative px-3.5 pt-4 pb-2 mb-2">
        <div className="relative">
          <Search
            size={13}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#ccc] pointer-events-none"
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) =>
              setQuery(e.target.value.toUpperCase().replace(/[^A-Z0-9.]/g, ""))
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") commit(query);
            }}
            placeholder="Search ticker…"
            className="w-full bg-[#f7f7f7] border border-[#ebebeb] rounded-xl pl-8 pr-3 py-2.5 text-sm font-mono text-[#333] placeholder-[#ccc] outline-none focus:border-[#c8d8ec] focus:bg-white transition-all"
            maxLength={10}
          />
        </div>
        {query && ticker !== query && (
          <div
            className="absolute top-full left-3.5 right-0 mt-1.5 bg-white rounded-xl overflow-hidden z-40"
            style={{ boxShadow: "0 8px 24px rgba(0,0,0,0.15)" }}
          >
            <button
              key={`new-${query}`}
              onClick={() => {
                onChange(query);
                setQuery("");
                // setOpen(false);
              }}
              className="w-full cursor-pointer flex items-center justify-between px-3 py-2.5 hover:bg-[#fafafa] transition-colors text-left"
            >
              <div className="text-xs text-[#6090c0]">
                use{" "}
                <span className="font-mono font-semibold text-xs">
                  &quot;{query}&quot;
                </span>
              </div>
            </button>
            {results.map((s) => (
              <button
                key={s.ticker}
                onClick={() => {
                  onChange(s.ticker);
                  setQuery("");
                }}
                className="w-full cursor-pointer flex items-center justify-between px-3 py-2.5 hover:bg-[#fafafa] transition-colors text-left"
              >
                <div>
                  <span className="font-mono font-semibold text-xs text-[#505050] tracking-wider">
                    {s.ticker}
                  </span>
                  <span className="text-xs text-[#b0b0b0] ml-2">{s.name}</span>
                </div>
                {/* <DayChange value={s.dayChange} /> */}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Active ticker card */}
      {ticker && (
        <div className="mx-3.5 mb-3 px-3.5 py-3 rounded-xl bg-[#edf4fc] border border-[#d0e4f4]">
          <div className="text-xs text-[#7090b8] mb-0.5 font-medium">
            Selected ticker
          </div>
          <div className="font-mono font-bold text-xl text-[#2a60a8] tracking-widest">
            {ticker}
          </div>
        </div>
      )}

      {/* Popular tickers */}
      <div className="px-3.5 pb-4 flex-1 overflow-y-auto">
        <div className="text-xs text-[#ccc] uppercase tracking-wider mb-2 font-semibold px-0.5">
          Popular
        </div>
        <div className="flex flex-col gap-0.5">
          {ALL_STOCKS.slice(0, 5).map((t) => (
            <button
              key={t.ticker}
              type="button"
              onClick={() => commit(t.ticker)}
              className={`flex cursor-pointer items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors ${
                ticker === t.ticker
                  ? "bg-[#edf4fc] text-[#4070b0]"
                  : "hover:bg-[#f5f5f5] text-[#555]"
              }`}
            >
              <span className="font-mono text-xs font-bold tracking-wider">
                {t.ticker}
              </span>
              {ticker === t.ticker && (
                <Check size={11} className="text-[#6090c0]" />
              )}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// RESULT CARD
// ─────────────────────────────────────────────────────────────────────────────

function RawJsonPanel({ data }: { data: Record<string, unknown> }) {
  const [open, setOpen] = useState(false);

  if (process.env.NODE_ENV !== "development") return null;

  // Truncate plot for display
  const display = { ...data };
  if (typeof display.plot === "string") {
    display.plot = `[base64 image · ${display.plot.length.toLocaleString()} chars]`;
  }
  return (
    <div className="border border-[#efefef] rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2 px-4 py-3 text-left hover:bg-[#fafafa] transition-colors"
      >
        <span className="text-xs font-mono text-[#c0c0c0]">
          Raw JSON response
        </span>
        <span className="ml-auto text-[#ccc]">
          {open ? <ChevronUp size={13} /> : <ChevronRight size={13} />}
        </span>
      </button>
      {open && (
        <div className="border-t border-[#f0f0f0] bg-[#181d27]">
          <pre className="px-4 py-4 text-xs text-[#6898c0] font-mono leading-relaxed overflow-auto max-h-72 whitespace-pre-wrap">
            {JSON.stringify(display, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

function ResultCard({
  loading,
  error,
  result,
  mode,
}: {
  loading: boolean;
  error: string | null;
  result: RunResult | null;
  mode: RunMode | null;
}) {
  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 min-h-[300px]">
        <div className="w-12 h-12 rounded-2xl bg-[#f0f0f0] flex items-center justify-center">
          <Loader2 size={20} className="animate-spin text-[#c0c0c0]" />
        </div>
        <p className="text-sm text-[#c0c0c0]">
          {mode === "backtest"
            ? "Running backtest…"
            : "Generating visualization…"}
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8 min-h-[300px]">
        <div className="flex items-start gap-3 bg-[#fff5f5] border border-[#f5dede] rounded-2xl px-5 py-4 max-w-lg w-full">
          <AlertCircle size={16} className="text-[#e07070] shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-semibold text-[#c04040] mb-1">
              Request failed
            </div>
            <div className="text-xs text-[#d08080] leading-relaxed font-mono break-all">
              {"Please verify your rules and try again."}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center p-10 min-h-[300px]">
        <div className="w-16 h-16 rounded-3xl bg-[#f5f5f5] flex items-center justify-center">
          <BarChart2 size={26} className="text-[#d8d8d8]" />
        </div>
        <div>
          <p className="text-sm font-semibold text-[#c8c8c8] mb-1.5">
            No results yet
          </p>
          <p className="text-xs text-[#d8d8d8] max-w-xs leading-relaxed">
            Select a ticker, configure your strategy, then click{" "}
            <strong className="text-[#b8b8b8]">Visualize</strong> or{" "}
            <strong className="text-[#b8b8b8]">Backtest</strong>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-5 flex flex-col gap-4">
      {/* Plot image */}
      <div
        className="rounded-2xl max-w-350 mx-auto overflow-hidden border border-[#efefef]"
        style={{ boxShadow: "0 2px 16px rgba(0,0,0,0.07)" }}
      >
        <img
          src={`data:image/png;base64,${result.plot}`}
          alt="Strategy visualization"
          className="w-full h-auto block"
          style={{ display: "block", maxWidth: "100%" }}
        />
      </div>

      {/* Collapsible raw JSON */}
      <RawJsonPanel data={result.raw} />
    </div>
  );
}

function ResultStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-[#c0c0c0] uppercase tracking-wider">
        {label}
      </span>
      <span className="text-sm text-[#606060] font-medium font-mono">
        {value}
      </span>
    </div>
  );
}

function ResultsSection({
  data: r,
  initialInvestment,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: Record<string, any>;
  initialInvestment: number;
}) {
  const summary = r.summary ?? {};
  const tradeStats = r.trade_stats ?? {};
  const equityCurve: { date: string; equity: number }[] = r.equity_curve ?? [];
  const trades: {
    entry_date: string;
    exit_date: string;
    return_pct: number;
  }[] = r.trades ?? [];

  // Map all trade returns to find best/worst
  const tradeReturns = trades.map((t) => t.return_pct);
  const bestTrade = tradeReturns.length ? Math.max(...tradeReturns) : 0;
  const worstTrade = tradeReturns.length ? Math.min(...tradeReturns) : 0;

  // Final portfolio value from last equity curve point
  const finalEquity = equityCurve.at(-1)?.equity ?? initialInvestment;

  const result: ExperimentResult = {
    totalReturn: parseFloat((summary.total_return_pct ?? 0).toFixed(2)),
    winRate: parseFloat((tradeStats.win_rate_pct ?? 0).toFixed(1)),
    totalTrades: tradeStats.num_trades ?? 0,
    avgHoldDays: parseFloat((tradeStats.avg_holding_days ?? 0).toFixed(1)),
    bestTrade: parseFloat(bestTrade.toFixed(2)),
    worstTrade: parseFloat(worstTrade.toFixed(2)),
    sharpeRatio: parseFloat((summary.sharpe ?? 0).toFixed(2)),
    maxDrawdown: parseFloat((summary.max_drawdown_pct ?? 0).toFixed(2)),
    finalValue: parseFloat(finalEquity.toFixed(2)),
    benchmarkReturn:
      r.benchmark?.total_return_pct != null
        ? parseFloat(r.benchmark.total_return_pct.toFixed(2))
        : undefined,
  };

  return (
    <div className=" max-w-350 mx-auto">
      <div className="text-sm font-medium text-[#707070] mb-3">Results</div>
      <div
        className="rounded-2xl bg-white p-5 grid grid-cols-4 gap-6"
        style={{
          boxShadow: "0 2px 16px rgba(0,0,0,0.06), 0 1px 4px rgba(0,0,0,0.04)",
        }}
      >
        <ResultStat
          label="Initial Investment"
          value={`$${initialInvestment}`}
        />
        <ResultStat label="Final Value" value={`$${result.finalValue}`} />
        <ResultStat
          label="Total Return"
          value={`${result.totalReturn >= 0 ? "+" : ""}${result.totalReturn}%`}
        />

        <ResultStat label="Win Rate" value={`${result.winRate}%`} />
        <ResultStat label="Total Trades" value={`${result.totalTrades}`} />
        <ResultStat label="Avg Hold" value={`${result.avgHoldDays}d`} />
        <ResultStat label="Best Trade" value={`+${result.bestTrade}%`} />
        <ResultStat label="Worst Trade" value={`${result.worstTrade}%`} />
        <ResultStat label="Sharpe Ratio" value={`${result.sharpeRatio}`} />
        <ResultStat label="Max Drawdown" value={`${result.maxDrawdown}%`} />
        {result.benchmarkReturn != null && (
          <ResultStat
            label="SPY Return"
            value={`${result.benchmarkReturn >= 0 ? "+" : ""}${
              result.benchmarkReturn
            }%`}
          />
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// PAYLOAD PREVIEW (collapsible footer)
// ─────────────────────────────────────────────────────────────────────────────

function PayloadPreview({ payload }: { payload: Record<string, unknown> }) {
  const [open, setOpen] = useState(false);

  if (process.env.NODE_ENV != "development") return null;

  return (
    <div className="border-t border-[#f0f0f0] bg-white shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2 px-5 py-3 text-left hover:bg-[#fafafa] transition-colors"
      >
        <span className="text-xs font-mono text-[#c8c8c8]">
          Payload preview
        </span>
        <code className="ml-2 text-xs text-[#d0d0d0] truncate flex-1">
          POST /{open ? "…" : Object.keys(payload).join(", ")}
        </code>
        {open ? (
          <ChevronUp size={12} className="text-[#ccc] shrink-0" />
        ) : (
          <ChevronRight size={12} className="text-[#ccc] shrink-0" />
        )}
      </button>
      {open && (
        <div className="bg-[#181d27] border-t border-[#f0f0f0]">
          <pre className="px-5 py-4 text-xs text-[#6898c0] font-mono leading-relaxed overflow-auto max-h-56 whitespace-pre-wrap">
            {JSON.stringify(payload, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ROOT APP
// ─────────────────────────────────────────────────────────────────────────────

export default function Calculary() {
  const [strategy, setStrategyRaw] = useState<Strategy>(DEFAULT_STRATEGY);
  const [rules, setRules] = useState<APIRule[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [mode, setMode] = useState<RunMode | null>(null);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  function set(patch: Partial<Strategy>) {
    setStrategyRaw((prev) => ({ ...prev, ...patch }));
  }

  function showToast(msg: string, ok = true) {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3200);
  }

  function hideDevMessage(msg: string) {
    if (process.env.NODE_ENV === "development") return msg;

    return "";
  }

  // Load rules on mount and when tool changes
  const fetchRules = useCallback(async () => {
    try {
      const res = await fetch(`${API}/rules`);
      if (!res.ok) throw new Error(res.statusText);
      const json = await res.json();
      setRules(json.rules as APIRule[]);
    } catch (e: any) {
      showToast(`Could not load rules ${hideDevMessage(e.message)}`, false);
    }
  }, []);

  useEffect(() => {
    fetchRules();
  }, [fetchRules]);

  // Run / Backtest
  async function run(endpoint: RunMode) {
    if (!strategy.ticker.trim()) {
      showToast("Select a ticker first", false);
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    setMode(endpoint);

    try {
      const payload = buildPayload(strategy);
      const res = await fetch(`${API}/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => res.statusText);
        throw new Error(`${res.status}: ${body}`);
      }
      const json = await res.json();
      if (!json.plot) throw new Error("Response missing 'plot' field");
      setResult({ plot: json.plot, raw: json });
      showToast(
        endpoint === "backtest" ? "Backtest complete" : "Visualization ready"
      );
    } catch (e: any) {
      const msg = `Error while running  ${hideDevMessage(
        `${endpoint}: ${e.message}`
      )}`;
      setError(msg);
      showToast(msg, false);
    } finally {
      setLoading(false);
    }
  }

  const payload = buildPayload(strategy);
  const canRun = !!strategy.ticker.trim() && !loading;

  return (
    <div
      className="flex h-screen bg-[#f7f7f7] overflow-hidden"
      style={{ fontFamily: "'DM Sans', sans-serif" }}
    >
      {/* ── LEFT SIDEBAR ─────────────────────────────────────── */}
      <div className="w-52 shrink-0 flex flex-col overflow-hidden">
        <TickerSidebar
          ticker={strategy.ticker}
          onChange={(t) => set({ ticker: t })}
        />
      </div>

      {/* ── CENTER — CHART AREA ──────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <div
          className="flex h-18 items-center gap-3 px-6 py-3.5 bg-white border-b border-[#f0f0f0] shrink-0"
          style={{ boxShadow: "0 1px 0 #f0f0f0" }}
        >
          {/* Ticker + config summary */}
          <div className="flex-1 min-w-0">
            {strategy.ticker ? (
              <div className="flex items-center gap-3">
                <span className="font-mono text-base font-bold text-[#2a2a2a] tracking-widest">
                  {strategy.ticker}
                </span>
                <span className="text-xs text-[#d0d0d0]">·</span>
                <span className="text-xs text-[#c0c0c0]">
                  {TOOL_LABELS[strategy.tool]}
                  {strategy.useRules.length > 0 &&
                    ` · ${strategy.useRules.length} rule${
                      strategy.useRules.length !== 1 ? "s" : ""
                    }`}
                  {strategy.score && " · scoring"}
                  {strategy.risk && ` · ${strategy.riskMethod} risk`}
                </span>
              </div>
            ) : (
              <span className="text-sm text-[#ccc]">No ticker selected</span>
            )}
          </div>

          {/* Action buttons */}
          <button
            type="button"
            onClick={() => run("run")}
            disabled={!canRun}
            className="flex cursor-pointer items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-40"
            style={{
              background: "linear-gradient(135deg, #6090c0, #5080b0)",
              boxShadow: canRun ? "0 4px 14px rgba(80,128,176,0.28)" : "none",
            }}
          >
            {loading && mode === "run" ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Activity size={14} />
            )}
            Visualize
          </button>

          <button
            type="button"
            onClick={() => run("backtest")}
            disabled={!canRun}
            className="flex cursor-pointer items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-[#555] bg-white border border-[#e0e0e0] hover:border-[#c8c8c8] hover:bg-[#fafafa] transition-all disabled:opacity-40"
            style={{
              boxShadow: canRun ? "0 2px 8px rgba(0,0,0,0.06)" : "none",
            }}
          >
            {loading && mode === "backtest" ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <FlaskConical size={14} />
            )}
            Backtest
          </button>
        </div>

        {/* Scrollable result area */}
        <div className="flex-1 overflow-y-auto">
          <ResultCard
            loading={loading}
            error={error}
            result={result}
            mode={mode}
          />
          {mode === "backtest" && (
            <div className="p-5">
              {loading ? (
                <div className="grid max-w-350 mx-auto grid-cols-4 gap-4">
                  {[...Array(8)].map((_, i) => (
                    <div
                      key={i}
                      className="h-12 bg-[#f5f5f5] rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              ) : result?.raw?.results?.[0] ? (
                <ResultsSection
                  initialInvestment={strategy.initialInvestment}
                  data={result.raw.results?.[0]}
                />
              ) : null}
            </div>
          )}
        </div>

        {/* Payload preview pinned at bottom */}
        <PayloadPreview payload={payload} />
      </div>

      {/* ── RIGHT SIDEBAR — CONFIG ────────────────────────────── */}
      <div className="w-[280px] shrink-0 border-l border-[#f0f0f0] bg-[#f9f9f9] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-4 h-18 py-3.5 border-b border-[#efefef] bg-white shrink-0">
          <div className="text-sm font-bold text-[#2a2a2a]">
            Strategy Config
          </div>
          <div className="text-xs text-[#bbb] mt-0.5">
            {strategy.startDate} → {strategy.endDate}
          </div>
        </div>

        {/* Scrollable sections */}
        <div className="flex-1 overflow-y-auto px-3.5 py-3.5 flex flex-col gap-3">
          {/* Initial Investment */}
          <div
            className="bg-white border border-[#efefef] rounded-2xl px-4 py-4 flex flex-col gap-3"
            style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}
          >
            <div className="flex items-stretch flex-wrap gap-2">
              <Field label="Initial Investment $">
                <input
                  type="number"
                  value={strategy.initialInvestment}
                  //   max={strategy.}
                  onChange={(e) =>
                    set({ initialInvestment: Number(e.target.value) || 0 })
                  }
                  className={`${inputBase} text-xs`}
                />
              </Field>
            </div>
          </div>

          {/* Date range */}
          <div
            className="bg-white border border-[#efefef] rounded-2xl px-4 py-4 flex flex-col gap-3"
            style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}
          >
            <div className="flex items-stretch flex-wrap gap-2">
              <Field label="Start">
                <input
                  type="date"
                  value={strategy.startDate}
                  max={strategy.endDate}
                  onChange={(e) => set({ startDate: e.target.value })}
                  className={`${inputBase} text-xs`}
                />
              </Field>
              <Field label="End">
                <input
                  type="date"
                  value={strategy.endDate}
                  min={strategy.startDate}
                  onChange={(e) => set({ endDate: e.target.value })}
                  className={`${inputBase} text-xs`}
                />
              </Field>
            </div>
          </div>

          <IndicatorsSection s={strategy} set={set} />
          <RulesSection
            s={strategy}
            set={set}
            rules={rules}
            onRefresh={fetchRules}
          />
          <ScoreSection s={strategy} set={set} />
          <RiskSection s={strategy} set={set} />

          {/* Spacer */}
          <div className="h-4" />
        </div>
      </div>

      {/* Toast */}
      {toast && <Toast msg={toast.msg} ok={toast.ok} />}
    </div>
  );
}
