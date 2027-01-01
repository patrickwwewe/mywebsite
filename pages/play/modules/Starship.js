// Local axes: nose -Z, dorsal +Y. All rigid parts share one geometry per finish.
export function createStarship(THREE) {
    const ship = new THREE.Group();
    ship.name = 'Kestrel';
    const batches = new Map();
    const alloy = (color, metalness, roughness) =>
        new THREE.MeshStandardMaterial({ color, metalness, roughness, flatShading: true });
    const light = color => new THREE.MeshBasicMaterial({ color });
    const shell = alloy(0xe4eff7, 0.32, 0.34);
    const pearl = alloy(0xffffff, 0.18, 0.26);
    const steel = alloy(0x637892, 0.57, 0.35);
    const graphite = alloy(0x263346, 0.51, 0.39);
    const joint = alloy(0x101924, 0.28, 0.56);
    const orange = alloy(0xff530e, 0.18, 0.32);
    const glass = alloy(0x194061, 0.53, 0.13);
    glass.emissive.setHex(0x031426);
    const ice = light(0x8feaff), running = light(0xffae38);
    const port = light(0xff3446), starboard = light(0x41ffae);
    const plasma = light(0x22dbff), core = light(0xe3ffff);

    // Join closed, counterclockwise rings along a local axis, with hard panel edges.
    function loft(material, rings, mirrored = false) {
        if (!batches.has(material)) batches.set(material, []);
        const data = batches.get(material);
        const face = (a, b, c) => mirrored ? data.push(...a, ...c, ...b) : data.push(...a, ...b, ...c);
        const first = rings[0], last = rings[rings.length - 1];
        for (let j = 1; j < first.length - 1; j++) {
            face(first[0], first[j + 1], first[j]);
            face(last[0], last[j], last[j + 1]);
        }
        for (let i = 1; i < rings.length; i++) {
            const a = rings[i - 1], b = rings[i];
            for (let j = 0; j < a.length; j++) {
                const k = (j + 1) % a.length;
                face(a[j], a[k], b[k]);
                face(a[j], b[k], b[j]);
            }
        }
    }

    const section = [[1, .32], [.62, 1], [-.62, 1], [-1, .32],
        [-1, -.45], [-.65, -1], [.65, -1], [1, -.45]];
    function hull(mat, rows, x = 0) {
        loft(mat, rows.map(([z, w, h, y]) => section.map(([u, v]) => [x + w * u, y + v * h, z])));
    }
    function block(mat, x, y, z, w, h, d) {
        loft(mat, [-1, 1].map(s => [[-1,-1], [1,-1], [1,1], [-1,1]]
            .map(([u, v]) => [x + u * w / 2, y + v * h / 2, z + s * d / 2])));
    }
    function tube(mat, x, y, rows, count = 16) {
        loft(mat, rows.map(([z, radius]) => Array.from({ length: count }, (_, i) => {
            const a = (i + .5) * 2 * Math.PI / count;
            return [x + radius * Math.cos(a), y + radius * Math.sin(a), z];
        })));
    }

    // Continuous pressure body, inset cockpit and segmented dorsal fairing.
    hull(graphite, [[-3.1,.07,.07,-.12],[-2,.47,.23,-.09],[-.65,.78,.4,-.08],
        [.7,.85,.46,-.1],[2.12,.66,.36,-.15],[2.58,.34,.22,-.16]]);
    hull(shell, [[-3.04,.105,.08,-.09],[-2.2,.43,.21,-.055],[-1.66,.57,.23,0]]);
    hull(orange, [[-2.97,.035,.01,.004],[-2.2,.075,.016,.158],[-1.66,.091,.012,.232]]);
    hull(shell, [[-1.63,.58,.23,.004],[-.55,.8,.39,-.025],[.55,.87,.41,-.04]]);
    hull(glass, [[-1.56,.31,.06,.22],[-.85,.48,.225,.407],[-.32,.46,.255,.442],
        [.18,.39,.19,.425],[.31,.35,.13,.376]]);
    hull(graphite, [[-.39,.477,.264,.441],[-.335,.475,.267,.441]]);
    hull(pearl, [[.12,.425,.17,.47],[.46,.56,.236,.387],[1.41,.5,.195,.28],[2.33,.27,.12,.102]]);
    hull(orange, [[.19,.084,.013,.644],[.46,.105,.015,.625],[1.41,.105,.014,.477],[2.32,.058,.013,.224]]);
    hull(steel, [[-.9,.43,.15,-.37],[.79,.59,.19,-.46],[2.23,.37,.09,-.418]]);
    hull(joint, [[2.3,.394,.19,-.119],[2.605,.317,.16,-.128]]);
    block(running, 0, -.096, 2.612, .36, .033, .018);

    for (const side of [-1, 1]) {
        const x = side * 1.105;
        const nav = side < 0 ? port : starboard;
        // Wing sections are specified by span, leading/trailing edge, half-thickness and rise.
        function wing(mat, rows) {
            loft(mat, rows.map(([span, front, back, h, y]) => section.map(([u, v]) =>
                [side * span, y - v * h, (front + back + u * (back - front)) / 2])), side < 0);
        }
        wing(graphite, [[.48,-1.7,2.25,.214,-.11],[1.42,-.8,2.04,.154,-.1],
            [2.46,.97,2.32,.068,.018]]);
        wing(shell, [[1.38,-.88,1.94,.148,-.052],[2.015,.204,2.088,.103,.015]]);
        wing(orange, [[2.033,.237,2.092,.1,.017],[2.205,.53,2.165,.09,.04]]);
        wing(pearl, [[2.225,.565,2.17,.088,.041],[2.435,.934,2.262,.073,.065]]);
        wing(steel, [[2.412,.79,2.335,.117,.05],[2.51,.91,2.34,.073,.083]]);
        block(nav, side * 2.49, .113, 2.105, .052, .08, .45);
        block(nav, side * 2.495, .11, 1.08, .045, .052, .185);
        hull(pearl, [[-1.95,.053,.066,-.028],[-1.21,.205,.168,.026],
            [.48,.224,.188,.18],[1.99,.16,.148,.106]], side * .603);
        hull(orange, [[-1.55,.021,.011,.11],[-1.19,.055,.014,.198],
            [.48,.062,.015,.371],[1.98,.044,.012,.261]], side * .603);
        for (let i = 0; i < 5; i++) {
            block(graphite, side * .234, .475 - i * .031, 1.32 + i * .113, .16, .025, .058);
        }

        // The twin nacelles have a dark intake, stepped compressor casing and exhaust vanes.
        tube(joint, x, -.01, [[-1.14,.238],[-.61,.426],[1.83,.483],[2.53,.39]]);
        tube(steel, x, -.01, [[-1.15,.254],[-1.04,.31],[-.82,.38]]);
        tube(joint, x, -.01, [[-1.16,.206],[-1.14,.21]]);
        tube(ice, x, -.01, [[-1.165,.11],[-1.161,.11]]);
        tube(shell, x, -.01, [[-.89,.373],[-.48,.46],[.56,.503]]);
        tube(orange, x, -.01, [[.59,.503],[.79,.509]]);
        tube(shell, x, -.01, [[.82,.508],[1.65,.529],[1.97,.491]]);
        tube(steel, x, -.01, [[2,.48],[2.1,.488],[2.17,.445]]);
        tube(graphite, x, -.01, [[2.2,.458],[2.41,.467],[2.64,.415]]);
        tube(steel, x, -.01, [[2.62,.428],[2.73,.45]]);
        tube(joint, x, -.01, [[2.731,.388],[2.75,.388]]);
        tube(plasma, x, -.01, [[2.753,.342],[2.76,.342]]);
        tube(graphite, x, -.01, [[2.765,.287],[2.77,.287]]);
        tube(plasma, x, -.01, [[2.775,.246],[2.79,.246]]);
        tube(core, x, -.01, [[2.795,.155],[2.8,.155]]);
        for (let i = 0; i < 12; i++) {
            const a = i * Math.PI / 6;
            tube(steel, x + .44 * Math.cos(a), -.01 + .44 * Math.sin(a),
                [[2.19,.027],[2.405,.033],[2.573,.018]], 5);
        }
        function fin(mat, rows) {
            loft(mat, rows.map(([height, span, front, back, w]) => section.map(([u, v]) =>
                [side * (span + v * w), height, (front + back + u * (back - front)) / 2])), side < 0);
        }
        fin(graphite, [[.196,1.32,.264,1.98,.123],[.56,1.449,.83,2.105,.085],
            [1.124,1.65,1.691,2.264,.038]]);
        fin(pearl, [[.375,1.384,.578,1.883,.118],[.915,1.576,1.413,2.076,.067]]);
        fin(orange, [[.922,1.58,1.42,2.08,.065],[1.057,1.627,1.63,2.143,.053]]);
        block(nav, side * 1.647, 1.114, 2.19, .069, .042, .132);
        block(ice, side * .456, .002, 2.4, .115, .043, .075);
    }

    for (const [material, data] of batches) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(data, 3));
        geometry.computeVertexNormals();
        ship.add(new THREE.Mesh(geometry, material));
    }

    // Procedural additive falloff for hot exhaust and the cooler ion wake.
    const texels = new Uint8Array(64 * 64 * 4);
    for (let i = 0; i < 4096; i++) {
        const d = Math.hypot((i % 64) - 31.5, (i >> 6) - 31.5) / 32;
        texels.set([255, 255, 255, 255 * Math.max(0, 1 - d) ** 2.4], i * 4);
    }
    const map = new THREE.DataTexture(texels, 64, 64, THREE.RGBAFormat);
    map.magFilter = map.minFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    const blend = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const flare = new THREE.SpriteMaterial({ ...blend, map, color: 0x18bfff });
    const jet = new THREE.MeshBasicMaterial({ ...blend, color: 0x35dfff });
    const cone = new THREE.ConeGeometry(.221, 1, 12);
    cone.rotateX(Math.PI / 2);
    cone.translate(0, 0, .5);
    const jets = [], halos = [];
    for (const x of [-1.105, 1.105]) {
        const nozzle = new THREE.Mesh(cone, jet);
        nozzle.position.set(x, -.01, 2.798);
        const halo = new THREE.Sprite(flare);
        halo.position.set(x, -.01, 2.925);
        jets.push(nozzle);
        halos.push(halo);
        ship.add(nozzle, halo);
    }
    const sparks = new THREE.BufferGeometry();
    const positions = new THREE.BufferAttribute(new Float32Array(72 * 3), 3);
    sparks.setAttribute('position', positions);
    const ions = new THREE.PointsMaterial({ ...blend, map, size: .098, color: 0x8afaff });
    const wake = new THREE.Points(sparks, ions);
    wake.frustumCulled = false;
    ship.add(wake);

    ship.userData.animate = (time, thrust, boost) => {
        const power = boost ? 1.6 * thrust : thrust;
        const pulse = 1 + .044 * Math.sin(time * 43) + .022 * Math.sin(time * 61);
        const length = (.073 + power * .92) * pulse;
        flare.opacity = (.6 + .41 * power) * pulse;
        jet.opacity = .24 + power * .38;
        ions.opacity = Math.min(1, power);
        for (const halo of halos) halo.scale.setScalar((1.28 + power * .88) * pulse);
        for (const nozzle of jets) nozzle.scale.z = length;
        for (let i = 0; i < positions.count; i++) {
            const t = (time * (1.4 + (i % 7) * .15) + i * .618034) % 1;
            const r = (.12 + (i % 5) * .025) * (1 + t * .74);
            positions.setXYZ(i, (i % 2 ? 1.105 : -1.105) + Math.cos(i * 3.73) * r,
                -.01 + Math.sin(i * 3.73) * r, 2.82 + t * length * 1.48);
        }
        positions.needsUpdate = true;
    };
    ship.userData.animate(0, 0, false);
    return ship;
}
