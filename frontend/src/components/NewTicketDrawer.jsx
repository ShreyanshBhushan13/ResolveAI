import React, { useState } from 'react';
import { X, Loader2, Send, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';

const PRIORITIES = ['AUTO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const CATEGORIES = ['AUTO', 'NETWORK', 'ACCESS', 'BUG', 'BILLING', 'INFRASTRUCTURE', 'GENERAL'];

export default function NewTicketDrawer({ open, onClose, onCreated }) {
  const { notify } = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('AUTO');
  const [category, setCategory] = useState('AUTO');
  const [submitting, setSubmitting] = useState(false);
  const [assisting, setAssisting] = useState(false);

  if (!open) return null;

  async function handleAiDraft() {
    if (title.trim().length < 3) {
      notify('Enter a short Subject first so AI can write the description.', 'info');
      return;
    }
    setAssisting(true);
    try {
      const res = await api.assistDescription(title.trim(), description.trim());
      setDescription(res.description || '');
      notify('AI drafted your ticket description!', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setAssisting(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (title.trim().length < 4) {
      notify('Please enter a Subject (at least 4 characters).', 'info');
      return;
    }
    if (description.trim().length < 10) {
      notify('Please add a brief description (or click Draft with AI).', 'info');
      return;
    }
    setSubmitting(true);
    try {
      const created = await api.createTicket({
        title: title.trim(),
        description: description.trim(),
        priority: priority === 'AUTO' ? null : priority,
        category: category === 'AUTO' ? null : category,
      });
      notify(
        `Ticket #${created.id} created (${created.category} · ${created.priority})`,
        'success'
      );
      setTitle('');
      setDescription('');
      setPriority('AUTO');
      setCategory('AUTO');
      onCreated(created);
      onClose();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-40 flex justify-end bg-black/60 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-obsidian-900 border-l border-white/10 h-full flex flex-col animate-slide-in-right shadow-2xl"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="text-base font-semibold text-white">Create Support Ticket</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Describe your issue or let AI draft the details from your subject.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Subject / Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. VPN keeps disconnecting every 5 minutes"
              className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3 py-2.5 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c === 'AUTO' ? 'Auto-Detect (AI Triage)' : c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3 py-2.5 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p === 'AUTO' ? 'Auto-Detect (AI Triage)' : p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-slate-300">
                Detailed Description
              </label>
              <button
                type="button"
                disabled={assisting}
                onClick={handleAiDraft}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/35 bg-indigo-500/15 hover:bg-indigo-500/25 px-2.5 py-1 text-[11px] font-medium text-indigo-300 transition-colors disabled:opacity-60"
              >
                {assisting ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                Draft with AI
              </button>
            </div>
            <textarea
              rows={6}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include error messages, steps to reproduce, or click Draft with AI..."
              className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 px-5 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-500/20 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Submit Ticket
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
