import React from 'react';
import type { ApplicationStage, JobApplication } from '../types/crm';
import { VALID_TRANSITIONS } from '../utils/transitions';
import {
  Building2,
  MapPin,
  ExternalLink,
  SearchCheck,
  Sparkles,
  ArrowRight,
  Trash2
} from 'lucide-react';

interface KanbanViewProps {
  applications: JobApplication[];
  onStageChange: (id: string, newStage: ApplicationStage) => Promise<void> | void;
  onOptimize: (application: JobApplication) => void;
  onDelete?: (id: string) => Promise<void> | void;
}

const COLUMNS: { stage: ApplicationStage; title: string; color: string; badgeBg: string }[] = [
  { stage: 'Wishlist', title: 'Wishlist', color: 'border-slate-300 bg-slate-50/60', badgeBg: 'bg-slate-200 text-slate-700' },
  { stage: 'Applied', title: 'Applied', color: 'border-blue-200 bg-blue-50/40', badgeBg: 'bg-blue-100 text-blue-700' },
  { stage: 'Interviewing', title: 'Interviewing', color: 'border-amber-200 bg-amber-50/40', badgeBg: 'bg-amber-100 text-amber-800' },
  { stage: 'Offer', title: 'Offer', color: 'border-emerald-200 bg-emerald-50/40', badgeBg: 'bg-emerald-100 text-emerald-800' },
  { stage: 'Rejected', title: 'Rejected', color: 'border-rose-200 bg-rose-50/40', badgeBg: 'bg-rose-100 text-rose-700' },
];

export const KanbanView: React.FC<KanbanViewProps> = ({
  applications,
  onStageChange,
  onOptimize,
  onDelete,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 items-start">
      {COLUMNS.map((col) => {
        const colApps = applications.filter((app) => app.stage === col.stage);

        return (
          <div
            key={col.stage}
            className={`rounded-xl border ${col.color} p-3 flex flex-col min-h-[480px] shadow-xs`}
          >
            {/* Column Header */}
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200">
              <span className="font-semibold text-xs uppercase tracking-wide text-slate-700">
                {col.title}
              </span>
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${col.badgeBg}`}>
                {colApps.length}
              </span>
            </div>

            {/* Column Cards */}
            <div className="flex flex-col gap-3 flex-1">
              {colApps.length === 0 ? (
                <div className="flex items-center justify-center flex-1 border-2 border-dashed border-slate-200/80 rounded-lg p-4">
                  <span className="text-xs text-slate-400 font-medium">No applications</span>
                </div>
              ) : (
                colApps.map((app) => {
                  const allowedNextStages = VALID_TRANSITIONS[app.stage] || [];
                  const matchPct = app.match_score ? Math.round(app.match_score) : null;

                  return (
                    <div
                      key={app.id}
                      className="bg-white rounded-lg p-3.5 shadow-xs border border-slate-200 hover:border-slate-300 transition-all flex flex-col gap-2.5"
                    >
                      {/* Top Header: Title & External Link */}
                      <div className="flex items-start justify-between gap-1.5">
                        <h4 className="font-semibold text-sm text-slate-900 leading-snug line-clamp-2">
                          {app.job_title}
                        </h4>
                        {app.source_url && (
                          <a
                            href={app.source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-slate-400 hover:text-blue-600 shrink-0 transition"
                            title="Open original job posting"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>

                      {/* Company & Location */}
                      <div className="text-xs text-slate-500 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="font-medium text-slate-700 truncate">{app.company_name}</span>
                        </div>
                        {app.location && (
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{app.location}</span>
                          </div>
                        )}
                      </div>

                      {/* Match Score Indicator */}
                      {matchPct !== null && (
                        <div className="pt-1">
                          <div className="flex justify-between items-center text-[11px] mb-1">
                            <span className="text-slate-500 font-medium">ATS Match</span>
                            <span className={`font-bold ${
                              matchPct >= 75 ? 'text-emerald-600' : matchPct >= 50 ? 'text-amber-600' : 'text-slate-600'
                            }`}>
                              {matchPct}%
                            </span>
                          </div>
                          <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                matchPct >= 75 ? 'bg-emerald-500' : matchPct >= 50 ? 'bg-amber-500' : 'bg-slate-400'
                              }`}
                              style={{ width: `${matchPct}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Card Footer Actions */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                        <button
                          onClick={() => onOptimize(app)}
                          className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium py-1 px-1.5 -ml-1.5 rounded-md hover:bg-blue-50 transition"
                        >
                          {app.stage === 'Interviewing' ? (
                            <>
                              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                              <span>Prep</span>
                            </>
                          ) : (
                            <>
                              <SearchCheck className="w-3.5 h-3.5" />
                              <span>Audit</span>
                            </>
                          )}
                        </button>

                        {onDelete && (
                          <button
                            onClick={() => onDelete(app.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 transition"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* State Machine Transition Pills */}
                      {allowedNextStages.length > 0 && (
                        <div className="pt-1 flex flex-wrap gap-1">
                          {allowedNextStages.map((nextStage) => (
                            <button
                              key={nextStage}
                              onClick={() => onStageChange(app.id, nextStage)}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700 px-2 py-0.5 rounded-md transition border border-slate-200 hover:border-blue-200"
                              title={`Advance to ${nextStage}`}
                            >
                              <span>{nextStage}</span>
                              <ArrowRight className="w-2.5 h-2.5" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};