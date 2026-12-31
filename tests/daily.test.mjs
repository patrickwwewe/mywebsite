import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyMission } from '../pages/play/modules/Daily.js';
import { trace } from '../pages/play/modules/Orbit.js';

test('Daily missions are reproducible and independent of previous attempts', () => {
    const key = '2028-02-29';
    const original = dailyMission(key);
    const replay = dailyMission(key);
    assert.deepEqual(original, replay);
    replay.signals[0].x = -1;
    replay.holes[0].mu = 0;
    assert.deepEqual(dailyMission(key), original);
});

test('Two calendar years of daily routes are distinct, spaced and playable', () => {
    const layouts = new Set();
    const variants = new Set();
    for (let i = 0; i < 731; i++) {
        const key = new Date(Date.UTC(2027, 0, i + 1)).toISOString().slice(0, 10);
        const level = dailyMission(key);
        const { angle, power } = level.solution;
        assert.equal(level.name, 'Tagesflug');
        variants.add(level.holes.length + '/' + level.signals.length);
        layouts.add(JSON.stringify(level.holes));
        const objects = [level.start, ...level.signals, level.gate];
        for (const [j, p] of objects.entries()) {
            assert.ok(p.x >= 76 && p.x <= 915 && p.y >= 76 && p.y <= 564, key);
            for (const q of objects.slice(0, j)) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 145, key);
            for (const h of level.holes) assert.ok(Math.hypot(p.x - h.x, p.y - h.y) >= h.r + 65, key);
        }
        for (const course of [level, level.solution]) {
            assert.ok(Number.isInteger(course.angle) && Math.abs(course.angle) <= 84, key);
            assert.ok(Number.isInteger(course.power) && course.power >= 20 && course.power <= 100, key);
        }
        assert.notEqual(trace(level, level.angle, level.power).result, 'win', key);
        for (const d of [-1, 0, 1]) assert.equal(trace(level, angle + d, power).result, 'win', key);
    }
    assert.equal(layouts.size, 731);
    assert.deepEqual(variants, new Set(['1/2', '1/3', '2/2', '2/3']));
});
