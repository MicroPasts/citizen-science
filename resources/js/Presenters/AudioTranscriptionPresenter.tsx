import { useTranslation } from '../hooks/useTranslation';
import React, { useEffect, useRef, useState } from 'react';
import { useTaskPresenter } from '../sdk/useTaskPresenter';
import TaskProgressIndicator from './TaskProgressIndicator';

interface AudioTaskInfo {
    title?: string;
    question?: string;
    audio_url?: string;
    source_url?: string;
    speaker?: string;
    recorded_date?: string;
    draft_transcript?: string;
}

interface AudioAnswer {
    transcription: string;
    language: string;
    audio_quality: string;
    speaker_count: string;
    notes: string;
}

function formatTimecode(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function AudioTranscriptionPresenter({
    projectShortName,
}: {
    projectShortName: string;
}) {
    const { t } = useTranslation();
    const { task, progress, loading, submitting, completedAll, error, submitAnswer, skipTask } =
        useTaskPresenter<AudioTaskInfo, AudioAnswer>(projectShortName);

    const audioRef = useRef<HTMLAudioElement>(null);
    const editorRef = useRef<HTMLTextAreaElement>(null);

    const [transcription, setTranscription] = useState('');
    const [language, setLanguage] = useState('English');
    const [audioQuality, setAudioQuality] = useState('Clear');
    const [speakerCount, setSpeakerCount] = useState('1 speaker');
    const [notes, setNotes] = useState('');
    const [playbackRate, setPlaybackRate] = useState(1);
    const [currentTime, setCurrentTime] = useState(0);
    const [validationError, setValidationError] = useState<string | null>(null);

    useEffect(() => {
        if (!task) return;
        setTranscription(task.info?.draft_transcript ?? '');
        setNotes('');
        setValidationError(null);
        setCurrentTime(0);
        setPlaybackRate(1);
    }, [task?.id]);

    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.playbackRate = playbackRate;
        }
    }, [playbackRate]);

    const jumpBy = (delta: number) => {
        const el = audioRef.current;
        if (!el) return;
        el.currentTime = Math.max(0, el.currentTime + delta);
    };

    const insertAtCursor = (snippet: string) => {
        const el = editorRef.current;
        if (!el) return;
        const start = el.selectionStart ?? transcription.length;
        const end = el.selectionEnd ?? transcription.length;
        const next = transcription.slice(0, start) + snippet + transcription.slice(end);
        setTranscription(next);
        requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(start + snippet.length, start + snippet.length);
        });
    };

    if (loading) return <div className="p-8 text-center opacity-70">Loading next recording…</div>;
    if (error) return <div className="p-6 bg-red-50 text-red-700 border border-red-200">{error}</div>;
    if (completedAll || !task) {
        return (
            <div className="p-8 text-center space-y-2 bg-[var(--theme-surface)] border border-[var(--theme-border)]">
                <h2 className="text-2xl font-bold">All recordings transcribed!</h2>
                <p className="text-sm opacity-75">
                    You have completed {progress.done} of {progress.total} audio clips.
                </p>
            </div>
        );
    }

    const info = task.info ?? {};

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!transcription.trim()) {
            setValidationError('Please enter a transcription before submitting.');
            return;
        }
        setValidationError(null);
        await submitAnswer({
            transcription: transcription.trim(),
            language,
            audio_quality: audioQuality,
            speaker_count: speakerCount,
            notes: notes.trim(),
        });
    };

    return (
        <div className="space-y-4">
            <TaskProgressIndicator
                label="Audio Transcription"
                taskId={task.id}
                done={progress.done}
                total={progress.total}
            />

            <div className="bg-white border border-slate-200 shadow-xs p-5 sm:p-6 space-y-5">
                {/* Recording Header & Player */}
                <div className="p-4 bg-[#192036] text-white space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-widest text-[#fcbb00]">
                                Archival Audio Clip #{task.id}
                            </p>
                            <h2 className="text-lg font-bold">
                                {info.title || 'Listen and transcribe this recording'}
                            </h2>
                            {(info.speaker || info.recorded_date) && (
                                <p className="text-xs text-slate-300 mt-0.5">
                                    {info.speaker ? `Speaker: ${info.speaker}` : ''}
                                    {info.speaker && info.recorded_date ? ' · ' : ''}
                                    {info.recorded_date ? `Recorded: ${info.recorded_date}` : ''}
                                </p>
                            )}
                        </div>
                        <span className="font-mono text-xs px-2.5 py-1 bg-white/10 border border-white/20">
                            {formatTimecode(currentTime)}
                        </span>
                    </div>

                    {info.audio_url ? (
                        <audio
                            ref={audioRef}
                            controls
                            src={info.audio_url}
                            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                            className="w-full"
                        />
                    ) : (
                        <p className="text-xs text-amber-300">
                            No audio_url provided on this task.
                        </p>
                    )}

                    {/* Playback Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => jumpBy(-5)}
                                className="px-2.5 py-1 bg-white/10 hover:bg-white/20 border border-white/20 font-semibold cursor-pointer"
                            >
                                ↺ −5s
                            </button>
                            <button
                                type="button"
                                onClick={() => jumpBy(5)}
                                className="px-2.5 py-1 bg-white/10 hover:bg-white/20 border border-white/20 font-semibold cursor-pointer"
                            >
                                +5s ↻
                            </button>
                            <button
                                type="button"
                                onClick={() => insertAtCursor(`[${formatTimecode(currentTime)}] `)}
                                className="px-3 py-1 bg-[#f59e0b] text-[#0f172b] hover:bg-[#fcbb00] font-bold cursor-pointer"
                            >
                                + Insert Timecode [{formatTimecode(currentTime)}]
                            </button>
                        </div>

                        <div className="flex items-center gap-1">
                            <span className="text-slate-300 mr-1">Speed:</span>
                            {[0.5, 0.75, 1, 1.25, 1.5].map((rate) => (
                                <button
                                    key={rate}
                                    type="button"
                                    onClick={() => setPlaybackRate(rate)}
                                    className={`px-2 py-0.5 font-mono cursor-pointer border ${
                                        playbackRate === rate
                                            ? 'bg-white text-[#192036] border-white font-bold'
                                            : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                                    }`}
                                >
                                    {rate}×
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Transcription Form */}
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="flex flex-wrap gap-1.5 p-2 bg-slate-50 border border-slate-200 text-xs font-mono">
                        {[
                            '[inaudible] ',
                            '[crosstalk] ',
                            '[pause] ',
                            '\nSpeaker 1: ',
                            '\nSpeaker 2: ',
                        ].map((tag) => (
                            <button
                                key={tag}
                                type="button"
                                onClick={() => insertAtCursor(tag)}
                                className="px-2.5 py-1 bg-white border border-slate-200 hover:border-[#2c1f6d] hover:text-[#2c1f6d] cursor-pointer"
                            >
                                {tag.trim()}
                            </button>
                        ))}
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                            {info.question || 'Verbatim Audio Transcription'}{' '}
                            <span className="text-red-600">*</span>
                        </label>
                        <textarea
                            ref={editorRef}
                            rows={8}
                            value={transcription}
                            onChange={(e) => setTranscription(e.target.value)}
                            placeholder="Type what you hear. Use the timecode button above to mark speaker turns or key moments…"
                            className="w-full px-3.5 py-2.5 border border-slate-300 bg-white text-sm font-mono leading-relaxed focus:outline-none focus:border-[#2c1f6d]"
                        />
                        {validationError && (
                            <p className="text-xs font-medium text-red-600 mt-1">{validationError}</p>
                        )}
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3 text-xs">
                        <div>
                            <label className="block font-semibold text-slate-700 mb-1">Language</label>
                            <input
                                type="text"
                                value={language}
                                onChange={(e) => setLanguage(e.target.value)}
                                className="w-full px-2.5 py-2 border border-slate-200 bg-white"
                            />
                        </div>
                        <div>
                            <label className="block font-semibold text-slate-700 mb-1">Audio Quality</label>
                            <select
                                value={audioQuality}
                                onChange={(e) => setAudioQuality(e.target.value)}
                                className="w-full px-2.5 py-2 border border-slate-200 bg-white"
                            >
                                <option>Clear</option>
                                <option>Background Noise / Hiss</option>
                                <option>Muffled / Faint</option>
                                <option>Unintelligible</option>
                            </select>
                        </div>
                        <div>
                            <label className="block font-semibold text-slate-700 mb-1">Speakers</label>
                            <select
                                value={speakerCount}
                                onChange={(e) => setSpeakerCount(e.target.value)}
                                className="w-full px-2.5 py-2 border border-slate-200 bg-white"
                            >
                                <option>1 speaker</option>
                                <option>2 speakers (interview)</option>
                                <option>3+ speakers (group)</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Contextual Notes / Place Names / Accents
                        </label>
                        <input
                            type="text"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Optional notes for researchers…"
                            className="w-full px-3 py-2 border border-slate-200 bg-white text-xs"
                        />
                    </div>

                    <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-5 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                        >
                            {submitting ? 'Submitting…' : 'Submit Transcription'}
                        </button>
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={skipTask}
                            className="ml-auto px-4 py-2.5 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] cursor-pointer transition"
                        >
                            Skip
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
