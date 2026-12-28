import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Play } from 'lucide-react';
import { LITERATURE_SURVEY } from '../data/defaultDataset';
import { runEaseOfUpdateScenarios } from '../engine/scheduler';
import {
  BenchmarkPoint,
  DatasetState,
  SolverResult,
} from '../types/timetable';

interface BenchmarkAndRefsProps {
  dataset: DatasetState;
  result: SolverResult;
  benchmarks: BenchmarkPoint[];
  onRerunBenchmarks: () => void;
}

export function BenchmarkAndRefs({
  dataset,
  result,
  benchmarks,
  onRerunBenchmarks,
}: BenchmarkAndRefsProps) {
  const easeMetrics = useMemo(
    () => runEaseOfUpdateScenarios(dataset, result),
    [dataset, result]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Slide 17 Evaluation Metrics & Literature Survey
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Performance Benchmarks & Research Context
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Live multi-scale benchmarks of generation time, constraint checks, and update resilience alongside the six references from the project review deck.
          </p>
        </div>
        <button
          type="button"
          onClick={onRerunBenchmarks}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          <Play className="h-3.5 w-3.5" />
          Re-run Benchmarks
        </button>
      </div>

      {/* Benchmark Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Constraint Checks & Backtracks by Scale
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Measured solver search effort as weekly timetable grows from 1 to 6 sections
            </p>
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={benchmarks} margin={{ top: 8, right: 16, bottom: 0, left: -10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#475569', fontSize: 12 }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    borderColor: '#e2e8f0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="checks"
                  name="Constraint Checks"
                  stroke="#1d4ed8"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="backtracks"
                  name="Backtracks"
                  stroke="#d97706"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Ease of Update — Disruption Impact
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Affected slots vs re-generation completeness (%) after simulated resource changes
            </p>
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={easeMetrics}
                margin={{ top: 8, right: 16, bottom: 18, left: -12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="scenario"
                  tick={{ fill: '#475569', fontSize: 10.5 }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                  interval={0}
                  angle={-12}
                  textAnchor="end"
                  height={48}
                />
                <YAxis
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    borderColor: '#e2e8f0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="affectedSlots"
                  name="Affected Slots"
                  fill="#0284c7"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                />
                <Bar
                  dataKey="unplacedAfter"
                  name="Unplaced After Update"
                  fill="#dc2626"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Ease of Update summary table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Update Resilience Matrix
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Computed dynamically on your active dataset (Slide 17: effort needed after a faculty or room change)
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-5 py-3">Change Scenario</th>
                <th className="px-4 py-3 text-right">Affected Slots</th>
                <th className="px-4 py-3 text-right">Re-solve Time</th>
                <th className="px-4 py-3 text-right">Completeness</th>
                <th className="px-4 py-3 text-right">Unplaced</th>
                <th className="px-5 py-3 text-right">Clashes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {easeMetrics.map((m) => (
                <tr key={m.scenario} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-medium text-slate-900">{m.scenario}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {m.affectedSlots}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-900 tabular-nums">
                    {m.reSolveMs} ms
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-900 tabular-nums">
                    {m.completenessAfter}%
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {m.unplacedAfter}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-xs font-medium text-emerald-700 tabular-nums">
                    {m.clashesAfter}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Literature Survey Table (Slides 8, 9 & 20) */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Literature Survey & References
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Comparative synthesis from the project review presentation (Slides 8–9 & 20)
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="w-12 px-4 py-3">Ref</th>
                <th className="px-4 py-3">Authors & Year</th>
                <th className="px-4 py-3">Research Focus</th>
                <th className="px-4 py-3">Relation to This System</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {LITERATURE_SURVEY.map((ref) => (
                <tr key={ref.id} className="align-top hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700 tabular-nums">
                    [{ref.id}]
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs font-semibold text-slate-900">
                      {ref.authors} ({ref.year})
                      {ref.isBasePaper && (
                        <span className="ml-2 font-mono text-[10px] font-medium text-blue-700">
                          Base paper
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">{ref.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">{ref.venue}</p>
                  </td>
                  <td className="px-4 py-3 text-xs leading-relaxed text-slate-700">
                    {ref.focus}
                  </td>
                  <td className="px-4 py-3 text-xs leading-relaxed text-slate-700">
                    {ref.projectLink}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Architecture flow summary (Slide 11 & 14) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="font-display text-base font-semibold text-slate-900">
          Proposed System Pipeline (Backtracking Scheduler)
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Five-stage execution flow implemented directly in this application&apos;s scheduling engine (Slides 11 & 14)
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-5">
          {[
            { step: '01', title: 'Load Data', desc: 'Faculty, subjects, sections, rooms & grid config' },
            { step: '02', title: 'Order Tasks', desc: 'Prioritize labs & most-constrained subjects first' },
            { step: '03', title: 'Try Slot & Room', desc: 'Check faculty, room & section occupancy sets' },
            { step: '04', title: 'Backtrack', desc: 'Undo conflicting branch when no room fits' },
            { step: '05', title: 'Validate & Chart', desc: 'Report clashes, unplaced periods & metrics' },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-lg border border-slate-200 bg-slate-50 p-3.5"
            >
              <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                {item.step}
              </span>
              <p className="mt-1 text-sm font-semibold text-slate-900">{item.title}</p>
              <p className="mt-1 text-xs leading-snug text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
