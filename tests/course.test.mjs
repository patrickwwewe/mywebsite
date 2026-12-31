import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE, GATE, legs, targets, crossesGate } from '../pages/play/modules/Course.js';
import { CENTER, RADIUS } from '../pages/play/modules/BlackHole.js';

test('Alle drei Etappen haben vier erreichbare Tore außerhalb des Horizonts', () => {
    assert.deepEqual(legs.map(l => l.gates.length), [4, 4, 4]);
    assert.equal(targets.length, 12);
    let from = BASE;
    for (const [i, { point, stage, order }] of targets.entries()) {
        assert.equal(stage * 4 + order, i);
        const delta = point.map((v, j) => v - from[j]);
        const length = Math.hypot(...delta);
        assert.ok(length > 2 * GATE);
        const dot = delta.reduce((s, v, j) => s + v * (CENTER[j] - from[j]), 0);
        const t = Math.min(1, Math.max(0, dot / (length * length)));
        const offset = delta.map((v, j) => from[j] + v * t - CENTER[j]);
        assert.ok(Math.hypot(...offset) > RADIUS + GATE + 2, 'Zuflug zu Tor ' + (i + 1));
        from = point;
    }
});

const center = { x: 3, y: -7, z: 8 };
const normal = { x: 0, y: 0.6, z: 0.8 };
const pos = (s, x = 0) => ({ x: center.x + x, y: center.y + normal.y * s, z: center.z + normal.z * s });
const pass = (a, b) => crossesGate(a, b, center, normal);

test('Schneller schräger Durchflug trifft auch bei großen Zeitschritten', () => {
    const a = pos(-120, 45);
    const b = pos(40, -15);
    assert.ok(pass(a, b));
    assert.ok(pass(b, a));
    assert.ok(pass(pos(-10, GATE - .01), pos(10, GATE - .01)));
});

test('Randtreffer, Vorbeiflug und Stillstand zählen nicht', () => {
    assert.equal(pass(pos(-10, GATE), pos(10, GATE)), false);
    assert.equal(pass(pos(-100, GATE * 2), pos(10, GATE * 2)), false);
    assert.equal(pass(pos(6), pos(2)), false);
    assert.equal(pass(center, center), false);
    assert.equal(pass(pos(0, -5), pos(0, 5)), false);
});
