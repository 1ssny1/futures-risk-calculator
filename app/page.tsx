"use client";

import React, { useEffect, useMemo, useState } from "react";

type Spec = { symbol: string; name: string; tickSize: number; tickValue: number };

const FUTURES: Spec[] = [
  { symbol: "CL",  name: "WTI Crude Oil (CL)",        tickSize: 0.01,   tickValue: 10 },
  { symbol: "MCL", name: "Micro WTI Crude (MCL)",     tickSize: 0.01,   tickValue: 1 },
  { symbol: "RB",  name: "RBOB Gasoline (RB)",        tickSize: 0.0001, tickValue: 4.2 },
  { symbol: "NG",  name: "Natural Gas (NG)",          tickSize: 0.001,  tickValue: 10 },
  { symbol: "ES",  name: "E-mini S&P 500 (ES)",       tickSize: 0.25,   tickValue: 12.5 },
  { symbol: "MES", name: "Micro E-mini S&P (MES)",    tickSize: 0.25,   tickValue: 1.25 },
  { symbol: "NQ",  name: "E-mini Nasdaq-100 (NQ)",    tickSize: 0.25,   tickValue: 5 },
  { symbol: "MNQ", name: "Micro E-mini Nasdaq (MNQ)", tickSize: 0.25,   tickValue: 0.5 },
];

const STORAGE_KEY = "futures-risk-calc-v1";

type Mode = "price" | "ticks";
type Side = "long" | "short";

type State = {
  symbol: string;
  side: Side;
  contracts: string | number;
  mode: Mode;
  // price mode
  entry: string;
  stop: string;
  tp: string;
  // ticks mode
  entryTicks: string;
  stopTicks: string;
  tpTicks: string;
};

const defaultState: State = {
  symbol: "MCL",
  side: "long",
  contracts: 1,
  mode: "price",
  entry: "80.00",
  stop: "79.80",
  tp: "80.60",
  entryTicks: "80.00",
  stopTicks: "20",
  tpTicks: "60",
};

function toNum(v: string | number) {
  const n = typeof v === "number" ? v : parseFloat((v || "").toString().replace(/[^0-9.\-]/g, ""));
  return isFinite(n) ? n : 0;
}
function clampPositive(n: number, fallback = 0) {
  return isFinite(n) && n >= 0 ? n : fallback;
}
function formatNumber(n: number, d = 2) {
  if (!isFinite(n)) return "–";
  return new Intl.NumberFormat(undefined, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
}

export default function Page() {
  const [state, setState] = useState<State>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return defaultState;
  });

  const spec = useMemo<Spec>(() => FUTURES.find(f => f.symbol === state.symbol) || FUTURES[0], [state.symbol]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const contracts = clampPositive(toNum(state.contracts), 1);
  const side = state.side;

  const priceMode = state.mode === "price";

  // price mode numbers
  const entry = toNum(state.entry);
  const stop = toNum(state.stop);
  const tp   = toNum(state.tp);

  const dir = side === "long" ? 1 : -1;

  const stopPriceDiff = priceMode ? Math.max(0, (entry - stop) * dir) : 0;
  const tpPriceDiff   = priceMode ? Math.max(0, (tp - entry) * dir)   : 0;

  const stopTicksFromPrice = priceMode ? Math.round((stopPriceDiff / spec.tickSize) * 100000) / 100000 : 0;
  const tpTicksFromPrice   = priceMode ? Math.round((tpPriceDiff   / spec.tickSize) * 100000) / 100000 : 0;

  // ticks mode values
  const stopTicks = priceMode ? stopTicksFromPrice : clampPositive(Math.floor(toNum(state.stopTicks)));
  const tpTicks   = priceMode ? tpTicksFromPrice   : clampPositive(Math.floor(toNum(state.tpTicks)));
  const entryForTicks = priceMode ? entry : toNum(state.entryTicks);

  // derived prices in tick mode
  const stopPriceDerived = entryForTicks - dir * stopTicks * spec.tickSize;
  const tpPriceDerived   = entryForTicks + dir * tpTicks   * spec.tickSize;

  // dollars
  const riskPerContract    = stopTicks * spec.tickValue;
  const rewardPerContract  = tpTicks   * spec.tickValue;
  const totalRisk          = riskPerContract * contracts;
  const totalReward        = rewardPerContract * contracts;
  const rr                 = riskPerContract > 0 ? rewardPerContract / riskPerContract : 0;
  const winRateBE          = (rr + 1) > 0 ? 1 / (rr + 1) : 0;

  return (
    <div className="w-full min-h-screen px-4 py-6">
      <div className="max-w-6xl mx-auto grid gap-6 lg:grid-cols-3">
        {/* Left: Inputs + Results */}
        <div className="lg:col-span-2 grid gap-6">
          <div className="card">
            <div className="p-5 border-b border-neutral-800">
              <h1 className="text-xl font-semibold">Futures Risk Per Trade</h1>
              <p className="small mt-1">Fast calculator for CL, MCL, RB, and more. Values persist locally.</p>
            </div>
            <div className="p-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {/* Instrument */}
              <div>
                <div className="label">Instrument</div>
                <select
                  className="input mt-1"
                  value={state.symbol}
                  onChange={(e) => setState(s => ({ ...s, symbol: e.target.value }))}
                >
                  {FUTURES.map(f => (
                    <option key={f.symbol} value={f.symbol}>{f.name}</option>
                  ))}
                </select>
                <div className="small mt-2">tickSize {spec.tickSize}, tickValue ${spec.tickValue.toFixed(2)}</div>
              </div>

              {/* Side */}
              <div>
                <div className="label">Side</div>
                <div className="mt-2 flex gap-4">
                  <label className="flex items-center gap-2 small">
                    <input
                      type="radio"
                      name="side"
                      checked={state.side === "long"}
                      onChange={() => setState(s => ({ ...s, side: "long" }))}
                    />
                    Long
                  </label>
                  <label className="flex items-center gap-2 small">
                    <input
                      type="radio"
                      name="side"
                      checked={state.side === "short"}
                      onChange={() => setState(s => ({ ...s, side: "short" }))}
                    />
                    Short
                  </label>
                </div>
              </div>

              {/* Contracts */}
              <div>
                <div className="label">Contracts</div>
                <input
                  className="input mt-1"
                  inputMode="numeric"
                  value={state.contracts}
                  onChange={(e) => setState(s => ({ ...s, contracts: e.target.value }))}
                />
              </div>

              {/* Mode Switch */}
              <div className="sm:col-span-2 lg:col-span-3">
                <div className="inline-flex rounded-xl overflow-hidden border border-neutral-700">
                  <button
                    className={`px-4 py-2 text-sm ${state.mode === "price" ? "bg-neutral-700" : "bg-neutral-800 hover:bg-neutral-700"}`}
                    onClick={() => setState(s => ({ ...s, mode: "price" }))}
                  >
                    By Price
                  </button>
                  <button
                    className={`px-4 py-2 text-sm ${state.mode === "ticks" ? "bg-neutral-700" : "bg-neutral-800 hover:bg-neutral-700"}`}
                    onClick={() => setState(s => ({ ...s, mode: "ticks" }))}
                  >
                    By Ticks
                  </button>
                </div>

                {state.mode === "price" ? (
                  <div className="grid sm:grid-cols-3 gap-4 pt-4">
                    <div>
                      <div className="label">Entry Price</div>
                      <input className="input mt-1" value={state.entry} onChange={(e) => setState(s => ({ ...s, entry: e.target.value }))} />
                    </div>
                    <div>
                      <div className="label">Stop Price</div>
                      <input className="input mt-1" value={state.stop} onChange={(e) => setState(s => ({ ...s, stop: e.target.value }))} />
                      <div className="small mt-1">Stop must be adverse to entry for selected side.</div>
                    </div>
                    <div>
                      <div className="label">Take Profit Price (optional)</div>
                      <input className="input mt-1" value={state.tp} onChange={(e) => setState(s => ({ ...s, tp: e.target.value }))} />
                    </div>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-3 gap-4 pt-4">
                    <div>
                      <div className="label">Entry Price</div>
                      <input className="input mt-1" value={state.entryTicks} onChange={(e) => setState(s => ({ ...s, entryTicks: e.target.value }))} />
                    </div>
                    <div>
                      <div className="label">Stop (ticks)</div>
                      <input className="input mt-1" inputMode="numeric" value={state.stopTicks} onChange={(e) => setState(s => ({ ...s, stopTicks: e.target.value }))} />
                    </div>
                    <div>
                      <div className="label">Take Profit (ticks)</div>
                      <input className="input mt-1" inputMode="numeric" value={state.tpTicks} onChange={(e) => setState(s => ({ ...s, tpTicks: e.target.value }))} />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Results */}
          <div className="card">
            <div className="p-5 border-b border-neutral-800">
              <h2 className="text-lg font-semibold">Results</h2>
            </div>
            <div className="p-5 grid-auto">
              <Tile label="Stop Distance (ticks)" value={stopTicks} />
              <Tile label="TP Distance (ticks)" value={tpTicks} />
              <Tile label="R:R" value={rr} decimals={2} />

              <Tile label="Risk / contract ($)" value={riskPerContract} prefix="$" />
              <Tile label="Reward / contract ($)" value={rewardPerContract} prefix="$" />
              <Tile label="Total Risk ($)" value={totalRisk} prefix="$" emphasize />

              <Tile label="Breakeven win-rate" value={winRateBE * 100} suffix="%" decimals={1} />

              {priceMode ? (
                <div className="sm:col-span-2 lg:col-span-3 grid sm:grid-cols-2 gap-4">
                  <MiniCard title="Derived from price (ticks)">
                    <Row k="Stop ticks" v={formatNumber(stopTicksFromPrice, 2)} />
                    <Row k="TP ticks" v={formatNumber(tpTicksFromPrice, 2)} />
                  </MiniCard>
                  <MiniCard title="Price distances">
                    <Row k="Adverse move to stop" v={formatNumber(stopPriceDiff, 5)} />
                    <Row k="Favorable move to TP" v={formatNumber(tpPriceDiff, 5)} />
                  </MiniCard>
                </div>
              ) : (
                <div className="sm:col-span-2 lg:col-span-3 grid sm:grid-cols-2 gap-4">
                  <MiniCard title="Derived prices">
                    <Row k="Stop price" v={formatNumber(stopPriceDerived, 5)} />
                    <Row k="TP price" v={formatNumber(tpPriceDerived, 5)} />
                  </MiniCard>
                  <MiniCard title="Spec">
                    <Row k="Tick size" v={String(spec.tickSize)} />
                    <Row k="Tick value" v={`$${spec.tickValue.toFixed(2)}`} />
                  </MiniCard>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right sidebar */}
        <div className="lg:col-span-1 grid gap-6">
          <div className="card">
            <div className="p-5 border-b border-neutral-800">
              <h2 className="text-lg font-semibold">Presets</h2>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "1R @ 2:1", stop: 20, tp: 40 },
                  { label: "Tight: 10/30", stop: 10, tp: 30 },
                  { label: "Scalp: 5/10", stop: 5, tp: 10 },
                ].map(p => (
                  <button key={p.label} className="btn" onClick={() => setState(s => ({ ...s, mode: "ticks", stopTicks: String(p.stop), tpTicks: String(p.tp) }))}>
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="pt-2">
                <button className="btn w-full" onClick={() => setState(defaultState)}>Reset</button>
              </div>
              <div className="small leading-relaxed">
                <p className="mb-2"><strong>Notes:</strong></p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>RB tick = $0.0001 per gallon ⇒ $4.20/contract tick.</li>
                  <li>MCL tick = $0.01 ⇒ $1.00/contract tick.</li>
                  <li>Risk = stopTicks × tickValue × contracts.</li>
                  <li>Reward = tpTicks × tickValue × contracts.</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="p-5 border-b border-neutral-800">
              <h2 className="text-lg font-semibold">What is this?</h2>
            </div>
            <div className="p-5 text-sm text-neutral-300 space-y-3">
              <p>Lightweight, responsive calculator for futures trade risk. Toggle between price- and tick-based entry. Choose your instrument to auto-load tick size/value.</p>
              <p>Designed to be "always on" — values are saved to your browser so it’s ready whenever markets are.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Tile({ label, value, prefix = "", suffix = "", decimals = 2, emphasize = false }:
  { label: string; value: number; prefix?: string; suffix?: string; decimals?: number; emphasize?: boolean }) {
  return (
    <div className={emphasize ? "tile-strong" : "tile"}>
      <div className="small">{label}</div>
      <div className={`mt-1 text-2xl tabular-nums ${emphasize ? "font-semibold" : "font-medium"}`}>
        {prefix}{formatNumber(value, decimals)}{suffix}
      </div>
    </div>
  );
}

function MiniCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="tile">
      <div className="small mb-2">{title}</div>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between text-sm">
      <span>{k}</span>
      <span>{v}</span>
    </div>
  );
}
