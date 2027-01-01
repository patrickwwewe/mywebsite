/* One indexed ribbon batch for the entire volley, including forked streamers. */
export function createArcs(T, parent) {
    const slots = 18, lifetime = .24;
    // At most 32 main segments, five 8-segment forks and three 4-segment twigs.
    const maxPoints = 33 + 5*9 + 3*5;
    const pool = Array.from({length:slots}, () => ({
        age:lifetime, count:0,
        points:Array.from({length:maxPoints}, () => ({
            pos:new T.Vector3(), drift:new T.Vector3(), width:0, level:0, start:false, end:false
        }))
    }));
    const geometry = new T.BufferGeometry();
    const vertices = new T.InterleavedBuffer(new Float32Array(slots*maxPoints*2*11),11);
    vertices.setUsage(T.DynamicDrawUsage);
    for (const [name,size,offset] of [
        ['position',3,0], ['beforePoint',3,3], ['afterPoint',3,6], ['profile',2,9]
    ]) geometry.setAttribute(name,new T.InterleavedBufferAttribute(vertices,size,offset));
    const indices = new T.BufferAttribute(new Uint16Array(slots*maxPoints*6),1);
    indices.setUsage(T.DynamicDrawUsage);
    geometry.setIndex(indices);
    geometry.setDrawRange(0,0);

    const material = new T.ShaderMaterial({
        transparent:true, depthWrite:false, side:T.DoubleSide,
        blending:T.AdditiveBlending, toneMapped:false,
        vertexShader:`
            attribute vec3 beforePoint, afterPoint;
            attribute vec2 profile;
            varying float side, power;
            vec2 normalTo(vec3 a, vec3 b) {
                vec2 d = b.xy*(-a.z) - a.xy*(-b.z);
                return vec2(-d.y,d.x) / max(length(d),.000001);
            }
            void main() {
                vec3 p = (modelViewMatrix * vec4(position,1.)).xyz;
                vec3 a = (modelViewMatrix * vec4(beforePoint,1.)).xyz;
                vec3 b = (modelViewMatrix * vec4(afterPoint,1.)).xyz;
                vec2 u = normalTo(a,p), v = normalTo(p,b);
                // Shared, bounded joins keep the filament continuous at sharp bends.
                vec2 n = u+v;
                if (dot(n,n)<.0001) n = u;
                n /= max(length(n),.00001);
                n /= max(.66,max(dot(n,u),dot(n,v)));
                p.xy += n * profile.x * max(.64, -.013*p.z);
                side = sign(profile.x);
                power = profile.y * smoothstep(.35,2.,-p.z);
                gl_Position = projectionMatrix * vec4(p,1.);
            }`,
        fragmentShader:`
            varying float side, power;
            void main() {
                float d = abs(side);
                float core = 1.-smoothstep(.035,.16,d);
                float plasma = 1.-smoothstep(.04,.40,d);
                float halo = (1.-d)*(1.-d);
                vec3 rgb = vec3(.015,.23,.70)*halo + vec3(.10,.74,1.)*plasma
                         + vec3(1.,.98,.93)*core;
                gl_FragColor = vec4(rgb,power);
            }`
    });
    const batch = new T.Mesh(geometry,material);
    batch.name = 'Chain lightning';
    batch.frustumCulled = batch.visible = false;
    batch.renderOrder = 5;
    parent.add(batch);

    const axis = new T.Vector3(), u = new T.Vector3(), v = new T.Vector3();
    const tip = new T.Vector3(), twig = new T.Vector3();
    const tau = 2*Math.PI;
    let cursor = 0;
    function path(arc,from,to,steps,level,spread) {
        const points = arc.points, first = arc.count;
        arc.count += steps+1;
        points[first].pos.copy(from);
        points[first+steps].pos.copy(to);
        // Midpoint displacement at progressively finer scales, fixed for this strike.
        for (let half=steps/2; half>=1; half/=2) {
            for (let i=first+half; i<first+steps; i+=2*half) {
                const angle = Math.random()*tau, r = spread*(.38+.62*Math.random());
                points[i].pos.lerpVectors(points[i-half].pos,points[i+half].pos,.5)
                    .addScaledVector(u,r*Math.cos(angle)).addScaledVector(v,r*Math.sin(angle));
            }
            spread *= .59;
        }
        for (let i=0; i<=steps; i++) {
            const point = points[first+i], t = i/steps;
            point.start = i===0;
            point.end = i===steps;
            point.level = level;
            point.width = (level===0 ? 1.14-.42*t : (level===1 ? .63 : .36)*(1-.91*t))
                * (.91+.18*Math.random());
            const angle = Math.random()*tau;
            const r = point.start || point.end ? 0 : spread*.85;
            point.drift.copy(u).multiplyScalar(r*Math.cos(angle)).addScaledVector(v,r*Math.sin(angle));
        }
        return first;
    }

    function strike(from,to) {
        const length = axis.subVectors(to,from).length();
        if (!(length>.001)) return;
        axis.divideScalar(length);
        if (Math.abs(axis.y)<.9) u.set(0,1,0);
        else u.set(1,0,0);
        u.cross(axis).normalize();
        v.crossVectors(axis,u);
        const arc = pool[cursor];
        cursor = (cursor+1)%slots;
        arc.age = arc.count = 0;
        const steps = length<14 ? 8 : length<55 ? 16 : 32;
        const forks = steps===8 ? 2 : steps===16 ? 3 : 5;
        const spread = Math.min(length*.087,Math.sqrt(length)*.83);
        path(arc,from,to,steps,0,spread);
        const phase = Math.random()*tau;
        for (let i=0; i<forks; i++) {
            const root = arc.points[Math.floor(steps*(i+.55+.35*Math.random())/forks)];
            const angle = phase+i*2.4+.55*Math.random();
            const r = spread*(.75+Math.random());
            tip.copy(root.pos).addScaledVector(axis,r*(.5+Math.random()))
                .addScaledVector(u,r*Math.cos(angle)).addScaledVector(v,r*Math.sin(angle));
            const branch = path(arc,root.pos,tip,8,1,r*.24);
            arc.points[branch].drift.copy(root.drift);
            if (i%2===0) {
                const joint = arc.points[branch+4];
                twig.copy(joint.pos).addScaledVector(axis,r*.36)
                    .addScaledVector(u,r*.48*Math.cos(angle+1.4))
                    .addScaledVector(v,r*.48*Math.sin(angle+1.4));
                const start = path(arc,joint.pos,twig,4,2,r*.11);
                arc.points[start].drift.copy(joint.drift);
            }
        }
    }

    const p = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3();
    function update(dt,camera,reduced) {
        let count = 0, index = 0;
        for (const arc of pool) {
            if (arc.age>=lifetime) continue;
            arc.age += dt;
            if (arc.age>=lifetime) continue;
            const t = arc.age/lifetime;
            const motion = reduced ? 0 : Math.sin(t*Math.PI);
            const fade = (1-t*t)*(1-t)*(reduced ? .68 : 1.26);
            for (let i=0; i<arc.count; i++) {
                const point = arc.points[i];
                if (reduced && point.level===2) continue;
                const prev = point.start ? point : arc.points[i-1];
                const next = point.end ? point : arc.points[i+1];
                p.copy(point.pos).addScaledVector(point.drift,motion);
                a.copy(prev.pos).addScaledVector(prev.drift,motion);
                b.copy(next.pos).addScaledVector(next.drift,motion);
                const power = fade*(1-point.level*.22)*(1-t*point.level*.48);
                const width = point.width*(1-.38*t);
                for (let side=-1; side<=1; side+=2) {
                    const j = count++*11;
                    p.toArray(vertices.array,j);
                    a.toArray(vertices.array,j+3);
                    b.toArray(vertices.array,j+6);
                    vertices.array[j+9] = side*width;
                    vertices.array[j+10] = power;
                }
                if (!point.end) {
                    const k = count-2, dst = indices.array;
                    dst[index++] = k;
                    dst[index++] = k+1;
                    dst[index++] = k+2;
                    dst[index++] = k+2;
                    dst[index++] = k+1;
                    dst[index++] = k+3;
                }
            }
        }
        batch.visible = index>0;
        geometry.setDrawRange(0,index);
        if (index) {
            vertices.updateRange.count = count*11;
            indices.updateRange.count = index;
            vertices.needsUpdate = indices.needsUpdate = true;
        }
    }
    function reset() {
        for (const arc of pool) arc.age = lifetime;
        cursor = 0;
        geometry.setDrawRange(0,0);
        batch.visible = false;
    }
    return {strike,update,reset};
}
