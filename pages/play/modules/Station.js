// One painted surface keeps the markings flush with the deck at grazing angles.
function deckTexture(THREE) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 2048;
    const c = canvas.getContext('2d');
    c.translate(1024, 1024);
    c.scale(2048 / 24, 2048 / 30);
    function rect(color, x, z, w, d) {
        c.fillStyle = color;
        c.fillRect(x, z, w, d);
    }
    function line(color, width, ...points) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
        c.stroke();
    }
    const white = '#e0edf1', amber = '#ffae4a';
    rect('#0b1522', -12, -15, 24, 30);
    for (let x = -12; x < 12; x += 2) {
        for (let z = -15; z < 15; z += 3) {
            const steel = c.createLinearGradient(x, z, x + 1.8, z + 3);
            steel.addColorStop(0, (x + z) % 3 ? '#475768' : '#526070');
            steel.addColorStop(1, '#283747');
            rect(steel, x + 0.02, z + 0.02, 1.96, 2.96);
            line('#8195a5', 0.018, x + 0.04, z + 2.9, x + 0.04, z + 0.04, x + 1.96, z + 0.04);
            for (const i of [0.12, 1.88]) {
                for (const j of [0.13, 2.87]) {
                    rect('#182330', x + i - 0.038, z + j - 0.035, 0.076, 0.07);
                    rect('#8fa0ab', x + i - 0.02, z + j - 0.015, 0.04, 0.03);
                }
            }
            if (Math.abs(x + 1) === 7 || Math.abs(x + 1) === 11) {
                rect('#15212d', x + 0.22, z + 0.22, 1.56, 2.56);
                for (let i = 0; i < 13; i++) rect('#445260', x + 0.25 + 0.12 * i, z + 0.22, 0.035, 2.56);
                for (let i = 0; i < 21; i++) rect('#596676', x + 0.22, z + 0.26 + 0.12 * i, 1.56, 0.035);
            } else {
                rect('#1a2a3a', x + 0.74, z + 0.11, 0.52, 0.075);
                rect('#77889a', x + 0.78, z + 0.17, 0.44, 0.02);
                line('#19273688', 0.025, x + 0.06, z + 2.5, x + 0.36, z + 2.8, x + 1.64, z + 2.8, x + 1.94, z + 2.5);
            }
        }
    }

    for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        for (const x of [1.84, 5.85, 10.02]) {
            const from = x < 2 ? 0 : -14.8;
            const glow = c.createLinearGradient(x - 0.72, 0, x + 0.72, 0);
            glow.addColorStop(0, '#09cfff00');
            glow.addColorStop(0.5, '#31d7ff70');
            glow.addColorStop(1, '#09cfff00');
            rect(glow, x - 0.72, from, 1.44, 14.8 - from);
            rect('#10212e', x - 0.105, from, 0.21, 14.8 - from);
        }
        rect(amber, 5.32, -14.8, 0.12, 29.6);
        rect('#ffd69a', 5.53, -14.8, 0.035, 29.6);
        for (let z = -14.8; z < 14.8; z += 0.48) {
            line(amber, 0.145, 11.42, z, 11.83, z + 0.25);
        }
        for (let z = 0; z < 15; z += 1.5) rect('#c9e6ef99', 1.45, z, 0.05, 0.83);
        for (const z of [-11.4, -0.6]) {
            const dz = z < -6 ? 1 : -1;
            line(white, 0.14, 3.2, z, 4.9, z, 4.9, z + 1.7 * dz);
            for (let j = 0; j < 5; j++) rect(amber, 3.3 + j * 0.32, z - dz * 0.37, 0.21, 0.16);
        }
        c.restore();
    }

    for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        c.beginPath();
        c.arc(0, -6, 4.26, a + 0.07, a + Math.PI / 4 - 0.07);
        c.strokeStyle = white;
        c.lineWidth = 0.14;
        c.stroke();
        c.save();
        c.translate(0, -6);
        c.rotate(a);
        rect(white, -0.055, 3.73, 0.11, 0.75);
        c.restore();
    }
    for (const z of [1.6, 4.6, 7.6, 10.6, 13.6]) {
        line('#acd7e399', 0.11, -0.66, z + 0.36, 0, z, 0.66, z + 0.36);
        line('#acd7e34a', 0.06, -0.66, z + 0.6, 0, z + 0.24, 0.66, z + 0.6);
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = white;
    c.scale(0.01, 0.01);
    c.font = '900 130px Arial, sans-serif';
    c.fillText('E-01', 0, -64);
    c.font = 'bold 48px monospace';
    c.fillStyle = amber;
    c.fillText('D O C K   /   0 1', 0, -1290);
    const texture = new THREE.CanvasTexture(canvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = 8;
    return texture;
}

export function createStation(THREE) {
    const station = new THREE.Group();
    station.name = 'Dock E-01';
    const steel = (color, metalness = 0.44) => new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.48 });
    const dark = steel(0x172535), armor = steel(0x52667b), edge = steel(0xa6bac9);
    const stripe = steel(0xf49b39, 0.32);
    const cyan = new THREE.MeshStandardMaterial({ color: 0x073849, emissive: 0x47eaff, emissiveIntensity: 1.6 });
    const beacon = new THREE.MeshStandardMaterial({ color: 0x542705, emissive: 0xff932d, emissiveIntensity: 1.6 });
    const surface = steel(0xffffff, 0.27);
    surface.map = deckTexture(THREE);
    surface.roughness=.76;
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(24, 30), surface);
    deck.rotation.x = -Math.PI / 2;
    station.add(deck);

    // Batch the repeated machinery, rails and recessed lights by finish.
    const batches = new Map(), transform = new THREE.Object3D();
    function box(material, x, y, z, w, h, d, tilt = 0) {
        transform.position.set(x, y, z);
        transform.rotation.z = tilt;
        transform.scale.set(w, h, d);
        transform.updateMatrix();
        if (!batches.has(material)) batches.set(material, []);
        batches.get(material).push(transform.matrix.clone());
    }
    box(dark, 0, -0.39, 0, 24, 0.76, 30);
    box(armor, 0, -1.02, 0, 21.8, 0.56, 28.5);
    box(dark, 0, -1.66, 0, 16, 0.8, 25);
    for (const side of [-1, 1]) {
        for (const x of [1.84, 5.85, 10.02]) {
            for (let z = x < 2 ? 0.75 : -14.25; z < 15; z += 1.5) {
                box(cyan, side * x, 0.008, z, 0.093, 0.012, 1.07);
            }
        }
        // Keep the entire walking rectangle clear. The forward lip stays below eye level.
        box(armor, 12.2 * side, -0.27, 0, 0.4, 0.75, 30);
        box(edge, 12.16 * side, 1.06, 0, 0.15, 0.12, 30);
        box(cyan, 12.08 * side, 1.055, 0, 0.018, 0.039, 30);
        box(armor, 12.16 * side, 0.49, 0, 0.09, 0.08, 30);
        box(armor, 0, -0.24, side * 15.18, 24.7, 0.68, 0.36);
        box(edge, 0, 0.76, side * 15.17, 24.3, 0.09, 0.1);
        box(dark, 0, 0.36, side * 15.17, 24.3, 0.065, 0.08);
        for (let i = -4; i <= 4; i++) {
            box(armor, i * 3, 0.39, side * 15.17, 0.14, 0.78, 0.18);
            box(beacon, i * 3, 0.825, side * 15.17, 0.18, 0.046, 0.14);
        }
        for (let z = -15; z <= 15; z += 3) {
            box(armor, 12.18 * side, 0.54, z, 0.24, 1.1, 0.17);
            box(stripe, 12.18 * side, 0.86, z, 0.25, 0.13, 0.18);
            if (z === 15) continue;
            box(armor, 11.5 * side, -0.85, z + 1.5, 2.15, 0.6, 2.68);
            box(cyan, 12.59 * side, -0.84, z + 1.5, 0.04, 0.09, 1.93);
            box(edge, 9.5 * side, -1.64, z + 1.5, 4.6, 0.34, 0.49, side * 0.33);
        }
        for (const z of [-10.5, 7.5]) {
            const x = 13.65 * side;
            const height = z < 0 ? 3.2 : 5;
            box(dark, x, -0.61, z, 3.3, 1.95, 4.32);
            box(armor, x, 0.67, z, 2.5, 0.86, 3.78);
            box(dark, x, height / 2, z, 1.58, height, 2.46);
            for (const offset of [-1, 1]) {
                box(edge, x, height / 2, z + offset, 1.87, height + 0.12, 0.4);
                box(stripe, x, height - 0.62, z + offset, 1.9, 0.26, 0.43);
            }
            for (let i = 0; i < 5; i++) {
                box(armor, x, height - 0.41 - i * 0.32, z, 1.73, 0.14, 1.57);
            }
            box(cyan, x - side * 0.89, height - 0.23, z, 0.06, 0.1, 1.49);
            box(armor, x, height + 0.14, z, 2.08, 0.28, 2.82);
            box(beacon, x, height + 0.34, z, 1.48, 0.13, 0.32);
            box(edge, x, height + 1.02, z - 0.87, 0.08, 1.58, 0.08);
            box(beacon, x, height + 1.85, z - 0.87, 0.13, 0.14, 0.13);
        }
        box(armor, 5.6 * side, -2.35, 0, 2.3, 0.74, 22.4);
        for (let z = -10; z <= 10; z += 2) {
            box(cyan, 5.6 * side, -2.74, z, 0.2, 0.05, 1.36);
        }
    }
    const cube = new THREE.BoxGeometry();
    for (const [material, matrices] of batches) {
        const mesh = new THREE.InstancedMesh(cube, material, matrices.length);
        matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
        station.add(mesh);
    }
    // Stepped coupling beneath the deck, visible on an approach from below.
    for (const [top, bottom, y, h, material] of [
        [5.4, 4.6, -2.46, 0.86, armor], [4.5, 4.5, -2.99, 0.2, cyan],
        [4.6, 3.65, -3.48, 0.78, dark], [3.8, 3.8, -4.06, 0.38, edge],
        [3.24, 3.24, -4.3, 0.1, dark], [2.78, 2.78, -4.39, 0.08, beacon],
        [2.58, 2.58, -4.49, 0.12, dark]
    ]) {
        const coupling = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, h, 32), material);
        coupling.position.y = y;
        station.add(coupling);
    }
    return station;
}
