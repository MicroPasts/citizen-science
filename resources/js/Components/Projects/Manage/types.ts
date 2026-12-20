import type { ProjectTranslationsMap } from '../../../Components/ProjectTranslationsEditor';
import type { PresenterConfig } from '../../../Presenters/PresenterRenderer';
import type { CustomHelpStep } from '../../../Presenters/ProjectHelpTour';
import type { PresenterField } from '../../../Presenters/templatePresets';

export interface ProjectCollaborator {
    id: number;
    name: string;
    email: string;
    avatar_url?: string | null;
}

export interface ProjectInvitation {
    id: number;
    email: string;
    created_at: string;
}

export interface SurveyQuestionConfig {
    key: string;
    label: string;
    type: 'text' | 'textarea' | 'select' | 'radio' | 'scale';
    options?: string[];
    required?: boolean;
}

export interface ProjectSurveyConfig {
    enabled: boolean;
    title: string;
    intro_text?: string | null;
    milestones: number[];
    questions: SurveyQuestionConfig[];
}

export interface ManagedProject {
    id: number;
    name: string;
    short_name: string;
    description: string | null;
    logo_url?: string | null;
    website_url?: string | null;
    intro_media_url?: string | null;
    attribution?: string | null;
    goal_description?: string | null;
    help_steps?: CustomHelpStep[] | null;
    theme: string;
    default_locale?: string | null;
    translations?: ProjectTranslationsMap | null;
    visibility?: 'public' | 'unlisted' | 'invite_only' | 'draft';
    presenter_type: 'react' | 'custom_html';
    presenter_config?: PresenterConfig | null;
    published: boolean;
    allow_anonymous_contributors: boolean;
    n_answers_default: number;
    tasks_count: number;
    completed_tasks_count: number;
    task_runs_count: number;
    results_count: number;
    invitations?: ProjectInvitation[];
    collaborators?: ProjectCollaborator[];
    survey?: ProjectSurveyConfig | null;
    survey_responses_count?: number;
    badges?: ProjectBadge[];
    info?: {
        task_search_enabled?: boolean;
        honeypots?: {
            enabled?: boolean;
            initial_window?: number;
            ongoing_rate?: number;
            max_per_user?: number;
        } | null;
        pre_enrichment?: {
            gemini_htr?: boolean;
            gemini_vision_tags?: boolean;
            htr_prompt?: string;
            webhook_url?: string;
        } | null;
    } | null;
}

export interface ProjectBadge {
    id: number;
    slug: string;
    name: string;
    description: string;
    criteria: string;
    icon: string | null;
    threshold_runs: number;
    assertions_count: number;
    translations: Record<string, ProjectBadgeTranslationFields> | null;
}

export type ProjectBadgeTranslationFields = {
    name?: string | null;
    description?: string | null;
    criteria?: string | null;
};

export interface ProjectTaskPreview {
    id: number;
    state: string;
    n_answers: number;
    task_runs_count: number;
    source_uri: string | null;
    license: string | null;
    info: Record<string, unknown> | null;
    created_at: string;
}

export interface PaginatedProjectTasks {
    data: ProjectTaskPreview[];
    current_page: number;
    last_page: number;
    total: number;
    from: number | null;
    to: number | null;
    links: { url: string | null; label: string; active: boolean }[];
}

export interface AvailableTemplateOption {
    slug: string;
    name: string;
    category?: string;
    is_custom?: boolean;
    schema?: PresenterField[] | null;
    question?: string | null;
}

export const STARTER_HTML = `<div style="max-width:600px;margin:0 auto;">
  <h2 id="question">Loading…</h2>
  <img id="photo" style="max-width:100%;border-radius:8px;margin:12px 0;display:none;" />
  <div style="display:flex;gap:8px;margin-top:16px;">
    <button onclick="window.citsciSave({ choice: 'Yes' })" style="padding:8px 16px;background:#2c1f6d;color:#fff;border:none;border-radius:8px;">Yes</button>
    <button onclick="window.citsciSave({ choice: 'No' })" style="padding:8px 16px;background:#475569;color:#fff;border:none;border-radius:8px;">No</button>
    <button onclick="window.citsciSkip()" style="padding:8px 16px;margin-left:auto;">Skip</button>
  </div>
</div>
<script>
  const info = (window.CITSCI_TASK && window.CITSCI_TASK.info) || {};
  document.getElementById('question').textContent = info.question || 'Classify this task';
  if (info.image_url) {
    const img = document.getElementById('photo');
    img.src = info.image_url;
    img.style.display = 'block';
  }
</script>`;

export const inputClass =
    'w-full px-3.5 py-2.5 border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2c1f6d]/20 focus:border-[#2c1f6d] transition';

export const primaryBtnClass =
    'inline-flex items-center justify-center px-5 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] hover:border-[#192036] disabled:opacity-50 cursor-pointer transition';

export const secondaryBtnClass =
    'inline-flex items-center justify-center px-4 py-2.5 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] hover:bg-[#fafbf9] cursor-pointer transition';
