import React, { useEffect, useState } from 'react';
import { Receipt, User as UserIcon, Bell, CheckCheck } from 'lucide-react';
import { apiRequest } from '../services/api';
import type { BillingTransaction, NotificationItem, User } from '../types';

interface BillingAndProfileProps {
  user: User;
  notifications: NotificationItem[];
  onUserUpdated: (user: User) => void;
  onRefreshNotifications: () => void;
}

export const BillingAndProfile: React.FC<BillingAndProfileProps> = ({
  user,
  notifications,
  onUserUpdated,
  onRefreshNotifications,
}) => {
  const [transactions, setTransactions] = useState<BillingTransaction[]>([]);
  const [summary, setSummary] = useState({ totalSpentUsd: 0, totalEnergyKwh: 0, invoiceCount: 0 });
  const [fullName, setFullName] = useState(user.fullName);
  const [city, setCity] = useState(user.city || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<any>('/api/billing')
      .then((res) => {
        setTransactions(res.transactions || []);
        setSummary(res.summary || { totalSpentUsd: 0, totalEnergyKwh: 0, invoiceCount: 0 });
      })
      .catch(() => {});
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    const res = await apiRequest<{ user: User }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({ fullName, city, phone }),
    });
    onUserUpdated(res.user);
    setSavedMsg('Profile saved.');
  };

  const markAllRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'PUT' });
    onRefreshNotifications();
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-bold text-white">Billing, Notifications &amp; Profile</h2>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h3 className="font-display font-semibold text-white flex items-center gap-2">
            <UserIcon className="w-4 h-4 text-cyan-400" />
            Account Profile ({user.role.toUpperCase()})
          </h3>
          <form onSubmit={saveProfile} className="space-y-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Full Name</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Email</label>
              <input disabled value={user.email} className="w-full rounded-xl bg-slate-950/50 border border-slate-800 px-3 py-2 text-slate-400" />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">City</label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Phone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            {savedMsg && <div className="text-emerald-300">{savedMsg}</div>}
            <button type="submit" className="w-full py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-bold cursor-pointer">
              Update Profile
            </button>
          </form>
        </div>

        {/* Notifications */}
        <div className="lg:col-span-2 glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-400" />
              Live Telemetry &amp; Compatibility Notifications
            </h3>
            <button onClick={markAllRead} className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:underline cursor-pointer">
              <CheckCheck className="w-3.5 h-3.5" /> Mark all read
            </button>
          </div>
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-xl p-3 border text-xs ${
                  n.is_read ? 'bg-slate-950/50 border-slate-800 text-slate-400' : 'bg-cyan-500/10 border-cyan-500/35 text-slate-100'
                }`}
              >
                <div className="font-semibold">{n.title}</div>
                <div className="mt-0.5 text-slate-300">{n.message}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Billing Ledger */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display font-semibold text-white flex items-center gap-2">
            <Receipt className="w-4 h-4 text-amber-300" />
            Simulated Billing &amp; Payment Ledger
          </h3>
          <div className="text-xs text-slate-300">
            Total Energy: <strong className="text-emerald-300">{summary.totalEnergyKwh} kWh</strong> • Total Billed:{' '}
            <strong className="text-amber-300">${summary.totalSpentUsd}</strong>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="pb-2.5 pr-4">Invoice</th>
                <th className="pb-2.5 pr-4">Vehicle</th>
                <th className="pb-2.5 pr-4">Station</th>
                <th className="pb-2.5 pr-4">Mode</th>
                <th className="pb-2.5 pr-4">Energy</th>
                <th className="pb-2.5 pr-4">Amount</th>
                <th className="pb-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {transactions.map((t) => (
                <tr key={t.id}>
                  <td className="py-2.5 pr-4 font-mono text-cyan-300">{t.session_ref}</td>
                  <td className="py-2.5 pr-4 text-white">{t.vehicle_name}</td>
                  <td className="py-2.5 pr-4 text-slate-300">{t.station_name}</td>
                  <td className="py-2.5 pr-4 text-slate-300">{t.charging_mode.replace('_', ' ')}</td>
                  <td className="py-2.5 pr-4 text-emerald-300">{Number(t.energy_transferred_kwh).toFixed(2)} kWh</td>
                  <td className="py-2.5 pr-4 text-white font-semibold">${Number(t.amount_usd).toFixed(2)}</td>
                  <td className="py-2.5">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 uppercase text-[10px]">
                      {t.payment_status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
