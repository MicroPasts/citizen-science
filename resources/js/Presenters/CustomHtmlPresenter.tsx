import React, { useEffect, useMemo, useRef } from 'react';
import { useTaskPresenter } from '../sdk/useTaskPresenter';
import TaskAttribution from './TaskAttribution';
import { presenterCommand } from './presenterCommand';

interface Props {
    projectShortName: string;
    html: string;
}

/**
 * Sandboxed Custom HTML/JS Presenter runner.
 * Exposes `window.CITSCI_TASK`, `window.citsciSave(answer)`, and `window.citsciSkip()`
 * (plus backward-compatible `window.PYBOSSA_TASK` / `window.pybossaSave` / `window.pybossaSkip` aliases)
 * inside an isolated iframe via postMessage.
 */
export default function CustomHtmlPresenter({ projectShortName, html }: Props) {
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const {
        task,
        progress,
        loading,
        completedAll,
        error,
        submitAnswer,
        skipTask,
    } = useTaskPresenter<Record<string, unknown>, Record<string, unknown> | unknown[]>(projectShortName);

    useEffect(() => {
        const onMessage = (event: MessageEvent) => {
            const command = presenterCommand(event, iframeRef.current?.contentWindow ?? null);
            if (command?.type === 'save') {
                submitAnswer(command.answer);
            } else if (command?.type === 'skip') {
                skipTask();
            }
        };
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, [submitAnswer, skipTask]);

    const srcDoc = useMemo(() => {
        if (!task) return '';
        const taskJson = JSON.stringify(task).replace(/</g, '\\u003c');
        return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 16px; color: #0f172a; }
  button { cursor: pointer; }
</style>
<script>
  window.CITSCI_TASK = ${taskJson};
  window.citsciSave = function(answer) {
    window.parent.postMessage({ type: 'citsci:save', answer: answer }, '*');
  };
  window.citsciSkip = function() {
    window.parent.postMessage({ type: 'citsci:skip' }, '*');
  };
  // Backward-compatible PyBossa aliases
  window.PYBOSSA_TASK = window.CITSCI_TASK;
  window.pybossaSave = window.citsciSave;
  window.pybossaSkip = window.citsciSkip;
</script>
</head>
<body>
${html}
</body>
</html>`;
    }, [task, html]);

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

    return (
        <div className="space-y-3">
            <TaskAttribution info={task.info} />
            <div className="flex items-center justify-between text-sm opacity-75">
                <span>Task #{task.id}</span>
                <span>
                    Progress: {progress.done} / {progress.total}
                </span>
            </div>
            <iframe
                key={task.id}
                ref={iframeRef}
                title={`Task ${task.id}`}
                sandbox="allow-scripts"
                srcDoc={srcDoc}
                className="w-full min-h-[480px] rounded-xl border border-[var(--theme-border)] bg-white"
            />
        </div>
    );
}
