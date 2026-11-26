// createApplication to src/services/api.ts

  // 6. Create a new job application (POST /api/v1/applications/)
  async createApplication(payload: {
    job_title: string;
    company_name: string;
    location?: string;
    source_url?: string;
    description: string;
    stage?: ApplicationStage;
  }): Promise<JobApplication> {
    const res = await fetch(`${API_BASE}/applications/`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        ...payload,
        stage: payload.stage || 'Wishlist',
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `Failed to create application: HTTP ${res.status}`);
    }
    return res.json();
  },

// src/components/AddJobModal.tsx



import React, { useState } from 'react';
import type { ApplicationStage } from '../types/crm';
import { X, Plus, Building2, MapPin, Link2, FileText, Briefcase } from 'lucide-react';

interface AddJobModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (jobData: {
    job_title: string;
    company_name: string;
    location?: string;
    source_url?: string;
    description: string;
    stage: ApplicationStage;
  }) => Promise<void>;
}

export const AddJobModal: React.FC<AddJobModalProps> = ({ isOpen, onClose, onSubmit }) => {
  const [jobTitle, setJobTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [location, setLocation] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [description, setDescription] = useState('');
  const [stage, setStage] = useState<ApplicationStage>('Wishlist');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobTitle.trim() || !companyName.trim() || !description.trim()) {
      setError('Please fill in Job Title, Company Name, and Job Description.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await onSubmit({
        job_title: jobTitle.trim(),
        company_name: companyName.trim(),
        location: location.trim() || undefined,
        source_url: sourceUrl.trim() || undefined,
        description: description.trim(),
        stage,
      });

      // Reset form and close
      setJobTitle('');
      setCompanyName('');
      setLocation('');
      setSourceUrl('');
      setDescription('');
      setStage('Wishlist');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save application');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-lg rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-blue-100 text-blue-700">
                <Briefcase className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Add New Job Application</h3>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                ⚠️ {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Job Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Senior Backend Engineer"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>Company <span className="text-rose-500">*</span></span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Stripe"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>Location</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Remote / Seattle, WA"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <Link2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>Job Posting URL</span>
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Initial Stage
                </label>
                <select
                  value={stage}
                  onChange={(e) => setStage(e.target.value as ApplicationStage)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-medium text-slate-700"
                >
                  <option value="Wishlist">Wishlist (Default)</option>
                  <option value="Applied">Applied</option>
                  <option value="Interviewing">Interviewing</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                <span>Job Description & Requirements <span className="text-rose-500">*</span></span>
              </label>
              <textarea
                required
                rows={4}
                placeholder="Paste the key responsibilities, requirements, and tech stack here for ATS keyword auditing..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition flex items-center gap-1.5 disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Saving...' : 'Add Application'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};






   import { AddJobModal } from '../components/AddJobModal';
   import { Plus } from 'lucide-react'; // ensure Plus is imported


   const [isAddModalOpen, setIsAddModalOpen] = useState(false);


   const handleCreateApplication = async (newJob: any) => {
     await crmApi.createApplication(newJob);
     await loadDashboardData(); // Refreshes Table/Kanban and updates top KPI numbers
   };




   {/* + Add Job Button */}
   <button
     onClick={() => setIsAddModalOpen(true)}
     className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-xs transition"
   >
     <Plus className="w-3.5 h-3.5" />
     <span>Add Job</span>
   </button>


   <AddJobModal
     isOpen={isAddModalOpen}
     onClose={() => setIsAddModalOpen(false)}
     onSubmit={handleCreateApplication}
   />




### Where to Place the File

Place the **`.gitignore`** file in the **root directory** of your repository (the top-level project folder that contains your `.git` folder, alongside `docker-compose.yml`, `backend/`, and `frontend/`).

```text
Job Search/                 <-- Put .gitignore here!
├── .git/
├── .gitignore              <-- Root level
├── docker-compose.yml
├── backend/
├── frontend/
└── browser-extension/
```

---

### Recommended `.gitignore` File Content

Create or update `.gitignore` in that root directory with the following configuration tailored to your full-stack FastAPI, React, and browser extension stack:

```gitignore
# ==========================================
# 1. Environment Variables & Secrets (CRITICAL)
# ==========================================
# Never commit real passwords, DB credentials, or JWT secrets
.env
.env.*
!.env.example
*.pem
*.key
*.cert
secrets.json

# ==========================================
# 2. Python Backend & Virtual Environments
# ==========================================
__pycache__/
*.py[cod]
*$py.class
*.so

# Virtual Environments
.venv/
venv/
ENV/
env/
env.bak/
venv.bak/

# Pytest, Coverage & QA artifacts
.pytest_cache/
.coverage
.coverage.*
htmlcov/
.mypy_cache/
.ruff_cache/

# ==========================================
# 3. Node, Vite & Frontend Dashboard
# ==========================================
node_modules/
npm-debug.log*
yarn-debug.log*
yarn-error.log*
pnpm-debug.log*
lerna-debug.log*

# Production build outputs
dist/
dist-ssr/
build/
*.tsbuildinfo

# Local Vite/Next cache
.vite/

# ==========================================
# 4. Browser Extension Artifacts
# ==========================================
browser-extension/dist/
browser-extension/node_modules/
*.crx
*.xpi
*.zip

# ==========================================
# 5. Databases, Dumps & Persistent Volumes
# ==========================================
*.sqlite3
*.sqlite
*.db
*.sql
*.dump
# Docker persistent mount volumes
postgres_data/
db_data/

# Generated local CSV exports containing applicant details
/exports/
*.csv

# ==========================================
# 6. Operating System & System Junk
# ==========================================
.DS_Store
.DS_Store?
._*
.Spotlight-V100
.Trashes
ehthumbs.db
Thumbs.db
desktop.ini

# ==========================================
# 7. IDE & Editor Metadata
# ==========================================
.idea/
.vscode/*
!.vscode/settings.json
!.vscode/extensions.json
*.sublime-workspace
*.sublime-project
*.swp
*.swo
*~
```

---

### Quick Verification & Cleanup Tip

If any sensitive files (like a `.env` file or `node_modules`) were **already tracked or committed** before adding this `.gitignore`, git will continue tracking them until you remove them from git's cache.

You can ensure git honors the new rules with:

```bash
# 1. Remove cached files that match the new .gitignore (without deleting local files)
git rm -r --cached .

# 2. Re-stage everything respecting .gitignore
git add .

# 3. Commit the .gitignore
git commit -m "chore: add comprehensive root .gitignore for secrets and build artifacts"
```