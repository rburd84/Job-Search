
// src/types/crm.ts and add the Resume and ResumeCreatePayload interfaces

export interface Resume {
  id: string;
  user_id: string;
  title: string;
  raw_text: string;
  is_primary: boolean;
  created_at: string;
  updated_at: string;
}

export interface ResumeCreatePayload {
  title: string;
  raw_text: string;
  is_primary?: boolean;
}

// src/services/api.ts
// 1. Update the imports at the top to include Resume and ResumeCreatePayload:

   import type {
     ApplicationListResponse,
     ApplicationStage,
     JobApplication,
     OptimizationArtifact,
     Resume,
     ResumeCreatePayload
   } from '../types/crm';


     // 7. Get user resumes (GET /api/v1/resumes)
     async getResumes(): Promise<Resume[]> {
       const res = await fetch(`${API_BASE}/resumes`, {
         headers: getAuthHeaders(),
       });
       if (!res.ok) throw new Error('Failed to fetch resumes');
       return res.json();
     },

     // 8. Upload / save a new resume (POST /api/v1/resumes)
     async createResume(payload: ResumeCreatePayload): Promise<Resume> {
       const res = await fetch(`${API_BASE}/resumes`, {
         method: 'POST',
         headers: getAuthHeaders(),
         body: JSON.stringify({
           ...payload,
           is_primary: payload.is_primary ?? true,
         }),
       });
       if (!res.ok) {
         const err = await res.json().catch(() => ({}));
         throw new Error(err.detail || 'Failed to save resume');
       }
       return res.json();
     },


// src/components/ResumeModal.tsx

import React, { useState, useEffect } from 'react';
import type { Resume } from '../types/crm';
import { crmApi } from '../services/api';
import { X, FileText, CheckCircle2, Plus, Sparkles } from 'lucide-react';

interface ResumeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export const ResumeModal: React.FC<ResumeModalProps> = ({ isOpen, onClose, onSaved }) => {
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [title, setTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [isPrimary, setIsPrimary] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadResumes = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await crmApi.getResumes();
      setResumes(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load resumes');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadResumes();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !rawText.trim()) {
      setError('Please provide a resume title and text content.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await crmApi.createResume({
        title: title.trim(),
        raw_text: rawText.trim(),
        is_primary: isPrimary,
      });

      setTitle('');
      setRawText('');
      await loadResumes();
      if (onSaved) onSaved();
    } catch (err: any) {
      setError(err.message || 'Failed to create resume');
    } finally {
      setIsSubmitting(false);
    }
  };

  const primaryResume = resumes.find((r) => r.is_primary);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-2xl rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-blue-100 text-blue-700">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Resume Baseline Management</h3>
                <p className="text-[11px] text-slate-500">Configure your primary resume for ATS audits</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-6">
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                ⚠️ {error}
              </div>
            )}

            {/* Active Primary Resume Banner */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Active Primary Baseline</span>
              </h4>

              {isLoading ? (
                <div className="p-4 text-center text-xs text-slate-400">Loading resumes...</div>
              ) : primaryResume ? (
                <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-emerald-950">{primaryResume.title}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Primary</span>
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 line-clamp-2 italic">
                      "{primaryResume.raw_text.slice(0, 160)}..."
                    </p>
                    <span className="text-[10px] text-slate-400 block pt-1">
                      Uploaded {new Date(primaryResume.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-dashed border-amber-300 bg-amber-50/50 text-xs text-amber-800">
                  ⚠️ No primary resume uploaded yet. Paste your resume text below to enable ATS keyword match audits.
                </div>
              )}
            </div>

            {/* Add / Update Resume Form */}
            <form onSubmit={handleSubmit} className="border-t border-slate-100 pt-5 space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Upload New Resume Version
              </h4>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Resume Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Senior Software Engineer - 2026 Edition"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Resume Text Content <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={6}
                  placeholder="Paste your resume's raw text (skills, work history, education) here..."
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-mono"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  The NLTK auditor scans this text for technical keywords, programming languages, and buzzwords.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isPrimary"
                  checked={isPrimary}
                  onChange={(e) => setIsPrimary(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="isPrimary" className="text-xs text-slate-700 font-medium cursor-pointer">
                  Set as active primary resume for all audits
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Saving...' : 'Save Resume'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};


// Now, connect the ResumeModal to the top navigation bar

// src/pages/Dashboard.tsx

   import { ResumeModal } from '../components/ResumeModal';
   import { FileText } from 'lucide-react'; // Ensure FileText is imported




   const [isResumeModalOpen, setIsResumeModalOpen] = useState(false);


   <div className="flex items-center gap-3">
     <button
       onClick={() => setIsResumeModalOpen(true)}
       className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 transition"
     >
       <FileText className="w-3.5 h-3.5 text-blue-600" />
       <span>Resumes</span>
     </button>

     <button
       onClick={() => loadDashboardData()}
       disabled={isLoading}
       className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500 transition"
       title="Refresh data"
     >
       <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
     </button>
     <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">Sprint 2</span>
   </div>


   <ResumeModal
     isOpen={isResumeModalOpen}
     onClose={() => setIsResumeModalOpen(false)}
     onSaved={() => loadDashboardData()}
   />
