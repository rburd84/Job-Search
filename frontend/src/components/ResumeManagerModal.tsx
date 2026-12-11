import React, { useState, useEffect, useRef } from 'react';
import { crmApi } from '../services/api';
import type { Resume } from '../types/crm'
import {
  FileText,
  Plus,
  Trash2,
  CheckCircle2,
  X,
  AlertCircle,
  Loader2,
    Copy,
    Check,
    Star,
    Edit2,
    UploadCloud,
} from 'lucide-react';

interface ResumeManagerProps {
  isOpen: boolean;
  onClose: () => void;
  onResumesUpdated?: () => void;
  onPrimaryResumeChanged?: () => void;
}

export const ResumeManagerModal: React.FC<ResumeManagerProps> = ({
  isOpen,
  onClose,
  onResumesUpdated,
    onPrimaryResumeChanged
}) => {
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [selectedResume, setSelectedResume] = useState<Resume | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<'view' | 'create' | 'edit'>('view');

  const [formTitle, setFormTitle] = useState('');
  const [formText, setFormText] = useState('');
  const [formIsPrimary, setFormIsPrimary] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadResumes();
    }
  }, [isOpen]);

  const loadResumes = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await crmApi.getResumes();
      setResumes(data);
      if (data.length > 0) {
        setSelectedResume(data.find((r) => r.is_primary) || data[0] || null);
        setMode('view');
      } else {
        setSelectedResume(null);
        openCreateMode();
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load resumes');
    } finally {
      setIsLoading(false);
    }
  };

  const openCreateMode = () => {
    setFormTitle('');
    setFormText('');
    setFormIsPrimary(resumes.length === 0);
    setError(null);
    setMode('create');
  };

  const openEditMode = () => {
    if (!selectedResume) return;
    setFormTitle(selectedResume.title);
    setFormText(selectedResume.raw_text);
    setFormIsPrimary(selectedResume.is_primary);
    setError(null);
    setMode('edit');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      setError(null);
      const parsed = await crmApi.parseResumeDocument(file);

      if (!formTitle.trim() && parsed.suggested_title) {
        setFormTitle(parsed.suggested_title);
      }
      if (parsed.extracted_text) {
        setFormText(parsed.extracted_text);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to parse Resume Document');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      setError('Please provide a resume title.');
      return;
    }
    if (formText.trim().length < 20) {
      setError('Resume content must be at least 20 characters long.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      if (mode === 'create') {
        const created = await crmApi.createResume({
          title: formTitle.trim(),
          raw_text: formText.trim(),
          is_primary: formIsPrimary,
        });
        const updatedList = [
            created,
          ...resumes.map((r) => (formIsPrimary ? { ...r, is_primary: false } : r)),
        ];
        setResumes(updatedList);
        setSelectedResume(created);
        if (formIsPrimary && onPrimaryResumeChanged) onPrimaryResumeChanged();
      } else if (mode === 'edit' && selectedResume) {
        const updated = await crmApi.updateResume(selectedResume.id, {
          title: formTitle.trim(),
          raw_text: formText.trim(),
        });
        setResumes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        setSelectedResume(updated);
      }

      setMode('view');
      if (onResumesUpdated) onResumesUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to save resume');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetPrimary = async (id: string) => {
    try {
      await crmApi.setPrimaryResume(id);
      setResumes((prev) =>
        prev.map((r) => ({
          ...r,
          is_primary: r.id === id,
        }))
      );
      if (selectedResume) {
        setSelectedResume((prev) => (prev ? { ...prev, is_primary: prev.id === id } : null));
      }
      if (onResumesUpdated) onResumesUpdated();
      if (onPrimaryResumeChanged) onPrimaryResumeChanged();
    } catch (err: any) {
      setError(err.message || 'Failed to set primary resume');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this resume?')) return;
    try {
      await crmApi.deleteResume(id);
      const remaining = resumes.filter((r) => r.id !== id);
      setResumes(remaining);
      if (remaining.length > 0) {
        setSelectedResume(remaining[0] || null);
        setMode('view');
      } else {
        openCreateMode();
      }
      if (onResumesUpdated) onResumesUpdated();
      if (onPrimaryResumeChanged) onPrimaryResumeChanged();
    } catch (err: any) {
      setError(err.message || 'Failed to delete resume');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl h-[650px] max-h-[90vh] flex flex-col overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">

        {/* Modal Top Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/90 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-100 text-blue-700 rounded-xl">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Resume Management & Upload
              </h2>
              <p className="text-xs text-slate-500">
                Upload or paste candidate resumes used for ATS keyword audits and AI tailoring.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Main Content (2-Column Layout) */}
        <div className="flex-1 flex min-h-0 overflow-hidden">

          {/* Left Column: Resumes Sidebar List */}
          <div className="w-72 border-r border-slate-200 bg-slate-50/50 p-4 flex flex-col shrink-0">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Saved Resumes ({resumes.length})
              </span>
              <button
                type="button"
                onClick={openCreateMode}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>

            {isLoading ? (
              <div className="flex-1 flex items-center justify-center text-slate-400 text-xs gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading...
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {resumes.map((resume) => {
                  const isSelected = mode === 'view' && selectedResume?.id === resume.id;
                  return (
                    <div
                      key={resume.id}
                      onClick={() => {
                        setSelectedResume(resume);
                        setMode('view');
                        setError(null);
                      }}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                        isSelected
                          ? 'bg-blue-50/80 border-blue-400 ring-1 ring-blue-400/40 shadow-xs'
                          : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold text-slate-900 truncate pr-2">
                          {resume.title}
                        </span>
                        {resume.is_primary && (
                          <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9px] font-bold bg-emerald-100 text-emerald-800 rounded-full">
                            <Star className="w-2.5 h-2.5 fill-emerald-700 text-emerald-700" />
                            Primary
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {new Date(resume.created_at).toLocaleDateString()} • {resume.raw_text.length.toLocaleString()} chars
                      </div>
                    </div>
                  );
                })}

                {resumes.length === 0 && (
                  <div className="h-40 border border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center p-4 text-center">
                    <p className="text-xs text-slate-500 font-medium mb-1">No resumes saved yet</p>
                    <p className="text-[11px] text-slate-400">Click "+ Add" to create your first resume.</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: View Mode OR Create/Edit Form */}
          <div className="flex-1 flex flex-col min-h-0 bg-white overflow-hidden">
            {error && (
              <div className="m-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {mode === 'view' && selectedResume ? (
              <div className="flex-1 flex flex-col h-full overflow-hidden">
                <div className="px-6 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/40 shrink-0">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{selectedResume.title}</h3>
                      {selectedResume.is_primary && (
                        <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-800 rounded-full">
                          Primary ATS Resume
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400">
                      Uploaded on {new Date(selectedResume.created_at).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyText(selectedResume.raw_text)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition"
                      title="Copy plain text"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-600">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={openEditMode}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition"
                    >
                      <Edit2 className="w-3 h-3 text-slate-500" />
                      Edit
                    </button>

                    {!selectedResume.is_primary && (
                      <button
                        type="button"
                        onClick={() => handleSetPrimary(selectedResume.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg transition"
                      >
                        <Star className="w-3 h-3" />
                        Make Primary
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDelete(selectedResume.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                      title="Delete resume"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 p-6 overflow-y-auto">
                  <pre className="text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed select-text bg-slate-50/80 p-4 rounded-xl border border-slate-200">
                    {selectedResume.raw_text}
                  </pre>
                </div>
              </div>
            ) : (
              /* CREATE OR EDIT FORM */
              <form onSubmit={handleSave} className="flex-1 flex flex-col h-full overflow-hidden">
                <div className="px-6 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/40 shrink-0">
                  <h3 className="text-sm font-bold text-slate-900">
                    {mode === 'create' ? 'Add New Resume' : 'Edit Resume'}
                  </h3>
                  <div className="flex items-center gap-2">
                    {resumes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setMode('view')}
                        disabled={isSubmitting}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={isSubmitting || isUploading}
                      className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition disabled:opacity-50 flex items-center gap-1.5"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
                        </>
                      ) : (
                        'Save Resume'
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 p-6 overflow-y-auto space-y-4">
                  {/* Upload */}
                  <div
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-blue-200 hover:border-blue-400 bg-blue-50/30 hover:bg-blue-50/70 rounded-xl p-4 text-center cursor-pointer transition flex flex-col items-center justify-center gap-1"
                  >
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.docx,.doc,.txt,.md"
                        onChange={handleFileUpload}
                        className="hidden"
                    />

                    {isUploading ? (
                        <div className="flex items-center gap-2 text-xs font-semibold text-blue-700 py-2">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Extracting document text...</span>
                        </div>
                    ) : (
                        <>
                            <div className="p-2 bg-blue-100 text-blue-700 rounded-full mb-0.5">
                              <UploadCloud className="w-4 h-4" />
                            </div>
                            <p className="text-xs font-semibold text-slate-800">
                              Upload PDF, DOCX, or TXT Document
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Click to select a file or drop it here to auto-extract text
                            </p>
                      </>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Resume Title <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      placeholder="e.g. Senior Full-Stack Engineer Resume 2026"
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none transition"
                    />
                  </div>

                  {mode === 'create' && (
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="is_primary_checkbox"
                        checked={formIsPrimary}
                        onChange={(e) => setFormIsPrimary(e.target.checked)}
                        className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer"
                      />
                      <label htmlFor="is_primary_checkbox" className="text-xs text-slate-700 font-medium cursor-pointer">
                        Set as primary resume for ATS audits
                      </label>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-slate-800">
                        Resume Plain Text <span className="text-rose-500">*</span>
                      </label>
                      <span className="text-[10px] text-slate-400">
                        {formText.length.toLocaleString()} characters (min 20)
                      </span>
                    </div>
                    <textarea
                      required
                      rows={12}
                      value={formText}
                      onChange={(e) => setFormText(e.target.value)}
                      placeholder="Paste your plain-text resume here..."
                      className="w-full text-xs font-mono p-3 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition"
                    />
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};