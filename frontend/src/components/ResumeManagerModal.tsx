import React, { useState, useEffect } from 'react';
import { crmApi } from '../services/api';
import type { Resume } from '../types/crm'
import {
  FileText,
  Plus,
  Trash2,
  Star,
  // Eye,
  X,
  CheckCircle,
  AlertCircle } from 'lucide-react';

interface ResumeManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPrimaryResumeChanged?: () => void;
}

export const ResumeManagerModal: React.FC<ResumeManagerModalProps> = ({
  isOpen,
  onClose,
  onPrimaryResumeChanged,
}) => {
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [selectedResume, setSelectedResume] = useState<Resume | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state for creating a new resume
  const [newTitle, setNewTitle] = useState('');
  const [newText, setNewText] = useState('');
  const [newIsPrimary, setNewIsPrimary] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadResumes();
    } else {
      setSelectedResume(null);
      setIsCreating(false);
      setError(null);
    }
  }, [isOpen]);

  const loadResumes = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await crmApi.getResumes();
      setResumes(data);
      if (data.length > 0 && !selectedResume) {
        // Default preview to primary resume or first resume
        const primary = data.find((r) => r.is_primary) || data[0] || null;
        setSelectedResume(primary);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load resumes');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newText.trim()) return;

    try {
      setLoading(true);
      setError(null);
      const created = await crmApi.createResume({
        title: newTitle.trim(),
        raw_text: newText.trim(),
        is_primary: newIsPrimary || resumes.length === 0,
      });

      setResumes((prev) => [created, ...prev]);
      setSelectedResume(created);
      setIsCreating(false);
      setNewTitle('');
      setNewText('');
      setNewIsPrimary(false);
      onPrimaryResumeChanged?.();
    } catch (err: any) {
      setError(err.message || 'Failed to save resume');
    } finally {
      setLoading(false);
    }
  };

  const handleSetPrimary = async (resume: Resume) => {
    if (resume.is_primary) return;
    try {
      setLoading(true);
      await crmApi.setPrimaryResume(resume.id);
      setResumes((prev) =>
        prev.map((r) => ({ ...r, is_primary: r.id === resume.id }))
      );
      if (selectedResume?.id === resume.id) {
        setSelectedResume({ ...selectedResume, is_primary: true });
      }
      onPrimaryResumeChanged?.();
    } catch (err: any) {
      setError(err.message || 'Failed to set primary resume');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (resume: Resume) => {
    const isOnly = resumes.length === 1;
    const confirmMsg = resume.is_primary && !isOnly
      ? `"${resume.title}" is currently your Primary resume used for keyword audits. Are you sure you want to delete it?`
      : `Are you sure you want to delete "${resume.title}"?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      setLoading(true);
      await crmApi.deleteResume(resume.id);
      const remaining = resumes.filter((r) => r.id !== resume.id);
      setResumes(remaining);

      if (selectedResume?.id === resume.id) {
        setSelectedResume(remaining.length > 0 ? remaining[0] : null);
      }
      onPrimaryResumeChanged?.();
    } catch (err: any) {
      setError(err.message || 'Failed to delete resume');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden border border-slate-200">

        {/* Modal Header */}
        <div className="bg-[#1B365D] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-300" />
            <div>
              <h2 className="text-base font-semibold">Resume Management & Version Control</h2>
              <p className="text-xs text-blue-200">
                Manage resume versions for automated keyword audits and application tailoring.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-blue-200 hover:text-white p-1 rounded-md hover:bg-[#2F5496] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="bg-red-50 border-b border-red-200 px-6 py-2.5 flex items-center gap-2 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Modal Body: Left Sidebar (List) + Right Panel (Viewer / Creator) */}
        <div className="flex-1 flex overflow-hidden">

          {/* Left Panel: Resumes List */}
          <div className="w-80 border-r border-slate-200 flex flex-col bg-slate-50">
            <div className="p-3 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                Saved Resumes ({resumes.length})
              </span>
              <button
                onClick={() => {
                  setIsCreating(true);
                  setSelectedResume(null);
                }}
                className="flex items-center gap-1 text-xs bg-[#1B365D] text-white px-2.5 py-1.5 rounded hover:bg-[#2F5496] transition font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Resume
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {resumes.length === 0 && !loading && (
                <div className="text-center py-8 px-4 text-xs text-slate-400">
                  No resumes saved yet. Click "+ Add Resume" to paste your resume text.
                </div>
              )}

              {resumes.map((resume) => {
                const isSelected = selectedResume?.id === resume.id && !isCreating;
                return (
                  <div
                    key={resume.id}
                    onClick={() => {
                      setSelectedResume(resume);
                      setIsCreating(false);
                    }}
                    className={`p-3 rounded-lg border text-left cursor-pointer transition relative ${
                      isSelected
                        ? 'bg-white border-blue-500 shadow-xs ring-1 ring-blue-500'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <h4 className="text-xs font-semibold text-slate-800 line-clamp-1">
                        {resume.title}
                      </h4>
                      {resume.is_primary && (
                        <span className="flex items-center gap-0.5 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full shrink-0">
                          <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                          Primary
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                      <span>{new Date(resume.created_at).toLocaleDateString()}</span>
                      <span>
                        {resume.raw_text.trim().split(/\s+/).length} words
                      </span>
                    </div>

                    {/* Quick Card Actions */}
                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                      {!resume.is_primary ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSetPrimary(resume);
                          }}
                          className="text-[11px] text-blue-600 hover:text-blue-800 font-medium hover:underline"
                        >
                          Make Primary
                        </button>
                      ) : (
                        <span className="text-[11px] text-emerald-600 font-medium flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" /> Active Default
                        </span>
                      )}

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(resume);
                        }}
                        className="text-slate-400 hover:text-red-600 p-1 rounded hover:bg-red-50 transition"
                        title="Delete resume"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Panel: Add Form OR Formatted Document Viewer */}
          <div className="flex-1 flex flex-col bg-white overflow-hidden">
            {isCreating ? (
              // ---------------- CREATE / PASTE FORM ----------------
              <form onSubmit={handleCreate} className="flex-1 flex flex-col p-6 overflow-y-auto">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">Add New Resume Version</h3>
                    <p className="text-xs text-slate-500">
                      Paste resume text containing bullets, dashes, or symbols directly from Word or PDF.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreating(false);
                      if (resumes.length > 0) setSelectedResume(resumes[0]);
                    }}
                    className="text-xs text-slate-500 hover:text-slate-700"
                  >
                    Cancel
                  </button>
                </div>

                <div className="space-y-4 flex-1 flex flex-col">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Resume Title / Label *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Senior Full Stack Engineer - General"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                    />
                  </div>

                  <div className="flex-1 flex flex-col">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700">
                        Resume Body (Plain Text or Bullets) *
                      </label>
                      <span className="text-[11px] text-slate-400">
                        {newText.trim() ? newText.trim().split(/\s+/).length : 0} words | {newText.length} characters
                      </span>
                    </div>
                    <textarea
                      required
                      rows={14}
                      placeholder={`Paste resume text here...\n\nExample:\n• Architected REST microservices using Python FastAPI & PostgreSQL\n• Reduced application logging latency from 45s to <5s\n• Built automated Playwright E2E test suites for CI/CD`}
                      value={newText}
                      onChange={(e) => setNewText(e.target.value)}
                      className="w-full flex-1 p-3 text-xs font-mono leading-relaxed border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden bg-slate-50/50"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newIsPrimary}
                        onChange={(e) => setNewIsPrimary(e.target.checked)}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-xs text-slate-700 font-medium">
                        Set as primary resume for default match score calculations
                      </span>
                    </label>

                    <button
                      type="submit"
                      disabled={loading || !newTitle.trim() || !newText.trim()}
                      className="px-5 py-2 text-xs font-semibold bg-[#1B365D] text-white rounded-lg hover:bg-[#2F5496] transition disabled:opacity-50"
                    >
                      {loading ? 'Saving...' : 'Save Resume'}
                    </button>
                  </div>
                </div>
              </form>
            ) : selectedResume ? (
              // ---------------- FORMATTED DOCUMENT VIEWER ----------------
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Viewer Top Action Bar */}
                <div className="px-6 py-3.5 border-b border-slate-200 bg-white flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{selectedResume.title}</h3>
                      {selectedResume.is_primary && (
                        <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                          ★ Primary Match Target
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Created {new Date(selectedResume.created_at).toLocaleString()} • {selectedResume.raw_text.trim().split(/\s+/).length} words
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {!selectedResume.is_primary && (
                      <button
                        onClick={() => handleSetPrimary(selectedResume)}
                        className="px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition"
                      >
                        Set as Primary
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(selectedResume)}
                      className="px-3 py-1.5 text-xs font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>

                {/* Document Paper Container (Pre-wrap preserves formatting, bullets, & whitespace) */}
                <div className="flex-1 overflow-y-auto p-8 bg-slate-100/60">
                  <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-lg shadow-xs p-8 text-xs font-sans text-slate-800 leading-relaxed whitespace-pre-wrap select-text">
                    {selectedResume.raw_text}
                  </div>
                </div>
              </div>
            ) : (
              // ---------------- EMPTY SELECTION STATE ----------------
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
                <FileText className="w-12 h-12 text-slate-300 mb-2" />
                <p className="text-sm font-medium text-slate-600">No Resume Selected</p>
                <p className="text-xs text-slate-400 mt-1">
                  Choose a resume from the list or click "+ Add Resume" to paste a new one.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};