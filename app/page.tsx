import {
  Bolt,
  LineChart,
  Shield,
  Sliders,
  Sparkles,
  TestTube2,
} from "lucide-react";

const features = [
  {
    icon: LineChart,
    title: "Indicator generation",
    desc: "Deterministically generate indicators from historical price data.",
  },
  {
    icon: Sparkles,
    title: "Rule-based signals",
    desc: "Compose entry/exit rules with clear operators and inspect every decision.",
  },
  {
    icon: Sliders,
    title: "Scoring + allocation",
    desc: "Score conviction, then scale position sizing through explicit allocation rules.",
  },
  {
    icon: Shield,
    title: "Risk adjustment",
    desc: "Modify allocation via transparent risk controls—no hidden magic.",
  },
  {
    icon: TestTube2,
    title: "Backtesting",
    desc: "Validate strategies across date ranges and compare outcomes with real metrics.",
  },
  {
    icon: Bolt,
    title: "Rich visualization",
    desc: "See overlays, signals, and performance in a multi-panel strategy view.",
  },
];

const tiers = [
  {
    tier: "Tier 1",
    title: "Financial institutions",
    desc: "They win with deep infrastructure, data access, and execution tooling.",
  },
  {
    tier: "Tier 2",
    title: "Qualified investors",
    desc: "Brokers + high net worth traders with aggressive strategies and tools.",
  },
  {
    tier: "Tier 3",
    title: "Retail investors",
    desc: "Most people—often lacking a serious strategy research environment.",
  },
];

export default function Page() {
  return (
    <main className="min-h-screen bg-[#f7f8fb] text-[#0b1020]">
      {/* Background */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-28 left-1/2 h-[520px] w-[780px] -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-400/25 via-cyan-300/20 to-fuchsia-300/25 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(11,16,32,0.06),transparent_55%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(255,255,255,0.65),transparent,rgba(247,248,251,0.9))]" />
      </div>

      {/* Nav */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-xl bg-white/70 ring-1 ring-black/10 grid place-items-center shadow-sm">
            <span className="text-sm font-semibold tracking-wide">C</span>
          </div>
          <span className="text-sm font-semibold tracking-wide">CALCULARY</span>
        </div>

        <nav className="hidden items-center gap-8 text-sm text-black/60 md:flex">
          <a className="hover:text-black" href="#how">
            How it works
          </a>
          <a className="hover:text-black" href="#features">
            Features
          </a>
        </nav>

        <div className="flex items-center gap-3">
          <a
            href="#features"
            className="hidden rounded-xl bg-white/70 px-4 py-2 text-sm text-black/70 ring-1 ring-black/10 hover:bg-white md:inline-flex"
          >
            Overview
          </a>
          <a
            href="/app"
            className="rounded-xl bg-[#0b1020] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b1020]/90"
          >
            Go to app
          </a>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto w-full max-w-6xl px-6 pb-16 pt-8 md:pt-14">
        <div className="grid gap-10 md:grid-cols-12 md:items-center">
          <div className="md:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/70 px-4 py-2 text-xs text-black/60 ring-1 ring-black/10 shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Pure research + strategy engine • Deterministic by design
            </div>

            <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
              Build trading strategies like the top tiers—{" "}
              <span className="text-black/55">without black boxes.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-black/65">
              Calculary is a fully composable technical analysis pipeline:
              generate indicators, define rules, score conviction, adjust risk,
              and backtest—using strict determinism only.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href="/app"
                className="inline-flex items-center justify-center rounded-xl bg-[#0b1020] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0b1020]/90"
              >
                Go to app
              </a>
              <a
                href="#features"
                className="inline-flex items-center justify-center rounded-xl bg-white/70 px-5 py-3 text-sm font-semibold text-black/80 ring-1 ring-black/10 hover:bg-white"
              >
                See what’s inside
              </a>
            </div>

            <div className="mt-8 flex flex-wrap gap-3 text-xs text-black/55">
              {[
                "Indicators",
                "Rules",
                "Scoring",
                "Risk",
                "Backtesting",
                "Visualization",
              ].map((x) => (
                <span
                  key={x}
                  className="rounded-full bg-white/70 px-3 py-1.5 ring-1 ring-black/10 shadow-sm"
                >
                  {x}
                </span>
              ))}
            </div>
          </div>

          {/* Mock panel */}
          <div className="md:col-span-5">
            <div className="rounded-3xl bg-white/70 p-4 ring-1 ring-black/10 shadow-sm">
              <div className="rounded-2xl bg-white p-4 ring-1 ring-black/10">
                <div className="flex items-center justify-between">
                  <div className="text-xs text-black/55">Strategy preview</div>
                  <div className="text-xs text-black/55">AAPL • RSI</div>
                </div>

                <div className="mt-4 grid gap-3">
                  <div className="rounded-xl bg-[#f7f8fb] p-3 ring-1 ring-black/10">
                    <div className="text-xs text-black/55">Rule</div>
                    <div className="mt-1 text-sm font-medium text-black/90">
                      Entry: RSI crosses above 30
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#f7f8fb] p-3 ring-1 ring-black/10">
                    <div className="text-xs text-black/55">Rule</div>
                    <div className="mt-1 text-sm font-medium text-black/90">
                      Exit: RSI crosses below 70
                    </div>
                  </div>
                  <div className="rounded-xl bg-gradient-to-r from-indigo-500/10 via-cyan-400/10 to-fuchsia-400/10 p-3 ring-1 ring-black/10">
                    <div className="text-xs text-black/55">Determinism</div>
                    <div className="mt-1 text-sm font-medium text-black/90">
                      Same inputs → same outputs. Every time.
                    </div>
                  </div>
                </div>

                <div className="mt-4 h-28 rounded-xl bg-[radial-gradient(circle_at_30%_30%,rgba(99,102,241,0.25),transparent_55%),radial-gradient(circle_at_70%_30%,rgba(34,211,238,0.18),transparent_60%),linear-gradient(to_bottom,rgba(11,16,32,0.06),rgba(11,16,32,0.02))] ring-1 ring-black/10" />
              </div>

              <p className="mt-4 text-xs leading-relaxed text-black/55">
                Not a portfolio tracker. Not probabilistic guesses. Just a
                strategy engine that rewards curiosity and transparency.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Why / Tiers */}
      <section id="why" className="mx-auto w-full max-w-6xl px-6 py-14">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
              The market is tiered. Tooling is the moat.
            </h2>
            <p className="mt-4 text-black/65 leading-relaxed">
              The top tiers rely on expensive data and technical aggression.
              Retail often becomes the “capital source” in a game where the
              house wins. Calculary attacks this gap with a deterministic
              environment to research, formulate, examine, adjust, and backtest
              your own strategies.
            </p>
          </div>

          <div className="md:col-span-7">
            <div className="grid gap-4 md:grid-cols-3">
              {tiers.map((t) => (
                <div
                  key={t.tier}
                  className="rounded-2xl bg-white/70 p-5 ring-1 ring-black/10 shadow-sm"
                >
                  <div className="text-xs text-black/55">{t.tier}</div>
                  <div className="mt-2 text-base font-semibold">{t.title}</div>
                  <p className="mt-2 text-sm leading-relaxed text-black/65">
                    {t.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-2xl bg-white/70 p-5 ring-1 ring-black/10 shadow-sm">
              <div className="text-sm font-semibold">Calculary’s stance</div>
              <p className="mt-2 text-sm leading-relaxed text-black/65">
                No magic black boxes. No probabilism “for you.” You define the
                strategy, you see the mechanics, you build confidence through
                inspection and backtesting.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto w-full max-w-6xl px-6 py-14">
        <div className="rounded-3xl bg-white/70 p-8 ring-1 ring-black/10 shadow-sm md:p-10">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
            A composable pipeline, end to end
          </h2>

          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {[
              {
                k: "1",
                title: "Indicators",
                desc: "Generate RSI, SMA, EMA, MACD, Bollinger, more.",
              },
              {
                k: "2",
                title: "Rules",
                desc: "Define deterministic entries/exits with clear operators.",
              },
              {
                k: "3",
                title: "Score",
                desc: "Quantify conviction and weight signals explicitly.",
              },
              {
                k: "4",
                title: "Risk",
                desc: "Adjust allocation via transparent risk controls.",
              },
            ].map((s) => (
              <div
                key={s.k}
                className="rounded-2xl bg-white p-5 ring-1 ring-black/10"
              >
                <div className="flex items-center justify-between">
                  <div className="text-xs text-black/55">Step {s.k}</div>
                  <div className="h-8 w-8 rounded-xl bg-[#0b1020]/5 ring-1 ring-black/10 grid place-items-center text-sm">
                    {s.k}
                  </div>
                </div>
                <div className="mt-3 text-base font-semibold">{s.title}</div>
                <p className="mt-2 text-sm text-black/65 leading-relaxed">
                  {s.desc}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-2xl bg-white p-5 ring-1 ring-black/10">
            <p className="text-sm text-black/65 leading-relaxed">
              <span className="font-semibold text-black">Score</span> decides
              conviction.{" "}
              <span className="font-semibold text-black">Allocation</span>{" "}
              decides size.{" "}
              <span className="font-semibold text-black">Risk</span> modifies
              allocation.{" "}
              <span className="font-semibold text-black">Backtesting</span>{" "}
              decides whether any of it was worth a damn.
            </p>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto w-full max-w-6xl px-6 py-14">
        <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Built for research, not vibes
        </h2>
        <p className="mt-3 max-w-2xl text-black/65 leading-relaxed">
          Everything is inspectable and composable. You can explain the system
          because you built it.
        </p>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {features.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl bg-white/70 p-6 ring-1 ring-black/10 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-[#0b1020]/5 ring-1 ring-black/10 grid place-items-center">
                  <f.icon className="h-5 w-5 text-black/80" />
                </div>
                <div className="text-base font-semibold">{f.title}</div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-black/65">
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section id="cta" className="mx-auto w-full max-w-6xl px-6 py-16">
        <div className="rounded-3xl bg-gradient-to-r from-indigo-500/10 via-cyan-400/10 to-fuchsia-400/10 p-8 ring-1 ring-black/10 shadow-sm md:p-10">
          <div className="grid gap-8 md:grid-cols-12 md:items-center">
            <div className="md:col-span-7">
              <h3 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Stop guessing. Start testing.
              </h3>
              <p className="mt-3 text-black/65 leading-relaxed">
                No sign up. No auth. Just open the app and start building
                strategies.
              </p>
            </div>

            <div className="md:col-span-5 flex flex-col gap-3">
              <a
                href="/app"
                className="h-12 inline-flex items-center justify-center rounded-xl bg-[#0b1020] text-sm font-semibold text-white hover:bg-[#0b1020]/90"
              >
                Go to app
              </a>
              <a
                href="#how"
                className="h-12 inline-flex items-center justify-center rounded-xl bg-white/70 text-sm font-semibold text-black/80 ring-1 ring-black/10 hover:bg-white"
              >
                How it works
              </a>
              <p className="text-xs text-black/50">
                Tip: you can start with RSI defaults, then iterate.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mx-auto w-full max-w-6xl px-6 pb-10">
        <div className="flex flex-col gap-4 border-t border-black/10 pt-8 md:flex-row md:items-center md:justify-between">
          <div className="text-xs text-black/50">
            © {new Date().getFullYear()} Calculary. Deterministic strategy
            research.
          </div>
          <div className="flex gap-6 text-xs text-black/50">
            <a className="hover:text-black" href="#why">
              Why
            </a>
            <a className="hover:text-black" href="#how">
              How it works
            </a>
            <a className="hover:text-black" href="#features">
              Features
            </a>
          </div>
        </div>
      </footer>
    </main>
  );
}
