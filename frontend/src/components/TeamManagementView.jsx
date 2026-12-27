import React, { useEffect, useState } from 'react';
import { Shield, UserPlus, Loader2, Users, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';

const ROLES = ['USER', 'AGENT', 'ADMIN'];

export default function TeamManagementView({ currentUser }) {
  const { notify } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('AGENT');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    api
      .adminListUsers()
      .then(setUsers)
      .catch((err) => notify(err.message, 'error'))
      .finally(() => setLoading(false));
  }, []);

  async function handleRoleChange(userId, newRole) {
    const prevUsers = users;
    setUsers((list) => list.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
    try {
      const updated = await api.adminUpdateUserRole(userId, newRole);
      setUsers((list) => list.map((u) => (u.id === updated.id ? updated : u)));
      notify(`Updated ${updated.name}'s role to ${updated.role}`, 'success');
    } catch (err) {
      setUsers(prevUsers);
      notify(err.message, 'error');
    }
  }

  async function handleToggleActive(targetUser) {
    const prevUsers = users;
    const nextActive = !targetUser.active;
    setUsers((list) =>
      list.map((u) => (u.id === targetUser.id ? { ...u, active: nextActive } : u))
    );
    try {
      const updated = await api.adminUpdateUserStatus(targetUser.id, nextActive);
      setUsers((list) => list.map((u) => (u.id === updated.id ? updated : u)));
      notify(
        updated.active ? `Restored access for ${updated.name}` : `Revoked access for ${updated.name}`,
        updated.active ? 'success' : 'info'
      );
    } catch (err) {
      setUsers(prevUsers);
      notify(err.message, 'error');
    }
  }

  async function handleDeleteUser(targetUser) {
    const prevUsers = users;
    setUsers((list) => list.filter((u) => u.id !== targetUser.id));
    try {
      await api.adminDeleteUser(targetUser.id);
      notify(`Removed ${targetUser.name} from workspace`, 'info');
    } catch (err) {
      setUsers(prevUsers);
      notify(err.message, 'error');
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    setCreating(true);
    try {
      const finalPassword = password.trim() || `Resolve#${Math.random().toString(36).slice(2, 10)}`;
      const created = await api.adminCreateUser({
        name,
        email,
        password: finalPassword,
        role,
      });
      setUsers((prev) => [...prev, created]);
      setName('');
      setEmail('');
      setPassword('');
      setRole('AGENT');
      notify(`Granted ${created.role} access to ${created.name}`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: Team Roster & Role Controls */}
      <div className="xl:col-span-7 rounded-2xl border border-white/10 bg-obsidian-900/70 overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-indigo-400" />
            <h3 className="text-sm font-semibold text-white">
              Workspace Users &amp; Roles ({users.length})
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">Admin Access Only</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading users...</div>
        ) : (
          <div className="divide-y divide-white/5">
            {users.map((u) => {
              const isSelf = u.id === currentUser?.id;
              return (
                <div
                  key={u.id}
                  className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-white truncate">
                        {u.name} {isSelf && <span className="text-[11px] text-indigo-400">(You)</span>}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium border ${
                          u.active
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        }`}
                      >
                        {u.active ? 'Active' : 'Revoked'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 truncate">{u.email}</div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      disabled={isSelf}
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value)}
                      className="rounded-lg border border-white/10 bg-obsidian-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none disabled:opacity-50"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                            u.active
                              ? 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                          }`}
                        >
                          {u.active ? 'Revoke' : 'Restore'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u)}
                          title="Remove user"
                          className="rounded-lg p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Add Team Member / Grant Access */}
      <div className="xl:col-span-5">
        <div className="rounded-2xl border border-white/10 bg-obsidian-900/70 p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-[#7C3AED]/15 border border-[#7C3AED]/30 flex items-center justify-center">
              <Shield className="h-4 w-4 text-indigo-300" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Register &amp; Grant Access</h3>
              <p className="text-[11px] text-slate-400">
                Add user by email (password optional if they sign in with Google)
              </p>
            </div>
          </div>

          <form noValidate onSubmit={handleCreateUser} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Vikram Nair"
                className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vikram@gmail.com"
                className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Password <span className="text-slate-500">(Optional)</span>
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Google-only if blank"
                  className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              Register &amp; Grant Access
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
