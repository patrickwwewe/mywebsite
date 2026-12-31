import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, GATE_R, SIGNAL_R, missions, trace } from '../pages/play/modules/Orbit.js';

const lab = { start: { x: 100, y: 320 }, holes: [], signals: [], gate: null };

test('Six missions have reachable solutions and require player input', () => {
    assert.equal(missions.length, 6);
    for (const level of missions) {
        const { angle, power } = level.solution;
        assert.ok(Number.isInteger(angle) && Math.abs(angle) <= 85);
        assert.ok(Number.isInteger(power) && power >= 20 && power <= 100);
        assert.notEqual(trace(level, level.angle, level.power).result, 'win', level.name);
        for (const offset of [-1, 0, 1]) {
            const { result, points } = trace(level, angle + offset, power);
            assert.equal(result, 'win', level.name);
            assert.equal(points.at(-1).mask, (1 << level.signals.length) - 1);
            const seconds = (points.length - 1) * DT;
            assert.ok(seconds > 1.8 && seconds < 5, level.name);
        }
    }
});

test('Positive angles point up, negative angles down', () => {
    assert.ok(trace(lab, 30, 50).points[1].y < lab.start.y);
    assert.ok(trace(lab, -30, 50).points[1].y > lab.start.y);
});

test('Signals can be collected in reverse order and remain collected', () => {
    const signals = [{ x: 550, y: 320 }, { x: 300, y: 320 }];
    const level = { ...lab, signals, gate: { x: 800, y: 320 } };
    const { points, result } = trace(level, 0, 60);
    assert.equal(result, 'win');
    assert.deepEqual([...new Set(points.map(p => p.mask))], [0, 2, 3]);
    const first = points.findIndex(p => p.mask);
    assert.ok(points[first - 1].x < 300 - SIGNAL_R && points[first].x >= 300 - SIGNAL_R);
    assert.ok(points.at(-2).x < 800 - GATE_R && points.at(-1).x >= 800 - GATE_R);
    const earlyGate = { ...level, gate: { x: 400, y: 320 } };
    const missed = trace(earlyGate, 0, 60);
    assert.equal(missed.result, 'lost');
    assert.equal(missed.points.at(-1).mask, 3);
});

test('A direct hit ends the flight at the event horizon', () => {
    const hole = { x: 500, y: 320, r: 60, mu: 9e6 };
    const { points, result } = trace({ ...lab, holes: [hole] }, 0, 50);
    assert.equal(result, 'crash');
    assert.ok(points.at(-2).x < hole.x - hole.r);
    assert.ok(points.at(-1).x >= hole.x - hole.r);
});

test('A circular orbit remains stable, while zero gravity lets the ship escape', () => {
    const start = { x: 500, y: 120 };
    const hole = { x: 500, y: 320, r: 70, mu: 200 * 200 ** 2 };
    const level = { ...lab, start, holes: [hole] };
    const { points, result } = trace(level, 0, 50);
    assert.equal(result, 'timeout');
    for (const p of points) {
        const radius = Math.hypot(p.x - hole.x, p.y - hole.y);
        assert.ok(Math.abs(radius - 200) < 0.01);
    }
    hole.mu = 0;
    assert.equal(trace(level, 0, 50).result, 'lost');
});
