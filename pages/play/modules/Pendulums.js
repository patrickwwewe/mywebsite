export const pendulumControls = [
    { label: 'Startwinkel', min: 60, max: 180, value: 145, step: 1, unit: '°' },
    { label: 'Schwerkraft', min: 1, max: 25, value: 9.8, step: 0.1, unit: 'm/s²' }
];

const length = 143, samples = 180, step = 1 / 240;

// Equal point masses and two massless rods of one metre each.
// Angles are measured from the downward vertical.
function derivative([a, b, u, v], g, out) {
    const s = Math.sin(a - b), c = Math.cos(a - b);
    const first = -2 * g * Math.sin(a) - s * v * v;
    const second = -g * Math.sin(b) + s * u * u;
    out[0] = u;
    out[1] = v;
    out[2] = (first - c * second) / (2 - c * c);
    out[3] = second - c * out[2];
}

export function createPendulums(angle, gravity) {
    const bodies = Array.from({ length: 40 }, (_, i) => ({
        state: [(angle + (i - 19.5) * 0.05) * Math.PI / 180, Math.PI / 9, 0, 0],
        color: `hsl(${164 + i * 5.4}, 100%, 65%)`,
        x: new Float32Array(samples), y: new Float32Array(samples)
    }));
    let tick = 0, remainder = 0, head = 0;
    const k1 = [], k2 = [], k3 = [], k4 = [], tmp = [];

    // Fixed-step RK4 keeps the divergence independent of screen refresh rate.
    function advance() {
        const record = ++tick % 4 === 0;
        if (record) head = (head + 1) % samples;
        for (const body of bodies) {
            const q = body.state;
            derivative(q, gravity, k1);
            for (let j = 0; j < 4; j++) tmp[j] = q[j] + step * k1[j] / 2;
            derivative(tmp, gravity, k2);
            for (let j = 0; j < 4; j++) tmp[j] = q[j] + step * k2[j] / 2;
            derivative(tmp, gravity, k3);
            for (let j = 0; j < 4; j++) tmp[j] = q[j] + step * k3[j];
            derivative(tmp, gravity, k4);
            for (let j = 0; j < 4; j++) q[j] += step / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]);
            if (record) {
                body.x[head] = length * (Math.sin(q[0]) + Math.sin(q[1]));
                body.y[head] = length * (Math.cos(q[0]) + Math.cos(q[1]));
            }
        }
    }

    // Begin with an already populated three-second trail.
    for (let i = 0; i < samples * 4; i++) advance();

    return {
        draw(ctx, dt) {
            remainder += dt;
            while (remainder + 1e-12 >= step) {
                advance();
                remainder -= step;
            }
            ctx.save();
            ctx.translate(500, 320);
            ctx.lineJoin = ctx.lineCap = 'round';
            const tau = 2 * Math.PI;
            ctx.strokeStyle = '#81bafa32';
            ctx.lineWidth = 1;
            for (const r of [length, 2 * length]) {
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, tau);
                ctx.stroke();
            }
            let speed = 0;
            for (const { state: [a, b, u, v], color, x, y } of bodies) {
                const ax = length * Math.sin(a), ay = length * Math.cos(a);
                const bx = ax + length * Math.sin(b), by = ay + length * Math.cos(b);
                speed = Math.max(speed, Math.sqrt(u * u + v * v + 2 * u * v * Math.cos(a - b)));
                ctx.strokeStyle = ctx.fillStyle = color;
                for (let band = 0; band < 5; band++) {
                    let j = (head + 1 + band * 36) % samples;
                    ctx.beginPath();
                    ctx.moveTo(x[j], y[j]);
                    for (let k = 0; k < 36; k++) {
                        j = (j + 1) % samples;
                        if (band === 4 && k === 35) ctx.lineTo(bx, by);
                        else ctx.lineTo(x[j], y[j]);
                    }
                    ctx.globalAlpha = 0.06 + band * band * 0.04;
                    ctx.lineWidth = 1.2 + band * 0.32;
                    ctx.stroke();
                    if (band === 4) {
                        ctx.globalAlpha = 0.1;
                        ctx.lineWidth = 7;
                        ctx.stroke();
                    }
                }
                ctx.globalAlpha = 0.29;
                ctx.lineWidth = 1.35;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(ax, ay);
                ctx.lineTo(bx, by);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(bx, by, 10, 0, tau);
                ctx.fill();
                ctx.globalAlpha = 1;
                ctx.beginPath();
                ctx.arc(ax, ay, 2.6, 0, tau);
                ctx.moveTo(bx + 5, by);
                ctx.arc(bx, by, 5, 0, tau);
                ctx.fill();
                ctx.fillStyle = '#fff';
                ctx.beginPath();
                ctx.arc(bx, by, 2, 0, tau);
                ctx.fill();
            }
            ctx.beginPath();
            ctx.arc(0, 0, 6, 0, tau);
            ctx.fill();
            ctx.restore();
            return 'Schnellstes Pendelende ' + speed.toFixed(1).replace('.', ',') + ' m/s';
        }
    };
}
