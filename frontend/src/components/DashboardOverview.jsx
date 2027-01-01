import React, { useEffect, useState } from 'react';
import {
  Brain,
  BookOpen,
  Sparkles,
  CheckCircle2,
  TrendingUp,
  ArrowUpRight,
} from 'lucide-react';
import { api } from '../api/client';
import { PriorityBadge, StatusBadge } from './Badges';

export default function DashboardOverview({
  tickets,
  stats,
  onSelectTicket,
  onOpenTab,
  formatDateTime,
}) {
  const [mlMetrics, setMlMetrics] = useState(null);
  const [docCount, setDocCount] = useState(0);
  const [chunkTotal, setChunkTotal] = useState(0);

  useEffect(() => {
    api.mlMetrics().then(setMlMetrics).catch(() => {});
    api
      .listDocuments()
      .then((docs) => {
        setDocCount(docs.length);
        setChunkTotal(docs.reduce((sum, d) => sum + (d.chunkCount || 0), 0));
      })
      .catch(() => {});
  }, []);

  const total = stats?.total ?? tickets.length;
  const resolved = stats?.resolved ?? 0;
  const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

  const allComments = tickets.flatMap((t) => t.comments || []);
  const aiComments = allComments.filter((c) => c.aiAssisted).length;
  const aiShare =
    allComments.length > 0 ? Math.round((aiComments / allComments.length) * 100) : 0;
  const ratedAiComments = allComments.filter((c) => c.aiHelpful !== null && c.aiHelpful !== undefined);
  const helpfulAiComments = ratedAiComments.filter((c) => c.aiHelpful === true).length;

  const urgentCount = tickets.filter(
    (t) => t.priority === 'CRITICAL' || t.priority === 'HIGH'
  ).length;
  const mediumCount = tickets.filter((t) => t.priority === 'MEDIUM').length;
  const lowCount = tickets.filter((t) => t.priority === 'LOW').length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Column: AI & Automation */}
      <div className="lg:col-span-3 space-y-4">
        <div className="rounded-2xl border border-[#7C3AED]/30 bg-gradient-to-b from-[#171D42]/90 to-obsidian-900/90 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
              AI &amp; Automation
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Live
            </span>
          </div>

          {/* ML Triage Card */}
          <div className="rounded-xl border border-white/10 bg-obsidian-950/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Brain className="h-4 w-4 text-[#7C3AED]" />
                ML Triage &amp; Routing
              </div>
              <button
                onClick={() => onOpenTab('ml')}
                className="text-[11px] text-indigo-400 hover:text-indigo-300 inline-flex items-center"
              >
                View <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Automatically classifies incoming ticket category and urgency.
            </p>
            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Test Accuracy</span>
                <span className="font-semibold text-emerald-400">
                  {mlMetrics?.categoryAccuracy ?? 100}%
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-emerald-400"
                  style={{ width: `${mlMetrics?.categoryAccuracy ?? 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* Knowledge Base Card */}
          <div className="rounded-xl border border-white/10 bg-obsidian-950/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <BookOpen className="h-4 w-4 text-sky-400" />
                Knowledge Base
              </div>
              <button
                onClick={() => onOpenTab('knowledge')}
                className="text-[11px] text-indigo-400 hover:text-indigo-300 inline-flex items-center"
              >
                Manage <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Indexed company runbooks powering instant AI draft replies.
            </p>
            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-slate-300 font-medium">{docCount} PDFs</span>
              <span className="font-mono text-[11px] text-indigo-300">{chunkTotal} chunks</span>
            </div>
          </div>
        </div>
      </div>

      {/* Center Column: Ticket Management & Live View */}
      <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-obsidian-900/70 overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white">Ticket Management &amp; Live View</h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Click any ticket to open AI Draft Reply &amp; triage controls
            </p>
          </div>
          <button
            onClick={() => onOpenTab('tickets')}
            className="rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 px-3 py-1.5 text-xs text-slate-200 transition-colors"
          >
            Full Queue ({tickets.length})
          </button>
        </div>

        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Agent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {tickets.slice(0, 8).map((t) => (
                <tr
                  key={t.id}
                  onClick={() => onSelectTicket(t)}
                  className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                >
                  <td className="py-3.5 px-4 font-mono text-slate-400">#{t.id}</td>
                  <td className="py-3.5 px-4 max-w-[200px]">
                    <div className="font-medium text-white truncate">{t.title}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {formatDateTime(t.updatedAt || t.createdAt)}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-300 whitespace-nowrap">
                    {t.createdByName}
                  </td>
                  <td className="py-3.5 px-4">
                    <PriorityBadge priority={t.priority} />
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={t.status} />
                  </td>
                  <td className="py-3.5 px-4 text-slate-300 whitespace-nowrap">
                    {t.assignedToName || <span className="text-slate-500">Unassigned</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right Column: Performance Insights */}
      <div className="lg:col-span-3 space-y-4">
        <div className="rounded-2xl border border-white/10 bg-obsidian-900/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Resolution Rate</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="text-3xl font-semibold text-emerald-400">{resolutionRate}%</div>
          <div className="text-[11px] text-slate-400">
            {resolved} of {total} tickets resolved
          </div>
          <div className="h-2 rounded-full bg-white/5 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500"
              style={{ width: `${resolutionRate}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-obsidian-900/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Priority Mix</span>
            <TrendingUp className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 p-2.5">
              <div className="text-lg font-semibold text-rose-300">{urgentCount}</div>
              <div className="text-[10px] text-slate-400">Urgent</div>
            </div>
            <div className="rounded-xl bg-sky-500/10 border border-sky-500/20 p-2.5">
              <div className="text-lg font-semibold text-sky-300">{mediumCount}</div>
              <div className="text-[10px] text-slate-400">Medium</div>
            </div>
            <div className="rounded-xl bg-slate-500/10 border border-white/10 p-2.5">
              <div className="text-lg font-semibold text-slate-300">{lowCount}</div>
              <div className="text-[10px] text-slate-400">Low</div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-obsidian-900/70 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">AI-Assisted Replies</span>
            <Sparkles className="h-4 w-4 text-[#7C3AED]" />
          </div>
          <div className="text-2xl font-semibold text-white">{aiShare}%</div>
          <div className="text-[11px] text-slate-400">
            {aiComments} of {allComments.length} total replies assisted by AI
            {ratedAiComments.length > 0 && ` · ${helpfulAiComments}/${ratedAiComments.length} rated helpful`}
          </div>
          <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#7C3AED]"
              style={{ width: `${aiShare}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
