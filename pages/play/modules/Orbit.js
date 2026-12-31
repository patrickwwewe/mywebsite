// Distances in world units, time in seconds. Screen y increases downwards.
export const DT = 1 / 120;
export const SIGNAL_R = 31;
export const GATE_R = 43;

export const missions = [
    {
        name: 'Erstes Licht',
        start: { x: 105, y: 300 },
        holes: [{ x: 505, y: 395, r: 73, mu: 6e6 }],
        signals: [{ x: 485, y: 242 }],
        gate: { x: 890, y: 379 },
        angle: 9, power: 75, solution: { angle: 14, power: 75 },
    },
    {
        name: 'Tiefer Bogen',
        start: { x: 105, y: 270 },
        holes: [{ x: 495, y: 270, r: 69, mu: 9e6 }],
        signals: [{ x: 304, y: 372 }, { x: 615, y: 378 }],
        gate: { x: 890, y: 176 },
        angle: -20, power: 68, solution: { angle: -31, power: 68 },
    },
    {
        name: 'Scheitelpunkt',
        start: { x: 105, y: 410 },
        holes: [{ x: 495, y: 295, r: 72, mu: 13e6 }],
        signals: [{ x: 309, y: 213 }, { x: 678, y: 241 }],
        gate: { x: 858, y: 510 },
        angle: 38, power: 80, solution: { angle: 53, power: 60 },
    },
    {
        name: 'Doppelstern',
        start: { x: 105, y: 265 },
        holes: [
            { x: 360, y: 380, r: 61, mu: 8e6 },
            { x: 680, y: 215, r: 58, mu: 8e6 },
        ],
        signals: [{ x: 305, y: 235 }, { x: 563, y: 304 }, { x: 772, y: 327 }],
        gate: { x: 900, y: 290 },
        angle: 25, power: 62, solution: { angle: 15, power: 74 },
    },
    {
        name: 'Schleuder',
        start: { x: 105, y: 240 },
        holes: [
            { x: 325, y: 180, r: 58, mu: 5e6 },
            { x: 650, y: 280, r: 62, mu: 16e6 },
        ],
        signals: [{ x: 271, y: 413 }, { x: 562, y: 464 }, { x: 742, y: 364 }],
        gate: { x: 773, y: 151 },
        angle: -49, power: 71, solution: { angle: -65, power: 56 },
    },
    {
        name: 'Heimkehr',
        start: { x: 105, y: 302 },
        holes: [
            { x: 312, y: 404, r: 56, mu: 4e6 },
            { x: 630, y: 277, r: 63, mu: 21e6 },
        ],
        signals: [{ x: 280, y: 116 }, { x: 580, y: 102 }, { x: 686, y: 417 }],
        gate: { x: 251, y: 528 },
        angle: 55, power: 63, solution: { angle: 73, power: 48 },
    },
];

function acceleration(holes, x, y) {
    let ax = 0, ay = 0;
    for (const hole of holes) {
        const dx = hole.x - x, dy = hole.y - y;
        const d2 = dx * dx + dy * dy;
        if (d2 <= hole.r * hole.r) return null;
        const scale = hole.mu / (d2 * Math.sqrt(d2));
        ax += dx * scale;
        ay += dy * scale;
    }
    return { ax, ay };
}

function inside(x, y, center, radius) {
    return (x - center.x) ** 2 + (y - center.y) ** 2 <= radius ** 2;
}

export function trace(level, angle, power) {
    const { start, holes, signals, gate } = level;
    let { x, y } = start;
    const radians = angle * Math.PI / 180;
    const speed = 4 * power;
    let vx = speed * Math.cos(radians), vy = -speed * Math.sin(radians);
    let mask = 0;
    const all = (1 << signals.length) - 1;
    const points = [];
    let a = acceleration(holes, x, y);
    for (let step = 0; ; step++) {
        for (let i = 0; i < signals.length; i++) {
            if (inside(x, y, signals[i], SIGNAL_R)) mask |= 1 << i;
        }
        points.push({ x, y, vx, vy, mask });
        if (!a) return { points, result: 'crash' };
        if (x < 0 || x > 1000 || y < 0 || y > 640) return { points, result: 'lost' };
        if (gate && mask === all && inside(x, y, gate, GATE_R)) return { points, result: 'win' };
        if (step >= 10 / DT) return { points, result: 'timeout' };

        // Velocity Verlet keeps bound orbits stable without changing the timestep.
        vx += a.ax * DT / 2;
        vy += a.ay * DT / 2;
        x += vx * DT;
        y += vy * DT;
        a = acceleration(holes, x, y);
        if (a) {
            vx += a.ax * DT / 2;
            vy += a.ay * DT / 2;
        }
    }
}
