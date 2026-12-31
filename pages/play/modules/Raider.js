// Local +Z points at the target. Each frame type owns one immutable set of buffers.
export function createRaiderFactory(T) {
    const metal = (color, emissive) => new T.MeshStandardMaterial({
        color, emissive, metalness: .48, roughness: .32, flatShading: true
    });
    const graphite = metal(0x171929, 0x020204);
    const armor = metal(0xb30508, 0x340001);
    const steel = metal(0x586176, 0x070810);
    const gold = metal(0xff920c, 0x461600);
    const plasma = new T.MeshBasicMaterial({ color: 0xff0205 });
    const hot = new T.MeshBasicMaterial({ color: 0xffc7a6 });
    const flare = new T.MeshBasicMaterial({
        vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false
    });
    const glow = new T.RingGeometry(0, 1, 32, 16);
    const positions = glow.attributes.position;
    const colors = [];
    for (let i = 0; i < positions.count; i++) {
        const r = Math.hypot(positions.getX(i), positions.getY(i));
        const strength = Math.pow(Math.max(0, 1 - r), 3);
        colors.push(strength, .025 * strength, .009 * strength);
    }
    glow.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const lens = new T.OctahedronGeometry(1, 1);

    function build(boss) {
        const batches = new Map();
        const trim = boss ? gold : steel;
        // A station is [z, x, y, half-width, half-height]. Cross sections
        // stay counterclockwise even when the station centers are mirrored.
        function panel(material, rows, sides = 8, angle = Math.PI / 8) {
            if (!batches.has(material)) batches.set(material, []);
            const vertices = batches.get(material);
            const rings = rows.map(([z, x, y, w, h]) =>
                Array.from({ length: sides }, (_, i) => {
                    const a = angle + i * Math.PI * 2 / sides;
                    return [x + w * Math.cos(a), y + h * Math.sin(a), z];
                }));
            const start = rings[0], end = rings[rings.length - 1];
            for (let i = 2; i < sides; i++) {
                vertices.push(...start[0], ...start[i], ...start[i - 1],
                    ...end[0], ...end[i - 1], ...end[i]);
            }
            for (let i = 1; i < rings.length; i++) {
                const a = rings[i - 1], b = rings[i];
                for (let j = 0; j < sides; j++) {
                    const k = (j + 1) % sides;
                    vertices.push(...a[j], ...a[k], ...b[k], ...a[j], ...b[k], ...b[j]);
                }
            }
        }
        const tube = (mat, x, y, rows) =>
            panel(mat, rows.map(([z, r]) => [z, x, y, r, r]), 12, 0);

        // A deep, stepped socket around the exposed reactor.
        tube(graphite, 0, 0, [[-1.6,.59],[-.65,1.08],[.64,1.01],[1.02,.75]]);
        tube(armor, 0, 0, [[-.93,.98],[-.44,1.17],[.4,1.11],[.82,.92]]);
        tube(trim, 0, 0, [[.81,.94],[.93,.89],[1.03,.82]]);
        tube(graphite, 0, 0, [[1.02,.75],[1.14,.72]]);
        tube(plasma, 0, 0, [[1.13,.61],[1.24,.59],[1.39,.4]]);
        tube(plasma, 0, 0, [[-1.76,.42],[-1.59,.48]]);
        tube(hot, 0, 0, [[-1.8,.26],[-1.75,.31]]);

        for (const s of [-1, 1]) {
            // Shoulder nacelles support forward-swept upper and lower mandibles.
            panel(graphite, [[-1.32,s*1.52,0,.43,.48],[-.6,s*1.29,0,.86,.69],
                [.36,s*1.51,0,.83,.5],[1.04,s*1.73,0,.33,.31]]);
            tube(trim,s*1.52,0,[[-1.52,.38],[-1.24,.48]]);
            tube(plasma,s*1.52,0,[[-1.7,.31],[-1.51,.34]]);
            tube(hot,s*1.52,0,[[-1.74,.17],[-1.69,.2]]);
            tube(plasma,s*1.73,0,[[1.03,.21],[1.09,.19]]);
            for (const v of [-1, 1]) {
                const blade = (mat, rows) => panel(mat,
                    rows.map(([z,x,y,w,h]) => [z,s*x,v*y,w,h]), 4, 0);
                blade(armor, [[-1.18,1.44,.32,.28,.18],[-.26,1.94,.48,1.03,.52],
                    [.45,2.52,.65,.68,.5],[1.08,2.65,.96,.46,.39],
                    [1.95,2.24,1.71,.045,.045]]);
                blade(trim, [[-.3,2.8,.48,.19,.12],[.45,3.04,.65,.17,.16],
                    [1.08,2.99,.96,.14,.12],[1.85,2.34,1.63,.036,.034]]);
                blade(plasma, [[.12,1.59,.57,.12,.1],[.6,1.88,.72,.16,.13],
                    [1.1,2.24,.97,.15,.13],[1.87,2.22,1.65,.046,.045]]);
                if (boss) {
                    // Four gilded lances and a vertical crown frame the command hull.
                    blade(graphite,[[-1.4,.74,.66,.28,.21],[-.7,1.2,1.08,.45,.44],
                        [.73,1.41,1.21,.31,.29],[1.89,1.21,1.36,.18,.17]]);
                    blade(gold,[[-.7,1.21,1.37,.23,.17],[.6,1.4,1.42,.22,.16],
                        [1.9,1.21,1.41,.2,.16],[2.43,.95,1.5,.025,.025]]);
                    tube(plasma,s*1.21,v*1.36,[[1.89,.12],[1.98,.09]]);
                }
            }
            if (boss) {
                panel(armor,[[-1.92,0,s*1.89,.06,.055],[-.78,0,s*1.34,.52,.56],
                    [.37,0,s*1.09,.54,.42],[1.22,0,s*1.12,.19,.16]]);
                panel(gold,[[.31,0,s*1.41,.42,.13],[1.23,0,s*1.2,.22,.11],
                    [1.55,0,s*.99,.03,.035]],4,0);
            }
        }
        return Array.from(batches, ([material, data]) => {
            const geometry = new T.BufferGeometry();
            geometry.setAttribute('position', new T.Float32BufferAttribute(data, 3));
            geometry.computeVertexNormals();
            geometry.computeBoundingSphere();
            return [geometry, material];
        });
    }

    const frames = new Map();
    return (boss = false) => {
        if (!frames.has(boss)) frames.set(boss, build(boss));
        const ship = new T.Group();
        ship.name = boss ? 'Regent' : 'Pincer';
        if (boss) ship.scale.setScalar(3.12);
        for (const [geometry, material] of frames.get(boss)) {
            ship.add(new T.Mesh(geometry, material));
        }
        const eye = new T.Mesh(lens, hot);
        const halo = new T.Mesh(glow, flare);
        eye.position.z = 1.4;
        halo.position.z = 1.62;
        ship.add(eye, halo);
        const phase = ship.id * 2.4;
        ship.userData.animate = (timeSec, hit01 = 0, charge01 = 0) => {
            const pulse = Math.sin(timeSec * 5 + phase);
            const opening = .16 + .035 * pulse + .35 * charge01 + .68 * hit01;
            eye.scale.set(opening, .39 + .15 * charge01 + .46 * hit01, .19);
            eye.rotation.z = .12 * pulse + charge01 * Math.PI * .5;
            halo.scale.setScalar(1.38 + .13 * pulse + 1.42 * charge01 + 2.05 * hit01);
        };
        ship.userData.animate(0);
        return ship;
    };
}
