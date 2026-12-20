type PresenterCommand =
    | { type: 'save'; answer: Record<string, unknown> | unknown[] }
    | { type: 'skip' };

export function presenterCommand(event: MessageEvent, iframeWindow: Window | null): PresenterCommand | null {
    if (!iframeWindow || event.source !== iframeWindow || !event.data || typeof event.data !== 'object') return null;

    const { type, answer } = event.data;
    if (type === 'citsci:skip' || type === 'pybossa:skip') return { type: 'skip' };
    if (type !== 'citsci:save' && type !== 'pybossa:save') return null;
    if (answer != null && typeof answer !== 'object') return null;
    return { type: 'save', answer: answer ?? {} };
}
