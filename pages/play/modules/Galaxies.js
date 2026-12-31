export const galaxyControls = [
    { label: 'Seitentempo', min: 10, max: 55, value: 40, step: 1, unit: ' E/s' },
    { label: 'Massenverhältnis', min: 0.5, max: 1.5, value: 0.8, step: 0.1, unit: '×' }
];

// Keep the total mass constant so the speed control has a consistent effect.
const MU = 2300000;
const SOFT2 = 60 * 60;
const TAU = 2 * Math.PI;

function glow(size, stops) {
    const image = document.createElement('canvas');
    image.width = image.height = size;
    const g = image.getContext('2d');
    const r = size / 2;
    const gradient = g.createRadialGradient(r, r, 0, r, r, r);
    for (const [t, color] of stops) gradient.addColorStop(t, color);
    g.fillStyle = gradient;
    g.fillRect(0, 0, size, size);
    return image;
}

function palette(blue) {
    const gas = blue ? '#228dff' : '#ff254f';
    const hot = blue ? '#66edff' : '#ff90af';
    return {
        halo: glow(256, [[0, '#ffbe8460'], [0.2, gas + '54'], [0.55, gas + '1a'], [1, gas + '00']]),
        dust: glow(48, [[0, gas + '15'], [0.42, gas + '06'], [1, gas + '00']]),
        cloud: glow(32, [[0, hot + '25'], [0.35, hot + '0a'], [1, hot + '00']]),
        star: glow(16, [[0, '#ffffff'], [0.16, hot + 'f0'], [0.3, gas + '37'], [1, gas + '00']]),
        bright: glow(32, [[0, '#ffffff'], [0.1, '#fffaff'], [0.2, hot + '7f'], [1, gas + '00']])
    };
}

function field(d2) {
    return 1 / (d2 * Math.sqrt(d2));
}

function disk(random, mass, blue) {
    const p = palette(blue);
    const angle = blue ? -0.53 : 0.63;
    const tilt = blue ? 0.93 : -1.02;
    const c = Math.cos(angle), s = Math.sin(angle);
    const h = Math.cos(tilt), z = Math.sin(tilt);
    const scale = Math.cbrt(2 * mass / MU);
    const stars = [];
    for (let i = 0; i < 3200 * scale; i++) {
        const u = random();
        const r = scale * (9 + 204 * u + 22 * random());
        const scatter = random() + random() + random() - 1.5;
        const arm = (i % 2) * Math.PI + (blue ? 0.5 : 2) - 4.7 * Math.log(1 + r / 61);
        const phase = random() < 0.24 ? TAU * random() : arm + scatter * (0.32 + 0.6 * u);
        const a = Math.cos(phase), b = Math.sin(phase);
        const thickness = (random() + random() - 1) * (8 + 10 * u);
        const y = r * b * h - thickness * z;
        const speed = r * Math.sqrt(mass * field(r * r + SOFT2));
        const bright = random() < 0.048;
        stars.push({
            x: r * a * c - y * s, y: r * a * s + y * c, z: r * b * z + thickness * h,
            vx: speed * (-b * c - a * h * s), vy: speed * (-b * s + a * h * c), vz: speed * a * z,
            sprite: bright ? p.bright : p.star,
            size: bright ? 7 + random() * 6 : 1.4 + random() ** 2 * 3.3
        });
    }
    return { mass, stars, p, angle, h, scale };
}

export function createGalaxies(a = 40, b = 0.8) {
    let seed = 937;
    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }
    const left = disk(random, MU / (1 + b), true);
    const right = disk(random, MU - left.mass, false);
    const nucleus = glow(192, [[0, '#ffffff'], [0.05, '#fffde8'], [0.13, '#ffce80d0'],
        [0.32, '#ff9a5077'], [0.63, '#ff853322'], [1, '#ff5e1400']]);
    // Relative orbit. Follow each disk in its own translating reference frame.
    let x = 478, y = -170, vx = -49 + 0.335 * a, vy = 17.43 + 0.942 * a;

    function advance(d, companion, dx, dy, ax, ay, dt) {
        for (const star of d.stars) {
            const sx = star.x, sy = star.y, sz = star.z;
            const rx = dx - sx, ry = dy - sy;
            const depth = sz * sz + SOFT2;
            const own = d.mass * field(sx * sx + sy * sy + depth);
            const other = companion.mass * field(rx * rx + ry * ry + depth);
            star.vx += (rx * other - sx * own - ax) * dt;
            star.vy += (ry * other - sy * own - ay) * dt;
            star.vz -= sz * (own + other) * dt;
            star.x += star.vx * dt;
            star.y += star.vy * dt;
            star.z += star.vz * dt;
        }
    }

    function step(dt) {
        const d2 = x * x + y * y + SOFT2;
        const gravity = MU * field(d2);
        // A little orbital energy is lost through dynamical friction on each pass.
        const drag = 0.08 * 22500 / (22500 + d2);
        const ax = x * gravity + vx * drag, ay = y * gravity + vy * drag;
        advance(left, right, x, y, ax * right.mass / MU, ay * right.mass / MU, dt);
        advance(right, left, -x, -y, -ax * left.mass / MU, -ay * left.mass / MU, dt);
        vx -= ax * dt;
        vy -= ay * dt;
        x += vx * dt;
        y += vy * dt;
    }

    function paint(ctx, d, cx, cy) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.save();
        ctx.rotate(d.angle);
        ctx.scale(d.scale, d.scale * d.h);
        ctx.drawImage(d.p.halo, -260, -260, 520, 520);
        ctx.drawImage(nucleus, -106, -106, 212, 212);
        ctx.restore();
        ctx.drawImage(nucleus, -50, -50, 100, 100);
        for (let i = 0; i < d.stars.length; i++) {
            const { x, y, size, sprite } = d.stars[i];
            if (x + cx < -32 || x + cx > 1032 || y + cy < -32 || y + cy > 672) continue;
            if (i % 5 === 0) ctx.drawImage(d.p.dust, x - 24, y - 24, 48, 48);
            if (i % 5 === 1) ctx.drawImage(d.p.cloud, x - 9, y - 9, 18, 18);
            ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
        }
        ctx.restore();
    }

    return {
        draw(ctx, dt) {
            const steps = Math.ceil(dt * 90);
            for (let i = 0; i < steps; i++) step(dt / steps);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            paint(ctx, left, 500 - x / 2, 320 - y / 2);
            paint(ctx, right, 500 + x / 2, 320 + y / 2);
            ctx.restore();
            return `Kernabstand · ${Math.round(Math.hypot(x, y))} E`;
        }
    };
}
