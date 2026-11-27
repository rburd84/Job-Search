import React, { useState } from 'react';
import { crmApi } from '../services/api';
import { PlusCircle, X, AlertCircle, Building2, Briefcase, MapPin, Globe, FileText, StickyNote } from 'lucide-react';
import type { CreateApplicationPayload } from '../types/crm'

interface AddApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplicationCreated: () => void;
}

export const AddApplicationModal: React.FC<AddApplicationModalProps> = ({
  isOpen,
  onClose,
  onApplicationCreated,
}) => {
  const [formData, setFormData] = useState<CreateApplicationPayload>({
    job_title: '',
    company_name: '',
    location: '',
    source_url: '',
    description: '',
    stage: 'Applied',
    notes: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Frontend validation matching backend domain entity rules
    if (formData.job_title.trim().length < 2) {
      setError('Job Title must be at least 2 characters long.');
      return;
    }
    if (!formData.company_name.trim()) {
      setError('Company Name is required.');
      return;
    }
    if (formData.description.trim().length < 10) {
      setError('Job Description must be at least 10 characters long to enable keyword matching.');
      return;
    }

    try {
      setLoading(true);
      await crmApi.createApplication({
        ...formData,
        job_title: formData.job_title.trim(),
        company_name: formData.company_name.trim(),
        location: formData.location?.trim() || '',
        source_url: formData.source_url?.trim() || '',
        description: formData.description.trim(),
        notes: formData.notes?.trim() || '',
      });

      // Reset form and notify parent to reload dashboard
      setFormData({
        job_title: '',
        company_name: '',
        location: '',
        source_url: '',
        description: '',
        stage: 'Applied',
        notes: '',
      });
      onApplicationCreated();
      onClose();
    } catch (err: any) {
      setError(err.message || 'An error occurred while creating the application.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">

        {/* Modal Header */}
        <div className="bg-[#1B365D] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-blue-300" />
            <div>
              <h2 className="text-base font-semibold">Track New Job Application</h2>
              <p className="text-xs text-blue-200">
                Log a new target position with its full description for keyword audits.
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

        {/* Modal Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">

          {/* Row 1: Job Title & Company */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                Job Title *
              </label>
              <input
                type="text"
                name="job_title"
                required
                placeholder="e.g. Senior Backend Engineer"
                value={formData.job_title}
                onChange={handleChange}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                Company Name *
              </label>
              <input
                type="text"
                name="company_name"
                required
                placeholder="e.g. Datadog / Stripe"
                value={formData.company_name}
                onChange={handleChange}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              />
            </div>
          </div>

          {/* Row 2: Location, Initial Stage & Source URL */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                Location
              </label>
              <input
                type="text"
                name="location"
                placeholder="e.g. Remote / Austin, TX"
                value={formData.location}
                onChange={handleChange}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Initial Pipeline Stage *
              </label>
              <select
                name="stage"
                value={formData.stage}
                onChange={handleChange}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden bg-white"
              >
                <option value="Wishlist">Wishlist</option>
                <option value="Applied">Applied</option>
                <option value="Interviewing">Interviewing</option>
                <option value="Offer">Offer</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-slate-400" />
                Job Posting URL
              </label>
              <input
                type="url"
                name="source_url"
                placeholder="https://linkedin.com/jobs/..."
                value={formData.source_url}
                onChange={handleChange}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              />
            </div>
          </div>

          {/* Job Description (Crucial for Keyword Matching Engine) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                Job Description *
              </label>
              <span className="text-[11px] text-slate-400">
                {formData.description.trim().length} characters (min 10)
              </span>
            </div>
            <textarea
              name="description"
              required
              rows={6}
              placeholder="Paste the full job description, responsibilities, and required qualifications here. The keyword optimization engine uses this text to compare against your primary resume."
              value={formData.description}
              onChange={handleChange}
              className="w-full text-xs p-3 font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden bg-slate-50/50"
            />
          </div>

          {/* Personal Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
              <StickyNote className="w-3.5 h-3.5 text-slate-400" />
              Notes / Referral Info (Optional)
            </label>
            <textarea
              name="notes"
              rows={2}
              placeholder="e.g. Referred by Jane on LinkedIn; recruiter screen tentatively scheduled."
              value={formData.notes}
              onChange={handleChange}
              className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
            />
          </div>

          {/* Modal Footer Actions */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !formData.job_title.trim() || !formData.company_name.trim() || formData.description.trim().length < 10}
              className="px-5 py-2 text-xs font-semibold bg-[#1B365D] hover:bg-[#2F5496] text-white rounded-lg transition disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Add Application'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};