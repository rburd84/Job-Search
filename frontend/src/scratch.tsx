You are completely right, and I apologize. Trying to run a parent page that imports components that haven't been created yet breaks React immediately with `ReferenceError`.

A real developer builds **inside-out (leaf nodes first)**:
1. First, define the foundation: **Types & Utilities**.
2. Second, build the isolated leaf component: **`TableView`**.
3. Third, mount and verify `TableView` directly on screen.
4. Only *then* build the next leaf components (`KanbanView`, `OptimizationDrawer`), and finally assemble the parent `Dashboard`.

Let's fix the error right now and proceed strictly in this sequence.

---

### Step 1: Verify the Foundation Files

Before creating `TableView`, we only need two small foundational files in place. Let's make sure they exist:

#### 1. `src/types/crm.ts`
Verify this file exists and contains:
```typescript
export type ApplicationStage = 'Wishlist' | 'Applied' | 'Interviewing' | 'Offer' | 'Rejected';

export const APPLICATION_STAGES: readonly ApplicationStage[] = [
  'Wishlist',
  'Applied',
  'Interviewing',
  'Offer',
  'Rejected',
] as const;

export interface JobApplication {
  id: string;
  user_id: string;
  company_id: string;
  company_name: string;
  job_title: string;
  location?: string;
  source_url?: string;
  description: string;
  stage: ApplicationStage;
  match_score?: number | null;
  notes?: string;
  applied_at?: string | null;
  created_at: string;
  updated_at: string;
}
```

#### 2. `src/utils/transitions.ts`
Create **`src/utils/transitions.ts`** (used by `TableView` to show only valid state transitions in the stage dropdown):
```typescript
import type { ApplicationStage } from '../types/crm';

export const VALID_TRANSITIONS: Record<ApplicationStage, ApplicationStage[]> = {
  Wishlist: ['Applied', 'Rejected'],
  Applied: ['Interviewing', 'Rejected'],
  Interviewing: ['Offer', 'Rejected'],
  Offer: ['Rejected'],
  Rejected: ['Applied'],
};

export function canTransition(from: ApplicationStage, to: ApplicationStage): boolean {
  if (from === to) return true;
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}
```

---

### Step 2: Build the `TableView` Component

Now we create the component that threw the error.

Create **`src/components/TableView.tsx`**:

```tsx
import React, { useState } from 'react';
import type { ApplicationStage, JobApplication } from '../types/crm';
import { VALID_TRANSITIONS } from '../utils/transitions';
import { 
  Building2, 
  MapPin, 
  Calendar, 
  ExternalLink, 
  Sparkles, 
  SearchCheck, 
  Briefcase, 
  Trash2, 
  ChevronDown 
} from 'lucide-react';

interface TableViewProps {
  applications: JobApplication[];
  onStageChange: (id: string, newStage: ApplicationStage) => Promise<void> | void;
  onOptimize: (application: JobApplication) => void;
  onDelete?: (id: string) => Promise<void> | void;
}

const STAGE_STYLES: Record<ApplicationStage, { bg: string; text: string; border: string }> = {
  Wishlist: { bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-300' },
  Applied: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  Interviewing: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  Offer: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  Rejected: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
};

export const TableView: React.FC<TableViewProps> = ({
  applications,
  onStageChange,
  onOptimize,
  onDelete,
}) => {
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/75 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3.5 px-4">Job Title & Company</th>
              <th className="py-3.5 px-4">Location</th>
              <th className="py-3.5 px-4">Stage</th>
              <th className="py-3.5 px-4">Saved / Applied</th>
              <th className="py-3.5 px-4">ATS Match</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {applications.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Briefcase className="w-8 h-8 text-slate-300" />
                    <p className="font-medium text-slate-600">No job applications found</p>
                    <p className="text-xs text-slate-400">Save a job or adjust your filters above.</p>
                  </div>
                </td>
              </tr>
            ) : (
              applications.map((app) => {
                const badge = STAGE_STYLES[app.stage];
                const allowedNextStages = VALID_TRANSITIONS[app.stage] || [];
                const matchPct = app.match_score ? Math.round(app.match_score) : null;

                return (
                  <tr key={app.id} className="hover:bg-slate-50/60 transition-colors">
                    {/* 1. Job Title & Company */}
                    <td className="py-4 px-4">
                      <div className="flex items-start gap-2.5">
                        <div className="mt-0.5 p-1.5 rounded-lg bg-blue-50 text-blue-600 shrink-0">
                          <Building2 className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-slate-900">{app.job_title}</span>
                            {app.source_url && (
                              <a
                                href={app.source_url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-slate-400 hover:text-blue-600 transition"
                                title="Open original job posting"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                          <span className="text-xs text-slate-500">{app.company_name}</span>
                        </div>
                      </div>
                    </td>

                    {/* 2. Location */}
                    <td className="py-4 px-4 text-slate-600">
                      <div className="flex items-center gap-1 text-xs">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{app.location || 'Remote / Unspecified'}</span>
                      </div>
                    </td>

                    {/* 3. Interactive Stage Dropdown Badge */}
                    <td className="py-4 px-4 relative">
                      <button
                        onClick={() => setActiveDropdownId(activeDropdownId === app.id ? null : app.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${badge.bg} ${badge.text} ${badge.border} hover:opacity-90 transition`}
                      >
                        <span>{app.stage}</span>
                        <ChevronDown className="w-3 h-3 opacity-60" />
                      </button>

                      {/* Dropdown Menu for Allowed Stage Transitions */}
                      {activeDropdownId === app.id && (
                        <>
                          <div 
                            className="fixed inset-0 z-10" 
                            onClick={() => setActiveDropdownId(null)} 
                          />
                          <div className="absolute left-4 top-12 z-20 w-44 bg-white rounded-lg shadow-lg border border-slate-200 py-1 text-xs font-medium">
                            <div className="px-3 py-1.5 text-[10px] uppercase font-bold text-slate-400 border-b border-slate-100">
                              Transition Stage
                            </div>
                            {allowedNextStages.length === 0 ? (
                              <div className="px-3 py-2 text-slate-400 italic">No valid transitions</div>
                            ) : (
                              allowedNextStages.map((nextStage) => (
                                <button
                                  key={nextStage}
                                  onClick={async () => {
                                    setActiveDropdownId(null);
                                    await onStageChange(app.id, nextStage);
                                  }}
                                  className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center justify-between text-slate-700 hover:text-blue-600 transition"
                                >
                                  <span>Move to {nextStage}</span>
                                </button>
                              ))
                            )}
                          </div>
                        </>
                      )}
                    </td>

                    {/* 4. Dates */}
                    <td className="py-4 px-4 text-xs text-slate-500">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{formatDate(app.applied_at || app.created_at)}</span>
                      </div>
                    </td>

                    {/* 5. ATS Match Score */}
                    <td className="py-4 px-4">
                      {matchPct !== null ? (
                        <div className="w-24">
                          <div className="flex justify-between text-xs font-semibold mb-1">
                            <span className={matchPct >= 75 ? 'text-emerald-700' : matchPct >= 50 ? 'text-amber-700' : 'text-slate-600'}>
                              {matchPct}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                matchPct >= 75 ? 'bg-emerald-500' : matchPct >= 50 ? 'bg-amber-500' : 'bg-slate-400'
                              }`}
                              style={{ width: `${matchPct}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => onOptimize(app)}
                          className="text-xs text-blue-600 hover:underline font-medium"
                        >
                          Audit Resume
                        </button>
                      )}
                    </td>

                    {/* 6. Action Buttons */}
                    <td className="py-4 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => onOptimize(app)}
                          title="Keyword Audit & Tailor"
                          className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-md transition"
                        >
                          <SearchCheck className="w-4 h-4" />
                        </button>

                        {app.stage === 'Interviewing' && (
                          <button
                            onClick={() => onOptimize(app)}
                            title="Interview Prep Dossier"
                            className="p-1.5 text-amber-600 hover:text-amber-700 hover:bg-amber-50 rounded-md transition"
                          >
                            <Sparkles className="w-4 h-4" />
                          </button>
                        )}

                        {onDelete && (
                          <button
                            onClick={() => onDelete(app.id)}
                            title="Delete Application"
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};


import { useState } from 'react';
import type { JobApplication, ApplicationStage } from './types/crm';
import { TableView } from './components/TableView';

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
    stage: 'Applied',
    match_score: 68.0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export function App() {
  const [apps, setApps] = useState<JobApplication[]>(MOCK_DATA);

  const handleStageChange = (id: string, newStage: ApplicationStage) => {
    setApps((prev) =>
      prev.map((a) => (a.id === id ? { ...a, stage: newStage } : a))
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-2xl font-bold text-slate-800 mb-6">Job Tracker — Table View</h1>
        <TableView
          applications={apps}
          onStageChange={handleStageChange}
          onOptimize={(app) => alert(`Optimizing: ${app.job_title}`)}
          onDelete={(id) => setApps((prev) => prev.filter((a) => a.id !== id))}
        />
      </div>
    </div>
  );
}

export default App;
