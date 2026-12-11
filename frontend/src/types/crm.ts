export type ApplicationStage = 'Wishlist' | 'Applied' | 'Interviewing' | 'Offer' | 'Rejected';

export const APPLICATION_STAGES: readonly ApplicationStage[] = [
    'Wishlist',
    'Applied',
    'Interviewing',
    'Offer',
    'Rejected',
] as const;

export interface Resume {
    id: string;
    user_id: string;
    title: string;
    raw_text: string;
    is_primary: boolean;
    token_count?: number;
    created_at: string;
    updated_at: string;
}

export interface ResumeCreatePayload {
    title: string;
    raw_text: string;
    is_primary?: boolean;
}

export interface CreateApplicationPayload {
  job_title: string;
  company_name: string;
  location?: string;
  source_url?: string;
  description: string;
  stage: 'Wishlist' | 'Applied' | 'Interviewing' | 'Offer' | 'Rejected';
  notes?: string;
}

export interface JobApplication {
    id: string;
    user_id: string;
    company_id: string;
    company_name: string;
    job_title: string;
    location?: string;
    source_url?: string;
    description: string;
    stage: ApplicationStage;
    match_score?: number | null;
    notes?: string;
    applied_at?: string | null;
    created_at: string;
    updated_at: string;
}

export interface PipelineMetrics {
    total_applications: number;
    wishlist_count: number;
    applied_count: number;
    interviewing_count: number;
    offer_count: number;
    rejected_count: number;
    interview_conversion_rate: number;
    avg_match_score: number;
}

export interface ApplicationListResponse {
    total: number;
    items: JobApplication[];
    metrics: PipelineMetrics;
}

export interface OptimizationArtifact {
    match_score: number;
    missing_keywords: string[];
    buzzword_flags: string[];
    tailored_bullets: string[];
    company_news?: string[];
}

export interface KeywordAuditResult {
  application_id: string;
  resume_title: string;
  match_score: number;
  matched_keywords: string[];
  missing_keywords: string[];
  buzzword_flags: string[];
}

export interface TailorResult {
    application_id: string;
    resume_title: string;
    tailored_bullets: string[];
    cover_letter_draft: string;
}

export interface CompanyResearchResult {
  application_id: string;
  company_name: string;
  job_title: string;
  news_summary: string;
  prep_questions: string[];
  talking_points: string[];
  fetched_at: string;
}