// Local +Z follows Group.lookAt. Keep the armour, optics and exhaust in three batches.
export function createSeeker(T) {
    const rocket = new T.Group();
    rocket.name = 'Seeker';
    const armour = [], optics = [], exhaust = [];
    const carbon = 0x141923, gunmetal = 0x354258, steel = 0x788699;
    const circle = Array.from({length:12}, (_,i) => {
        const a = i*Math.PI/6;
        return [Math.cos(a),Math.sin(a)];
    });

    // Cross-sections run from tail to tip. Optics and plasma use scalar intensities.
    function shell(batch, rows, angle) {
        const fin = angle !== undefined;
        const cos = Math.cos(angle || 0), sin = Math.sin(angle || 0);
        const rings = rows.map(([z,r,tint,inner,thickness]) => {
            const color = batch === armour ? new T.Color(tint) : new T.Color().setScalar(tint);
            const outline = fin ? [[inner,-thickness],[r,-thickness],[r,thickness],[inner,thickness]]
                : circle.map(([x,y]) => [x*r,y*r]);
            return outline.map(([x,y]) => [x*cos-y*sin,y*cos+x*sin,z,color.r,color.g,color.b]);
        });
        const n = rings[0].length;
        for (let j=1; j<rings.length; j++) {
            const a = rings[j-1], b = rings[j];
            for (let i=0; i<n; i++) {
                const k = (i+1)%n;
                batch.push(...a[i],...a[k],...b[k],...a[i],...b[k],...b[i]);
            }
        }
        const first = rings[0], last = rings[rings.length-1];
        for (let i=1; i<n-1; i++) {
            batch.push(...first[0],...first[i+1],...first[i],...last[0],...last[i],...last[i+1]);
        }
    }

    // Stepped nozzle, two bands of exposed energy and a recessed tracking lens.
    shell(armour,[[-1.96,.49,steel],[-1.84,.5,gunmetal],[-1.52,.41,carbon],
        [-1.34,.57,gunmetal],[-.61,.57,gunmetal],[-.55,.49,carbon],
        [-.29,.49,carbon],[-.22,.59,steel],[.77,.57,gunmetal],
        [.96,.52,carbon],[1.17,.52,carbon],[1.25,.56,steel],[1.73,.41,gunmetal],[1.8,.4,carbon]]);
    shell(optics,[[-.51,.515,1],[-.34,.515,1]]);
    shell(optics,[[.99,.535,1],[1.14,.535,1.3]]);
    shell(optics,[[1.78,.36,1],[1.91,.32,1.4],[2.04,.17,12],[2.05,.13,20]]);
    shell(optics,[[-2,.36,9],[-1.97,.41,1.4]]);
    for (let i=0; i<4; i++) {
        const a = i*Math.PI/2;
        shell(armour,[[-1.94,1.2,carbon,.99,.035],[-1.38,1.13,gunmetal,.44,.102],
            [-.67,.66,steel,.48,.07],[-.61,.56,gunmetal,.5,.04]],a);
        shell(optics,[[-1.92,1.21,.85,1.14,.041],[-1.39,1.14,1.3,1.06,.107]],a);
        shell(armour,[[.02,.66,carbon,.5,.12],[.75,.71,gunmetal,.48,.14],
            [1.32,.62,steel,.45,.095],[1.86,.43,carbon,.34,.045]],a);
    }
    // A long fading sheath surrounds the short white-hot core.
    shell(exhaust,[[-6.9,.012,0],[-3.4,.22,.33],[-1.1,.48,.69],[-.34,.51,.88],[0,.38,1]]);
    shell(exhaust,[[-3.9,.015,0],[-1.12,.18,2.4],[-.46,.27,6],[0,.29,14]]);

    function mesh(data, material) {
        const geometry = new T.BufferGeometry();
        const buffer = new T.InterleavedBuffer(new Float32Array(data),6);
        geometry.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));
        geometry.setAttribute('color',new T.InterleavedBufferAttribute(buffer,3,3));
        if (material.isMeshStandardMaterial) geometry.computeVertexNormals();
        const part = new T.Mesh(geometry,material);
        rocket.add(part);
        return part;
    }
    mesh(armour,new T.MeshStandardMaterial({vertexColors:true,metalness:.4,roughness:.36,flatShading:true}));
    const glow = mesh(optics,new T.MeshBasicMaterial({vertexColors:true}));
    const jet = mesh(exhaust,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
        depthWrite:false,blending:T.AdditiveBlending}));
    jet.position.z = -1.99;
    rocket.userData.animate = (time,reflected=false,reduced=false) => {
        const pulse = reduced ? 0 : .075*Math.sin(time*17)+.04*Math.sin(time*31);
        glow.material.color.setHex(reflected ? 0x20fff4 : 0xff360d).multiplyScalar(1+pulse);
        jet.material.color.copy(glow.material.color);
        jet.scale.z = 1+pulse;
        jet.material.opacity = .83+pulse;
    };
    rocket.userData.animate(0);
    return rocket;
}
