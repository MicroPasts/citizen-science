import React from 'react';
import { Head, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import AdminSubNav from '../../Components/Admin/AdminSubNav';

interface ImportFileItem {
    name: string;
    size: number;
    modified_at: string;
}

interface ProjectOption {
    id: number;
    name: string;
    short_name: string;
}

export default function Imports({
    files,
    projects,
}: {
    files: ImportFileItem[];
    projects: ProjectOption[];
}) {
    const uploadForm = useForm<{ file: File | null }>({
        file: null,
    });

    const runForm = useForm({
        project_id: projects[0]?.id ? String(projects[0].id) : '',
        file: files[0]?.name ?? '',
        state: 'ongoing',
        limit: '0',
        truncate: false,
    });

    const submitUpload = (e: React.FormEvent) => {
        e.preventDefault();
        if (!uploadForm.data.file) return;
        uploadForm.post('/admin/imports/upload', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => uploadForm.reset(),
        });
    };

    const submitRun = (e: React.FormEvent) => {
        e.preventDefault();
        runForm.post('/admin/imports/run', { preserveScroll: true });
    };

    return (
        <AppLayout>
            <Head title="Task Imports" />
            <AdminSubNav />
            <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
                <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-[#2c1f6d]">
                        Admin Console
                    </p>
                    <h1 className="text-2xl font-bold text-[#192036]">Legacy Task Imports</h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Upload PyBossa JSON task exports to <code>storage/app/imports/</code> and import them into a project.
                    </p>
                </div>

                {/* Upload JSON File */}
                <form
                    onSubmit={submitUpload}
                    className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4"
                >
                    <h2 className="text-base font-bold text-[#192036]">1. Upload JSON File</h2>
                    <div className="flex flex-wrap items-center gap-4">
                        <input
                            type="file"
                            accept=".json,application/json"
                            onChange={(e) => uploadForm.setData('file', e.target.files?.[0] ?? null)}
                            className="text-sm text-slate-700 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-700 file:font-semibold hover:file:bg-slate-200"
                        />
                        <button
                            type="submit"
                            disabled={uploadForm.processing || !uploadForm.data.file}
                            className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2c1f6d] text-white hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                        >
                            {uploadForm.processing ? 'Uploading…' : 'Upload File'}
                        </button>
                    </div>
                    {uploadForm.errors.file && (
                        <p className="text-xs text-red-600">{uploadForm.errors.file}</p>
                    )}
                </form>

                {/* Run Import */}
                <form
                    onSubmit={submitRun}
                    className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4"
                >
                    <h2 className="text-base font-bold text-[#192036]">2. Run Import</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Target Project
                            </label>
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
                                JSON File (in storage/app/imports/)
                            </label>
                            <select
                                value={runForm.data.file}
                                onChange={(e) => runForm.setData('file', e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                                required
                            >
                                <option value="">Select a file…</option>
                                {files.map((f) => (
                                    <option key={f.name} value={f.name}>
                                        {f.name} ({Math.round(f.size / 1024)} KB)
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Imported Task State
                            </label>
                            <select
                                value={runForm.data.state}
                                onChange={(e) => runForm.setData('state', e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                            >
                                <option value="ongoing">ongoing (available for contributions)</option>
                                <option value="completed">completed</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Limit (0 = import all)
                            </label>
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
                        Delete existing tasks on the target project before importing
                    </label>

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={runForm.processing || !runForm.data.file || !runForm.data.project_id}
                            className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2c1f6d] text-white hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                        >
                            {runForm.processing ? 'Importing…' : 'Run Import'}
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
