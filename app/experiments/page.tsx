"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from "recharts";
import {
  Plus,
  X,
  Save,
  TrendingUp,
  TrendingDown,
  FlaskConical,
  Info,
  Check,
  Search,
  Calendar,
  ChevronDown,
  DollarSign,
} from "lucide-react";

type SignalType =
  | "RSI_OVERSOLD"
  | "RSI_OVERBOUGHT"
  | "MA_50_200"
  | "MA_20_BREAKOUT"
  | "MACD_CROSS"
  | "BOLLINGER_LOWER"
  | "BOLLINGER_UPPER"
  | "VOLUME_SPIKE";

interface Signal {
  id: string;
  type: SignalType;
  label: string;
  description: string;
  defaults: Record<string, string>;
}

interface ActiveSignal {
  id: string;
  type: SignalType;
  label: string;
  params: Record<string, string>; // user-editable threshold/period/etc values
}

interface WatchedStock {
  ticker: string;
  name: string;
  price: number;
  dayChange: number;
}

interface SavedExperiment {
  id: string;
  name: string;
  signals: SignalType[];
  ticker: string;
  ret: number;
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

interface NewsItem {
  id: string;
  headline: string;
  source: string;
  ago: string;
}

const SIGNAL_CATALOGUE: Signal[] = [
  {
    id: "RSI_OVERSOLD",
    type: "RSI_OVERSOLD",
    label: "RSI Oversold",
    description:
      "RSI below 30 — stock may be oversold and due for a rebound. Used as a buy-in trigger.",
    defaults: { period: "14", threshold: "30" },
  },
  {
    id: "RSI_OVERBOUGHT",
    type: "RSI_OVERBOUGHT",
    label: "RSI Overbought",
    description:
      "RSI above 70 — stock may be overbought and due for a pullback. Used as a sell/exit trigger.",
    defaults: { period: "14", threshold: "70" },
  },
  {
    id: "MA_50_200",
    type: "MA_50_200",
    label: "50 / 200 MA Cross",
    description:
      "Golden Cross: 50-day MA crossing above 200-day MA signals a long-term uptrend. Death Cross is the inverse.",
    defaults: { fast: "50", slow: "200" },
  },
  {
    id: "MA_20_BREAKOUT",
    type: "MA_20_BREAKOUT",
    label: "20 MA Breakout",
    description:
      "Price breaking above the 20-day moving average — a short-term trend entry signal.",
    defaults: { period: "20" },
  },
  {
    id: "MACD_CROSS",
    type: "MACD_CROSS",
    label: "MACD Crossover",
    description:
      "When the MACD line crosses the signal line upward, it indicates bullish momentum building.",
    defaults: { fast: "12", slow: "26", signal: "9" },
  },
  {
    id: "BOLLINGER_LOWER",
    type: "BOLLINGER_LOWER",
    label: "Bollinger Lower Band",
    description:
      "Price at the lower Bollinger Band — statistically cheap relative to recent volatility. Mean reversion buy signal.",
    defaults: { period: "20", stddev: "2" },
  },
  {
    id: "BOLLINGER_UPPER",
    type: "BOLLINGER_UPPER",
    label: "Bollinger Upper Band",
    description:
      "Price at the upper Bollinger Band — statistically expensive. Often used as an exit or short signal.",
    defaults: { period: "20", stddev: "2" },
  },
  {
    id: "VOLUME_SPIKE",
    type: "VOLUME_SPIKE",
    label: "Volume Spike",
    description:
      "2x+ the 20-day average volume. Confirms price breakouts and signals strong institutional interest.",
    defaults: { multiplier: "2.0", period: "20" },
  },
];

const SIGNAL_MAP = Object.fromEntries(SIGNAL_CATALOGUE.map((s) => [s.type, s]));

const PERIOD_PRESETS = [
  { label: "3M", months: 3 },
  { label: "6M", months: 6 },
  { label: "1Y", months: 12 },
  { label: "2Y", months: 24 },
  { label: "5Y", months: 60 },
];

function monthsAgo(n: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return d.toISOString().slice(0, 10);
}

const TODAY = new Date().toISOString().slice(0, 10);

const ALL_STOCKS: WatchedStock[] = [
  { ticker: "AAPL", name: "Apple Inc.", price: 189.84, dayChange: 1.29 },
  { ticker: "NVDA", name: "Nvidia", price: 875.4, dayChange: 4.22 },
  { ticker: "MSFT", name: "Microsoft", price: 415.32, dayChange: -0.47 },
  { ticker: "GOOGL", name: "Alphabet", price: 175.98, dayChange: 2.11 },
  { ticker: "JPM", name: "JPMorgan", price: 217.45, dayChange: -1.02 },
  { ticker: "AMZN", name: "Amazon", price: 201.12, dayChange: 3.05 },
  { ticker: "TSLA", name: "Tesla", price: 177.9, dayChange: -2.31 },
  { ticker: "META", name: "Meta Platforms", price: 512.6, dayChange: 1.87 },
  { ticker: "XOM", name: "Exxon Mobil", price: 116.54, dayChange: -2.17 },
  { ticker: "JNJ", name: "Johnson & Johnson", price: 147.82, dayChange: 0.38 },
];

const WATCHED_TICKERS = ["AAPL", "NVDA", "MSFT", "GOOGL", "JPM"];

const SAVED_EXPERIMENTS: SavedExperiment[] = [
  {
    id: "e1",
    name: "Golden Cross Momentum",
    signals: ["MA_50_200", "RSI_OVERSOLD"],
    ticker: "AAPL",
    ret: 28.4,
  },
  {
    id: "e2",
    name: "RSI Reversal",
    signals: ["RSI_OVERSOLD", "RSI_OVERBOUGHT"],
    ticker: "NVDA",
    ret: 34.2,
  },
  {
    id: "e3",
    name: "Trend Breakout",
    signals: ["MA_20_BREAKOUT", "VOLUME_SPIKE", "MACD_CROSS"],
    ticker: "MSFT",
    ret: -4.1,
  },
  {
    id: "e4",
    name: "Mean Reversion",
    signals: ["BOLLINGER_LOWER", "RSI_OVERSOLD"],
    ticker: "GOOGL",
    ret: 19.7,
  },
];

const SIGNAL_RULES: Record<
  SignalType,
  { tool: string; entry: string; exit: string }
> = {
  RSI_OVERSOLD: {
    tool: "rsi",
    entry: "rsi_default_entry",
    exit: "rsi_default_exit",
  },
  RSI_OVERBOUGHT: {
    tool: "rsi",
    entry: "rsi_default_entry",
    exit: "rsi_default_exit",
  },
  MA_50_200: {
    tool: "sma",
    entry: "sma_default_entry",
    exit: "sma_default_exit",
  },
  MA_20_BREAKOUT: {
    tool: "sma",
    entry: "sma_default_entry",
    exit: "sma_default_exit",
  },
  MACD_CROSS: {
    tool: "macd",
    entry: "macd_default_entry",
    exit: "macd_default_exit",
  },
  BOLLINGER_LOWER: {
    tool: "bollinger",
    entry: "boll_default_entry",
    exit: "boll_default_exit",
  },
  BOLLINGER_UPPER: {
    tool: "bollinger",
    entry: "boll_default_entry",
    exit: "boll_default_exit",
  },
  VOLUME_SPIKE: {
    tool: "volume",
    entry: "vol_default_entry",
    exit: "vol_default_exit",
  },
};

// ─── Real API fetcher ─────────────────────────────────────────────────────────

const API_BASE = process.env.NEXT_PUBLIC_API_URL;

async function fetchExperiment(
  ticker: string,
  activeSignals: ActiveSignal[],
  dateFrom: string,
  dateTo: string,
  initialInvestment: number
): Promise<{
  chart: ChartPoint[];
  result: ExperimentResult;
  news: NewsItem[];
}> {
  const signals = activeSignals.map((s) => s.type);
  // Derive tool and rules from the first signal (primary signal drives the tool)
  const primarySignal = signals[0];
  const signalRule = SIGNAL_RULES[primarySignal] ?? SIGNAL_RULES.RSI_OVERSOLD;

  // Merge params from the primary signal into the config (convert string → number where possible)
  const primaryParams = activeSignals[0]?.params ?? {};
  const config: Record<string, number> = { period: 14 };
  for (const [k, v] of Object.entries(primaryParams)) {
    const n = parseFloat(v);
    if (!isNaN(n)) config[k] = n;
  }

  const payload = {
    ticker,
    tool: signalRule.tool,
    start_date: dateFrom,
    end_date: dateTo,
    config,
    use_rules: [signalRule.entry, signalRule.exit],
    initial_capital: initialInvestment,
    score: false,
    risk: false,
    benchmark: "spy",
  };

  const res = await fetch(`${API_BASE}/backtest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) throw new Error(`API error: ${res.status}`);
  const json = await res.json();

  // API returns { results: [...], plot: "base64..." }
  // We use results[0] — the first (and usually only) period
  const r = json.results?.[0];
  if (!r) throw new Error("No results returned");

  const summary = r.summary ?? {};
  const tradeStats = r.trade_stats ?? {};
  const equityCurve: { date: string; equity: number }[] = r.equity_curve ?? [];
  const trades: {
    entry_date: string;
    exit_date: string;
    return_pct: number;
  }[] = r.trades ?? [];

  // Build a set of entry/exit dates for chart markers
  const entryDates = new Set(trades.map((t) => t.entry_date));
  const exitDates = new Set(trades.map((t) => t.exit_date));

  // Map equity_curve → ChartPoint (we show portfolio value, not raw price)
  const chart: ChartPoint[] = equityCurve.map((pt) => ({
    date: pt.date,
    price: pt.equity,
    entry: entryDates.has(pt.date),
    exit: exitDates.has(pt.date),
  }));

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

  // News is not part of the backtest API — keep placeholder news
  const news: NewsItem[] = [
    {
      id: "1",
      headline: `${ticker} Q1 earnings beat analyst expectations`,
      source: "Bloomberg",
      ago: "2h ago",
    },
    {
      id: "2",
      headline: `Institutional investors increase ${ticker} holdings`,
      source: "Reuters",
      ago: "6h ago",
    },
    {
      id: "3",
      headline: `${ticker} product roadmap sparks analyst upgrades`,
      source: "WSJ",
      ago: "1d ago",
    },
  ];

  return { chart, result, news };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function DayChange({ value }: { value: number }) {
  const pos = value >= 0;
  return (
    <span
      className={`font-mono text-xs ${
        pos ? "text-[#4caf82]" : "text-[#e07070]"
      }`}
    >
      {pos ? "+" : ""}
      {value.toFixed(2)}%
    </span>
  );
}

function ReturnPill({ value }: { value: number }) {
  const pos = value >= 0;
  return (
    <span
      className={`font-mono text-xs font-medium flex items-center gap-0.5 ${
        pos ? "text-[#4caf82]" : "text-[#e07070]"
      }`}
    >
      {pos ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
      {pos ? "+" : ""}
      {value.toFixed(1)}%
    </span>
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

function CustomDot(props: any) {
  const { cx, cy, payload } = props;
  if (payload.entry)
    return (
      <polygon
        points={`${cx},${cy - 7} ${cx - 4},${cy + 1} ${cx + 4},${cy + 1}`}
        fill="#4caf82"
      />
    );
  if (payload.exit)
    return (
      <polygon
        points={`${cx},${cy + 7} ${cx - 4},${cy - 1} ${cx + 4},${cy - 1}`}
        fill="#e07070"
      />
    );
  return null;
}

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div
      className="bg-white rounded-lg px-3 py-2 text-xs text-[#707070]"
      style={{ boxShadow: "0 4px 16px rgba(0,0,0,0.10)" }}
    >
      <div className="font-medium text-[#505050]">{label}</div>
      <div className="font-mono">
        $
        {Number(payload[0]?.value).toLocaleString(undefined, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
      </div>
      {payload[0]?.payload?.entry && (
        <div className="text-[#4caf82] font-medium mt-0.5">▲ Entry</div>
      )}
      {payload[0]?.payload?.exit && (
        <div className="text-[#e07070] font-medium mt-0.5">▼ Exit</div>
      )}
    </div>
  );
}

// ─── Stock Search ─────────────────────────────────────────────────────────────

function StockSearch({
  onSelect,
}: {
  onSelect: (stock: WatchedStock) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const results = query.trim()
    ? ALL_STOCKS.filter(
        (s) =>
          s.ticker.toLowerCase().includes(query.toLowerCase()) ||
          s.name.toLowerCase().includes(query.toLowerCase())
      ).slice(0, 5)
    : [];

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <Search
          size={12}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#c0c0c0] pointer-events-none"
        />
        <input
          type="text"
          placeholder="Search stock to test..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          className="w-full bg-[#fafafa] border border-[#f0f0f0] focus:border-[#e0e0e0] rounded-xl pl-8 pr-3 py-2 text-xs text-[#606060] placeholder-[#c0c0c0] outline-none transition-colors"
        />
      </div>
      {open && results.length > 0 && (
        <div
          className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-xl overflow-hidden z-40"
          style={{ boxShadow: "0 8px 24px rgba(0,0,0,0.10)" }}
        >
          {results.map((s) => (
            <button
              key={s.ticker}
              onClick={() => {
                onSelect(s);
                setQuery("");
                setOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-[#fafafa] transition-colors text-left"
            >
              <div>
                <span className="font-mono font-semibold text-xs text-[#505050] tracking-wider">
                  {s.ticker}
                </span>
                <span className="text-xs text-[#b0b0b0] ml-2">{s.name}</span>
              </div>
              <DayChange value={s.dayChange} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Date Range Picker ────────────────────────────────────────────────────────

interface DateRange {
  from: string;
  to: string;
}

function DateRangePicker({
  value,
  onChange,
}: {
  value: DateRange;
  onChange: (r: DateRange) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange>(value);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  function applyPreset(months: number) {
    const range = { from: monthsAgo(months), to: TODAY };
    setDraft(range);
    onChange(range);
    setOpen(false);
  }

  function applyCustom() {
    if (draft.from && draft.to && draft.from <= draft.to) {
      onChange(draft);
      setOpen(false);
    }
  }

  const label = (() => {
    const preset = PERIOD_PRESETS.find(
      (p) => monthsAgo(p.months) === value.from && value.to === TODAY
    );
    if (preset) return preset.label;
    return `${value.from} → ${value.to}`;
  })();

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs text-[#707070] bg-[#f5f5f5] hover:bg-[#efefef] transition-colors"
        style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.05)" }}
      >
        <Calendar size={12} className="text-[#b0b0b0]" />
        {label}
        <ChevronDown size={11} className="text-[#c0c0c0]" />
      </button>

      {open && (
        <div
          className="absolute right-0 top-10 w-64 bg-white rounded-2xl z-40 overflow-hidden"
          style={{
            boxShadow:
              "0 8px 32px rgba(0,0,0,0.10), 0 2px 8px rgba(0,0,0,0.06)",
          }}
        >
          {/* Presets */}
          <div className="px-3 pt-3 pb-2 border-b border-[#f5f5f5]">
            <div className="text-xs text-[#c0c0c0] mb-2 px-1">Quick select</div>
            <div className="flex gap-1.5">
              {PERIOD_PRESETS.map((p) => {
                const active =
                  monthsAgo(p.months) === value.from && value.to === TODAY;
                return (
                  <button
                    key={p.months}
                    onClick={() => applyPreset(p.months)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      active
                        ? "bg-[#f0f5ff] text-[#6090c0]"
                        : "bg-[#f5f5f5] text-[#909090] hover:bg-[#efefef]"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom range */}
          <div className="p-3 space-y-2">
            <div className="text-xs text-[#c0c0c0] px-1">Custom range</div>
            <div className="flex flex-col gap-2">
              <div>
                <label className="text-xs text-[#b0b0b0] block mb-1 px-1">
                  From
                </label>
                <input
                  type="date"
                  value={draft.from}
                  max={draft.to || TODAY}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, from: e.target.value }))
                  }
                  className="w-full border border-[#ebebeb] rounded-xl px-3 py-2 text-xs text-[#606060] outline-none focus:border-[#d0d0d0] transition-colors"
                />
              </div>
              <div>
                <label className="text-xs text-[#b0b0b0] block mb-1 px-1">
                  To
                </label>
                <input
                  type="date"
                  value={draft.to}
                  min={draft.from}
                  max={TODAY}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, to: e.target.value }))
                  }
                  className="w-full border border-[#ebebeb] rounded-xl px-3 py-2 text-xs text-[#606060] outline-none focus:border-[#d0d0d0] transition-colors"
                />
              </div>
            </div>
            <button
              onClick={applyCustom}
              disabled={!draft.from || !draft.to || draft.from > draft.to}
              className="w-full py-2 rounded-xl text-xs font-medium bg-[#f5f5f5] text-[#606060] hover:bg-[#efefef] disabled:opacity-40 disabled:cursor-not-allowed transition-colors mt-1"
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Signal Card (expandable with editable params) ────────────────────────────

function SignalCard({
  signal,
  onRemove,
  onParamChange,
}: {
  signal: ActiveSignal;
  onRemove: () => void;
  onParamChange: (key: string, value: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const paramEntries = Object.entries(signal.params);

  // Friendly label map for param keys
  const PARAM_LABELS: Record<string, string> = {
    period: "Period",
    threshold: "Threshold",
    fast: "Fast",
    slow: "Slow",
    signal: "Signal",
    stddev: "Std Dev",
    multiplier: "Multiplier",
  };

  return (
    <div className="rounded-xl bg-[#fafafa] border border-[#f2f2f2] overflow-hidden transition-all">
      {/* Header row */}
      <div className="flex items-center justify-between px-4 py-3">
        <button
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2 flex-1 text-left"
        >
          <span className="text-sm text-[#606060]">{signal.label}</span>
          <ChevronDown
            size={12}
            className={`text-[#c0c0c0] transition-transform ${
              expanded ? "rotate-180" : ""
            }`}
          />
        </button>
        <button
          onClick={onRemove}
          className="p-1 rounded-lg hover:bg-[#f0f0f0] text-[#d0d0d0] hover:text-[#a0a0a0] transition-colors ml-1"
        >
          <X size={12} />
        </button>
      </div>

      {/* Expanded params */}
      {expanded && paramEntries.length > 0 && (
        <div className="px-4 pb-3 border-t border-[#f0f0f0] pt-3 flex flex-col gap-2">
          {paramEntries.map(([key, val]) => (
            <div key={key} className="flex items-center justify-between gap-2">
              <label className="text-xs text-[#b0b0b0] w-20 shrink-0">
                {PARAM_LABELS[key] ?? key}
              </label>
              <input
                type="number"
                value={val}
                onChange={(e) => onParamChange(key, e.target.value)}
                className="w-full bg-white border border-[#ebebeb] rounded-lg px-2.5 py-1.5 text-xs text-[#606060] outline-none focus:border-[#d0d0d0] font-mono"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Signal Picker Popup ──────────────────────────────────────────────────────

function SignalPickerPopup({
  onAdd,
  onClose,
  activeTypes,
}: {
  onAdd: (signal: Signal) => void;
  onClose: () => void;
  activeTypes: Set<SignalType>;
}) {
  const [tooltip, setTooltip] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/10 backdrop-blur-[1px]">
      <div
        ref={ref}
        className="bg-white rounded-2xl w-[480px] max-h-[580px] overflow-hidden flex flex-col"
        style={{
          boxShadow:
            "0 16px 60px rgba(0,0,0,0.12), 0 4px 16px rgba(0,0,0,0.08)",
        }}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#f0f0f0]">
          <div>
            <div className="text-sm font-medium text-[#606060]">Add Signal</div>
            <div className="text-xs text-[#b0b0b0] mt-0.5">
              Pick a technical indicator — hit ℹ to learn what it means
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#f5f5f5] text-[#c0c0c0] hover:text-[#909090] transition-colors"
          >
            <X size={15} />
          </button>
        </div>
        <div className="overflow-y-auto flex-1 p-3 space-y-1">
          {SIGNAL_CATALOGUE.map((sig) => {
            const already = activeTypes.has(sig.type);
            const expanded = tooltip === sig.id;
            return (
              <div key={sig.id}>
                <button
                  onClick={() => {
                    if (!already) {
                      onAdd(sig);
                      onClose();
                    }
                  }}
                  disabled={already}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-left transition-colors ${
                    already
                      ? "opacity-40 cursor-not-allowed"
                      : "hover:bg-[#fafafa] cursor-pointer"
                  }`}
                >
                  <div className="flex-1">
                    <div className="text-sm text-[#606060] font-medium">
                      {sig.label}
                    </div>
                    <div className="text-xs text-[#b0b0b0] mt-0.5">
                      {Object.entries(sig.defaults)
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(" · ")}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {already && <Check size={13} className="text-[#4caf82]" />}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setTooltip(expanded ? null : sig.id);
                      }}
                      className="p-1 rounded-lg hover:bg-[#f0f0f0] text-[#c0c0c0] hover:text-[#909090] transition-colors"
                    >
                      <Info size={13} />
                    </button>
                  </div>
                </button>
                {expanded && (
                  <div className="mx-3 mb-1 px-4 py-3 rounded-xl bg-[#fafafa] border border-[#f0f0f0] text-xs text-[#707070] leading-relaxed">
                    {sig.description}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Save Modal ───────────────────────────────────────────────────────────────

function SaveModal({
  onSave,
  onClose,
}: {
  onSave: (name: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/10 backdrop-blur-[1px]">
      <div
        ref={ref}
        className="bg-white rounded-2xl w-[360px] p-6 flex flex-col gap-5"
        style={{ boxShadow: "0 16px 60px rgba(0,0,0,0.12)" }}
      >
        <div>
          <div className="text-sm font-medium text-[#606060]">
            Save Strategy
          </div>
          <div className="text-xs text-[#b0b0b0] mt-1">
            Name this set of signals to reuse across stocks.
          </div>
        </div>
        <input
          autoFocus
          type="text"
          placeholder="e.g. Golden Cross Momentum"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) =>
            e.key === "Enter" && name.trim() && onSave(name.trim())
          }
          className="w-full border border-[#ebebeb] rounded-xl px-4 py-2.5 text-sm text-[#606060] placeholder-[#c0c0c0] outline-none focus:border-[#d0d0d0] transition-colors"
          style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}
        />
        <div className="flex gap-2 justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm text-[#b0b0b0] hover:bg-[#f5f5f5] transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => name.trim() && onSave(name.trim())}
            disabled={!name.trim()}
            className="px-4 py-2 rounded-xl text-sm font-medium bg-[#f5f5f5] text-[#606060] hover:bg-[#efefef] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            style={{ boxShadow: "0 1px 6px rgba(0,0,0,0.06)" }}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function StrategyTestPage() {
  const [activeTicker, setActiveTicker] = useState("AAPL");
  const [watchedStocks, setWatchedStocks] = useState<WatchedStock[]>(
    ALL_STOCKS.filter((s) => WATCHED_TICKERS.includes(s.ticker))
  );
  const [activeSignals, setActiveSignals] = useState<ActiveSignal[]>([]);
  const [dateRange, setDateRange] = useState<DateRange>({
    from: monthsAgo(12),
    to: TODAY,
  });
  const [initialInvestment, setInitialInvestment] = useState<number>(10000);
  const [investmentInput, setInvestmentInput] = useState("10000");
  const [showPicker, setShowPicker] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [mergedIds, setMergedIds] = useState<Set<string>>(new Set());

  const activeTypes = new Set(activeSignals.map((s) => s.type as SignalType));
  const activeStock =
    watchedStocks.find((s) => s.ticker === activeTicker) ?? watchedStocks[0];

  const queryKey = [
    "experiment",
    activeTicker,
    JSON.stringify(
      activeSignals.map((s) => ({ type: s.type, params: s.params }))
    ),
    dateRange.from,
    dateRange.to,
    initialInvestment,
  ];

  const { data, isFetching, refetch } = useQuery({
    queryKey,
    queryFn: () =>
      fetchExperiment(
        activeTicker,
        activeSignals,
        dateRange.from,
        dateRange.to,
        initialInvestment
      ),
    enabled: false,
  });

  // Auto-run when ticker or period changes (if signals exist and already run once)
  const autoRun = useCallback(() => {
    if (activeSignals.length > 0) {
      setHasRun(true);
      refetch();
    }
  }, [activeSignals, refetch]);

  function selectStock(stock: WatchedStock) {
    // Add to watchlist if not already there
    if (!watchedStocks.find((s) => s.ticker === stock.ticker)) {
      setWatchedStocks((prev) => [stock, ...prev]);
    }
    setActiveTicker(stock.ticker);
    setSaved(false);
    // Autorun if signals are set
    if (activeSignals.length > 0) {
      setHasRun(true);
      setTimeout(() => refetch(), 50);
    }
  }

  function addSignal(sig: Signal) {
    setActiveSignals((prev) => [
      ...prev,
      {
        id: `${sig.type}-${Date.now()}`,
        type: sig.type,
        label: sig.label,
        params: { ...sig.defaults },
      },
    ]);
    setSaved(false);
  }

  function updateSignalParam(id: string, key: string, value: string) {
    setActiveSignals((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, params: { ...s.params, [key]: value } } : s
      )
    );
    setSaved(false);
  }

  function removeSignal(id: string) {
    setActiveSignals((prev) => prev.filter((s) => s.id !== id));
    setSaved(false);
  }

  function mergeExperiment(exp: SavedExperiment) {
    const newSignals: ActiveSignal[] = [];
    for (const type of exp.signals) {
      if (!activeTypes.has(type)) {
        const cat = SIGNAL_MAP[type];
        if (cat)
          newSignals.push({
            id: `${type}-${Date.now()}-${Math.random()}`,
            type,
            label: cat.label,
            params: { ...cat.defaults },
          });
      }
    }
    setActiveSignals((prev) => [...prev, ...newSignals]);
    setMergedIds((prev) => new Set([...prev, exp.id]));
    setSaved(false);
  }

  function runExperiment() {
    setHasRun(true);
    refetch();
  }

  function handleDateRangeChange(range: DateRange) {
    setDateRange(range);
    if (hasRun && activeSignals.length > 0) {
      setTimeout(() => refetch(), 50);
    }
  }

  function handleInvestmentBlur() {
    const parsed = parseFloat(investmentInput.replace(/[^0-9.]/g, ""));
    if (!isNaN(parsed) && parsed > 0) {
      setInitialInvestment(parsed);
      setInvestmentInput(parsed.toLocaleString());
    } else {
      setInvestmentInput(initialInvestment.toLocaleString());
    }
  }

  function handleSave(name: string) {
    console.log("Saving strategy:", name, activeSignals);
    setSaved(true);
    setShowSaveModal(false);
  }

  return (
    <>
      {showPicker && (
        <SignalPickerPopup
          onAdd={addSignal}
          onClose={() => setShowPicker(false)}
          activeTypes={activeTypes}
        />
      )}
      {showSaveModal && (
        <SaveModal
          onSave={handleSave}
          onClose={() => setShowSaveModal(false)}
        />
      )}

      <div className="min-h-screen bg-white flex">
        <aside className="w-64 shrink-0 border-r border-[#f0f0f0] flex flex-col py-8 px-4 gap-7 overflow-y-auto">
          <div>
            <StockSearch onSelect={selectStock} />
          </div>
          <div>
            <div className="text-xs font-medium text-[#707070] mb-2 px-1">
              Stocks Watching
            </div>
            <div className="space-y-0.5">
              {watchedStocks.map((s) => {
                const active = s.ticker === activeTicker;
                return (
                  <button
                    key={s.ticker}
                    onClick={() => selectStock(s)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors ${
                      active ? "bg-[#f5f5f5]" : "hover:bg-[#fafafa]"
                    }`}
                  >
                    <div>
                      <div className="text-xs font-mono font-semibold text-[#505050] tracking-wider">
                        {s.ticker}
                      </div>
                      <div className="text-xs text-[#b0b0b0] truncate max-w-[90px]">
                        {s.name}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-mono text-[#707070]">
                        ${s.price.toFixed(2)}
                      </div>
                      <DayChange value={s.dayChange} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          {/* Test New Strategy
          <div className="mt-auto pt-2">
            <button
              onClick={() => {
                setActiveSignals([]);
                setHasRun(false);
                setSaved(false);
                setMergedIds(new Set());
              }}
              className="w-full py-2.5 rounded-xl text-xs text-[#909090] bg-[#f5f5f5] hover:bg-[#efefef] transition-colors"
              style={{ boxShadow: "0 1px 6px rgba(0,0,0,0.05)" }}
            >
              Clear &amp; Start Fresh
            </button>
          </div> */}
        </aside>

        {/* ── Main ──────────────────────────────────────────────────────────── */}
        <main className="flex-1 min-w-0 py-10 px-10 space-y-8">
          <div className="flex items-center justify-between px-5 py-4 rounded-2xl bg-[#fafafa] border border-[#f0f0f0]">
            <div className="flex items-center gap-3">
              <span className="text-base font-semibold text-[#606060]">
                {activeTicker} Strategy Performance
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#f5f5f5] text-xs text-[#707070]"
                style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.05)" }}
              >
                <DollarSign size={12} className="text-[#b0b0b0] shrink-0" />
                <input
                  type="text"
                  inputMode="numeric"
                  value={investmentInput}
                  onChange={(e) => setInvestmentInput(e.target.value)}
                  onBlur={handleInvestmentBlur}
                  onFocus={(e) =>
                    setInvestmentInput(e.target.value.replace(/,/g, ""))
                  }
                  onKeyDown={(e) =>
                    e.key === "Enter" && (e.target as HTMLInputElement).blur()
                  }
                  className="bg-transparent outline-none w-20 text-xs text-[#606060] placeholder-[#c0c0c0]"
                  placeholder="10,000"
                />
              </div>

              <DateRangePicker
                value={dateRange}
                onChange={handleDateRangeChange}
              />

              {activeSignals.length > 0 && (
                <button
                  onClick={() => setShowSaveModal(true)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                    saved
                      ? "bg-[#eef8f3] text-[#4caf82] border border-[#c8ecd8]"
                      : "bg-[#f5f5f5] text-[#707070] hover:bg-[#efefef]"
                  }`}
                  style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.05)" }}
                >
                  {saved ? <Check size={13} /> : <Save size={13} />}
                  {saved ? "Saved" : "Save Strategy"}
                </button>
              )}

              <button
                onClick={runExperiment}
                disabled={activeSignals.length === 0 || isFetching}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-[#f5f5f5] text-[#606060] hover:bg-[#efefef] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.05)" }}
              >
                <FlaskConical size={13} />
                {isFetching ? "Running…" : "Run"}
              </button>
            </div>
          </div>

          {/* Chart */}
          <div
            className="rounded-2xl bg-white p-5"
            style={{
              boxShadow:
                "0 4px 24px rgba(0,0,0,0.06), 0 1px 6px rgba(0,0,0,0.03)",
            }}
          >
            {!hasRun ? (
              <div className="h-[260px] flex flex-col items-center justify-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#f5f5f5] flex items-center justify-center">
                  <FlaskConical size={18} className="text-[#c0c0c0]" />
                </div>
                <div className="text-sm text-[#b0b0b0]">
                  Add signals and hit Run to backtest
                </div>
              </div>
            ) : isFetching ? (
              <div className="h-[260px] flex items-center justify-center">
                <div className="text-sm text-[#c0c0c0] animate-pulse">
                  Running backtest…
                </div>
              </div>
            ) : data ? (
              <>
                <div className="flex items-center gap-5 mb-4 justify-end">
                  {[
                    { color: "#6090c0", label: "Close" },
                    { color: "#4caf82", label: "Entry ▲" },
                    { color: "#e07070", label: "Exit ▼" },
                  ].map(({ color, label }) => (
                    <span
                      key={label}
                      className="flex items-center gap-1.5 text-xs text-[#b0b0b0]"
                    >
                      <span
                        className="w-3 h-0.5 rounded-full inline-block"
                        style={{ background: color }}
                      />
                      {label}
                    </span>
                  ))}
                </div>
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart
                    data={data.chart}
                    margin={{ top: 4, right: 4, bottom: 0, left: 0 }}
                  >
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10, fill: "#c0c0c0" }}
                      axisLine={false}
                      tickLine={false}
                      interval={Math.floor(data.chart.length / 8)}
                    />
                    <YAxis
                      domain={["auto", "auto"]}
                      tick={{ fontSize: 10, fill: "#c0c0c0" }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                      tickFormatter={(v) => `$${Number(v).toLocaleString()}`}
                    />
                    <RechartsTooltip
                      content={<ChartTooltip />}
                      cursor={{ stroke: "#f0f0f0" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="price"
                      stroke="#6090c0"
                      strokeWidth={1.5}
                      dot={<CustomDot />}
                      activeDot={{ r: 3, fill: "#6090c0", strokeWidth: 0 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </>
            ) : null}
          </div>

          {/* Rules */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-[#707070]">Rules</span>
              <button
                onClick={() => setShowPicker(true)}
                className="flex items-center gap-1 text-xs text-[#b0b0b0] hover:text-[#707070] transition-colors"
              >
                <Plus size={12} /> Add signal
              </button>
            </div>
            {activeSignals.length === 0 ? (
              <button
                onClick={() => setShowPicker(true)}
                className="w-full border border-dashed border-[#e8e8e8] rounded-2xl py-8 flex flex-col items-center gap-2 hover:border-[#d0d0d0] hover:bg-[#fafafa] transition-colors"
              >
                <Plus size={18} className="text-[#d0d0d0]" />
                <span className="text-sm text-[#c0c0c0]">
                  Add your first signal
                </span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {activeSignals.map((sig) => (
                  <SignalCard
                    key={sig.id}
                    signal={sig}
                    onRemove={() => removeSignal(sig.id)}
                    onParamChange={(key, val) =>
                      updateSignalParam(sig.id, key, val)
                    }
                  />
                ))}
                <button
                  onClick={() => setShowPicker(true)}
                  className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border border-dashed border-[#e8e8e8] hover:border-[#d0d0d0] hover:bg-[#fafafa] transition-colors text-xs text-[#c0c0c0] hover:text-[#909090]"
                >
                  <Plus size={12} /> Add signal
                </button>
              </div>
            )}
          </div>

          {/* Results */}
          {hasRun && (
            <div>
              <div className="text-sm font-medium text-[#707070] mb-3">
                Results
              </div>
              {isFetching ? (
                <div className="grid grid-cols-4 gap-4">
                  {[...Array(8)].map((_, i) => (
                    <div
                      key={i}
                      className="h-12 bg-[#f5f5f5] rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              ) : data ? (
                <div
                  className="rounded-2xl bg-white p-5 grid grid-cols-4 gap-6"
                  style={{
                    boxShadow:
                      "0 2px 16px rgba(0,0,0,0.06), 0 1px 4px rgba(0,0,0,0.04)",
                  }}
                >
                  <ResultStat
                    label="Initial Investment"
                    value={`$${initialInvestment.toLocaleString()}`}
                  />
                  <ResultStat
                    label="Final Value"
                    value={`$${data.result.finalValue.toLocaleString()}`}
                  />
                  <ResultStat
                    label="Total Return"
                    value={`${data.result.totalReturn >= 0 ? "+" : ""}${
                      data.result.totalReturn
                    }%`}
                  />
                  <ResultStat
                    label="Win Rate"
                    value={`${data.result.winRate}%`}
                  />
                  <ResultStat
                    label="Total Trades"
                    value={`${data.result.totalTrades}`}
                  />
                  <ResultStat
                    label="Avg Hold"
                    value={`${data.result.avgHoldDays}d`}
                  />
                  <ResultStat
                    label="Best Trade"
                    value={`+${data.result.bestTrade}%`}
                  />
                  <ResultStat
                    label="Worst Trade"
                    value={`${data.result.worstTrade}%`}
                  />
                  <ResultStat
                    label="Sharpe Ratio"
                    value={`${data.result.sharpeRatio}`}
                  />
                  <ResultStat
                    label="Max Drawdown"
                    value={`${data.result.maxDrawdown}%`}
                  />
                  {data.result.benchmarkReturn != null && (
                    <ResultStat
                      label="SPY Return"
                      value={`${data.result.benchmarkReturn >= 0 ? "+" : ""}${
                        data.result.benchmarkReturn
                      }%`}
                    />
                  )}
                </div>
              ) : null}
            </div>
          )}

          {/* News */}
          <div>
            <div className="text-sm font-medium text-[#707070] mb-3">News</div>
            <div className="grid grid-cols-3 gap-4">
              {(
                data?.news ?? [
                  {
                    id: "1",
                    headline: `${activeTicker} in focus as markets open mixed`,
                    source: "Bloomberg",
                    ago: "3h ago",
                  },
                  {
                    id: "2",
                    headline: `Analysts raise ${activeTicker} price target ahead of earnings`,
                    source: "Reuters",
                    ago: "7h ago",
                  },
                  {
                    id: "3",
                    headline: `${activeTicker} sector rotation underway in Q1`,
                    source: "WSJ",
                    ago: "1d ago",
                  },
                ]
              ).map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl bg-white p-4 cursor-pointer hover:-translate-y-0.5 transition-transform"
                  style={{
                    boxShadow:
                      "0 2px 12px rgba(0,0,0,0.06), 0 1px 4px rgba(0,0,0,0.04)",
                  }}
                >
                  <p className="text-sm text-[#606060] leading-snug line-clamp-2">
                    {item.headline}
                  </p>
                  <div className="flex items-center justify-between mt-3">
                    <span className="text-xs text-[#b0b0b0]">
                      {item.source}
                    </span>
                    <span className="text-xs text-[#c0c0c0]">{item.ago}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
