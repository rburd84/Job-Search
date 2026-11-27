import React, {useEffect, useState} from 'react';
import {crmApi} from '../services/api';
import type {JobApplication, KeywordAuditResult, TailorResult} from '../types/crm'
import {
    AlertTriangle,
    Building2,
    Check,
    CheckCircle2,
    Copy,
    ExternalLink,
    Flame,
    MapPin,
    RotateCw,
    Save,
    Sparkles,
    Target,
    X
} from 'lucide-react';

interface OptimizationDrawerProps {
    application: JobApplication | null;
    isOpen: boolean;
    onClose: () => void;
    onApplicationUpdated: () => void;
}

export const OptimizationDrawer: React.FC<OptimizationDrawerProps> = ({
                                                                          application,
                                                                          isOpen,
                                                                          onClose,
                                                                          onApplicationUpdated,
                                                                      }) => {
    const [audit, setAudit] = useState<KeywordAuditResult | null>(null);
    const [loadingAudit, setLoadingAudit] = useState(false);
    const [notes, setNotes] = useState('');
    const [savingNotes, setSavingNotes] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'audit' | 'tailor'>('audit');
    const [tailorData, setTailorData] = useState<TailorResult | null>(null);
    const [loadingTailor, setLoadingTailor] = useState(false);
    const [copiedField, setCopiedField] = useState<string | null>(null);

    useEffect(() => {
        if (application && isOpen) {
            setNotes(application.notes || '');
            runAudit(application.id);
        } else {
            setAudit(null);
            setError(null);
        }
    }, [application?.id, isOpen]);

    const runAudit = async (appId: string) => {
        try {
            setLoadingAudit(true);
            setError(null);
            const data = await crmApi.auditApplication(appId);
            setAudit(data);
            onApplicationUpdated();
        } catch (err: any) {
            setError(err.message || 'Failed to run keyword audit.');
        } finally {
            setLoadingAudit(false);
        }
    };

    const handleSaveNotes = async () => {
        if (!application) return;
        try {
            setSavingNotes(true);
            await crmApi.updateStage(application.id, application.stage, notes);
            onApplicationUpdated();
        } catch (err: any) {
            setError(err.message || 'Failed to update notes');
        } finally {
            setSavingNotes(false);
        }
    };
    console.log("OptimizationDrawer render state:", {isOpen, application});

    if (!isOpen || !application) return null;

    const score = audit?.match_score ?? application.match_score ?? 0;
    const scoreColor =
        score >= 70
            ? 'text-emerald-600 bg-emerald-50 border-emerald-200'
            : score >= 40
                ? 'text-amber-600 bg-amber-50 border-amber-200'
                : 'text-rose-600 bg-rose-50 border-rose-200';

    const handleGenerateTailoring = async () => {
        if (!application?.id) return;
        try {
            setLoadingTailor(true);
            const data = await crmApi.tailorApplication(application.id);
            setTailorData(data);
        } catch (err: any) {
            alert(err.message || 'Failed to tailor application');
        } finally {
            setLoadingTailor(false);
        }
    };

    const copyToClipboard = (text: string, fieldId: string) => {
        navigator.clipboard.writeText(text);
        setCopiedField(fieldId);
        setTimeout(() => setCopiedField(null), 2000);
    };

    return (
        <div className="fixed inset-0 z-50 overflow-hidden">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
                onClick={onClose}
            />

            <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
                <div className="w-screen max-w-xl bg-white shadow-2xl flex flex-col border-l border-slate-200">

                    {/* Drawer Header */}
                    <div className="bg-[#1B365D] text-white px-6 py-4 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Target className="w-5 h-5 text-blue-300"/>
                            <div>
                                <h2 className="text-sm font-bold">Optimization & Keyword Audit</h2>
                                <p className="text-xs text-blue-200">ATS match optimization and interview
                                    preparation</p>
                            </div>
                        </div>
                        <button
                            onClick={onClose}
                            className="text-blue-200 hover:text-white p-1 rounded-md hover:bg-[#2F5496] transition"
                        >
                            <X className="w-5 h-5"/>
                        </button>
                    </div>

                    {/* Tab Switcher */}
                    <div className="flex border-b border-slate-200 px-6 bg-slate-50/50">
                        <button
                            onClick={() => setActiveTab('audit')}
                            className={`py-3 px-4 text-xs font-bold border-b-2 transition ${
                                activeTab === 'audit'
                                    ? 'border-blue-600 text-blue-600'
                                    : 'border-transparent text-slate-500 hover:text-slate-700'
                            }`}
                        >
                            Keyword Audit & Match
                        </button>
                        <button
                            onClick={() => {
                                setActiveTab('tailor');
                                if (!tailorData) handleGenerateTailoring();
                            }}
                            className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-1.5 transition ${
                                activeTab === 'tailor'
                                    ? 'border-blue-600 text-blue-600'
                                    : 'border-transparent text-slate-500 hover:text-slate-700'
                            }`}
                        >
                            <Sparkles className="w-3.5 h-3.5 text-blue-500"/>
                            Tailor & Cover Letter
                        </button>
                    </div>

                    {/* Tab Content */}
                    <div className="p-6 space-y-6">
                        {activeTab === 'audit' ? (
                            /* Existing Audit & Match View */
                            <>{/* Your existing audit gauges, missing keywords, and notes here */}</>
                        ) : (
                            /* Tailored Content View */
                            <div className="space-y-6">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="text-sm font-bold text-slate-900">AI Tailored Content</h3>
                                        <p className="text-xs text-slate-500">
                                            Aligned with {tailorData?.resume_title || 'active resume'}
                                        </p>
                                    </div>
                                    <button
                                        onClick={handleGenerateTailoring}
                                        disabled={loadingTailor}
                                        className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition disabled:opacity-50"
                                    >
                                        {loadingTailor ? 'Generating...' : 'Re-Generate'}
                                    </button>
                                </div>

                                {/* Tailored Bullets */}
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-bold text-slate-800">
                                            Recommended Resume Bullets
                                        </label>
                                    </div>
                                    <div className="space-y-2">
                                        {tailorData?.tailored_bullets?.map((bullet, idx) => (
                                            <div
                                                key={idx}
                                                className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 flex items-start justify-between gap-2"
                                            >
                                                <span>• {bullet}</span>
                                                <button
                                                    onClick={() => copyToClipboard(bullet, `bullet-${idx}`)}
                                                    className="text-slate-400 hover:text-blue-600 shrink-0 p-1"
                                                    title="Copy bullet"
                                                >
                                                    {copiedField === `bullet-${idx}` ? (
                                                        <Check className="w-3.5 h-3.5 text-emerald-600"/>
                                                    ) : (
                                                        <Copy className="w-3.5 h-3.5"/>
                                                    )}
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Cover Letter Draft */}
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-bold text-slate-800">
                                            Generated Cover Letter Draft
                                        </label>
                                        <button
                                            onClick={() =>
                                                copyToClipboard(tailorData?.cover_letter_draft || '', 'cover-letter')
                                            }
                                            className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-semibold"
                                        >
                                            {copiedField === 'cover-letter' ? (
                                                <>
                                                    <Check className="w-3.5 h-3.5 text-emerald-600"/>
                                                    <span>Copied!</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Copy className="w-3.5 h-3.5"/>
                                                    <span>Copy Letter</span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                    <textarea
                                        readOnly
                                        rows={8}
                                        value={tailorData?.cover_letter_draft || ''}
                                        className="w-full text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-800 focus:outline-none"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Drawer Body */}
                    <div className="flex-1 overflow-y-auto p-6 space-y-6">

                        {/* Target Job Info Card */}
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">{application.job_title}</h3>
                                    <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                    <span className="flex items-center gap-1 font-medium text-slate-700">
                      <Building2 className="w-3.5 h-3.5 text-slate-400"/>
                        {application.company_name}
                    </span>
                                        {application.location && (
                                            <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400"/>
                                                {application.location}
                      </span>
                                        )}
                                    </div>
                                </div>

                                {application.source_url && (
                                    <a
                                        href={application.source_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded border border-blue-200 transition"
                                        title="Open original job posting"
                                    >
                                        <ExternalLink className="w-4 h-4"/>
                                    </a>
                                )}
                            </div>
                        </div>

                        {/* Match Score Banner */}
                        <div className={`p-4 rounded-xl border flex items-center justify-between ${scoreColor}`}>
                            <div>
                <span className="text-[11px] font-bold uppercase tracking-wider block opacity-75">
                  Semantic Keyword Alignment
                </span>
                                <span className="text-3xl font-black">{Math.round(score)}%</span>
                                <span className="text-xs ml-2 opacity-80">
                  Targeted against: <strong className="underline">{audit?.resume_title || 'Primary Resume'}</strong>
                </span>
                            </div>
                            <button
                                onClick={() => runAudit(application.id)}
                                disabled={loadingAudit}
                                className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-white rounded-lg border border-current shadow-xs hover:opacity-80 transition disabled:opacity-50"
                            >
                                <RotateCw className={`w-3.5 h-3.5 ${loadingAudit ? 'animate-spin' : ''}`}/>
                                {loadingAudit ? 'Auditing...' : 'Re-Audit'}
                            </button>
                        </div>

                        {/* Error Message */}
                        {error && (
                            <div
                                className="p-3 text-xs bg-red-50 text-red-700 rounded-lg border border-red-200 flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4 shrink-0"/>
                                <span>{error}</span>
                            </div>
                        )}

                        {/* Matched Keywords */}
                        <div>
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600"/>
                                Matched Skills ({audit?.matched_keywords?.length || 0})
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {audit?.matched_keywords && audit.matched_keywords.length > 0 ? (
                                    audit.matched_keywords.map((kw) => (
                                        <span
                                            key={kw}
                                            className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md font-medium"
                                        >
                      {kw}
                    </span>
                                    ))
                                ) : (
                                    <span className="text-xs text-slate-400">None detected yet.</span>
                                )}
                            </div>
                        </div>

                        {/* Missing Keywords */}
                        <div>
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-2">
                                <AlertTriangle className="w-4 h-4 text-amber-600"/>
                                Missing Job Post Keywords ({audit?.missing_keywords?.length || 0})
                            </div>
                            <p className="text-[11px] text-slate-500 mb-2">
                                Consider adding these keywords into your resume bullets or cover letter:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {audit?.missing_keywords && audit.missing_keywords.length > 0 ? (
                                    audit.missing_keywords.map((kw) => (
                                        <span
                                            key={kw}
                                            className="text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-md font-medium"
                                        >
                      + {kw}
                    </span>
                                    ))
                                ) : (
                                    <span className="text-xs text-slate-400">No high-frequency gaps found!</span>
                                )}
                            </div>
                        </div>

                        {/* Buzzword Flags */}
                        {audit?.buzzword_flags && audit.buzzword_flags.length > 0 && (
                            <div className="bg-rose-50 border border-rose-200 rounded-lg p-3">
                                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800 mb-1">
                                    <Flame className="w-4 h-4 text-rose-600"/>
                                    ATS Cliché / Buzzword Flags
                                </div>
                                <p className="text-[11px] text-rose-600 mb-2">
                                    Replace these generic phrases with measurable, quantifiable accomplishments:
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                    {audit.buzzword_flags.map((bw) => (
                                        <span
                                            key={bw}
                                            className="text-xs bg-white text-rose-700 border border-rose-300 px-2 py-0.5 rounded-md font-semibold"
                                        >
                      {bw}
                    </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Job Description (Preserves spacing & bullets) */}
                        <div>
                            <label className="text-xs font-bold text-slate-800 block mb-1">
                                Parsed Job Description
                            </label>
                            <div
                                className="max-h-48 overflow-y-auto bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700 font-mono whitespace-pre-wrap leading-relaxed">
                                {application.description}
                            </div>
                        </div>

                        {/* Application Notes */}
                        <div>
                            <label className="text-xs font-bold text-slate-800 block mb-1">
                                Candidate Notes / Referral Log
                            </label>
                            <textarea
                                rows={3}
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Interview questions, salary expectations, recruiter details..."
                                className="w-full text-xs p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                            />
                            <div className="mt-2 flex justify-end">
                                <button
                                    type="button"
                                    onClick={handleSaveNotes}
                                    disabled={savingNotes}
                                    className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#1B365D] hover:bg-[#2F5496] text-white rounded-lg transition disabled:opacity-50"
                                >
                                    <Save className="w-3.5 h-3.5"/>
                                    {savingNotes ? 'Saving...' : 'Save Notes'}
                                </button>
                            </div>
                        </div>

                    </div>
                </div>
            </div>
        </div>
    );
};