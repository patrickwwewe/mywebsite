import { DT, missions, trace } from './Orbit.js';

function randomFor(dateKey) {
    let seed = 5381;
    for (const digit of dateKey) seed = (Math.imul(seed, 33) ^ digit.charCodeAt(0)) >>> 0;
    return (min, max) => {
        // Mix adjacent calendar dates before drawing integer parameters.
        seed = (seed + 0x9e3779b9) >>> 0;
        let n = Math.imul(seed ^ (seed >>> 16), 0x21f0aaad);
        n = Math.imul(n ^ (n >>> 15), 0x735a2d97);
        return min + Math.floor(((n ^ (n >>> 15)) >>> 0) / 4294967296 * (max - min + 1));
    };
}

function position({ x, y }) {
    return { x: Math.round(x), y: Math.round(y) };
}

function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

function candidate(pick) {
    const start = { x: pick(85, 125), y: pick(170, 470) };
    const pair = pick(0, 2) > 0;
    const side = pick(0, 1) ? 1 : -1;
    if (pair) start.y = 320 + side * pick(-10, 90);
    const main = {
        x: pair ? pick(540, 675) : pick(425, 575),
        y: pair ? pick(265, 375) : pick(210, 430), r: pick(55, 74), mu: pick(90, 195) * 1e5,
    };
    const holes = [main];
    if (pair) {
        const second = { x: pick(270, 350), y: 320 + side * pick(45, 140), r: pick(52, 61), mu: pick(30, 60) * 1e5 };
        if (distance(main, second) < 280) return;
        holes.push(second);
    }

    // Aim past the main hole, then place the objectives on the actual orbit.
    const bearing = Math.atan2(start.y - main.y, main.x - start.x);
    const offset = Math.asin(pick(185, 265) / distance(start, main));
    const angle = pair ? side * pick(35, 75) : Math.round((bearing + side * offset) * 180 / Math.PI);
    if (Math.abs(angle) > 80) return;
    const power = pair ? pick(46, 65) : pick(47, 78);
    const level = {
        name: 'Tagesflug', start, holes, signals: [], gate: null,
        angle: angle - side * pick(9, 18), power: power + pick(5, 14),
        solution: { angle, power },
    };
    const { points } = trace(level, angle, power);
    let end = 0;
    for (const p of points) {
        if (p.x < 76 || p.x > 915 || p.y < 76 || p.y > 564 ||
            holes.some(h => distance(p, h) < h.r + 42)) break;
        if (end >= 5 / DT) break;
        end++;
    }
    if (end < 2.2 / DT) return;
    const gate = position(points[end - 1]);
    if (distance(start, gate) < 245) return;
    level.gate = gate;
    const count = pick(2, 3);
    for (let i = 1; i <= count; i++) {
        const fraction = (i + pick(-12, 12) / 100) / (count + 1);
        level.signals.push(position(points[Math.floor(end * fraction)]));
    }

    const objects = [start, ...level.signals, gate];
    for (const [i, p] of objects.entries()) {
        if (holes.some(h => distance(p, h) < h.r + 65)) return;
        if (objects.some((q, j) => j < i && distance(p, q) < 145)) return;
    }
    // Reject shallow arcs, cramped layouts and excessively precise swings.
    if (Math.max(...objects.map(p => p.x)) < 680) return;
    const bend = Math.max(...level.signals.map(p => Math.abs(
        (gate.x - start.x) * (p.y - start.y) - (gate.y - start.y) * (p.x - start.x)
    ) / distance(start, gate)));
    if (bend < 95) return;
    if ([-1, 0, 1].some(d => trace(level, angle + d, power).result !== 'win')) return;
    if (trace(level, level.angle, level.power).result === 'win') return;
    return level;
}

export function dailyMission(dateKey) {
    const pick = randomFor(dateKey);
    for (let attempt = 0; attempt < 48; attempt++) {
        const level = candidate(pick);
        if (level) return level;
    }
    // Translation preserves the verified solution and keeps the fallback varied.
    const level = structuredClone(missions[2]);
    const dx = pick(-16, 40), dy = pick(-45, 45);
    for (const p of [level.start, ...level.holes, ...level.signals, level.gate]) {
        p.x += dx;
        p.y += dy;
    }
    level.name = 'Tagesflug';
    return level;
}
