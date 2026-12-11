import React, {useState} from 'react';
import type {ApplicationStage, JobApplication} from '../types/crm';
import {VALID_TRANSITIONS} from '../utils/transitions';
import {
    Briefcase,
    Building2,
    Calendar,
    ChevronDown,
    Edit2,
    ExternalLink,
    MapPin,
    SearchCheck,
    Sparkles,
    Trash2
} from 'lucide-react';

interface TableViewProps {
    applications: JobApplication[];
    onStageChange: (id: string, newStage: ApplicationStage) => Promise<void> | void;
    onSelectApplication: (app: JobApplication) => void;
    onOptimize: (app: JobApplication) => void;
    onEdit?: (app: JobApplication) => void;
    onDelete?: (id: string) => Promise<void> | void;
}

const STAGE_STYLES: Record<ApplicationStage, { bg: string; text: string; border: string }> = {
    Wishlist: {bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-300'},
    Applied: {bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200'},
    Interviewing: {bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200'},
    Offer: {bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200'},
    Rejected: {bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200'},
};

export const TableView: React.FC<TableViewProps> = ({
                                                        applications,
                                                        onStageChange,
                                                        // onOptimize,
                                                        onEdit,
                                                        onDelete,
                                                        onSelectApplication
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
                                    <Briefcase className="w-8 h-8 text-slate-300"/>
                                    <p className="font-medium text-slate-600">No job applications found</p>
                                    <p className="text-xs text-slate-400">Save a job or adjust your filters above.</p>
                                </div>
                            </td>
                        </tr>
                    ) : (
                        applications.map((app) => {
                            const badge = STAGE_STYLES[app.stage];
                            const allowedNextStages = VALID_TRANSITIONS[app.stage] || [];
                            // const matchPct = app.match_score ? Math.round(app.match_score) : null;

                            return (
                                <tr key={app.id} className="hover:bg-slate-50/60 transition-colors">
                                    {/* 1. Job Title & Company */}
                                    <td className="py-4 px-4">
                                        <div className="flex items-start gap-2.5">
                                            <div className="mt-0.5 p-1.5 rounded-lg bg-blue-50 text-blue-600 shrink-0">
                                                <Building2 className="w-4 h-4"/>
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-1.5">
                                                    <span
                                                        className="font-semibold text-slate-900">{app.job_title}</span>
                                                    {app.source_url && (
                                                        <a
                                                            href={app.source_url}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="text-slate-400 hover:text-blue-600 transition"
                                                            title="Open original job posting"
                                                        >
                                                            <ExternalLink className="w-3.5 h-3.5"/>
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
                                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0"/>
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
                                            <ChevronDown className="w-3 h-3 opacity-60"/>
                                        </button>

                                        {/* Dropdown Menu for Allowed Stage Transitions */}
                                        {activeDropdownId === app.id && (
                                            <>
                                                <div
                                                    className="fixed inset-0 z-10"
                                                    onClick={() => setActiveDropdownId(null)}
                                                />
                                                <div
                                                    className="absolute left-4 top-12 z-20 w-44 bg-white rounded-lg shadow-lg border border-slate-200 py-1 text-xs font-medium">
                                                    <div
                                                        className="px-3 py-1.5 text-[10px] uppercase font-bold text-slate-400 border-b border-slate-100">
                                                        Transition Stage
                                                    </div>
                                                    {allowedNextStages.length === 0 ? (
                                                        <div className="px-3 py-2 text-slate-400 italic">No valid
                                                            transitions</div>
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
                                            <Calendar className="w-3.5 h-3.5 text-slate-400"/>
                                            <span>{formatDate(app.applied_at || app.created_at)}</span>
                                        </div>
                                    </td>

                                    {/* 5. ATS Match Score */}
                                    <td className="px-4 py-3 whitespace-nowrap">
                                        {typeof app.match_score === 'number' && app.match_score !== null ? (
                                            <div className="flex flex-col gap-1 w-24">
      <span className="text-xs font-bold text-slate-800">
        {Math.round(app.match_score)}%
      </span>
                                                <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                                                    <div
                                                        className={`h-full rounded-full ${
                                                            app.match_score >= 70
                                                                ? 'bg-emerald-500'
                                                                : app.match_score >= 40
                                                                    ? 'bg-amber-500'
                                                                    : 'bg-slate-400'
                                                        }`}
                                                        style={{width: `${Math.max(5, app.match_score)}%`}}
                                                    />
                                                </div>
                                            </div>
                                        ) : (
                                            <span className="text-xs text-slate-400 italic">Not Audited</span>
                                        )}
                                    </td>

                                    {/* 6. Action Buttons */}
                                    <td className="py-4 px-4 text-right">
                                        <div className="inline-flex items-center gap-1.5">
                                            <button
                                                // onClick={() => onOptimize(app)}
                                                onClick={() => {
                                                    console.log("Action Button Audit button clicked for:", app);
                                                    onSelectApplication(app)
                                                }
                                                }
                                                title="Keyword Audit & Tailor"
                                                className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-md transition"
                                            >
                                                <SearchCheck className="w-4 h-4"/>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => onEdit?.(app)}
                                                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition"
                                                title="Edit Application"
                                            >
                                                <Edit2 className="w-3.5 h-3.5"/>
                                            </button>

                                            {app.stage === 'Interviewing' && (
                                                <button
                                                    // onClick={() => onOptimize(app)}
                                                    onClick={() => onSelectApplication(app)}
                                                    title="Interview Prep Dossier"
                                                    className="p-1.5 text-amber-600 hover:text-amber-700 hover:bg-amber-50 rounded-md transition"
                                                >
                                                    <Sparkles className="w-4 h-4"/>
                                                </button>
                                            )}

                                            {onDelete && (
                                                <button
                                                    onClick={() => onDelete(app.id)}
                                                    title="Delete Application"
                                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition"
                                                >
                                                    <Trash2 className="w-4 h-4"/>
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