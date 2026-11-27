import React, { useState } from 'react';
import type { ApplicationStage, JobApplication } from '../types/crm';
import {
  Building2,
  MapPin,
  ExternalLink,
  Trash2,
  ArrowRight,
  Sparkles,
  AlertCircle,
} from 'lucide-react';

// Domain-compliant valid stage transitions
const VALID_TRANSITIONS: Record<ApplicationStage, ApplicationStage[]> = {
  Wishlist: ['Applied', 'Rejected'],
  Applied: ['Interviewing', 'Rejected'],
  Interviewing: ['Offer', 'Rejected'],
  Offer: ['Rejected'],
  Rejected: ['Wishlist'],
};

const STAGES: { stage: ApplicationStage; label: string; accentColor: string; badgeBg: string }[] = [
  { stage: 'Wishlist', label: 'Wishlist', accentColor: 'border-slate-300', badgeBg: 'bg-slate-100 text-slate-700' },
  { stage: 'Applied', label: 'Applied', accentColor: 'border-blue-400', badgeBg: 'bg-blue-100 text-blue-800' },
  { stage: 'Interviewing', label: 'Interviewing', accentColor: 'border-amber-400', badgeBg: 'bg-amber-100 text-amber-800' },
  { stage: 'Offer', label: 'Offer', accentColor: 'border-emerald-400', badgeBg: 'bg-emerald-100 text-emerald-800' },
  { stage: 'Rejected', label: 'Archived / Rejected', accentColor: 'border-rose-300', badgeBg: 'bg-rose-100 text-rose-700' },
];

export interface KanbanViewProps {
  applications: JobApplication[];
  onStageChange: (id: string, newStage: ApplicationStage) => Promise<void>;
  onOptimize: (application: JobApplication) => void;
  onDelete?: (id: string) => Promise<void>;
}

export const KanbanView: React.FC<KanbanViewProps> = ({
  applications,
  onStageChange,
  onOptimize,
  onDelete,
}) => {
  const [draggedAppId, setDraggedAppId] = useState<string | null>(null);
  const [transitionError, setTransitionError] = useState<string | null>(null);

  const getAppsForStage = (stage: ApplicationStage) =>
    applications.filter((app) => app.stage === stage);

  const handleDragStart = (e: React.DragEvent, appId: string) => {
    e.dataTransfer.setData('text/plain', appId);
    setDraggedAppId(appId);
    setTransitionError(null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault(); // Required to allow drop
  };

  const handleDrop = async (e: React.DragEvent, targetStage: ApplicationStage) => {
    e.preventDefault();
    const appId = e.dataTransfer.getData('text/plain') || draggedAppId;
    if (!appId) return;

    const app = applications.find((a) => a.id === appId);
    if (!app || app.stage === targetStage) return;

    const allowed = VALID_TRANSITIONS[app.stage] || [];
    if (!allowed.includes(targetStage)) {
      setTransitionError(
        `Transition from "${app.stage}" to "${targetStage}" is not permitted by domain rules.`
      );
      return;
    }

    try {
      await onStageChange(app.id, targetStage);
    } catch (err: any) {
      setTransitionError(err.message || 'Stage transition failed');
    } finally {
      setDraggedAppId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Transition Error Banner */}
      {transitionError && (
        <div className="p-3 text-xs bg-rose-50 text-rose-700 rounded-lg border border-rose-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{transitionError}</span>
          </div>
          <button
            onClick={() => setTransitionError(null)}
            className="text-rose-500 hover:text-rose-700 font-bold ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* Kanban Board Layout */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-start">
        {STAGES.map(({ stage, label, accentColor, badgeBg }) => {
          const colApps = getAppsForStage(stage);

          return (
            <div
              key={stage}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, stage)}
              className={`bg-slate-50/80 rounded-xl border border-slate-200 p-3 flex flex-col min-h-[500px] transition-colors ${
                draggedAppId ? 'border-dashed border-blue-300' : ''
              }`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-3">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  {label}
                </span>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${badgeBg}`}>
                  {colApps.length}
                </span>
              </div>

              {/* Cards List */}
              <div className="flex-1 space-y-2.5">
                {colApps.map((app) => {
                  const allowedNext = VALID_TRANSITIONS[app.stage] || [];
                  const score = app.match_score;

                  return (
                    <div
                      key={app.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, app.id)}
                      className={`bg-white rounded-lg border p-3.5 shadow-xs hover:shadow-md transition cursor-grab active:cursor-grabbing border-l-4 ${accentColor}`}
                    >
                      {/* Job Title & Company */}
                      <div className="flex items-start justify-between gap-1.5 mb-1.5">
                        <h4 className="text-xs font-bold text-slate-900 leading-snug">
                          {app.job_title}
                        </h4>
                        {app.source_url && (
                          <a
                            href={app.source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-slate-400 hover:text-blue-600 transition p-0.5"
                            title="Open Job URL"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>

                      <div className="flex items-center gap-1 text-[11px] text-slate-600 font-medium mb-2">
                        <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{app.company_name}</span>
                      </div>

                      {app.location && (
                        <div className="flex items-center gap-1 text-[10px] text-slate-500 mb-2.5">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{app.location}</span>
                        </div>
                      )}

                      {/* Match Score Gauge */}
                      <div className="mb-3">
                        {typeof score === 'number' && score !== null ? (
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[10px] text-slate-500 font-medium">ATS Match:</span>
                            <span
                              className={`font-bold ${
                                score >= 70
                                  ? 'text-emerald-600'
                                  : score >= 40
                                  ? 'text-amber-600'
                                  : 'text-slate-600'
                              }`}
                            >
                              {Math.round(score)}%
                            </span>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">Not Audited</span>
                        )}
                      </div>

                      {/* Card Action Toolbar */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1">
                        {/* Open Optimization Drawer */}
                        <button
                          type="button"
                          onClick={() => onOptimize(app)}
                          className="flex items-center gap-1 px-2 py-1 text-[10px] font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded border border-blue-200 transition"
                        >
                          <Sparkles className="w-3 h-3 text-blue-500" />
                          {typeof score === 'number' ? 'Optimize' : 'Audit'}
                        </button>

                        <div className="flex items-center gap-1">
                          {/* Quick Advance Dropdown */}
                          {allowedNext.length > 0 && (
                            <select
                              value=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  onStageChange(app.id, e.target.value as ApplicationStage);
                                }
                              }}
                              className="text-[10px] bg-slate-50 border border-slate-200 rounded px-1.5 py-1 text-slate-700 font-medium cursor-pointer"
                              title="Advance to stage"
                            >
                              <option value="" disabled>
                                Move →
                              </option>
                              {allowedNext.map((next) => (
                                <option key={next} value={next}>
                                  {next}
                                </option>
                              ))}
                            </select>
                          )}

                          {/* Delete Card */}
                          {onDelete && (
                            <button
                              type="button"
                              onClick={() => onDelete(app.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 transition"
                              title="Delete application"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {colApps.length === 0 && (
                  <div className="h-28 border border-dashed border-slate-200 rounded-lg flex items-center justify-center text-[11px] text-slate-400 italic">
                    Drop jobs here
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};