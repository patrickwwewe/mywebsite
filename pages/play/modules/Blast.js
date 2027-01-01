/* One instanced quad batch for beams, hot particles and shock fronts. */
export function createBlasts(T, parent) {
    const capacity = 768;
    const geometry = new T.InstancedBufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute([
        -1,-1,0, 1,-1,0, 1,1,0, -1,1,0
    ], 3));
    geometry.setIndex([0,1,2, 0,2,3]);
    const data = new T.InstancedInterleavedBuffer(new Float32Array(capacity * 12), 12, 1);
    data.setUsage(T.DynamicDrawUsage);
    for (const [name, size, offset] of [
        ['origin',3,0], ['tip',3,3], ['tint',3,6], ['shape',3,9]
    ]) geometry.setAttribute(name, new T.InterleavedBufferAttribute(data, size, offset));

    const material = new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide,
        blending: T.AdditiveBlending, toneMapped: false,
        vertexShader: `
            attribute vec3 origin, tip, tint, shape;
            varying vec2 coord;
            varying vec3 hue;
            varying float mode, strength;
            void main() {
                coord = position.xy;
                hue = tint;
                mode = shape.x;
                vec3 p = (modelViewMatrix * vec4(origin,1.)).xyz;
                float r = shape.y;
                if (mode < 1.5) {
                    // Perpendicular in screen space, even for long, foreshortened rays.
                    vec3 q = (modelViewMatrix * vec4(tip,1.)).xyz;
                    vec2 d = q.xy * (-p.z) - p.xy * (-q.z);
                    vec2 n = length(d) > .00001 ? normalize(vec2(-d.y,d.x)) : vec2(0.,1.);
                    p = mix(p,q,coord.y*.5+.5);
                    p.xy += n * coord.x * max(r,-p.z*(mode < .5 ? .005 : .0026));
                } else if (mode > 3.5) {
                    // A second wave lies almost parallel to the line of sight.
                    p += vec3(coord.x,coord.y*.21,coord.y*-.9777)*r;
                } else {
                    p.xy += coord*r;
                }
                strength = shape.z * smoothstep(.3,1.8,-p.z);
                if (mode > 1.5 && mode < 2.5)
                    strength *= min(1.,max(0.,-p.z)*.36/r);
                gl_Position = projectionMatrix * vec4(p,1.);
            }`,
        fragmentShader: `
            varying vec2 coord;
            varying vec3 hue;
            varying float mode, strength;
            void main() {
                float edge = abs(coord.x);
                float light = 1.;
                if (mode > 2.5) {
                    float d = length(coord);
                    edge = abs(d-.87)*8.;
                    light = .81 + .19*sin(18.*atan(coord.y,coord.x)+d*23.);
                } else if (mode > 1.5) {
                    edge = length(coord);
                } else if (mode > .5) {
                    light = smoothstep(-1.,.72,coord.y)*(1.-smoothstep(.76,1.,coord.y));
                }
                float halo = max(0.,1.-edge);
                float core = 1.-smoothstep(.01,.24,edge);
                vec3 rgb = hue*(halo*halo*.64+core) + vec3(core*core*.57);
                gl_FragColor = vec4(rgb,strength*light);
            }`
    });
    const batch = new T.Mesh(geometry,material);
    batch.name = 'Combat FX';
    batch.frustumCulled = false;
    batch.renderOrder = 4;
    batch.visible = false;
    geometry.instanceCount = 0;
    parent.add(batch);

    const cyan = [0,.9,1], ice = [.16,.49,1], orange = [1,.23,.035];
    const red = [1,.066,.01], gold = [1,.64,.12], stone = [.6,.42,.29];
    const beam = 0, streak = 1, glow = 2, ring = 3, wave = 4;
    const pool = Array.from({length:capacity}, () => ({
        pos:new T.Vector3(), delta:new T.Vector3(), time:0, life:0
    }));
    let cursor = 0, reduced = false;
    function emit(type, pos, color, size, life, power, delay = 0) {
        const fx = pool[cursor];
        cursor = (cursor+1)%capacity;
        fx.pos.copy(pos);
        fx.delta.set(0,0,0);
        fx.type = type;
        fx.color = color;
        fx.size = size;
        fx.time = -delay;
        fx.fresh = true;
        fx.life = life;
        fx.power = power;
        return fx;
    }

    function laser(start,end) {
        emit(beam,start,cyan,.145,.094,1.38).delta.copy(end);
        emit(glow,start,cyan,.72,.082,1.26);
        emit(glow,end,ice,.61,.094,.88);
    }

    function lance(start,end,fired) {
        if(fired) {
            emit(beam,start,orange,3.8,.34,1.34).delta.copy(end);
            emit(glow,start,gold,9,.44,1.22);
        } else {
            // The thin sight line lasts just this frame, even on slow GPUs.
            emit(beam,start,red,.23,.001,.79).delta.copy(end);
        }
    }

    function scatter(v,distance) {
        const z = Math.random()*2-1, angle = Math.random()*Math.PI*2;
        const r = Math.sqrt(1-z*z);
        v.set(r*Math.cos(angle),r*Math.sin(angle),z).multiplyScalar(distance);
    }

    function burst(position,kind) {
        if (kind === 'nova') {
            emit(wave,position,cyan,100,1.18,1.1);
            emit(wave,position,ice,96,1.14,.66,.085);
            emit(ring,position,cyan,100,1.12,.84);
            emit(ring,position,ice,100,1.12,.48,.12);
            emit(glow,position,ice,3.8,.29,.43);
        }
        const boss = kind === 'boss', rock = kind === 'rock', loot = kind === 'loot';
        const comet = kind === 'comet', violet = [.61,.14,1], pink = [1,.28,.84];
        const nova = kind === 'nova', small = kind === 'spark' || loot;
        const radius = boss ? 10 : comet ? 5.2 : rock ? 4 : nova ? 100 : small ? 1 : 3;
        const count = boss ? 118 : comet ? 90 : rock ? 46 : nova ? 64 : loot ? 12 : small ? 8 : 45;
        const life = boss ? 1.58 : comet ? 1.32 : nova ? 1.12 : rock ? 1.25 : loot ? .55 : small ? .32 : .87;
        if (!nova) {
            emit(glow,position,comet ? violet : loot ? gold : orange,radius*(loot ? .68 : 1.6),
                life*.49,loot ? .36 : rock ? .67 : 1.28);
            if (!small) {
                emit(ring,position,comet ? ice : rock ? stone : orange,radius*1.9,life*.7,.78);
                for (let i=0;i<(boss ? 13 : 6);i++) {
                    const puff = emit(glow,position,comet ? (i%2 ? violet : pink) : rock ? stone : i%2 ? red : gold,
                        radius*(.42+Math.random()*.54),life*.58,.74,Math.random()*life*.19);
                    scatter(puff.delta,radius*(.55+Math.random()*.7));
                }
            }
        }
        for (let i=0;i<(reduced ? Math.ceil(count*.42) : count);i++) {
            const color = comet ? (i%2 ? pink : ice) : nova ? (i%2 ? ice : cyan) : loot ? gold :
                rock && i%3 ? stone : i%3 ? orange : gold;
            const size = nova ? .42 : small ? .065 : boss ? .31 : .16;
            const fleck = emit(i%5 ? streak : glow,position,color,
                size*(.55+Math.random())*(i%5 ? 1 : 1.9),life*(.48+Math.random()*.52),
                loot ? .69 : 1.46);
            scatter(fleck.delta,radius*(.54+Math.random()*(nova ? .46 : 1.65)));
        }
    }

    const a = new T.Vector3(), b = new T.Vector3();
    function update(dt,camera,lowMotion) {
        reduced = !!lowMotion;
        let n = 0;
        for (const fx of pool) {
            if (fx.time >= fx.life) continue;
            if (fx.fresh) fx.fresh = false;
            else fx.time += dt;
            if (fx.time < 0 || fx.time >= fx.life) continue;
            const t = fx.time/fx.life, fade = 1-t;
            const progress = 1-fade*fade;
            let size = fx.size, power = fx.power*(reduced ? .56 : 1);
            a.copy(fx.pos);
            if (fx.type === beam) {
                b.copy(fx.delta);
                size *= 1-.47*t;
                power *= 1-t*t;
            } else if (fx.type === streak) {
                b.copy(a).addScaledVector(fx.delta,progress);
                a.addScaledVector(fx.delta,Math.max(0,progress-.18*fade));
                power *= fade;
            } else if (fx.type === glow) {
                a.addScaledVector(fx.delta,progress);
                size *= .68+.32*progress;
                power *= fade*fade;
            } else {
                size *= (.02+.98*progress)/.87;
                power *= 1-t*t;
                // Keep the forward cap of the EMP shell visible from inside it.
                if (fx.type === ring && fx.size === 100) {
                    camera.getWorldDirection(b);
                    a.addScaledVector(b,size*.87*.91);
                    size *= .415;
                }
            }
            const j = n++*12;
            a.toArray(data.array,j);
            b.toArray(data.array,j+3);
            data.array.set(fx.color,j+6);
            data.array[j+9] = fx.type;
            data.array[j+10] = size;
            data.array[j+11] = power;
        }
        batch.visible = n>0;
        geometry.instanceCount = n;
        if (n) {
            data.updateRange.count = n*12;
            data.needsUpdate = true;
        }
    }
    function reset() {
        for (const fx of pool) fx.life = fx.time = 0;
        cursor = geometry.instanceCount = 0;
        batch.visible = false;
    }
    return {laser,lance,burst,update,reset};
}
