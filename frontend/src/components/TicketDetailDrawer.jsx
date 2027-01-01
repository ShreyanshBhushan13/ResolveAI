import React, { useEffect, useState } from 'react';
import {
  X,
  Sparkles,
  Send,
  FileText,
  Loader2,
  CheckCheck,
  RotateCcw,
  ThumbsUp,
  ThumbsDown,
  Bot,
  User as UserIcon,
} from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import { CategoryBadge, PriorityBadge, StatusBadge } from './Badges';

const STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export default function TicketDetailDrawer({ ticket, user, onClose, onUpdated }) {
  const { notify } = useToast();
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const [generatingDraft, setGeneratingDraft] = useState(false);
  const [draftResult, setDraftResult] = useState(null);
  const [draftText, setDraftText] = useState('');
  const [showCitations, setShowCitations] = useState(false);
  const [agents, setAgents] = useState([]);
  const [summarizing, setSummarizing] = useState(false);
  const [summaryText, setSummaryText] = useState('');
  const [aiFeedback, setAiFeedback] = useState(null);

  useEffect(() => {
    setDraftResult(null);
    setDraftText('');
    setReplyText('');
    setShowCitations(false);
    setSummaryText('');
    setAiFeedback(null);
  }, [ticket?.id]);

  useEffect(() => {
    if (user?.role === 'AGENT' || user?.role === 'ADMIN') {
      api.listAgents().then(setAgents).catch(() => {});
    }
  }, [user?.role]);

  if (!ticket) return null;

  const isStaff = user?.role === 'ADMIN' || user?.role === 'AGENT';

  async function handleFieldChange(field, value) {
    try {
      const updated = await api.updateTicket(ticket.id, { [field]: value });
      onUpdated(updated);
      notify(`Updated ${field} to ${value.replace('_', ' ')}`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleGenerateDraft() {
    setGeneratingDraft(true);
    try {
      const res = await api.draftReply(ticket.id);
      setDraftResult(res);
      setDraftText(res.draftReply || '');
      notify(
        res.grounded
          ? isStaff
            ? 'Your AI reply is ready to review!'
            : 'Suggested steps are ready below!'
          : 'No matching help guide found yet — an agent will assist you shortly.',
        res.grounded ? 'success' : 'info'
      );
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setGeneratingDraft(false);
    }
  }

  async function handleSendComment(content, aiAssisted = false, markResolved = false) {
    if (!content.trim()) return;
    setSendingReply(true);
    try {
      const helpfulFlag =
        aiAssisted && aiFeedback ? (aiFeedback === 'up' ? true : false) : null;
      const newComment = await api.addComment(ticket.id, content, aiAssisted, helpfulFlag);
      let updated = {
        ...ticket,
        comments: [...(ticket.comments || []), newComment],
      };
      if (markResolved) {
        updated = await api.resolveTicket(ticket.id);
      }
      onUpdated(updated);
      if (aiAssisted) {
        setDraftResult(null);
        setDraftText('');
      } else {
        setReplyText('');
      }
      notify(markResolved ? 'Reply sent & ticket marked Resolved' : 'Reply posted to ticket thread', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSendingReply(false);
    }
  }

  async function handleQuickResolve() {
    try {
      const updated = await api.resolveTicket(ticket.id);
      onUpdated(updated);
      notify(`Ticket #${ticket.id} marked as Resolved`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleReopen() {
    try {
      const updated = await api.reopenTicket(ticket.id);
      onUpdated(updated);
      notify(`Ticket #${ticket.id} reopened`, 'info');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleSummarize() {
    setSummarizing(true);
    try {
      const res = await api.summarizeTicket(ticket.id);
      setSummaryText(res.summary || '');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSummarizing(false);
    }
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-40 flex justify-end bg-black/60 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-obsidian-900 border-l border-white/10 h-full flex flex-col animate-slide-in-right shadow-2xl"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs text-slate-400">#{ticket.id}</span>
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
              <CategoryBadge category={ticket.category} />
            </div>
            <h2 className="text-base font-semibold text-white leading-snug">{ticket.title}</h2>
            <p className="text-xs text-slate-400">
              Reported by <span className="text-slate-200">{ticket.createdByName}</span> (
              {ticket.createdByEmail})
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {ticket.status !== 'RESOLVED' && ticket.status !== 'CLOSED' ? (
              <button
                type="button"
                onClick={handleQuickResolve}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 hover:bg-emerald-600/30 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition-colors"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                {isStaff ? 'Mark Resolved' : 'This Solved My Issue'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleReopen}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 hover:bg-amber-500/25 px-2.5 py-1.5 text-xs font-medium text-amber-300 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {isStaff ? 'Reopen Ticket' : 'Not Solved? Reopen'}
              </button>
            )}
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Staff Triage Controls */}
          {isStaff && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-white/10 bg-obsidian-950/60 p-3.5">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1">
                  Status
                </label>
                <select
                  value={ticket.status}
                  onChange={(e) => handleFieldChange('status', e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-obsidian-900 px-2.5 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1">
                  Priority
                </label>
                <select
                  value={ticket.priority}
                  onChange={(e) => handleFieldChange('priority', e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-obsidian-900 px-2.5 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1">
                  Assigned To
                </label>
                <select
                  value={agents.find((a) => a.name === ticket.assignedToName)?.id || ''}
                  onChange={(e) => {
                    if (e.target.value) handleFieldChange('assignedToId', Number(e.target.value));
                  }}
                  className="w-full rounded-lg border border-white/10 bg-obsidian-900 px-2.5 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">Unassigned</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.role})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Description */}
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-2">
              Issue Description
            </div>
            <p className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
              {ticket.description}
            </p>
          </div>

          {/* AI RAG Copilot (Available to Staff & Users for Self-Service) */}
          <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-b from-indigo-950/40 to-obsidian-950/80 p-4 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center">
                    <Sparkles className="h-4 w-4 text-indigo-300" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {isStaff ? 'AI RAG Copilot' : 'Instant AI Self-Service'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Finds relevant help articles &amp; drafts a clear solution
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={generatingDraft}
                  onClick={handleGenerateDraft}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-medium text-white shadow-lg shadow-indigo-500/20 transition-all disabled:opacity-60"
                >
                  {generatingDraft ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Searching Docs...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      {isStaff ? 'AI Draft Reply' : 'Get AI Solution'}
                    </>
                  )}
                </button>
              </div>

              {draftResult && (
                <div className="space-y-3 animate-fade-up">
                  {isStaff ? (
                    <textarea
                      rows={6}
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      className="w-full rounded-xl border border-indigo-500/30 bg-obsidian-950 p-3 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none leading-relaxed"
                    />
                  ) : (
                    <div className="rounded-xl border border-indigo-500/25 bg-obsidian-950/90 p-4 text-sm text-slate-100 whitespace-pre-wrap leading-relaxed">
                      {draftText}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      {isStaff && draftResult.citations?.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowCitations((v) => !v)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-indigo-300 transition-colors"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {showCitations ? 'Hide' : 'View'} Sources ({draftResult.citations.length})
                        </button>
                      )}
                      <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1">
                        <span className="text-[10px] text-slate-400 mr-1">Helpful?</span>
                        <button
                          type="button"
                          onClick={() => {
                            setAiFeedback('up');
                            notify('Thanks! Marked AI response as helpful', 'success');
                          }}
                          className={`p-1 rounded transition-colors ${
                            aiFeedback === 'up'
                              ? 'text-emerald-400 bg-emerald-500/15'
                              : 'text-slate-400 hover:text-emerald-300'
                          }`}
                          aria-label="Helpful"
                        >
                          <ThumbsUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAiFeedback('down');
                            notify('Feedback saved — we will improve this answer', 'info');
                          }}
                          className={`p-1 rounded transition-colors ${
                            aiFeedback === 'down'
                              ? 'text-rose-400 bg-rose-500/15'
                              : 'text-slate-400 hover:text-rose-300'
                          }`}
                          aria-label="Not helpful"
                        >
                          <ThumbsDown className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap justify-end gap-2">
                      {isStaff ? (
                        <>
                          <button
                            type="button"
                            disabled={sendingReply || !draftText.trim()}
                            onClick={() => handleSendComment(draftText, true, false)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors disabled:opacity-60"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Send Reply
                          </button>
                          <button
                            type="button"
                            disabled={sendingReply || !draftText.trim()}
                            onClick={() => handleSendComment(draftText, true, true)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-medium text-white transition-colors disabled:opacity-60"
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                            Send &amp; Mark Resolved
                          </button>
                        </>
                      ) : (
                        ticket.status !== 'RESOLVED' && (
                          <button
                            type="button"
                            onClick={handleQuickResolve}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-medium text-white transition-colors"
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                            This Solved My Issue
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {isStaff && showCitations && draftResult.citations?.length > 0 && (
                    <div className="space-y-2 pt-1 animate-fade-up">
                      <div className="text-[11px] font-medium uppercase tracking-wider text-indigo-300">
                        Grounded Source Citations ({draftResult.citations.length})
                      </div>
                      <div className="space-y-2">
                        {draftResult.citations.map((c, idx) => (
                          <div
                            key={`${c.filename}-${c.chunkIndex}-${idx}`}
                            className="rounded-xl border border-white/10 bg-obsidian-900/90 p-3 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                                <FileText className="h-3.5 w-3.5 text-indigo-400" />
                                [Source {idx + 1}] {c.filename} · Chunk #{c.chunkIndex + 1}
                              </span>
                              <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                                {c.similarityScore}% match
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">
                              {c.content}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
          </div>

          {/* Conversation Thread */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Conversation ({ticket.comments?.length || 0})
              </div>
              {isStaff && (
                <button
                  type="button"
                  disabled={summarizing}
                  onClick={handleSummarize}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 px-2.5 py-1 text-[11px] font-medium text-indigo-300 transition-colors disabled:opacity-60"
                >
                  {summarizing ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  Summarize Thread
                </button>
              )}
            </div>

            {summaryText && (
              <div className="rounded-xl border border-violet-500/30 bg-violet-950/20 p-3.5 space-y-1.5 animate-fade-up">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-violet-300">
                  AI 3-Bullet Summary
                </div>
                <p className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {summaryText}
                </p>
              </div>
            )}

            {(!ticket.comments || ticket.comments.length === 0) && (
              <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-500">
                No replies yet. Start the conversation below.
              </div>
            )}

            <div className="space-y-3">
              {ticket.comments?.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-white/10 bg-obsidian-950/70 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/5 text-slate-300">
                        {c.aiAssisted ? (
                          <Bot className="h-3.5 w-3.5 text-indigo-400" />
                        ) : (
                          <UserIcon className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <span className="font-medium text-slate-200">{c.authorName}</span>
                      <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-400">
                        {c.authorRole}
                      </span>
                      {c.aiAssisted && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 text-[10px] text-indigo-300">
                          <Sparkles className="h-2.5 w-2.5" />
                          AI-Assisted
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {new Date(c.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed pl-8">
                    {c.content}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Reply Composer */}
        <div className="p-3 sm:p-4 border-t border-white/10 bg-obsidian-950/90">
          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendComment(replyText, false);
                }
              }}
              placeholder="Write a reply..."
              className="w-full sm:flex-1 rounded-xl border border-white/10 bg-obsidian-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            {isStaff && (
              <button
                type="button"
                disabled={generatingDraft}
                onClick={handleGenerateDraft}
                title="Generate AI follow-up reply using conversation history"
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/35 bg-indigo-500/15 hover:bg-indigo-500/25 px-3 py-2.5 text-xs font-medium text-indigo-300 disabled:opacity-50 transition-colors shrink-0"
              >
                {generatingDraft ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                AI Follow-Up
              </button>
            )}
            <button
              type="button"
              disabled={sendingReply || !replyText.trim()}
              onClick={() => handleSendComment(replyText, false)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50 transition-colors"
            >
              {sendingReply ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
