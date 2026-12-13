import React, {useEffect, useState} from 'react';
import {
    AlertCircle,
    Briefcase,
    Building2,
    FileText,
    Link as LinkIcon,
    Loader2,
    MapPin,
    StickyNote,
    X,
} from 'lucide-react';
import {crmApi} from '../services/api';
import type {ApplicationStage, JobApplication} from '../types/crm'

interface EditApplicationProps {
    isOpen: boolean;
    application: JobApplication | null;
    onClose: () => void;
    onApplicationUpdated: (updated: JobApplication) => void;
}

const STAGES: ApplicationStage[] = [
    'Wishlist',
    'Applied',
    'Interviewing',
    'Offer',
    'Rejected',
];

export const EditApplicationModal: React.FC<EditApplicationProps> = ({
                                                                         isOpen,
                                                                         application,
                                                                         onClose,
                                                                         onApplicationUpdated,
                                                                     }) => {
    const [jobTitle, setJobTitle] = useState('');
    const [location, setLocation] = useState('');
    const [sourceUrl, setSourceUrl] = useState('');
    const [stage, setStage] = useState<ApplicationStage>('Wishlist');
    const [description, setDescription] = useState('');
    const [notes, setNotes] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (application) {
            setJobTitle(application.job_title || '');
            setLocation(application.location || '');
            setSourceUrl(application.source_url || '');
            setStage(application.stage || 'Wishlist');
            setDescription(application.description || '');
            setNotes(application.notes || '');
            setError(null);
        }
    }, [application]);

    if (!isOpen || !application) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!jobTitle.trim()) {
            setError('Job title is required.');
            return;
        }
        if (description.trim().length < 10) {
            setError('Job description must be at least 10 characters.');
            return;
        }

        try {
            setIsSubmitting(true);
            setError(null);

            const updated = await crmApi.updateApplication(application.id, {
                job_title: jobTitle.trim(),
                location: location.trim(),
                source_url: sourceUrl.trim(),
                stage,
                description: description.trim(),
                notes: notes.trim(),
            });

            onApplicationUpdated(updated);
            onClose();
        } catch (err: any) {
            setError(err.message || 'Failed to update application');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
            <div
                className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200animate-in fade-in zoom-in-95 duration-150">

                {/* Modal Header */}
                <div
                    className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/90 shrink-0">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-blue-100 text-blue-700 rounded-xl">
                            <Briefcase className="w-5 h-5"/>
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Edit Application Details</h2>
                            <p className="text-xs text-slate-500">
                                Updating record for <span
                                className="font-semibold text-slate-700">{application.company_name}</span>
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition"
                    >
                        <X className="w-5 h-5"/>
                    </button>
                </div>

                {/* Form Body */}
                <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">

                    <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4">
                        {error && (
                            <div
                                className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600"/>
                                <span>{error}</span>
                            </div>
                        )}

                        {/* Company & Job Title */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label
                                    className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                                    <Building2 className="w-3.5 h-3.5 text-slate-400"/>
                                    Company Name
                                </label>
                                <input
                                    type="text"
                                    disabled
                                    value={application.company_name}
                                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-slate-100 text-slate-500 cursor-not-allowed"
                                />
                            </div>

                            <div>
                                <label
                                    className="block text-xs font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                                    <Briefcase className="w-3.5 h-3.5 text-slate-400"/>
                                    Job Title <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={jobTitle}
                                    onChange={(e) => setJobTitle(e.target.value)}
                                    placeholder="e.g. Senior Software Engineer"
                                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none transition"
                                />
                            </div>
                        </div>

                        {/* Location & Stage */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label
                                    className="block text-xs font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                                    <MapPin className="w-3.5 h-3.5 text-slate-400"/>
                                    Location
                                </label>
                                <input
                                    type="text"
                                    value={location}
                                    onChange={(e) => setLocation(e.target.value)}
                                    placeholder="e.g. San Francisco, CA (Hybrid)"
                                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none transition"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-800 mb-1">
                                    Pipeline Stage
                                </label>
                                <select
                                    value={stage}
                                    onChange={(e) => setStage(e.target.value as ApplicationStage)}
                                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition"
                                >
                                    {STAGES.map((s) => (
                                        <option key={s} value={s}>
                                            {s}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Source URL */}
                        <div>
                            <label className="block text-xs font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                                <LinkIcon className="w-3.5 h-3.5 text-slate-400"/>
                                Job Posting URL
                            </label>
                            <input
                                type="url"
                                value={sourceUrl}
                                onChange={(e) => setSourceUrl(e.target.value)}
                                placeholder="https://linkedin.com/jobs/view/..."
                                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none transition"
                            />
                        </div>

                        {/* Description */}
                        <div>
                            <label className="block text-xs font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5 text-slate-400"/>
                                Job Description <span className="text-rose-500">*</span>
                            </label>
                            <textarea
                                required
                                rows={6}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Paste updated requirements and responsibilities..."
                                className="w-full text-xs font-mono p-3 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition"
                            />
                            <p className="text-[10px] text-slate-400 mt-1">
                                Updating the description allows you to re-run ATS audits against new requirements.
                            </p>
                        </div>

                        {/* Notes */}
                        <div>
                            <label className="block text-xs font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                                <StickyNote className="w-3.5 h-3.5 text-slate-400"/>
                                Personal Notes & Follow-ups
                            </label>
                            <textarea
                                rows={3}
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Referral contacts, recruiter emails, target salary..."
                                className="w-full text-xs p-3 border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition"
                            />
                        </div>
                    </div>

                    {/* Modal Footer Controls */}
                    <div
                        className="px-6 py-4 border-t border-slate-200 bg-slate-50/90 flex items-center justify-end gap-2.5 shrink-0">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isSubmitting}
                            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200/60 rounded-lg transition"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition disabled:opacity-50 flex items-center gap-1.5"
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin"/> Saving Changes...
                                </>
                            ) : (
                                'Save Changes'
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};