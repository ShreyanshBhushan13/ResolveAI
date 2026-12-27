import React, { useEffect, useState } from 'react';
import { Brain, Sparkles, CheckCircle2, Cpu, Loader2 } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import { CategoryBadge, PriorityBadge } from './Badges';

export default function MlInsightsView() {
  const { notify } = useToast();
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState('VPN tunnel drops every 5 minutes');
  const [description, setDescription] = useState(
    'Urgent: Multiple engineers cannot reach staging over WireGuard VPN before client demo.'
  );
  const [predicting, setPredicting] = useState(false);
  const [prediction, setPrediction] = useState(null);

  useEffect(() => {
    api
      .mlMetrics()
      .then(setMetrics)
      .catch((err) => notify(err.message, 'error'))
      .finally(() => setLoading(false));
  }, []);

  async function handlePredict(e) {
    e.preventDefault();
    setPredicting(true);
    try {
      const res = await api.mlPredict(title, description);
      setPrediction(res);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setPredicting(false);
    }
  }

  if (loading) {
    return (
      <div className="p-12 text-center text-sm text-slate-400">
        Loading triage insights...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Model Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-white/10 bg-obsidian-900/70 p-4">
          <div className="text-xs text-slate-400">Category Accuracy</div>
          <div className="text-2xl font-semibold text-emerald-400 mt-1">
            {metrics?.categoryAccuracy}%
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Precision {metrics?.macroPrecision}% · Recall {metrics?.macroRecall}%
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-obsidian-900/70 p-4">
          <div className="text-xs text-slate-400">Priority Accuracy</div>
          <div className="text-2xl font-semibold text-indigo-400 mt-1">
            {metrics?.priorityAccuracy}%
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Urgency detection score</div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-obsidian-900/70 p-4">
          <div className="text-xs text-slate-400">Tickets Analyzed</div>
          <div className="text-2xl font-semibold text-white mt-1">{metrics?.totalSamples}</div>
          <div className="text-[11px] text-slate-500 mt-1">Historical tickets evaluated</div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-obsidian-900/70 p-4">
          <div className="text-xs text-slate-400">Recognized Keywords</div>
          <div className="text-2xl font-semibold text-violet-300 mt-1">
            {metrics?.vocabularySize}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 truncate">Key support terms tracked</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Confusion Matrix */}
        <div className="xl:col-span-7 rounded-2xl border border-white/10 bg-obsidian-900/70 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center">
                <Brain className="h-4 w-4 text-indigo-300" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Category Prediction Breakdown
                </h3>
                <p className="text-[11px] text-slate-400">
                  Actual Category vs. Predicted Category
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-center border-collapse">
              <thead>
                <tr>
                  <th className="p-2 text-left text-[10px] uppercase text-slate-500">Actual \ Pred</th>
                  {metrics?.categoryLabels?.map((lbl) => (
                    <th key={lbl} className="p-2 font-mono text-[10px] text-slate-400">
                      {lbl.slice(0, 5)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {metrics?.categoryConfusionMatrix?.map((row, rIdx) => (
                  <tr key={metrics.categoryLabels[rIdx]}>
                    <td className="p-2 text-left font-mono text-[10px] text-slate-300">
                      {metrics.categoryLabels[rIdx]}
                    </td>
                    {row.map((val, cIdx) => {
                      const isDiag = rIdx === cIdx;
                      return (
                        <td key={cIdx} className="p-1.5">
                          <span
                            className={`inline-flex w-9 h-7 items-center justify-center rounded-md font-mono text-xs ${
                              isDiag && val > 0
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-semibold'
                                : val > 0
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                : 'bg-white/[0.02] text-slate-600'
                            }`}
                          >
                            {val}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Live ML Auto-Triage Tester */}
        <div className="xl:col-span-5 rounded-2xl border border-white/10 bg-obsidian-900/70 p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <Cpu className="h-4 w-4 text-emerald-300" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Live Auto-Triage Simulator</h3>
              <p className="text-[11px] text-slate-400">
                Test instant category and priority prediction
              </p>
            </div>
          </div>

          <form onSubmit={handlePredict} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Ticket Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Description</label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={predicting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
            >
              {predicting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Predict Category &amp; Priority
            </button>
          </form>

          {prediction && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4 space-y-3 animate-fade-up">
              <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Instant AI Prediction
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-obsidian-950/80 p-3 border border-white/5 space-y-1.5">
                  <div className="text-[10px] uppercase text-slate-400">Category</div>
                  <CategoryBadge category={prediction.predictedCategory} />
                  <div className="text-[11px] font-mono text-slate-400">
                    {prediction.categoryConfidence}% confidence
                  </div>
                </div>
                <div className="rounded-lg bg-obsidian-950/80 p-3 border border-white/5 space-y-1.5">
                  <div className="text-[10px] uppercase text-slate-400">Priority</div>
                  <PriorityBadge priority={prediction.predictedPriority} />
                  <div className="text-[11px] font-mono text-slate-400">
                    {prediction.priorityConfidence}% confidence
                  </div>
                </div>
              </div>
              {prediction.topKeywords?.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-[11px] text-slate-400">Key signals:</span>
                  {prediction.topKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] text-emerald-300"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
