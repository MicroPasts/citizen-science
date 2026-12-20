import { useTranslation } from '../hooks/useTranslation';
import React, { useState } from 'react';
import { useTaskPresenter } from '../sdk/useTaskPresenter';
import TaskAttribution from './TaskAttribution';

interface TranscriptionTaskInfo {
    question?: string;
    image_url?: string;
    text?: string;
}

interface Props {
    projectShortName: string;
    defaultPrompt?: string;
    fields?: string[];
}

export default function TextTranscriptionPresenter({
    projectShortName,
    defaultPrompt = 'Transcribe or annotate the item below',
    fields = ['transcription'],
}: Props) {
    const { t } = useTranslation();
    const {
        task,
        progress,
        loading,
        submitting,
        completedAll,
        error,
        submitAnswer,
        skipTask,
    } = useTaskPresenter<TranscriptionTaskInfo, Record<string, string>>(projectShortName);

    const [values, setValues] = useState<Record<string, string>>({});

    if (loading) {
        return <div className="p-8 text-center opacity-70">Loading next task…</div>;
    }

    if (error) {
        return <div className="p-6 rounded-lg bg-red-500/10 text-red-600">{error}</div>;
    }

    if (completedAll || !task) {
        return (
            <div className="p-8 text-center space-y-2 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)]">
                <h2 className="text-2xl font-semibold">All done!</h2>
                <p className="opacity-75">
                    {progress.total === 0
                        ? 'This project has no tasks yet. Import tasks from the Manage page to get started.'
                        : `You have completed ${progress.done} of ${progress.total} tasks.`}
                </p>
            </div>
        );
    }

    const info = task.info ?? {};
    const activeFields = fields.length > 0 ? fields : ['transcription'];

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        await submitAnswer(values);
        setValues({});
    };

    return (
        <form
            onSubmit={handleSubmit}
            className="max-w-2xl mx-auto p-6 space-y-6 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm"
        >
            <div className="flex items-center justify-between text-sm opacity-75">
                <span>Task #{task.id}</span>
                <span>
                    Progress: {progress.done} / {progress.total}
                </span>
            </div>

            <h2 className="text-xl font-semibold">{info.question ?? defaultPrompt}</h2>
            <TaskAttribution info={task.info} />

            {info.image_url && (
                <img
                    src={info.image_url}
                    alt={`Task ${task.id}`}
                    className="w-full max-h-96 object-contain rounded-lg bg-black/5"
                />
            )}

            {info.text && (
                <blockquote className="p-4 rounded-lg bg-black/5 text-sm leading-relaxed whitespace-pre-wrap">
                    {info.text}
                </blockquote>
            )}

            <div className="space-y-4">
                {activeFields.map((field) => (
                    <div key={field}>
                        <label className="block text-sm font-medium mb-1 capitalize">
                            {field.replace(/_/g, ' ')}
                        </label>
                        {activeFields.length === 1 ? (
                            <textarea
                                rows={4}
                                value={values[field] ?? ''}
                                onChange={(e) =>
                                    setValues((prev) => ({ ...prev, [field]: e.target.value }))
                                }
                                className="w-full px-3 py-2 rounded-lg border border-[var(--theme-border)] bg-transparent"
                                required
                            />
                        ) : (
                            <input
                                type="text"
                                value={values[field] ?? ''}
                                onChange={(e) =>
                                    setValues((prev) => ({ ...prev, [field]: e.target.value }))
                                }
                                className="w-full px-3 py-2 rounded-lg border border-[var(--theme-border)] bg-transparent"
                                required
                            />
                        )}
                    </div>
                ))}
            </div>

            <div className="flex items-center gap-3">
                <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 rounded-lg font-medium bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                    {submitting ? 'Saving…' : 'Submit'}
                </button>
                <button
                    type="button"
                    disabled={submitting}
                    onClick={skipTask}
                    className="ml-auto px-4 py-2 rounded-lg border border-[var(--theme-border)] hover:bg-black/5 cursor-pointer"
                >
                    Skip
                </button>
            </div>
        </form>
    );
}
