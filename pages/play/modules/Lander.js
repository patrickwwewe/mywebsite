// Coordinates refer to the centre between the two landing feet.
const PAD = 675, HALF_PAD = 112, FOOT = 24, DECK = 548;
const SCALE = 20, STEP = 1 / 120;
const ridge = [482, 508, 503, 528, 509, 536, 529, 552, 535, 548, 532,
    558, 566, 569, 566, 565, 559, 541, 516, 521, 488];

function ground(x) {
    if (Math.abs(x - PAD) <= HALF_PAD) return DECK;
    const i = Math.floor(x / 50);
    return ridge[i] + (ridge[i + 1] - ridge[i]) * (x / 50 - i);
}

function polygon(c, color, ...vertices) {
    c.beginPath();
    c.moveTo(vertices[0], vertices[1]);
    for (let i = 2; i < vertices.length; i += 2) c.lineTo(vertices[i], vertices[i + 1]);
    c.closePath();
    c.fillStyle = color;
    c.fill();
}

function oval(c, color, x, y, rx, ry = rx) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
}

function glow(c, x, y, radius, color) {
    const gradient = c.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'transparent');
    oval(c, gradient, x, y, radius);
}

// Two cached strips preserve the draw order around the moving lander.
let terrain;
function makeTerrain() {
    const canvas = document.createElement('canvas');
    canvas.width = 1000;
    canvas.height = 440;
    const c = canvas.getContext('2d');
    const image = c.createImageData(1000, 440);
    const pixels = image.data;
    let seed = 375;
    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }
    const grid = Float32Array.from({ length: 65536 }, () => random() - 0.5);
    function noise(x, z) {
        const i = Math.floor(x), j = Math.floor(z);
        const u = x - i, v = z - j, k = (j * 256 + i) & 65535;
        const a = grid[k] * (1 - u) + grid[(k + 1) & 65535] * u;
        const b = grid[(k + 256) & 65535] * (1 - u) + grid[(k + 257) & 65535] * u;
        return a + (b - a) * v;
    }
    function rock(x, z) {
        return 36 * noise(x / 53, z / 53) + 16 * noise(x / 21, z / 21)
            + 7 * noise(x / 8, z / 8) + 3 * noise(x / 3, z / 3) + random() * 1.5;
    }
    // Project successive height-field slices. Track the highest point along
    // each light ray so that peaks cast long shadows across nearby valleys.
    const previous = new Int16Array(1000);
    for (let z = 194; z >= 0; z--) {
        let shadow = -Infinity, last = 0;
        for (let x = 0; x < 1000; x++) {
            const h = 1.65 * rock(x + 0.37 * z, z * 0.68)
                + 16 * Math.cos(x * 0.032 + z * 0.02) + 28 * Math.abs(x - 540) / 540;
            const y = Math.max(360, Math.round(633 - z * 0.8 - h));
            const slope = h - last;
            const light = h < shadow ? 0 : Math.max(0, slope + 0.4) / Math.hypot(slope, 1);
            const intensity = (1 - 0.42 * z / 195) * (27 + 107 * light);
            for (let row = previous[x] || y; row <= y && row < 640; row++) {
                const k = ((row - 360) * 1000 + x) * 4;
                const lum = intensity * (0.86 + 0.25 * random());
                pixels[k] = 4 + lum * 0.87;
                pixels[k + 1] = 12 + lum;
                pixels[k + 2] = 29 + lum * 1.13;
                pixels[k + 3] = 255;
            }
            previous[x] = Math.min(640, y);
            last = h;
            shadow = Math.max(h, shadow) - 0.46;
        }
    }

    // Raised crater rims and recessed bowls on the foreshortened near surface.
    const craters = [[85, 565, 42], [276, 595, 70], [420, 573, 24],
        [536, 627, 53], [758, 602, 34], [942, 569, 57]];
    for (let i = 0; i < 64; i++) craters.push([random() * 1000, 525 + random() * 120, 4 + random() * 13]);
    for (let y = 480; y < 640; y++) {
        let last = 0, shadow = -Infinity;
        const nearby = craters.filter(([, cy, r]) => Math.abs(y - cy) < r * 0.42);
        for (let x = 0; x < 1000; x++) {
            const i = Math.floor(x / 50);
            const depth = y - ridge[i] - (ridge[i + 1] - ridge[i]) * (x / 50 - i);
            if (depth < 0) continue;
            const rough = rock(x, y * 3);
            let h = rough * 0.17 + random() * 0.55 + Math.max(0, 14 - depth * 0.52);
            for (const [cx, cy, r] of nearby) {
                if (Math.abs(x - cx) > 1.5 * r) continue;
                const d = Math.sqrt((x - cx) ** 2 + ((y - cy) * 3.8) ** 2) / r + rough * 0.002;
                h += r * (0.14 * Math.exp(-32 * (d - 1) ** 2) - 0.34 * Math.max(0, 1 - d * d));
            }
            const slope = h - last;
            const light = h < shadow ? 0 : Math.max(0, slope + 0.42) / Math.hypot(slope, 1);
            const lum = (22 + 105 * light + (depth < 2 ? 40 : 0)) * (0.82 + random() * 0.31);
            const k = ((y - 200) * 1000 + x) * 4;
            pixels[k] = lum * 0.92;
            pixels[k + 1] = lum + 4;
            pixels[k + 2] = lum * 1.06 + 16;
            pixels[k + 3] = 255;
            last = h;
            shadow = Math.max(h, shadow) - 0.32;
        }
    }
    c.putImageData(image, 0, 0);
    return canvas;
}

function mountains(c) {
    if (typeof document === 'undefined') return;
    terrain ??= makeTerrain();
    c.drawImage(terrain, 0, 0, 1000, 280, 0, 360, 1000, 280);
}

function landscape(c, ready) {
    if (terrain) c.drawImage(terrain, 0, 280, 1000, 160, 0, 480, 1000, 160);
    c.save();
    c.translate(PAD, DECK);
    const light = ready ? '#abff94' : '#54ffe4';
    c.fillStyle = '#101d34';
    c.fillRect(-HALF_PAD, 0, HALF_PAD * 2, 22);
    for (let i = -104; i < 104; i += 16) {
        polygon(c, '#526481', i, 16, i + 6, 7, i + 14, 7, i + 8, 16);
    }
    c.fillStyle = light;
    c.fillRect(-HALF_PAD, -2, HALF_PAD * 2, 5);
    for (const x of [-HALF_PAD, HALF_PAD]) {
        glow(c, x, -7, 32, '#48ffefa1');
        c.fillStyle = light;
        c.fillRect(x - 2, -15, 4, 16);
        oval(c, '#fff', x, -15, 3);
    }
    c.restore();
}

function rocket(c, time, thrust, tilt) {
    c.save();
    c.rotate(tilt);
    if (thrust) {
        const length = 56 + 8 * Math.sin(time * 61) + 4 * Math.cos(time * 93);
        glow(c, 0, 6, 59, '#ff762bcd');
        polygon(c, '#ff6517', -9, -17, -10, 4, -5, 0, 2, length, 8, 5, 11, 12, 9, -17);
        polygon(c, '#ffca50', -7, -17, -6, 6, 0, length * 0.74, 7, 2, 7, -17);
        oval(c, '#fffde4', 0, -8, 5, 23);
        for (let i = 0; i < 11; i++) {
            const t = (time * 3 + i * 0.37) % 1;
            oval(c, '#ffad53', Math.sin(i * 42) * (8 + 14 * t), t * 70, 1.6 - t);
        }
    }
    const metal = c.createLinearGradient(-16, 0, 16, 0);
    for (const [offset, color] of [[0, '#667891'], [0.28, '#fff'], [0.6, '#bdcede'],
        [0.88, '#526483'], [1, '#afc4db']]) metal.addColorStop(offset, color);
    polygon(c, '#889bb5', -7, -31, 7, -31, 11, -16, -11, -16);
    for (const sign of [-1, 1]) {
        c.save();
        c.scale(sign, 1);
        polygon(c, '#93a6c2', 9, -45, 24, -23, 26, -2, 22, -2, 18, -20, 9, -22);
        polygon(c, '#425573', 10, -44, 21, -22, 10, -25);
        c.fillStyle = '#d6e8ff';
        c.fillRect(18, -4, 12, 4);
        c.restore();
    }
    c.fillStyle = metal;
    c.beginPath();
    c.moveTo(-14, -26);
    c.lineTo(-14, -62);
    c.quadraticCurveTo(-14, -82, 0, -94);
    c.quadraticCurveTo(14, -82, 14, -62);
    c.lineTo(14, -26);
    c.fill();
    c.fillStyle = '#273651';
    c.fillRect(-14, -32, 28, 7);
    c.fillRect(-14, -44, 28, 2);
    oval(c, '#1a304a', 0, -63, 9);
    oval(c, '#349fcc', 0, -63, 6);
    oval(c, '#c6ffff', -2, -65, 2.5);
    c.restore();
}

export function createLander() {
    const history = [];
    let x, y, vx, vy, tick, remainder, path, result, firing;
    function reset() {
        if (path?.length > 1) {
            history.unshift(path);
            history.length = Math.min(history.length, 3);
        }
        x = 290;
        y = 144;
        vx = tick = remainder = 0;
        vy = 22;
        path = [[x, y - 46]];
        result = null;
        firing = false;
    }
    reset();

    function aligned() {
        return Math.abs(x - PAD) + FOOT <= HALF_PAD;
    }

    function safe() {
        return aligned() && Math.abs(vx) <= 2 * SCALE && Math.abs(vy) <= 2.5 * SCALE;
    }

    function advance(keys) {
        firing = !!keys.thrust;
        const direction = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        // Automatic lateral braking and descent limiter for touch controls.
        vx += (direction * 145 - vx) * STEP / 0.4;
        vy = Math.min(90, vy + (1.62 * SCALE - (firing ? 92.4 : 0)) * STEP);
        x += vx * STEP;
        y += vy * STEP;
        if (x < 32 || x > 968 || y < 97) {
            result = 'crash';
        } else {
            const floor = Math.min(ground(x - FOOT), ground(x + FOOT));
            if (y >= floor) {
                y = floor;
                result = safe() ? 'win' : 'crash';
            }
        }
        if (++tick % 6 === 0 || result) {
            path.push([x, y - 46]);
            if (path.length > 600) path.shift();
        }
    }

    function trail(c, points, color) {
        c.strokeStyle = color;
        c.beginPath();
        c.moveTo(...points[0]);
        for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
        c.stroke();
    }

    function number(value) {
        return (Math.abs(value) / SCALE).toFixed(1).replace('.', ',');
    }

    return {
        reset,
        get result() { return result; },
        draw(c, dt, keys = {}) {
            remainder += dt;
            while (!result && remainder + 1e-12 >= STEP) {
                advance(keys);
                remainder -= STEP;
            }
            c.save();
            mountains(c);
            c.lineWidth = 2;
            c.setLineDash([6, 7]);
            history.forEach((p, i) => trail(c, p, ['#ffd38fbb', '#ffa99388', '#ff99b866'][i]));
            c.setLineDash([]);
            trail(c, path, '#8fdfffad');
            c.save();
            c.translate(x, y);
            if (result === 'crash') {
                glow(c, 0, -26, 78, '#ff5b1d');
                for (let i = 0; i < 23; i++) {
                    const r = 9 + i * 2;
                    oval(c, i % 2 ? '#ffbe50' : '#ff703d', r * Math.cos(4 * i),
                        -16 - r * Math.abs(Math.sin(4 * i)), 12 - i * 0.43);
                }
            } else {
                rocket(c, tick * STEP, firing && !result, result ? 0 : vx / 850);
            }
            c.restore();
            landscape(c, safe());
            c.restore();
            const height = Math.max(0, Math.min(ground(x - FOOT), ground(x + FOOT)) - y);
            return 'Höhe ' + number(height) + ' m · ' + (vy < 0 ? '↑ ' : '↓ ') +
                number(vy) + ' m/s · ' + (vx < -1 ? '← ' : vx > 1 ? '→ ' : '↔ ') + number(vx) + ' m/s';
        }
    };
}
