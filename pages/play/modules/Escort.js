// Kestrel escort. Local forward is -Z. Batch all panels by lighting model.
export function createEscort(T,side) {
    const drone = new T.Group();
    drone.name = side < 0 ? 'Kestrel Port' : 'Kestrel Starboard';
    const panels = [], lamps = [], jets = [];
    const pearl = 0xe4eff7, steel = 0x637892, graphite = 0x263346;
    const seam = 0x101924, orange = 0xff530e, aqua = 0x21ffdf, ice = 0xd9ffff;
    const bevel = [[1,.42],[.6,1],[-.6,1],[-1,.42],[-1,-.42],[-.6,-1],[.6,-1],[1,-.42]];

    // Each transverse section gives z, half width, half height, lift and lateral offset.
    function skin(batch, tint, x, rows) {
        const color = new T.Color(tint);
        const ring = ([z,w,h,y=0,dx=0]) => bevel.map(([u,v]) => [x+dx+w*u,y+h*v,z]);
        function triangle(a,b,c) {
            for (const p of [a,b,c]) batch.push(...p,color.r,color.g,color.b);
        }
        let a = ring(rows[0]);
        for (let i=1; i<7; i++) triangle(a[0],a[i+1],a[i]);
        for (let j=1; j<rows.length; j++) {
            const b = ring(rows[j]);
            for (let i=0; i<8; i++) {
                const k = (i+1)%8;
                triangle(a[i],a[k],b[k]);
                triangle(a[i],b[k],b[i]);
            }
            a = b;
        }
        for (let i=1; i<7; i++) triangle(a[0],a[i],a[i+1]);
    }

    // Central sensor and raised orange spine.
    skin(panels,graphite,0,[[-1.04,.105,.08],[-.42,.315,.195],[.31,.29,.16],[.73,.14,.09]]);
    skin(panels,pearl,0,[[-.93,.16,.075,.05],[-.36,.32,.165,.075],[.13,.275,.14,.065]]);
    skin(panels,seam,0,[[-1.08,.1,.065],[-1.025,.125,.09]]);
    skin(lamps,aqua,0,[[-1.09,.078,.032],[-1.077,.08,.034]]);
    skin(panels,0x194061,0,[[-.79,.084,.03,.146],[-.42,.17,.105,.223],[-.2,.138,.07,.224]]);
    skin(panels,orange,0,[[-.22,.14,.075,.226],[.09,.123,.064,.186],[.66,.05,.024,.094]]);
    skin(lamps,ice,0,[[.715,.103,.025],[.745,.084,.02]]);

    for (const s of [-1,1]) {
        const x = s*.495;
        // Swept stabilizers and a taller outboard winglet.
        skin(panels,graphite,0,[[-.62,.06,.045,0,s*.22],[-.05,.347,.08,0,s*.52],
            [.34,.433,.056,.03,s*.616],[.49,.117,.038,.06,s*.89]]);
        skin(panels,pearl,0,[[-.26,.064,.042,.044,s*.52],[.08,.174,.059,.069,s*.746],
            [.395,.138,.042,.086,s*.895]]);
        const rise = s === side ? .295 : .17;
        skin(panels,orange,s*.926,[[.04,.03,.032,.066],[.33,.092,rise/2,.087+rise/2,s*.034],
            [.465,.049,.043,.09+rise,s*.05]]);
        skin(lamps,aqua,s*.98,[[.36,.039,.023,.104+rise],[.492,.046,.023,.104+rise]]);
        // Twin engine pods with exposed dark collars and concentric luminous exhausts.
        skin(panels,seam,x,[[-.68,.077,.065],[-.24,.177,.165],[.655,.148,.148]]);
        skin(panels,pearl,x,[[-.596,.118,.123],[-.165,.198,.196],[.19,.186,.188]]);
        skin(panels,orange,x,[[.204,.187,.189],[.29,.185,.184]]);
        skin(panels,steel,x,[[.31,.18,.18],[.48,.172,.172],[.57,.156,.156]]);
        skin(panels,graphite,x,[[.57,.156,.156],[.668,.177,.177]]);
        skin(lamps,aqua,x,[[.669,.146,.146],[.682,.146,.146]]);
        skin(lamps,ice,x,[[.683,.099,.099],[.703,.084,.084]]);
        skin(lamps,aqua,x,[[-.694,.058,.044],[-.676,.063,.052]]);
        skin(jets,0x0dffdb,x,[[0,.133,.133],[.095,.108,.108],[.31,.012,.012]]);
    }

    function mesh(data, material) {
        const geometry = new T.BufferGeometry();
        const buffer = new T.InterleavedBuffer(new Float32Array(data),6);
        geometry.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));
        geometry.setAttribute('color',new T.InterleavedBufferAttribute(buffer,3,3));
        if (material.isMeshStandardMaterial) geometry.computeVertexNormals();
        const part = new T.Mesh(geometry,material);
        part.scale.x = .94;
        drone.add(part);
        return part;
    }
    mesh(panels,new T.MeshStandardMaterial({vertexColors:true,metalness:.32,roughness:.36,flatShading:true}));
    const lights = mesh(lamps,new T.MeshBasicMaterial({vertexColors:true}));
    const plume = mesh(jets,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
        blending:T.AdditiveBlending,depthWrite:false}));
    plume.position.z = .686;
    drone.userData.animate = (timeSec,fire01=0,reducedMotion=false) => {
        const pulse = reducedMotion ? 0 : Math.sin(timeSec*13+side)*.075;
        plume.scale.z = .8+pulse+(reducedMotion ? 0 : fire01*.20);
        plume.material.opacity = .53+pulse+.24*fire01;
        lights.material.color.setScalar(.91+pulse+fire01*.32);
    };
    drone.userData.animate(0);
    return drone;
}
