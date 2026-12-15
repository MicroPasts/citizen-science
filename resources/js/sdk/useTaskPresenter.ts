import { useCallback, useEffect, useState } from 'react';
import { citsci, CitSciProgress, CitSciTask } from './citsci';

export interface UseTaskPresenterResult<TInfo, TAnswer> {
    task: CitSciTask<TInfo> | null;
    progress: CitSciProgress;
    loading: boolean;
    submitting: boolean;
    completedAll: boolean;
    error: string | null;
    submitAnswer: (answer: TAnswer) => Promise<void>;
    skipTask: () => Promise<void>;
}

/**
 * Modern React hook replacing legacy pybossa.js taskLoaded/presentTask callbacks.
 */
export function useTaskPresenter<
    TInfo = Record<string, unknown>,
    TAnswer = Record<string, unknown>
>(projectShortName: string): UseTaskPresenterResult<TInfo, TAnswer> {
    const [task, setTask] = useState<CitSciTask<TInfo> | null>(null);
    const [progress, setProgress] = useState<CitSciProgress>({ done: 0, total: 0 });
    const [offset, setOffset] = useState(0);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [completedAll, setCompletedAll] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loadNext = useCallback(
        async (nextOffset = 0) => {
            setLoading(true);
            setError(null);
            try {
                const [nextTask, nextProgress] = await Promise.all([
                    citsci.newTask<TInfo>(projectShortName, nextOffset),
                    citsci.userProgress(projectShortName),
                ]);
                const validTask = nextTask && typeof nextTask.id === 'number' ? nextTask : null;
                setTask(validTask);
                setProgress(nextProgress);
                setCompletedAll(validTask === null);
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to load task');
            } finally {
                setLoading(false);
            }
        },
        [projectShortName]
    );

    useEffect(() => {
        loadNext(0);
    }, [loadNext]);

    const submitAnswer = useCallback(
        async (answer: TAnswer) => {
            if (!task) return;
            setSubmitting(true);
            setError(null);
            try {
                await citsci.saveTask(task.project_id, task.id, answer);
                window.dispatchEvent(new CustomEvent('citsci:task-submitted', { detail: { projectShortName } }));
                setOffset(0);
                await loadNext(0);
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to submit answer');
            } finally {
                setSubmitting(false);
            }
        },
        [task, loadNext]
    );

    const skipTask = useCallback(async () => {
        const nextOffset = offset + 1;
        setOffset(nextOffset);
        await loadNext(nextOffset);
    }, [offset, loadNext]);

    return {
        task,
        progress,
        loading,
        submitting,
        completedAll,
        error,
        submitAnswer,
        skipTask,
    };
}
