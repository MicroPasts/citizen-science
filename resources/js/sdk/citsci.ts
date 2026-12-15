export interface CitSciProject {
    id: number;
    name: string;
    short_name: string;
    description: string | null;
    theme: string;
    presenter_type: 'react' | 'custom_html';
    presenter_config: Record<string, unknown> | null;
}

export interface CitSciTask<TInfo = Record<string, unknown>> {
    id: number;
    project_id: number;
    state: 'ongoing' | 'completed';
    n_answers: number;
    priority_0: number;
    info: TInfo;
}

export interface CitSciProgress {
    done: number;
    total: number;
}

export class CitSciClient {
    private baseUrl: string;

    constructor(baseUrl = '/api/v1') {
        this.baseUrl = baseUrl.replace(/\/+$/, '');
    }

    private getXsrfToken(): string | null {
        const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
        return match ? decodeURIComponent(match[1]) : null;
    }

    private async request<T>(path: string, init?: RequestInit): Promise<T> {
        const xsrf = this.getXsrfToken();
        const res = await fetch(`${this.baseUrl}${path}`, {
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                ...(xsrf ? { 'X-XSRF-TOKEN': xsrf } : {}),
                ...(init?.headers ?? {}),
            },
            ...init,
        });

        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            throw new Error(body.message || `MicroPasts CitSci API error (${res.status})`);
        }

        return res.json() as Promise<T>;
    }

    getProject(shortName: string): Promise<CitSciProject> {
        return this.request<CitSciProject>(`/projects/${encodeURIComponent(shortName)}`);
    }

    newTask<TInfo = Record<string, unknown>>(
        shortName: string,
        offset = 0
    ): Promise<CitSciTask<TInfo> | null> {
        return this.request<CitSciTask<TInfo> | null>(
            `/projects/${encodeURIComponent(shortName)}/newtask?offset=${offset}`
        );
    }

    userProgress(shortName: string): Promise<CitSciProgress> {
        return this.request<CitSciProgress>(
            `/projects/${encodeURIComponent(shortName)}/userprogress`
        );
    }

    saveTask<TAnswer = Record<string, unknown>>(
        projectId: number,
        taskId: number,
        answer: TAnswer
    ): Promise<unknown> {
        return this.request('/taskruns', {
            method: 'POST',
            body: JSON.stringify({
                project_id: projectId,
                task_id: taskId,
                info: answer,
            }),
        });
    }
}

export const citsci = new CitSciClient();
