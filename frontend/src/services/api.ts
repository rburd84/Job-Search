import type {
    ApplicationListResponse,
    ApplicationStage,
    CreateApplicationPayload,
    JobApplication,
    KeywordAuditResult,
    OptimizationArtifact,
    Resume,
    TailorResult,
    CompanyResearchResult
} from "../types/crm";

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

function getAuthHeaders(): HeadersInit {
    const token = localStorage.getItem('token');
    return {
        'Content-Type': 'application/json',
        ...(token ? {Authorization: `Bearer ${token}`} : {}),
    };
}

export const crmApi = {
    async getApplications(q = '', stage?: ApplicationStage | 'All'): Promise<ApplicationListResponse> {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (stage && stage !== 'All') params.set('stage', stage);

        const response = await fetch(`${API_BASE}/applications/?${params.toString()}`, {
            headers: getAuthHeaders(),
        });
        if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            throw new Error(err.detail || 'Failed to load applications');
        }
        return response.json();
    },

    async updateStage(
        applicationId: string,
        nextStage?: ApplicationStage,
        notes?: string
    ): Promise<JobApplication> {
        const body: Record<string, any> = {};
        if (nextStage !== undefined) body.stage = nextStage;
        if (notes !== undefined) body.notes = notes;

        const res = await fetch(`${API_BASE}/applications/${applicationId}`, {
            method: 'PATCH',
            headers: {
                ...getAuthHeaders(),
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
        });
        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || 'Invalid stage transition or update error');
        }
        return res.json();
    },

    async optimizeApplication(applicationId: string): Promise<OptimizationArtifact> {
        const res = await fetch(`${API_BASE}/applications/${applicationId}/optimize`, {
            method: 'POST',
            headers: getAuthHeaders(),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.detail || `Optimization failed: HTTP ${res.status}`);
        }
        return res.json();
    },

    async downloadCsvReport(q = '', stage?: string): Promise<void> {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (stage && stage !== 'All') params.set('stage', stage);

        const token = localStorage.getItem('token');
        const res = await fetch(`${API_BASE}/applications/export/csv?${params.toString()}`, {
            headers: {...(token ? {Authorization: `Bearer ${token}`} : {})},
        });
        if (!res.ok) throw new Error('CSV export failed');

        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `job_applications_report_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
    },

    async createApplication(payload: CreateApplicationPayload): Promise<JobApplication> {
        const res = await fetch(`${API_BASE}/applications`, {
            method: 'POST',
            headers: {
                ...getAuthHeaders(),
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            // Capture FastAPI 422 validation details or custom detail message
            const message =
                err.detail && Array.isArray(err.detail)
                    ? err.detail.map((d: any) => `${d.loc?.[1] || 'Field'}: ${d.msg}`).join(', ')
                    : err.detail || 'Failed to create application';
            throw new Error(message);
        }

        return res.json();
    },

    async updateApplication(
        id: string,
        payload: {
            job_title?: string;
            location?: string;
            source_url?: string;
            description?: string;
            stage?: ApplicationStage;
            notes?: string;
        }
    ): Promise<JobApplication> {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_BASE}/applications/${id}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? {Authorization: `Bearer ${token}`} : {}),
            },
            body: JSON.stringify(payload),
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.detail || 'Failed to update job application');
        }

        return res.json();
    },

    async deleteApplication(applicationId: string): Promise<void> {
        const res = await fetch(`${API_BASE}/applications/${applicationId}`, {
            method: 'DELETE',
            headers: getAuthHeaders(),
        });
        if (!res.ok) throw new Error('Failed to delete application');
    },

    async auditApplication(applicationId: string): Promise<KeywordAuditResult> {
        const res = await fetch(`${API_BASE}/applications/${applicationId}/audit`, {
            method: 'POST',
            headers: getAuthHeaders(),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.detail || 'Failed to audit application');
        }
        return res.json();
    },

    async getResumes(): Promise<Resume[]> {
        const res = await fetch(`${API_BASE}/resumes/`, {
            headers: getAuthHeaders(),
        });
        if (!res.ok) throw new Error('Failed to get resumes');
        return res.json();
    },

    async createResume(payload: { title: string; raw_text: string; is_primary?: boolean }): Promise<Resume> {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_BASE}/resumes/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? {Authorization: `Bearer ${token}`} : {}),
            },
            body: JSON.stringify({
                title: payload.title.trim(),
                raw_text: payload.raw_text.trim(),
                is_primary: payload.is_primary ?? true,
            }),
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.detail || 'Failed to create resume');
        }

        return res.json();
    },

    async updateResume(
        id: string,
        payload: { title?: string; raw_text?: string; is_primary?: boolean }
    ): Promise<Resume> {
        const res = await fetch(`${API_BASE}/resumes/${id}`, {
            method: 'PATCH',
            headers: {
                ...getAuthHeaders(),
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.detail || `Failed to update resume`);
        }
        return res.json();
    },

    async setPrimaryResume(resumeId: string): Promise<Resume> {
        const res = await fetch(`${API_BASE}/resumes/${resumeId}/primary`, {
            method: 'PATCH',
            headers: getAuthHeaders(),
        });
        if (!res.ok) throw new Error('Failed to set primary resume');
        return res.json();
    },

    async deleteResume(resumeId: string): Promise<void> {
        const res = await fetch(`${API_BASE}/resumes/${resumeId}`, {
            method: 'DELETE',
            headers: getAuthHeaders(),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.detail || 'Failed to delete resume');
        }
    },

    async login(payload: { email: string; password: string }): Promise<{ access_token: string; user: any }> {
        const res = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                email: payload.email.trim().toLowerCase(),
                password: payload.password,
            }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.detail || 'Invalid email or password.');
        }
        const data = await res.json();
        localStorage.setItem('token', data.access_token);
        return data;
    },

    async register(payload: { email: string; full_name: string; password: string }): Promise<{
        access_token: string;
        user: any
    }> {
        const res = await fetch(`${API_BASE}/auth/register`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                email: payload.email.trim().toLowerCase(),
                full_name: payload.full_name.trim(),
                password: payload.password,
                role: 'seeker',
            }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.detail || 'Failed to create account.');
        }
        const data = await res.json();
        localStorage.setItem('token', data.access_token);
        return data;
    },

    async getCurrentUser(): Promise<any> {
        const res = await fetch(`${API_BASE}/auth/me`, {
            headers: getAuthHeaders(),
        });
        if (!res.ok) throw new Error('Session expired');
        return res.json();
    },

    logout(): void {
        localStorage.removeItem('token');
    },

    async tailorApplication(applicationId: string): Promise<TailorResult> {
        const res = await fetch(`${API_BASE}/applications/${applicationId}/tailor`, {
            method: 'POST',
            headers: getAuthHeaders(),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.detail || 'Failed to generate tailored content.');
        }
        return res.json();
    },

    async getCompanyResearch(applicationId: string): Promise<CompanyResearchResult> {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_BASE}/applications/${applicationId}/research`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? {Authorization: `Bearer ${token}`} : {}),
            },
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.detail || 'Failed to generate interview dossier');
        }

        return res.json();
    },

    async parseResumeDocument(file: File): Promise<{
        filename: string;
        suggested_title: string;
        extracted_text: string;
        character_count: number;
    }> {
        const formData = new FormData();
        formData.append('file', file);

        const token = localStorage.getItem('token') || '';
        const res = await fetch(`${API_BASE}/resumes/parse-document`, {
            method: 'POST',
            headers: {
                ...(token ? {Authorization: `Bearer ${token}`} : {}),
            },
            body: formData,
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.detail || 'Failed to parse resume document');
        }
        return res.json();
    }
};