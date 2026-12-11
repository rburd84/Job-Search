import React, {useState} from 'react';
import type {ApplicationStage, JobApplication} from '../types/crm';
import {AlertCircle, Building2, Edit2, ExternalLink, MapPin, Sparkles, Trash2} from 'lucide-react';

// valid stage transitions
const VALID_TRANSITIONS: Record<string, ApplicationStage[]> = {
    Wishlist: ['Applied', 'Rejected'],
    Applied: ['Interviewing', 'Rejected'],
    Interviewing: ['Offer', 'Rejected'],
    Offer: ['Rejected'],
    Rejected: ['Wishlist'],
};

const STAGES: { stage: ApplicationStage; label: string; accentColor: string; badgeBg: string }[] = [
    {stage: 'Wishlist', label: 'Wishlist', accentColor: 'border-slate-300', badgeBg: 'bg-slate-100 text-slate-700'},
    {stage: 'Applied', label: 'Applied', accentColor: 'border-blue-400', badgeBg: 'bg-blue-100 text-blue-800'},
    {
        stage: 'Interviewing',
        label: 'Interviewing',
        accentColor: 'border-amber-400',
        badgeBg: 'bg-amber-100 text-amber-800'
    },
    {stage: 'Offer', label: 'Offer', accentColor: 'border-emerald-400', badgeBg: 'bg-emerald-100 text-emerald-800'},
    {
        stage: 'Rejected',
        label: 'Archived / Rejected',
        accentColor: 'border-rose-300',
        badgeBg: 'bg-rose-100 text-rose-700'
    },
];

export interface KanbanViewProps {
    applications: JobApplication[];
    onStageChange: (id: string, newStage: ApplicationStage) => Promise<void>;
    onOptimize: (app: JobApplication) => void;
    onEdit?: (app: JobApplication) => void;
    onDelete?: (id: string) => Promise<void>;
}

export const KanbanView: React.FC<KanbanViewProps> = ({
                                                          applications,
                                                          onStageChange,
                                                          onOptimize,
                                                          onEdit,
                                                          onDelete,
                                                      }) => {
    const [draggedAppId, setDraggedAppId] = useState<string | null>(null);
    const [transitionError, setTransitionError] = useState<string | null>(null);

    const apps = Array.isArray(applications) ? applications : [];

    const getAppsForStage = (stage: ApplicationStage) =>
        apps.filter((app) => app.stage === stage);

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

        const app = apps.find((a) => a.id === appId);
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
            {transitionError && (
                <div
                    className="p-3 text-xs bg-rose-50 text-rose-700 rounded-lg border border-rose-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 text-rose-600"/>
                        <span>{transitionError}</span>
                    </div>
                    <button
                        onClick={() => setTransitionError(null)}
                        className="font-bold text-rose-500 hover:text-rose-700"
                    >
                        ✕
                    </button>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3.5 items-start">
                {STAGES.map(({stage, label, badgeBg, accentColor}) => {
                    const colApps = getAppsForStage(stage);

                    return (
                        <div
                            key={stage}
                            onDragOver={handleDragOver}
                            onDrop={(e) => handleDrop(e, stage)}
                            className="bg-slate-50/75 rounded-xl border border-slate-200 p-3 min-h-[550px] flex flex-col"
                        >
                            {/* Column Header */}
                            <div className="flex items-center justify-between pb-2 border-b border-slate-200 mb-3">
                                <span className="text-xs font-bold text-slate-800">{label}</span>
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badgeBg}`}>
                  {colApps.length}
                </span>
                            </div>

                            {/* Cards Container */}
                            <div className="flex-1 space-y-3">
                                {colApps.map((app) => {
                                    const allowedNext = VALID_TRANSITIONS[app.stage] || [];
                                    const score = app.match_score;

                                    return (
                                        <div
                                            key={app.id}
                                            draggable
                                            onDragStart={(e) => handleDragStart(e, app.id)}
                                            className={`bg-white rounded-xl border border-slate-200 border-l-4 ${accentColor} p-3.5 shadow-2xs hover:shadow-md transition cursor-grab active:cursor-grabbing flex flex-col justify-between`}
                                        >
                                            {/* Top Row: Job Title + Quick Actions Toolbar */}
                                            <div className="flex items-start justify-between gap-1.5 mb-2">
                                                <h4 className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                                                    {app.job_title}
                                                </h4>

                                                {/* Top-Right Action Icons */}
                                                <div
                                                    className="flex items-center gap-0.5 shrink-0 bg-slate-50 border border-slate-100 rounded-lg p-0.5">
                                                    {app.source_url && (
                                                        <a
                                                            href={app.source_url}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="p-1 text-slate-400 hover:text-blue-600 transition"
                                                            title="Open original job posting"
                                                        >
                                                            <ExternalLink className="w-3 h-3"/>
                                                        </a>
                                                    )}

                                                    {onEdit && (
                                                        <button
                                                            type="button"
                                                            onClick={() => onEdit(app)}
                                                            className="p-1 text-slate-400 hover:text-blue-600 transition"
                                                            title="Edit Application"
                                                        >
                                                            <Edit2 className="w-3 h-3"/>
                                                        </button>
                                                    )}

                                                    {onDelete && (
                                                        <button
                                                            type="button"
                                                            onClick={() => onDelete(app.id)}
                                                            className="p-1 text-slate-400 hover:text-rose-600 transition"
                                                            title="Delete Application"
                                                        >
                                                            <Trash2 className="w-3 h-3"/>
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Middle: Company & Location */}
                                            <div className="space-y-1 mb-2.5">
                                                <div
                                                    className="flex items-center gap-1.5 text-[11px] text-slate-600 font-medium">
                                                    <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0"/>
                                                    <span className="truncate">{app.company_name}</span>
                                                </div>

                                                {app.location && (
                                                    <div
                                                        className="flex items-center gap-1.5 text-[10px] text-slate-400">
                                                        <MapPin className="w-3 h-3 shrink-0"/>
                                                        <span className="truncate">{app.location}</span>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Match Score Badge */}
                                            <div className="mb-3">
                                                {typeof score === 'number' && score !== null ? (
                                                    <span
                                                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                            score >= 70
                                                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                                : score >= 40
                                                                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                                                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                                                        }`}
                                                    >
                            ATS Match: {Math.round(score)}%
                          </span>
                                                ) : (
                                                    <span
                                                        className="inline-block text-[10px] text-slate-400 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-full">
                            Not Audited
                          </span>
                                                )}
                                            </div>

                                            {/* Footer: 2-Column Responsive Control Row */}
                                            <div
                                                className="pt-2.5 border-t border-slate-100 grid grid-cols-2 gap-1.5 items-center">
                                                <button
                                                    type="button"
                                                    onClick={() => onOptimize(app)}
                                                    className="w-full flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50/80 hover:bg-blue-100 border border-blue-200/80 rounded-lg transition"
                                                    title="Open Optimization Drawer"
                                                >
                                                    <Sparkles className="w-3 h-3 text-blue-600"/>
                                                    <span>Optimize</span>
                                                </button>

                                                {allowedNext.length > 0 ? (
                                                    <select
                                                        value=""
                                                        onChange={(e) => {
                                                            if (e.target.value) {
                                                                onStageChange(app.id, e.target.value as ApplicationStage);
                                                            }
                                                        }}
                                                        className="w-full text-[11px] font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-1.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                                                    >
                                                        <option value="" disabled>
                                                            Move →
                                                        </option>
                                                        {allowedNext.map((st) => (
                                                            <option key={st} value={st}>
                                                                {st}
                                                            </option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    <div
                                                        className="text-[10px] text-slate-400 text-center italic py-1 bg-slate-50 rounded-lg border border-slate-100">
                                                        Terminal
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}

                                {colApps.length === 0 && (
                                    <div
                                        className="h-28 border border-dashed border-slate-200 rounded-xl flex items-center justify-center text-[11px] text-slate-400 italic">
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