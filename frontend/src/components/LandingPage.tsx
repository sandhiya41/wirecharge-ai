import React, { useEffect, useState } from 'react';
import {
  Zap, Car, Bike, Bus, Truck, ShieldCheck, Cpu, MapPin, Activity,
  ArrowRight, CheckCircle2, Send, Layers, Database, Cloud, Sparkles,
} from 'lucide-react';
import { DynamicChargingIllustration, StaticChargingIllustration } from './Illustrations';
import { apiRequest } from '../services/api';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
  onExplorePlatform: () => void;
  onRegisterEv: () => void;
  isAuthenticated: boolean;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenAuth,
  onExplorePlatform,
  onRegisterEv,
  isAuthenticated,
}) => {
  const [stats, setStats] = useState({
    stationsCount: 9,
    vehiclesCount: 6,
    sessionsCount: 5,
    totalEnergyKwh: 261.0,
    electrifiedRoadKm: 27.2,
  });

  const [contactForm, setContactForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [contactStatus, setContactStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    apiRequest<any>('/api/platform/stats')
      .then((d) => setStats(d))
      .catch(() => {});
  }, []);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setContactStatus(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/contact', {
        method: 'POST',
        body: JSON.stringify(contactForm),
      });
      setContactStatus({ type: 'ok', text: res.message });
      setContactForm({ name: '', email: '', subject: '', message: '' });
    } catch (err: any) {
      setContactStatus({ type: 'err', text: err.message || 'Failed to send message.' });
    } finally {
      setSending(false);
    }
  };

  const evCategories = [
    { name: 'Electric Cars', desc: 'Dual-mode dynamic road & static resonant pad support up to 150 kW', icon: Car, badge: 'Dynamic + Static' },
    { name: 'Electric Bikes', desc: 'Lightweight inductive kickstand & dock charging up to 11 kW', icon: Bike, badge: 'Static + Wired' },
    { name: 'Electric Scooters', desc: 'Micro-mobility Qi-EV smart parking pads for urban fleets', icon: Zap, badge: 'Pad Dock' },
    { name: 'Electric Buses', desc: 'High-power 250 kW transit busway dynamic coil corridors', icon: Bus, badge: 'Transit Grid' },
    { name: 'Electric Vans', desc: 'Last-mile logistics fleet scheduling & compatibility verification', icon: Truck, badge: 'Fleet Ready' },
    { name: 'Commercial EVs', desc: 'Heavy-duty MCS/CCS2 & inductive freight corridor orchestration', icon: Truck, badge: '350 kW Max' },
  ];

  const features = [
    { title: 'Strict Hardware Compatibility Guard', desc: 'Automatically verifies receiver coil standards (SAE J2954, IPT-Dynamic, CCS2) before authorizing any charging session.', icon: ShieldCheck },
    { title: 'AI/ML Energy Intelligence', desc: 'Scikit-learn models predict trip battery consumption, 24h grid demand, charging cost, and optimal station routing.', icon: Cpu },
    { title: 'Live Dynamic & Static Simulation', desc: 'Real-time WebSocket telemetry simulating moving highway coil handoffs, pad alignment, and CC-CV battery tapering.', icon: Activity },
    { title: 'Smart Multi-Mode Station Map', desc: 'Discover electrified highways, resonant pads, and CCS2 superhubs filtered by EV category and live slot count.', icon: MapPin },
  ];

  return (
    <div className="min-h-screen grid-bg text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-cyan-500/15 bg-[#040916]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-400 to-emerald-400 flex items-center justify-center shadow-lg shadow-cyan-500/25">
              <Zap className="w-5 h-5 text-slate-950 font-bold" />
            </div>
            <div>
              <span className="font-display font-bold text-lg tracking-tight text-white">WireCharge</span>
              <span className="ml-1 text-xs font-mono font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-1.5 py-0.5 rounded">
                AI
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-sm text-slate-300">
            <a href="#illustrations" className="hover:text-cyan-300 transition">Charging Modes</a>
            <a href="#categories" className="hover:text-cyan-300 transition">EV Categories</a>
            <a href="#how-it-works" className="hover:text-cyan-300 transition">How It Works</a>
            <a href="#tech" className="hover:text-cyan-300 transition">Architecture</a>
            <a href="#contact" className="hover:text-cyan-300 transition">Contact</a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {isAuthenticated ? (
              <button
                onClick={onExplorePlatform}
                className="px-3 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-semibold text-xs sm:text-sm hover:opacity-95 transition cursor-pointer"
              >
                Open Console
              </button>
            ) : (
              <>
                <button
                  onClick={() => onOpenAuth('login')}
                  className="px-2.5 sm:px-3.5 py-2 rounded-xl border border-cyan-500/30 text-cyan-200 text-xs sm:text-sm font-medium hover:bg-cyan-500/10 transition cursor-pointer"
                >
                  Log In
                </button>
                <button
                  onClick={() => onOpenAuth('register')}
                  className="px-3 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-semibold text-xs sm:text-sm hover:opacity-95 transition shadow-lg shadow-cyan-500/20 cursor-pointer"
                >
                  Register
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14 pb-16">
        <div className="text-center max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 text-xs font-medium mb-6">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            Universal Wireless EV Charging &amp; AI Energy Management Ecosystem (Simulated Grid Telemetry)
          </div>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-tight">
            Powering the Future of{' '}
            <span className="bg-gradient-to-r from-cyan-400 via-sky-300 to-emerald-400 bg-clip-text text-transparent">
              Electric Mobility
            </span>
          </h1>
          <p className="mt-5 text-lg sm:text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed">
            One intelligent platform for wireless EV charging, energy prediction and universal electric vehicle management.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={onExplorePlatform}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold text-sm sm:text-base shadow-xl shadow-cyan-500/25 hover:brightness-105 transition cursor-pointer"
            >
              Explore Platform
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onRegisterEv}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl glass-card border border-cyan-400/40 text-cyan-200 font-semibold text-sm sm:text-base hover:bg-cyan-500/15 transition cursor-pointer"
            >
              Register Your EV
            </button>
          </div>
        </div>

        {/* Dynamic & Static Wireless Illustrations */}
        <div id="illustrations" className="mt-14 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <DynamicChargingIllustration active />
          <StaticChargingIllustration active />
        </div>
      </section>

      {/* Statistics Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14">
        <div className="glass-card rounded-2xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
            <h2 className="font-display text-lg font-semibold text-white">Live Ecosystem Telemetry Snapshot</h2>
            <span className="text-[11px] font-mono uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/30">
              Simulated Environment Data
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              { label: 'Active Smart Hubs', value: stats.stationsCount, accent: 'text-cyan-300' },
              { label: 'Registered EV Fleet', value: stats.vehiclesCount, accent: 'text-emerald-300' },
              { label: 'Electrified Road km', value: `${stats.electrifiedRoadKm} km`, accent: 'text-sky-300' },
              { label: 'Energy Delivered (Sim)', value: `${stats.totalEnergyKwh} kWh`, accent: 'text-emerald-400' },
              { label: 'Charging Sessions', value: stats.sessionsCount, accent: 'text-cyan-200' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-slate-950/60 border border-slate-800/80 p-4">
                <div className={`font-display text-2xl sm:text-3xl font-bold ${item.accent}`}>{item.value}</div>
                <div className="text-xs text-slate-400 mt-1">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* EV Categories */}
      <section id="categories" className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="text-center mb-10">
          <h2 className="font-display text-3xl font-bold text-white">Universal Electric Vehicle Support</h2>
          <p className="text-slate-400 mt-2 max-w-2xl mx-auto">
            From lightweight urban micro-mobility to heavy-duty electric transit fleets — with strict hardware compatibility enforcement.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {evCategories.map((cat) => {
            const Icon = cat.icon;
            return (
              <div key={cat.name} className="glass-card glass-card-hover rounded-2xl p-5 flex items-start gap-4">
                <div className="h-11 w-11 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-cyan-300" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-white">{cat.name}</h3>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                      {cat.badge}
                    </span>
                  </div>
                  <p className="text-sm text-slate-400 mt-1.5">{cat.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Platform Features */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="glass-card rounded-2xl p-6 flex gap-4">
                <div className="h-12 w-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                  <Icon className="w-6 h-6 text-emerald-300" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold text-white">{f.title}</h3>
                  <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">{f.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <h2 className="font-display text-3xl font-bold text-white text-center mb-10">How WireCharge AI Works</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { step: '01', title: 'Register EV & Standards', desc: 'Add battery specs, max kW, and receiver hardware (Dynamic/Static/Conventional).' },
            { step: '02', title: 'Compatibility Verification', desc: 'Compatibility engine blocks unsafe wireless pairings and surfaces certified stations.' },
            { step: '03', title: 'AI Route & Mode Advice', desc: 'Scikit-learn models forecast consumption, tariffs, and optimal charging windows.' },
            { step: '04', title: 'Live Telemetry & Billing', desc: 'Stream simulated BMS & coil metrics over WebSockets and settle billing automatically.' },
          ].map((item) => (
            <div key={item.step} className="glass-card rounded-2xl p-5">
              <div className="text-xs font-mono font-bold text-cyan-400 mb-2">STEP {item.step}</div>
              <h3 className="font-semibold text-white mb-1.5">{item.title}</h3>
              <p className="text-sm text-slate-400">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Technology Stack Overview */}
      <section id="tech" className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="glass-card rounded-2xl p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold text-white mb-6">Enterprise Polyglot Architecture</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="flex items-center gap-2 text-cyan-300 font-semibold mb-2">
                <Layers className="w-4 h-4" /> Microservices &amp; IoT
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Node.js/Express API Gateway + WebSocket telemetry engine, Java Spring Boot core microservices, Python FastAPI ML service, and C++/Python IoT hardware simulators.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="flex items-center gap-2 text-emerald-300 font-semibold mb-2">
                <Database className="w-4 h-4" /> Multi-Model Persistence
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                PostgreSQL &amp; MySQL schemas for relational users, EVs, stations &amp; billing; MongoDB for telemetry &amp; sessions; Redis for real-time state &amp; caching; SQLite local fallback.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="flex items-center gap-2 text-sky-300 font-semibold mb-2">
                <Cloud className="w-4 h-4" /> DevOps, QA &amp; Multi-Cloud
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Docker Compose orchestration, GitHub Actions CI/CD, Robot Framework &amp; Java Selenium test suites, and deployment blueprints for AWS, Azure, and GCP.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="max-w-4xl mx-auto px-4 sm:px-6 py-14">
        <div className="glass-card rounded-2xl p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold text-white mb-2">Connect With WireCharge Engineering</h2>
          <p className="text-sm text-slate-400 mb-6">
            Interested in pilot corridors, fleet onboarding, or internship technical demos? Send a message below.
          </p>
          <form onSubmit={handleContactSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                required
                placeholder="Your Name"
                value={contactForm.name}
                onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-4 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
              <input
                type="email"
                required
                placeholder="Email Address"
                value={contactForm.email}
                onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-4 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Subject"
              value={contactForm.subject}
              onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
              className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-4 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
            <textarea
              rows={3}
              required
              placeholder="Tell us about your EV fleet or charging corridor requirements..."
              value={contactForm.message}
              onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
              className="w-full rounded-xl bg-slate-950/80 border border-slate-700 px-4 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
            {contactStatus && (
              <div
                className={`text-sm px-4 py-2.5 rounded-xl border ${
                  contactStatus.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/35 text-rose-300'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  {contactStatus.text}
                </span>
              </div>
            )}
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-semibold text-sm hover:opacity-95 transition cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {sending ? 'Sending...' : 'Send Inquiry'}
            </button>
          </form>
        </div>
      </section>

      <footer className="border-t border-slate-800/80 py-6 text-center text-xs text-slate-500">
        WireCharge AI © 2026 — Universal Wireless EV Charging &amp; Intelligent Energy Management Platform (Simulated Telemetry Mode)
      </footer>
    </div>
  );
};
