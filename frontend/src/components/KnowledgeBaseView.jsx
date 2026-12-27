import React, { useEffect, useState } from 'react';
import {
  UploadCloud,
  FileText,
  Trash2,
  Search,
  Loader2,
  Database,
  Sparkles,
  RefreshCw,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';

export default function KnowledgeBaseView({ user }) {
  const { notify } = useToast();
  const [docs, setDocs] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [retryingId, setRetryingId] = useState(null);

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState([]);

  const canUpload = user?.role === 'ADMIN' || user?.role === 'AGENT';
  const isAdmin = user?.role === 'ADMIN';

  async function loadDocs() {
    setLoadingDocs(true);
    try {
      const list = await api.listDocuments();
      setDocs(list);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoadingDocs(false);
    }
  }

  useEffect(() => {
    loadDocs();
  }, []);

  async function handleFileUpload(file) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      notify('Please select a valid PDF file.', 'error');
      return;
    }
    setUploading(true);
    try {
      const created = await api.uploadDocument(file);
      setDocs((prev) => [created, ...prev]);
      if (created.indexingStatus === 'FAILED') {
        notify(`Saved "${created.filename}", but indexing failed. Click Retry to index.`, 'error');
      } else {
        notify(`Indexed "${created.filename}" (${created.chunkCount} sections)`, 'success');
      }
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setUploading(false);
    }
  }

  async function handleRetry(id) {
    setRetryingId(id);
    try {
      const updated = await api.retryDocument(id);
      setDocs((prev) => prev.map((d) => (d.id === id ? updated : d)));
      if (updated.indexingStatus === 'INDEXED') {
        notify(`Indexed "${updated.filename}" successfully`, 'success');
      } else {
        notify('Indexing still failed. Please check vector service and retry.', 'error');
      }
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setRetryingId(null);
    }
  }

  async function handleDelete(id) {
    try {
      await api.deleteDocument(id);
      setDocs((prev) => prev.filter((d) => d.id !== id));
      setConfirmDeleteId(null);
      notify('Document removed from Knowledge Base', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleSearch(e) {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const res = await api.semanticSearch(query, 3);
      setResults(res);
      if (res.length === 0) {
        notify('No matching articles found in Knowledge Base.', 'info');
      }
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: Upload + Indexed Documents */}
      <div className="xl:col-span-7 space-y-6">
        {canUpload && (
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFileUpload(e.dataTransfer.files?.[0]);
            }}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-all ${
              dragActive
                ? 'border-indigo-400 bg-indigo-500/10'
                : 'border-white/15 bg-obsidian-900/60 hover:border-indigo-500/40 hover:bg-obsidian-900'
            }`}
          >
            <input
              type="file"
              accept=".pdf"
              className="hidden"
              disabled={uploading}
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
            />
            <div className="h-12 w-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center mb-3">
              {uploading ? (
                <Loader2 className="h-6 w-6 text-indigo-400 animate-spin" />
              ) : (
                <UploadCloud className="h-6 w-6 text-indigo-400" />
              )}
            </div>
            <div className="text-sm font-medium text-white">
              {uploading ? 'Processing & indexing PDF...' : 'Upload Runbook or FAQ PDF'}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Drag &amp; drop a PDF here, or click to browse (max 15 MB)
            </div>
          </label>
        )}

        <div className="rounded-2xl border border-white/10 bg-obsidian-900/70 overflow-hidden">
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-indigo-400" />
              <h3 className="text-sm font-semibold text-white">
                Indexed Knowledge Documents ({docs.length})
              </h3>
            </div>
          </div>

          {loadingDocs ? (
            <div className="p-8 text-center text-xs text-slate-400">Loading documents...</div>
          ) : docs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No PDFs indexed yet. Upload a troubleshooting guide above to power RAG replies.
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {docs.map((doc) => (
                <div
                  key={doc.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.02]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0">
                      <FileText className="h-4 w-4 text-indigo-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-slate-200 truncate">
                          {doc.filename}
                        </span>
                        {doc.indexingStatus === 'FAILED' ? (
                          <span className="rounded-full border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-medium text-rose-300 shrink-0">
                            Failed
                          </span>
                        ) : doc.indexingStatus === 'PENDING' ? (
                          <span className="rounded-full border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300 shrink-0">
                            Pending
                          </span>
                        ) : (
                          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300 shrink-0">
                            Indexed
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {doc.chunkCount} {doc.chunkCount === 1 ? 'chunk' : 'chunks'} ·{' '}
                        {(doc.fileSizeBytes / 1024).toFixed(1)} KB · Uploaded{' '}
                        {new Date(doc.uploadedAt).toLocaleString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        by {doc.uploadedByName}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-1.5">
                    {canUpload && doc.indexingStatus === 'FAILED' && (
                      <button
                        onClick={() => handleRetry(doc.id)}
                        disabled={retryingId === doc.id}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1 text-[11px] font-medium text-amber-300 disabled:opacity-50"
                        title="Retry indexing"
                      >
                        <RefreshCw className={`h-3 w-3 ${retryingId === doc.id ? 'animate-spin' : ''}`} />
                        Retry
                      </button>
                    )}
                    {isAdmin && (
                      <>
                        {confirmDeleteId === doc.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleDelete(doc.id)}
                              className="rounded-lg bg-rose-600 hover:bg-rose-500 px-2.5 py-1 text-[11px] font-medium text-white"
                            >
                              Confirm
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/5"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteId(doc.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                            title="Delete document"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Live ChromaDB Semantic Search Playground */}
      <div className="xl:col-span-5">
        <div className="rounded-2xl border border-white/10 bg-obsidian-900/70 p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-violet-300" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Smart Document Search</h3>
              <p className="text-[11px] text-slate-400">
                Search across your uploaded support guides and runbooks
              </p>
            </div>
          </div>

          <form noValidate onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  if (!val.trim()) setResults([]);
                }}
                placeholder="e.g. How to fix VPN DNS timeout?"
                className="w-full rounded-xl border border-white/10 bg-obsidian-950 pl-9 pr-8 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setResults([]);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={searching}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
            >
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
            </button>
          </form>

          <div className="space-y-3 pt-1">
            {results.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-500">
                Enter a query above to inspect top-3 matching chunks and cosine similarity scores.
              </div>
            ) : (
              results.map((r, i) => (
                <div
                  key={`${r.filename}-${r.chunkIndex}-${i}`}
                  className="rounded-xl border border-white/10 bg-obsidian-950/80 p-3.5 space-y-2 animate-fade-up"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-indigo-300">
                      {r.filename} · Chunk #{r.chunkIndex + 1}
                    </span>
                    <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                      {r.similarityScore}% match
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{r.content}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
