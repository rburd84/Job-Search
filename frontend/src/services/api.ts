import type {
    ApplicationListResponse,
    ApplicationStage,
    JobApplication,
    OptimizationArtifact,
    Resume,
    ResumeCreatePayload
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
    async getApplications(q?: string, stage?: ApplicationStage): Promise<ApplicationListResponse> {
        const params = new URLSearchParams();
        if (q && q.trim()) params.set('q', q.trim());
        if (stage && stage !== 'All') params.set('stage', stage);

        const response = await fetch(`${API_BASE}/applications/?${params.toString()}`, {
            headers: getAuthHeaders(),
        });
        if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            throw new Error('Failed to load applications');
        }
        return response.json();
    },

    async updateStage(applicationId: string, nextStage: ApplicationStage): Promise<JobApplication> {
        const res = await fetch(`${API_BASE}/applications/${applicationId}`, {
            method: 'PATCH',
            headers: getAuthHeaders(),
            body: JSON.stringify({stage: nextStage}),
        });
        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || 'Invalid stage transition');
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

    async downloadCsvReport(): Promise<void> {
        const token = localStorage.getItem('token');
        const res = await fetch('${API_BASE}/applications/export/csv', {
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

    async deleteApplication(applicationId: string): Promise<void> {
        const res = await fetch(`${API_BASE}/applications/${applicationId}`, {
            method: 'DELETE',
            headers: getAuthHeaders(),
        });
        if (!res.ok) throw new Error('Failed to delete application');
    },

    async getResumes(): Promise<Resume[]> {
        const res = await fetch(`${API_BASE}/resumes`, {
            headers: getAuthHeaders(),
        });
        if (!res.ok) throw new Error('Failed to get resumes');
        return res.json();
    },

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
            throw new Error(err.detail || `Failed to save resume`);
        }
        return res.json();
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
};


















