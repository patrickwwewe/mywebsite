import test from 'node:test';
import assert from 'node:assert/strict';
import { createLander } from '../pages/play/modules/Lander.js';

// Canvas calls are immaterial to the flight simulation.
const canvas = new Proxy({}, { get: () => () => canvas });

function fly(lander, seconds, keys, fps = 30) {
    let telemetry;
    for (let i = 0; i < seconds * fps; i++) telemetry = lander.draw(canvas, 1 / fps, keys);
    return telemetry;
}

test('A soft touchdown on the pad succeeds at different frame rates', () => {
    for (const fps of [10, 30, 60]) {
        const lander = createLander();
        fly(lander, 2.6, { right: true }, fps);
        fly(lander, 2, {}, fps);
        const final = fly(lander, 2, { thrust: true }, fps);
        assert.equal(lander.result, 'win');
        assert.equal(lander.draw(canvas, 0.1, { left: true }), final);
    }
});

test('Hard landing, reset and pause', () => {
    const lander = createLander();
    const start = lander.draw(canvas, 0);
    fly(lander, 2.6, { right: true });
    fly(lander, 4, {});
    assert.equal(lander.result, 'crash');
    lander.reset();
    assert.equal(lander.result, null);
    assert.equal(lander.draw(canvas, 0, { thrust: true }), start);
});

test('Leaving the playfield or touching rough terrain ends the attempt', () => {
    for (const keys of [{ left: true }, { thrust: true }, {}]) {
        const lander = createLander();
        fly(lander, 6, keys);
        assert.equal(lander.result, 'crash');
    }
});
