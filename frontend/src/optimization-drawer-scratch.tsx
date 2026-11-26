

// `src/components/OptimizationDrawer.tsx`**:

import React, { useState } from 'react';
import type { JobApplication, OptimizationArtifact } from '../types/crm';
import {
  X,
  SearchCheck,
  Sparkles,
  Building2,
  Copy,
  Check,
  AlertTriangle,
  CheckCircle2,
  ExternalLink
} from 'lucide-react';

interface OptimizationDrawerProps {
  application: JobApplication;
  onClose: () => void;
  // Optional pre-loaded artifact or generator handler
  initialArtifact?: OptimizationArtifact | null;
  onRunAudit?: (applicationId: string) => Promise<OptimizationArtifact>;
}

// Fallback sample data if no artifact has been generated yet
const DEFAULT_MOCK_ARTIFACT: OptimizationArtifact = {
  match_score: 82,
  missing_keywords: ['Kubernetes', 'Alembic', 'AWS App Runner', 'CI/CD'],
  buzzword_flags: ['hardworking self-starter', 'team player'],
  tailored_bullets: [
    'Engineered high-throughput asynchronous REST APIs using FastAPI and PostgreSQL, reducing latency by 28%.',
    'Architected relational schema migrations using Alembic and SQLAlchemy 2.0 with zero-downtime deployment safety.',
    'Packaged backend microservices into multi-stage Docker containers with automated pytest CI pipelines.',
  ],
  company_news: [
    'Announced multi-region cloud infrastructure expansion to support enterprise growth.',
    'Recent tech blog post highlights migration toward event-driven asynchronous microservices.',
    'Talking Point: Ask the team how they manage zero-downtime database schema migrations during canary releases.',
  ],
};

export const OptimizationDrawer: React.FC<OptimizationDrawerProps> = ({
  application,
  onClose,
  initialArtifact,
  onRunAudit,
}) => {
  const [activeTab, setActiveTab] = useState<'audit' | 'bullets' | 'prep'>('audit');
  const [artifact, setArtifact] = useState<OptimizationArtifact>(
    initialArtifact || DEFAULT_MOCK_ARTIFACT
  );
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const handleCopy = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleRerun = async () => {
    if (!onRunAudit) return;
    try {
      setIsRunning(true);
      const updated = await onRunAudit(application.id);
      setArtifact(updated);
    } finally {
      setIsRunning(false);
    }
  };

  const matchPct = Math.round(artifact.match_score);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-xl bg-white shadow-2xl flex flex-col">
          {/* 1. Drawer Header */}
          <div className="px-6 py-5 border-b border-slate-200 bg-slate-50 flex items-start justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700">
                  {application.stage}
                </span>
                <span className="text-xs text-slate-400">Optimization Workspace</span>
              </div>
              <h2 className="text-lg font-bold text-slate-900 leading-snug">
                {application.job_title}
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-medium text-slate-700">{application.company_name}</span>
                {application.location && <span>• {application.location}</span>}
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition"
              title="Close drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 2. Navigation Tabs */}
          <div className="flex border-b border-slate-200 px-6 bg-white text-xs font-semibold">
            <button
              onClick={() => setActiveTab('audit')}
              className={`py-3 px-3 border-b-2 flex items-center gap-1.5 transition ${
                activeTab === 'audit'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <SearchCheck className="w-4 h-4" />
              <span>Keyword Audit</span>
            </button>
            <button
              onClick={() => setActiveTab('bullets')}
              className={`py-3 px-3 border-b-2 flex items-center gap-1.5 transition ${
                activeTab === 'bullets'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>AI Bullets</span>
            </button>
            <button
              onClick={() => setActiveTab('prep')}
              className={`py-3 px-3 border-b-2 flex items-center gap-1.5 transition ${
                activeTab === 'prep'
                  ? 'border-amber-500 text-amber-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Building2 className="w-4 h-4" />
              <span>Interview Prep</span>
              {application.stage === 'Interviewing' && (
                <span className="w-2 h-2 rounded-full bg-amber-500 ml-1" />
              )}
            </button>
          </div>

          {/* 3. Drawer Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* TAB 1: KEYWORD AUDIT */}
            {activeTab === 'audit' && (
              <div className="space-y-6">
                {/* Match Score Card */}
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      ATS Match Score
                    </span>
                    <span className={`text-xl font-extrabold ${
                      matchPct >= 75 ? 'text-emerald-600' : matchPct >= 50 ? 'text-amber-600' : 'text-slate-600'
                    }`}>
                      {matchPct}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        matchPct >= 75 ? 'bg-emerald-500' : matchPct >= 50 ? 'bg-amber-500' : 'bg-slate-400'
                      }`}
                      style={{ width: `${matchPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-2">
                    Evaluated against your active primary resume using NLTK term frequency analysis.
                  </p>
                </div>

                {/* Missing Keywords ("Must-Haves") */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2.5 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-500" />
                    <span>Missing High-Priority Keywords</span>
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {artifact.missing_keywords.map((kw) => (
                      <span
                        key={kw}
                        className="px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200"
                      >
                        + {kw}
                      </span>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    Incorporate these keywords into your application bullets or cover letter to pass automated screening.
                  </p>
                </div>

                {/* Buzzword Warnings */}
                {artifact.buzzword_flags && artifact.buzzword_flags.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-1.5">
                      <span className="text-amber-500 font-bold">⚠️</span>
                      <span>Buzzwords Flagged</span>
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {artifact.buzzword_flags.map((bw) => (
                        <span
                          key={bw}
                          className="px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 line-through"
                        >
                          "{bw}"
                        </span>
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1.5">
                      Replace unquantified clichés with measurable results and action verbs.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: AI TAILORED BULLETS */}
            {activeTab === 'bullets' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Targeted Accomplishment Bullets
                  </h4>
                  <span className="text-[11px] text-slate-400">Structured for ATS</span>
                </div>

                <div className="space-y-3">
                  {artifact.tailored_bullets.map((bullet, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-lg border border-slate-200 bg-white hover:border-blue-300 transition-all text-xs text-slate-700 leading-relaxed flex items-start justify-between gap-3 group"
                    >
                      <span>• {bullet}</span>
                      <button
                        onClick={() => handleCopy(bullet, idx)}
                        className="shrink-0 p-1.5 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition"
                        title="Copy bullet"
                      >
                        {copiedIndex === idx ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: INTERVIEW PREP CHEAT SHEET */}
            {activeTab === 'prep' && (
              <div className="space-y-4">
                <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                  💡 <strong>Interview Intelligence:</strong> Compiled talking points, recent public news, and reverse-interview questions tailored for <strong>{application.company_name}</strong>.
                </div>

                <div className="space-y-3">
                  {artifact.company_news && artifact.company_news.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 leading-relaxed flex items-start gap-2.5"
                    >
                      <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 4. Drawer Footer */}
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
            {onRunAudit ? (
              <button
                onClick={handleRerun}
                disabled={isRunning}
                className="px-3.5 py-2 font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isRunning ? 'Auditing...' : 'Re-Run Optimization'}</span>
              </button>
            ) : (
              <span className="text-slate-400 text-[11px]">Synced with backend engine</span>
            )}

            <button
              onClick={onClose}
              className="px-3.5 py-2 font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


// src/App.tsx


import { useState } from 'react';
import type { JobApplication, ApplicationStage } from './types/crm';
import { TableView } from './components/TableView';
import { KanbanView } from './components/KanbanView';
import { OptimizationDrawer } from './components/OptimizationDrawer';

const MOCK_DATA: JobApplication[] = [
  {
    id: '1',
    user_id: 'u1',
    company_id: 'c1',
    company_name: 'CloudScale Labs',
    job_title: 'Backend Python Engineer',
    location: 'Remote',
    source_url: 'https://example.com/jobs/123',
    description: 'Build FastAPI microservices with PostgreSQL and Docker.',
    stage: 'Wishlist',
    match_score: 82.0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: '2',
    user_id: 'u1',
    company_id: 'c2',
    company_name: 'Northstar FinTech',
    job_title: 'Full-Stack Developer',
    location: 'Austin, TX',
    source_url: 'https://example.com/jobs/456',
    description: 'Develop React 19 and FastAPI applications with PostgreSQL.',
    stage: 'Interviewing', // Set to Interviewing to test the Prep action
    match_score: 68.0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export function App() {
  const [apps, setApps] = useState<JobApplication[]>(MOCK_DATA);
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [activeOptApp, setActiveOptApp] = useState<JobApplication | null>(null);

  const handleStageChange = (id: string, newStage: ApplicationStage) => {
    setApps((prev) =>
      prev.map((a) => (a.id === id ? { ...a, stage: newStage } : a))
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* View Switcher Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Job Tracker</h1>
            <p className="text-xs text-slate-500">Dual-view interface demonstration</p>
          </div>

          <div className="inline-flex p-1 bg-slate-200/70 rounded-lg">
            <button
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition ${
                viewMode === 'table' ? 'bg-white shadow text-slate-900' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              📋 Table View
            </button>
            <button
              onClick={() => setViewMode('kanban')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition ${
                viewMode === 'kanban' ? 'bg-white shadow text-slate-900' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              🗂️ Kanban Board
            </button>
          </div>
        </div>

        {/* Render Active View */}
        {viewMode === 'table' ? (
          <TableView
            applications={apps}
            onStageChange={handleStageChange}
            onOptimize={(app) => setActiveOptApp(app)}
            onDelete={(id) => setApps((prev) => prev.filter((a) => a.id !== id))}
          />
        ) : (
          <KanbanView
            applications={apps}
            onStageChange={handleStageChange}
            onOptimize={(app) => setActiveOptApp(app)}
            onDelete={(id) => setApps((prev) => prev.filter((a) => a.id !== id))}
          />
        )}

        {/* Slide-over Optimization Drawer */}
        {activeOptApp && (
          <OptimizationDrawer
            application={activeOptApp}
            onClose={() => setActiveOptApp(null)}
          />
        )}
      </div>
    </div>
  );
}

export default App;
