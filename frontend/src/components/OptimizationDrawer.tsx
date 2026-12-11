import React, {useEffect, useState} from 'react';
import {crmApi} from '../services/api';
import type {JobApplication, KeywordAuditResult, TailorResult, CompanyResearchResult} from '../types/crm'
import {
  X,
  Sparkles,
  Building2,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  FileText,
  HelpCircle,
  MessageSquare,
  // Loader2,
  ExternalLink,
  MapPin,
  RefreshCw,
} from 'lucide-react';

interface OptimizationDrawerProps {
  isOpen: boolean;
  application: JobApplication | null;
  onClose: () => void;
  onAuditComplete?: (updatedApp: JobApplication) => void;
  onApplicationUpdated?: (updatedApp: JobApplication) => void;
}

export const OptimizationDrawer: React.FC<OptimizationDrawerProps> = ({
  isOpen,
  application,
  onClose,
  onAuditComplete,
    onApplicationUpdated
}) => {
  // Navigation Tabs
  const [activeTab, setActiveTab] = useState<'audit' | 'tailor' | 'research'>('audit');

  // Tab 1: Keyword Audit State
  const [auditData, setAuditData] = useState<KeywordAuditResult | null>(null);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  // Tab 2: AI Tailoring State
  const [tailorData, setTailorData] = useState<TailorResult | null>(null);
  const [loadingTailor, setLoadingTailor] = useState(false);
  const [tailorError, setTailorError] = useState<string | null>(null);

  // Tab 3: Company Interview Dossier State
  const [researchData, setResearchData] = useState<CompanyResearchResult | null>(null);
  const [loadingResearch, setLoadingResearch] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);

  // Clipboard Feedback State
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Reset or initialize state
  useEffect(() => {
    if (application && isOpen) {
      setActiveTab('audit');
      setAuditData(null);
      setTailorData(null);
      setResearchData(null);
      setAuditError(null);
      setTailorError(null);
      setResearchError(null);

      // Auto-fetch audit
      handleRunAudit();
    }
  }, [application?.id, isOpen]);

    if (!isOpen || !application) return null;

  // Clipboard Helper
  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // --- Handlers ---
  const handleRunAudit = async () => {
    if (!application) return;
    try {
      setLoadingAudit(true);
      setAuditError(null);
      const res = await crmApi.auditApplication(application.id);
      setAuditData(res);

      if (onAuditComplete) {
        onAuditComplete({
          ...application,
          match_score: res.match_score,
        });
      }

      if (onApplicationUpdated) {
        onApplicationUpdated({
          ...application,
          match_score: res.match_score,
        });
      }
    } catch (err: any) {
      setAuditError(err.message || 'Failed to complete keyword audit');
    } finally {
      setLoadingAudit(false);
    }
  };

  const handleGenerateTailoring = async () => {
    if (!application) return;
    try {
      setLoadingTailor(true);
      setTailorError(null);
      const res = await crmApi.tailorApplication(application.id);
      setTailorData(res);
    } catch (err: any) {
      setTailorError(err.message || 'Failed to generate tailored resume bullets');
    } finally {
      setLoadingTailor(false);
    }
  };

  const handleGenerateResearch = async () => {
    if (!application) return;
    try {
      setLoadingResearch(true);
      setResearchError(null);
      const res = await crmApi.getCompanyResearch(application.id);
      setResearchData(res);
    } catch (err: any) {
      setResearchError(err.message || 'Failed to compile interview prep');
    } finally {
      setLoadingResearch(false);
    }
  };

  // Active score calculation helper
  const displayScore =
    auditData?.match_score ??
    (typeof application.match_score === 'number' ? application.match_score : null);

    return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-200">

        {/* --- Top Drawer Header --- */}
        <div className="p-6 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-start justify-between gap-4 mb-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900 leading-tight">
                  {application.job_title}
                </h2>
                {application.source_url && (
                  <a
                    href={application.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-slate-400 hover:text-blue-600 transition"
                    title="Open original job posting"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-600 font-medium mt-1">
                <span className="flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  {application.company_name}
                </span>
                {application.location && (
                  <span className="flex items-center gap-1 text-slate-400">
                    <MapPin className="w-3.5 h-3.5" />
                    {application.location}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700">
                  {application.stage}
                </span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* --- Navigation Tabs --- */}
        <div className="flex border-b border-slate-200 px-6 bg-slate-50/40">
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
              if (!tailorData && !loadingTailor) handleGenerateTailoring();
            }}
            className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-1.5 transition ${
              activeTab === 'tailor'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-500" />
            Tailor & Cover Letter
          </button>

          <button
            onClick={() => {
              setActiveTab('research');
              if (!researchData && !loadingResearch) handleGenerateResearch();
            }}
            className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-1.5 transition ${
              activeTab === 'research'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-indigo-500" />
            Interview Prep
            {application.stage === 'Interviewing' && (
              <span className="ml-1 px-1.5 py-0.5 text-[9px] bg-amber-100 text-amber-800 rounded-full font-bold">
                Active
              </span>
            )}
          </button>
        </div>

        {/* --- Main Scrollable Drawer Content --- */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* ======================================================== */}
          {/* TAB 1: KEYWORD AUDIT & ATS MATCH GAUGE                   */}
          {/* ======================================================== */}
          {activeTab === 'audit' && (
            <div className="space-y-6">
              {auditError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{auditError}</span>
                </div>
              )}

              {/* Match Score Card */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-50 to-blue-50/40 border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    ATS Keyword Match
                  </span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span
                      className={`text-3xl font-extrabold ${
                        (displayScore ?? 0) >= 70
                          ? 'text-emerald-600'
                          : (displayScore ?? 0) >= 40
                          ? 'text-amber-600'
                          : 'text-rose-600'
                      }`}
                    >
                      {displayScore !== null ? `${Math.round(displayScore)}%` : '--'}
                    </span>
                    <span className="text-xs text-slate-500">
                      {(displayScore ?? 0) >= 70
                        ? 'High Alignment'
                        : (displayScore ?? 0) >= 40
                        ? 'Moderate Coverage'
                        : 'Needs Optimization'}
                    </span>
                  </div>
                </div>

                <button
                  onClick={handleRunAudit}
                  disabled={loadingAudit}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingAudit ? 'animate-spin' : ''}`} />
                  {loadingAudit ? 'Auditing...' : 'Re-Run Audit'}
                </button>
              </div>

              {/* Missing High-Frequency Keywords */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Missing Keywords in Primary Resume
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {auditData?.missing_keywords?.length || 0} terms flagged
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 p-3.5 bg-slate-50 border border-slate-200 rounded-xl min-h-[50px] items-center">
                  {auditData?.missing_keywords && auditData.missing_keywords.length > 0 ? (
                    auditData.missing_keywords.map((kw, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200 rounded-lg"
                      >
                        + {kw}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400 italic">
                      {loadingAudit ? 'Scanning terms...' : 'No missing keywords detected.'}
                    </span>
                  )}
                </div>
              </div>

              {/* Matched Keywords */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-800">
                  Matched ATS Keywords
                </span>
                <div className="flex flex-wrap gap-1.5 p-3.5 bg-slate-50 border border-slate-200 rounded-xl min-h-[50px] items-center">
                  {auditData?.matched_keywords && auditData.matched_keywords.length > 0 ? (
                    auditData.matched_keywords.map((kw, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        {kw}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400 italic">
                      {loadingAudit ? 'Calculating overlap...' : 'No keywords matched yet.'}
                    </span>
                  )}
                </div>
              </div>

              {/* Buzzwords Warning */}
              {auditData?.buzzword_flags && auditData.buzzword_flags.length > 0 && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl">
                  <div className="flex items-center gap-2 mb-1 text-amber-800 font-bold text-xs">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                    Resume Cliché / Buzzword Warnings
                  </div>
                  <p className="text-[11px] text-amber-700 leading-relaxed mb-2">
                    Consider replacing these low-impact phrases with quantifiable accomplishments:
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {auditData.buzzword_flags.map((bw, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 text-[10px] bg-amber-100 text-amber-900 rounded font-semibold"
                      >
                        "{bw}"
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 2: AI TAILORING & COVER LETTER DRAFT                 */}
          {/* ======================================================== */}
          {activeTab === 'tailor' && (
            <div className="space-y-6">
              {tailorError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{tailorError}</span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Targeted Bullet Points
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Engineered to incorporate missing keywords into your resume.
                  </p>
                </div>
                <button
                  onClick={handleGenerateTailoring}
                  disabled={loadingTailor}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition disabled:opacity-50"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${loadingTailor ? 'animate-spin' : ''}`} />
                  {loadingTailor ? 'Tailoring...' : 'Regenerate'}
                </button>
              </div>

              {/* Recommended Bullets */}
              <div className="space-y-2.5">
                {tailorData?.tailored_bullets?.map((bullet, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 flex items-start justify-between gap-3"
                  >
                    <span className="leading-relaxed">• {bullet}</span>
                    <button
                      onClick={() => copyToClipboard(bullet, `b-${idx}`)}
                      className="text-slate-400 hover:text-blue-600 shrink-0 p-1"
                      title="Copy bullet"
                    >
                      {copiedId === `b-${idx}` ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                ))}

                {(!tailorData || tailorData.tailored_bullets.length === 0) && (
                  <div className="p-8 border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-400">
                    {loadingTailor ? 'Generating tailored bullets...' : 'Click "Regenerate" to craft bullets.'}
                  </div>
                )}
              </div>

              {/* Cover Letter Draft */}
              <div className="space-y-2 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-slate-400" />
                    Cover Letter Draft
                  </span>
                  {tailorData?.cover_letter_draft && (
                    <button
                      onClick={() =>
                        copyToClipboard(tailorData.cover_letter_draft, 'cover-letter')
                      }
                      className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-semibold"
                    >
                      {copiedId === 'cover-letter' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Letter</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <textarea
                  readOnly
                  rows={8}
                  value={tailorData?.cover_letter_draft || ''}
                  placeholder="Cover letter draft will appear here..."
                  className="w-full text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-slate-800 focus:outline-none leading-relaxed select-text"
                />
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 3: COMPANY INTERVIEW DOSSIER                         */}
          {/* ======================================================== */}
          {activeTab === 'research' && (
            <div className="space-y-6">
              {researchError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{researchError}</span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                    Interview Prep & Talking Points
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Strategic intelligence for {application.company_name}
                  </p>
                </div>
                <button
                  onClick={handleGenerateResearch}
                  disabled={loadingResearch}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingResearch ? 'animate-spin' : ''}`} />
                  {loadingResearch ? 'Compiling...' : 'Refresh Brief'}
                </button>
              </div>

              {/* Company Intel Box */}
              <div className="p-4 bg-indigo-50/70 border border-indigo-100 rounded-xl">
                <div className="flex items-center gap-2 mb-1.5">
                  <Building2 className="w-4 h-4 text-indigo-600" />
                  <span className="text-xs font-bold text-indigo-900">
                    Company Research Brief
                  </span>
                </div>
                <p className="text-xs text-indigo-950 leading-relaxed">
                  {researchData?.news_summary ||
                    `Compiling public intelligence and architectural profile for ${application.company_name}...`}
                </p>
              </div>

              {/* Talking Points */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
                  Key Candidate Talking Points
                </span>
                <div className="space-y-2">
                  {researchData?.talking_points?.map((point, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 flex items-start justify-between gap-3"
                    >
                      <span>• {point}</span>
                      <button
                        onClick={() => copyToClipboard(point, `point-${idx}`)}
                        className="text-slate-400 hover:text-indigo-600 shrink-0 p-1"
                        title="Copy talking point"
                      >
                        {copiedId === `point-${idx}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* High-Yield Interview Questions */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                  High-Yield Questions to Ask the Engineering Team
                </span>
                <div className="space-y-2">
                  {researchData?.prep_questions?.map((q, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 flex items-start justify-between gap-3 shadow-2xs hover:border-indigo-200 transition"
                    >
                      <span className="font-medium text-slate-700">Q: {q}</span>
                      <button
                        onClick={() => copyToClipboard(q, `q-${idx}`)}
                        className="text-slate-400 hover:text-indigo-600 shrink-0 p-1"
                        title="Copy question"
                      >
                        {copiedId === `q-${idx}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};