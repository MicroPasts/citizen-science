import React, { useRef } from 'react';
import { useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import AdminSubNav from '../../Components/Admin/AdminSubNav';
import { useTranslation } from '../../hooks/useTranslation';

interface ImportFileItem {
    name: string;
    path: string;
    size: number;
    modified_at: string;
}

interface ProjectOption {
    id: number;
    name: string;
    short_name: string;
}

function UploadForm({ type, label }: { type: 'tasks' | 'task-runs' | 'mappings'; label: string }) {
    const { t } = useTranslation();
    const form = useForm<{ file: File | null; type: string }>({ file: null, type });
    const input = useRef<HTMLInputElement>(null);

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                if (!form.data.file) return;
                form.post('/admin/imports/upload', {
                    forceFormData: true,
                    preserveScroll: true,
                    onSuccess: () => {
                        form.reset('file');
                        if (input.current) input.current.value = '';
                    },
                });
            }}
            className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4"
        >
            <label className="block text-base font-bold text-[#192036]">
                {label}
                <input
                    ref={input}
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => form.setData('file', e.target.files?.[0] ?? null)}
                    className="block mt-2 text-sm text-slate-700 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-700 file:font-semibold hover:file:bg-slate-200"
                />
            </label>
            {form.errors.file && <p className="text-xs text-red-600">{form.errors.file}</p>}
            {form.errors.type && <p className="text-xs text-red-600">{form.errors.type}</p>}
            <button
                type="submit"
                disabled={form.processing || !form.data.file}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2c1f6d] text-white hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
            >
                {form.processing ? t("ui.pages.admin.imports.uploading", "Uploading…") : label}
            </button>
        </form>
    );
}

function FileOptions({ files, legacyFiles }: { files: ImportFileItem[]; legacyFiles: ImportFileItem[] }) {
    const { t } = useTranslation();
    return (
        <>
            {files.map((f) => <option key={f.path} value={f.path}>{f.name} ({Math.round(f.size / 1024)} {t("ui.pages.admin.imports.kb", "KB)")}</option>)}
            {legacyFiles.length > 0 && (
                <optgroup label={t("ui.pages.admin.imports.previously_uploaded_unclassified", "Previously uploaded (unclassified)")}>
                    {legacyFiles.map((f) => <option key={f.path} value={f.path}>{f.name}</option>)}
                </optgroup>
            )}
        </>
    );
}

export default function Imports({
    files,
    taskFiles,
    taskRunFiles,
    mappingFiles,
    projects,
}: {
    files: ImportFileItem[];
    taskFiles: ImportFileItem[];
    taskRunFiles: ImportFileItem[];
    mappingFiles: ImportFileItem[];
    projects: ProjectOption[];
}) {
    const { t } = useTranslation();
    const runForm = useForm({
        project_id: projects[0]?.id ? String(projects[0].id) : '',
        file: '',
        state: 'ongoing',
        limit: '0',
        truncate: false,
    });

    const taskRunsForm = useForm({
        project_id: projects[0]?.id ? String(projects[0].id) : '',
        file: '',
        task_map: '',
        user_map: '',
    });

    const submitRun = (e: React.FormEvent) => {
        e.preventDefault();
        runForm.post('/admin/imports/run', { preserveScroll: true });
    };

    return (
        <AppLayout>
            <AdminSubNav />
            <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
                <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-[#2c1f6d]">
                        {t("ui.pages.admin.imports.admin_console", "Admin Console")}</p>
                    <h1 className="text-2xl font-bold text-[#192036]">{t("ui.pages.admin.imports.legacy_imports", "Legacy Imports")}</h1>
                    <p className="text-sm text-slate-500 mt-1">
                        {t("ui.pages.admin.imports.upload_task_task_run_and_mapping_json_file", "Upload task, task run, and mapping JSON files to import them into a project.")}</p>
                </div>

                <UploadForm type="tasks" label={t("ui.pages.admin.imports.upload_task_json", "Upload Task JSON")} />

                {/* Run Import */}
                <form
                    onSubmit={submitRun}
                    className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4"
                >
                    <h2 className="text-base font-bold text-[#192036]">{t("ui.pages.admin.imports.import_tasks", "Import Tasks")}</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                {t("ui.pages.admin.imports.target_project", "Target Project")}</label>
                            <select
                                value={runForm.data.project_id}
                                onChange={(e) => runForm.setData('project_id', e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                                required
                            >
                                {projects.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name} ({p.short_name})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                {t("ui.pages.admin.imports.task_json_file", "Task JSON File")}</label>
                            <select
                                value={runForm.data.file}
                                onChange={(e) => runForm.setData('file', e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                                required
                            >
                                <option value="">{t("ui.pages.admin.imports.select_a_file", "Select a file…")}</option>
                                <FileOptions files={taskFiles} legacyFiles={files} />
                            </select>
                            {runForm.errors.file && <p className="text-xs text-red-600">{runForm.errors.file}</p>}
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                {t("ui.pages.admin.imports.imported_task_state", "Imported Task State")}</label>
                            <select
                                value={runForm.data.state}
                                onChange={(e) => runForm.setData('state', e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                            >
                                <option value="ongoing">{t("ui.pages.admin.imports.ongoing_available_for_contributions", "ongoing (available for contributions)")}</option>
                                <option value="completed">{t("ui.pages.admin.imports.completed", "completed")}</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                {t("ui.pages.admin.imports.limit_0_import_all", "Limit (0 = import all)")}</label>
                            <input
                                type="number"
                                min={0}
                                value={runForm.data.limit}
                                onChange={(e) => runForm.setData('limit', e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                            />
                        </div>
                    </div>

                    <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={runForm.data.truncate}
                            onChange={(e) => runForm.setData('truncate', e.target.checked)}
                        />
                        {t("ui.pages.admin.imports.delete_existing_tasks_on_the_target_projec", "Delete existing tasks on the target project before importing")}</label>

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={runForm.processing || !runForm.data.file || !runForm.data.project_id}
                            className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2c1f6d] text-white hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                        >
                            {runForm.processing ? t("ui.pages.admin.imports.importing", "Importing…") : t("ui.pages.admin.imports.run_import", "Run Import")}
                        </button>
                    </div>
                </form>

                <UploadForm type="task-runs" label={t("ui.pages.admin.imports.upload_task_run_json", "Upload Task Run JSON")} />
                <UploadForm type="mappings" label={t("ui.pages.admin.imports.upload_mapping_json", "Upload Mapping JSON")} />

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        taskRunsForm.post('/admin/imports/task-runs', { preserveScroll: true });
                    }}
                    className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4"
                >
                    <h2 className="text-base font-bold text-[#192036]">{t("ui.pages.admin.imports.import_task_runs", "Import Task Runs")}</h2>
                    <p className="text-sm text-slate-500">
                        {t("ui.pages.admin.imports.tasks_must_already_exist_contributors_with", "Tasks must already exist. Contributors without an existing mapped user are imported anonymously. Tasks reaching their redundancy target are closed; consensus and QA are not changed.")}</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <label className="block text-xs font-semibold text-slate-700">
                            {t("ui.pages.admin.imports.target_project", "Target Project")}<select
                                value={taskRunsForm.data.project_id}
                                onChange={(e) => taskRunsForm.setData('project_id', e.target.value)}
                                className="w-full mt-1 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                                required
                            >
                                {projects.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.short_name})</option>)}
                            </select>
                        </label>
                        {([
                            ['file', 'Task Run JSON File'],
                            ['task_map', 'Task Mapping JSON (optional)'],
                            ['user_map', 'User Mapping JSON (optional)'],
                        ] as const).map(([field, label]) => (
                            <label key={field} className="block text-xs font-semibold text-slate-700">
                                {label}
                                <select
                                    value={taskRunsForm.data[field]}
                                    onChange={(e) => taskRunsForm.setData(field, e.target.value)}
                                    className="w-full mt-1 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                                    required={field === 'file'}
                                >
                                    <option value="">{field === 'file' ? t("ui.pages.admin.imports.select_a_file", "Select a file…") : t("presenter.historic_photo_cataloguing.field.peopleVisible.option.None", "None")}</option>
                                    <FileOptions files={field === 'file' ? taskRunFiles : mappingFiles} legacyFiles={files} />
                                </select>
                                {taskRunsForm.errors[field] && <span className="text-red-600">{taskRunsForm.errors[field]}</span>}
                            </label>
                        ))}
                    </div>
                    {taskRunsForm.errors.project_id && <p className="text-xs text-red-600">{taskRunsForm.errors.project_id}</p>}
                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={taskRunsForm.processing || !taskRunsForm.data.file || !taskRunsForm.data.project_id}
                            className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2c1f6d] text-white hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                        >
                            {taskRunsForm.processing ? t("ui.pages.admin.imports.importing", "Importing…") : t("ui.pages.admin.imports.import_task_runs", "Import Task Runs")}
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
