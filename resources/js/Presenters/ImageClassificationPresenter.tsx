import { useTranslation } from '../hooks/useTranslation';
import React from 'react';
import { useTaskPresenter } from '../sdk/useTaskPresenter';
import TaskProgressIndicator from './TaskProgressIndicator';
import TaskAttribution from './TaskAttribution';

interface ImageTaskInfo {
    question?: string;
    image_url: string;
    choices?: string[];
}

interface Props {
    projectShortName: string;
    defaultChoices?: string[];
}

export default function ImageClassificationPresenter({
    projectShortName,
    defaultChoices = ['Yes', 'No', 'Not sure'],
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
    } = useTaskPresenter<ImageTaskInfo, { choice: string }>(projectShortName);

    if (loading) {
        return <div className="p-8 text-center opacity-70">Loading next task…</div>;
    }

    if (error) {
        return <div className="p-6 rounded-lg bg-red-50 text-red-700">{error}</div>;
    }

    if (completedAll || !task) {
        return (
            <div className="p-8 text-center space-y-2 rounded-xl bg-[var(--theme-surface)] border border-current/10">
                <h2 className="text-2xl font-semibold">All done!</h2>
                <p className="opacity-75">
                    {progress.total === 0
                        ? 'This project has no tasks yet. Import tasks from the Manage page to get started.'
                        : `You have completed ${progress.done} of ${progress.total} tasks.`}
                </p>
            </div>
        );
    }

    const info = task.info ?? ({} as ImageTaskInfo);
    const choices = info.choices ?? defaultChoices;

    return (
        <div className="max-w-2xl mx-auto p-6 space-y-6 rounded-xl bg-[var(--theme-surface)] shadow-sm">
            <TaskProgressIndicator
                label="Image Classification"
                taskId={task.id}
                done={progress.done}
                total={progress.total}
            />
            <TaskAttribution info={task.info} />

            <h2 className="text-xl font-semibold">
                {info.question ?? 'Classify this image'}
            </h2>

            {info.image_url && (
                <img
                    src={info.image_url}
                    alt={`Task ${task.id}`}
                    className="w-full max-h-96 object-contain rounded-lg bg-black/5"
                />
            )}

            <div className="flex flex-wrap gap-2.5">
                {choices.map((choice) => (
                    <button
                        key={choice}
                        type="button"
                        disabled={submitting}
                        onClick={() => submitAnswer({ choice })}
                        className="px-5 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                    >
                        {choice}
                    </button>
                ))}
                <button
                    type="button"
                    disabled={submitting}
                    onClick={skipTask}
                    className="ml-auto px-4 py-2.5 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] cursor-pointer transition"
                >
                    Skip
                </button>
            </div>
        </div>
    );
}
