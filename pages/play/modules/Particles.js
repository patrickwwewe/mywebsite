export const particleControls = [
    { label: 'Magnetfeld', min: -5, max: 5, value: 3, step: 0.1, unit: 'T' },
    { label: 'Energie', min: 1, max: 14, value: 8, step: 1, unit: 'TeV' }
];

const tau = Math.PI * 2;
const colors = ['#ffda57', '#ff5269', '#26ffdf', '#ff963f', '#7feaff'];

export function createParticles(field, energy) {
    let time = 0, age = 1.24, seed = 173;
    const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;

    // Sample helices in a uniform axial field. Momentum and multiplicity
    // are illustrative distributions, not reconstructed detector data.
    function collision() {
        return Array.from({ length: 32 + 5 * energy }, (_, i) => {
            const phi = i * 2.4 + random() * 0.4;
            const vz = (2 * random() - 1) * 0.97;
            const vt = Math.sqrt(1 - vz * vz);
            const k = (random() < 0.5 ? -1 : 1) * field / ((60 + 860 * random() ** 2) * Math.sqrt(energy / 8));
            const path = [];
            for (let s = 0; s <= 1100; s += 6) {
                const r = vt * (k ? 2 * Math.sin(s * k / 2) / k : s);
                if (Math.abs(r) > 232 || Math.abs(s * vz) > 328) break;
                path.push([r * Math.cos(phi + s * k / 2), r * Math.sin(phi + s * k / 2), s * vz]);
            }
            return { path, color: colors[i % 5], speed: 33 + random() * 23 };
        });
    }
    let tracks = collision();

    return {
        draw(ctx, dt) {
            time += dt;
            age += dt;
            if (age >= 6) {
                age -= 6;
                tracks = collision();
            }
            ctx.save();
            ctx.translate(500, 320);
            ctx.rotate(-0.15);
            const yaw = 0.81 + Math.sin(time * 0.34) * 0.49;
            const c = Math.cos(yaw), s = Math.sin(yaw);
            const roll = time * 0.25, cr = Math.cos(roll), sr = Math.sin(roll);
            ctx.globalCompositeOperation = 'lighter';
            ctx.lineCap = 'round';

            function detector(front) {
                const start = front ? -Math.PI / 2 : Math.PI / 2;
                for (const radius of [59, 126, 181, 232]) {
                    ctx.beginPath();
                    for (let z = -328; z <= 328; z += 82) {
                        ctx.moveTo(z * c, front ? -radius : radius);
                        ctx.ellipse(z * c, 0, radius * s, radius, 0, start, start + Math.PI);
                    }
                    for (let j = 0; j <= 12; j++) {
                        const a = start + j * Math.PI / 12;
                        const x = radius * s * Math.cos(a), y = radius * Math.sin(a);
                        ctx.moveTo(x - 328 * c, y);
                        ctx.lineTo(x + 328 * c, y);
                    }
                    ctx.lineWidth = radius === 232 ? 1.3 : 0.85;
                    ctx.strokeStyle = front ? '#4eaefa21' : '#4595e635';
                    ctx.stroke();
                }
                ctx.beginPath();
                for (const z of [-328, 328]) {
                    for (const r of [232, 241]) {
                        ctx.moveTo(z * c, front ? -r : r);
                        ctx.ellipse(z * c, 0, r * s, r, 0, start, start + Math.PI);
                    }
                }
                ctx.strokeStyle = '#65cfff70';
                ctx.lineWidth = 2;
                ctx.stroke();
            }

            detector(false);
            ctx.fillStyle = '#8edaff48';
            ctx.fillRect(-470 * c, -1, 940 * c, 2);
            const fade = Math.min(1, (6 - age) * 2);
            let count = 0;
            for (const { path, color, speed } of tracks) {
                const n = Math.min(path.length, 1 + Math.floor(age * speed));
                if (n < 2) continue;
                count++;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                let u, v;
                for (let j = 1; j < n; j++) {
                    const [x, y, z] = path[j];
                    u = z * c + (x * cr - y * sr) * s;
                    v = x * sr + y * cr;
                    ctx.lineTo(u, v);
                }
                ctx.strokeStyle = ctx.fillStyle = color;
                ctx.globalAlpha = 0.1 * fade;
                ctx.lineWidth = 5;
                ctx.stroke();
                ctx.globalAlpha = 0.81 * fade;
                ctx.lineWidth = 1.35;
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(u, v, n < path.length ? 3 : 1.8, 0, tau);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
            detector(true);
            const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 40 + 112 * Math.exp(-age * 4));
            glow.addColorStop(0, '#fff');
            glow.addColorStop(0.13, '#ffefabbb');
            glow.addColorStop(1, '#ff963000');
            ctx.fillStyle = glow;
            ctx.fillRect(-160, -160, 320, 320);
            ctx.restore();
            return count + ' Teilchenspuren';
        }
    };
}
