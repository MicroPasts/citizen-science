import assert from 'node:assert/strict';
import test from 'node:test';
import { presenterCommand } from '../resources/js/Presenters/presenterCommand.ts';

test('only the current iframe can issue valid save and skip commands', () => {
    const iframe = {};
    const foreign = {};

    assert.equal(presenterCommand({ source: foreign, data: { type: 'citsci:skip' } }, iframe), null);
    assert.equal(presenterCommand({ source: iframe, data: { type: 'citsci:save', answer: 'invalid' } }, iframe), null);
    assert.equal(presenterCommand({ source: null, data: { type: 'citsci:skip' } }, null), null);
    for (const prefix of ['citsci', 'pybossa']) {
        assert.deepEqual(presenterCommand({ source: iframe, data: { type: `${prefix}:save`, answer: { text: 'answer' } } }, iframe), { type: 'save', answer: { text: 'answer' } });
        assert.deepEqual(presenterCommand({ source: iframe, data: { type: `${prefix}:save`, answer: ['answer'] } }, iframe), { type: 'save', answer: ['answer'] });
        assert.deepEqual(presenterCommand({ source: iframe, data: { type: `${prefix}:save` } }, iframe), { type: 'save', answer: {} });
        assert.deepEqual(presenterCommand({ source: iframe, data: { type: `${prefix}:skip` } }, iframe), { type: 'skip' });
    }
});
