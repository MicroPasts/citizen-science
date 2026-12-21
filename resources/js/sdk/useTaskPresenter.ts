import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useReportTaskInfo } from './taskDisplay';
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

export const SelectedTaskContext = createContext<CitSciTask | null>(null);

/**
 * Modern React hook replacing legacy pybossa.js taskLoaded/presentTask callbacks.
 */
export function useTaskPresenter<
    TInfo = Record<string, unknown>,
    TAnswer = Record<string, unknown>
>(projectShortName: string): UseTaskPresenterResult<TInfo, TAnswer> {
    const selectedTask = useContext(SelectedTaskContext);
    const reportInfo = useReportTaskInfo();
    const [task, setTask] = useState<CitSciTask<TInfo> | null>(
        selectedTask as CitSciTask<TInfo> | null
    );
    const [progress, setProgress] = useState<CitSciProgress>({ done: 0, total: 0 });
    const [offset, setOffset] = useState(0);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [completedAll, setCompletedAll] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        reportInfo?.(task?.info ?? null);
    }, [task, reportInfo]);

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
                if (validTask === null) {
                    window.dispatchEvent(new CustomEvent('citsci:tasks-completed', {
                        detail: { projectShortName },
                    }));
                }
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to load task');
            } finally {
                setLoading(false);
            }
        },
        [projectShortName]
    );

    useEffect(() => {
        if (!selectedTask) {
            loadNext(0);
            return;
        }
        let cancelled = false;
        citsci.userProgress(projectShortName)
            .then((nextProgress) => {
                if (!cancelled) setProgress(nextProgress);
            })
            .catch((err) => {
                if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load progress');
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => { cancelled = true; };
    }, [loadNext, projectShortName, selectedTask]);

    const submitAnswer = useCallback(
        async (answer: TAnswer) => {
            if (!task) return;
            setSubmitting(true);
            setError(null);
            try {
                const response = await citsci.saveTask(task.project_id, task.id, answer);
                window.dispatchEvent(new CustomEvent('citsci:task-submitted', {
                    detail: {
                        projectShortName,
                        calibrationFeedback: response.calibration_feedback,
                    },
                }));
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
