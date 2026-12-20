import React, { useEffect, useState } from 'react';
import { CitSciTask, TaskSearchPage, citsci } from '../../sdk/citsci';

export default function TaskSearch({
    projectShortName,
    onSelect,
}: {
    projectShortName: string;
    onSelect: (task: CitSciTask) => void;
}) {
    const [query, setQuery] = useState('');
    const [searchedQuery, setSearchedQuery] = useState('');
    const [results, setResults] = useState<TaskSearchPage | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const clearResults = () => setResults(null);
        window.addEventListener('citsci:task-submitted', clearResults);
        return () => window.removeEventListener('citsci:task-submitted', clearResults);
    }, []);

    const search = async (term: string, page = 1) => {
        setBusy(true);
        setError(null);
        try {
            const response = await citsci.searchTasks(projectShortName, term, page);
            setSearchedQuery(term);
            setResults(response);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unable to search tasks.');
        } finally {
            setBusy(false);
        }
    };

    const select = async (id: number) => {
        if (!window.confirm('Open this task? Any unsaved answers in your current task will be lost.')) return;
        setBusy(true);
        setError(null);
        try {
            const task = await citsci.selectTask(projectShortName, id);
            setResults(null);
            onSelect(task);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unable to open this task.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <section className="mb-4 p-5 bg-white border border-slate-200 space-y-3">
            <h2 className="font-semibold">Find a task</h2>
            <p className="text-sm text-slate-600">Search task titles, descriptions, places and text.</p>
            <form className="flex gap-2" onSubmit={(event) => {
                event.preventDefault();
                search(query.trim());
            }}>
                <input
                    aria-label="Search tasks"
                    className="flex-1 min-w-0 px-3 py-2 border border-slate-300"
                    value={query}
                    minLength={2}
                    maxLength={100}
                    required
                    onChange={(event) => setQuery(event.target.value)}
                />
                <button className="px-4 py-2 bg-[#2c1f6d] text-white disabled:opacity-50" disabled={busy || query.trim().length < 2}>
                    Search
                </button>
            </form>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            {results && (
                <div className="space-y-3">
                    <p className="text-sm text-slate-600">{results.total} results · Page {results.current_page} of {results.last_page}</p>
                    {results.data.map((result) => (
                        <div key={result.id} className="flex items-start justify-between gap-3 border-t border-slate-200 pt-3">
                            <div className="min-w-0">
                                <p className="font-semibold break-words">{typeof result.title === 'string' && result.title ? result.title : `Task #${result.id}`}</p>
                                {typeof result.place === 'string' && result.place && <p className="text-sm">{result.place}</p>}
                                <p className="text-sm text-slate-600 break-words line-clamp-3">
                                    {typeof result.description === 'string' && result.description
                                        ? result.description
                                        : typeof result.text === 'string' ? result.text : ''}
                                </p>
                            </div>
                            <button type="button" disabled={busy} onClick={() => select(result.id)} className="shrink-0 px-3 py-2 border border-slate-300 text-sm disabled:opacity-50">
                                Open task
                            </button>
                        </div>
                    ))}
                    <div className="flex gap-2">
                        <button type="button" disabled={busy || results.current_page <= 1} onClick={() => search(searchedQuery, results.current_page - 1)} className="px-3 py-1 border border-slate-300 disabled:opacity-40">Previous</button>
                        <button type="button" disabled={busy || results.current_page >= results.last_page} onClick={() => search(searchedQuery, results.current_page + 1)} className="px-3 py-1 border border-slate-300 disabled:opacity-40">Next</button>
                    </div>
                </div>
            )}
        </section>
    );
}
