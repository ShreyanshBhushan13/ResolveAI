import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, ShieldCheck, ArrowRight, Loader2, KeyRound } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import ResolveLogo from './ResolveLogo';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@resolveai.io', role: 'Full access + KB' },
  { label: 'Agent', email: 'agent@resolveai.io', role: 'Triage + AI Drafts' },
  { label: 'User', email: 'user@resolveai.io', role: 'Submit tickets' },
];

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export default function AuthView({ onAuthSuccess }) {
  const { notify } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showDemo, setShowDemo] = useState(false);

  const googleBtnRef = useRef(null);
  const onAuthRef = useRef(onAuthSuccess);
  const notifyRef = useRef(notify);
  onAuthRef.current = onAuthSuccess;
  notifyRef.current = notify;

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !googleBtnRef.current) return;

    const initGoogle = () => {
      if (window.google?.accounts?.id && googleBtnRef.current) {
        googleBtnRef.current.innerHTML = '';
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: async (response) => {
            setLoading(true);
            try {
              const res = await api.googleLogin(response.credential);
              sessionStorage.setItem('resolveai_token', res.token);
              notifyRef.current(`Welcome back, ${res.user.name.split(' ')[0]}!`, 'success');
              onAuthRef.current(res.user);
            } catch (err) {
              notifyRef.current(err.message, 'error');
            } finally {
              setLoading(false);
            }
          },
        });
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          theme: 'filled_black',
          size: 'large',
          width: 360,
          shape: 'pill',
        });
      }
    };

    if (window.google?.accounts?.id) {
      initGoogle();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGoogle;
    document.body.appendChild(script);
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email.trim() || !password) {
      notify('Please enter your email and password.', 'info');
      return;
    }
    setLoading(true);
    try {
      const res = await api.login(email, password);
      sessionStorage.setItem('resolveai_token', res.token);
      notify(`Welcome back, ${res.user.name.split(' ')[0]}!`, 'success');
      onAuthSuccess(res.user);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function quickDemoLogin(demoEmail) {
    setLoading(true);
    try {
      const res = await api.login(demoEmail, 'password123');
      sessionStorage.setItem('resolveai_token', res.token);
      notify(`Welcome back, ${res.user.name.split(' ')[0]}!`, 'success');
      onAuthSuccess(res.user);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden bg-obsidian-950 flex flex-col lg:flex-row">
      {/* Left Hero Panel */}
      <div className="relative lg:w-1/2 p-8 lg:p-14 flex flex-col justify-between overflow-hidden border-b lg:border-b-0 lg:border-r border-white/10 bg-gradient-to-br from-obsidian-900 via-obsidian-950 to-indigo-950/30">
        <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-indigo-600/20 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-violet-600/10 blur-3xl pointer-events-none" />

        <div className="relative flex items-center gap-3">
          <ResolveLogo />
        </div>

        <div className="relative my-10 lg:my-0 space-y-6 max-w-lg">
          <h1 className="text-3xl lg:text-4xl font-semibold tracking-tight text-white leading-tight">
            Smart Support.{' '}
            <span className="bg-gradient-to-r from-indigo-400 to-violet-300 bg-clip-text text-transparent">
              Faster Resolution.
            </span>
          </h1>
          <p className="text-slate-400 text-sm lg:text-base leading-relaxed">
            Submit support tickets, get instant AI-guided solutions, and track every issue from
            open to resolved in one unified workspace.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <Sparkles className="h-4 w-4 text-indigo-400 mb-2" />
              <div className="text-sm font-medium text-slate-200">Instant AI Help</div>
              <div className="text-xs text-slate-400 mt-1">
                Clear, step-by-step troubleshooting tailored to your issue in seconds.
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <ShieldCheck className="h-4 w-4 text-emerald-400 mb-2" />
              <div className="text-sm font-medium text-slate-200">Live Ticket Tracking</div>
              <div className="text-xs text-slate-400 mt-1">
                Follow status updates, SLA targets, and team replies in real time.
              </div>
            </div>
          </div>
        </div>

        <div className="relative text-xs text-slate-500">
          ResolveAI · Enterprise Support Desk
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl font-semibold text-white">Sign in to workspace</h2>
            <p className="text-sm text-slate-400 mt-1">
              Access is managed by your Admin. Sign in with your granted email or Google.
            </p>
          </div>

          {GOOGLE_CLIENT_ID && (
            <>
              <div ref={googleBtnRef} className="flex justify-center min-h-[42px]" />
              <div className="relative flex items-center">
                <div className="flex-grow border-t border-white/10" />
                <span className="mx-3 text-[11px] uppercase tracking-wider text-slate-500">or</span>
                <div className="flex-grow border-t border-white/10" />
              </div>
            </>
          )}

          <form noValidate onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded-xl border border-white/10 bg-obsidian-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 [&:-webkit-autofill]:shadow-[inset_0_0_0px_1000px_#0B1120] [&:-webkit-autofill]:[-webkit-text-fill-color:#ffffff]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-white/10 bg-obsidian-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 [&:-webkit-autofill]:shadow-[inset_0_0_0px_1000px_#0B1120] [&:-webkit-autofill]:[-webkit-text-fill-color:#ffffff]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/20 transition-all disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Sign In
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="flex items-center justify-end text-xs text-slate-400">
            <button
              type="button"
              onClick={() => setShowDemo((v) => !v)}
              className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-200"
            >
              <KeyRound className="h-3 w-3" />
              {showDemo ? 'Hide Demo' : 'Demo Access'}
            </button>
          </div>

          {showDemo && (
            <div className="rounded-xl border border-white/10 bg-obsidian-900/70 p-3">
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400 mb-2">
                Demo Roles (Recruiter Preview)
              </div>
              <div className="grid grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => quickDemoLogin(acc.email)}
                    className="rounded-lg border border-white/10 bg-white/[0.03] hover:bg-indigo-500/15 hover:border-indigo-500/40 p-2 text-left transition-all"
                  >
                    <div className="text-xs font-semibold text-slate-200">{acc.label}</div>
                    <div className="text-[10px] text-slate-500 truncate">{acc.role}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
