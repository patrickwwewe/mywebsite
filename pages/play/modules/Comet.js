/* Local +Z points into flight. The wake shares the core's clock and hit pulse. */
export function createComet(T) {
    const comet = new T.Group();
    comet.name = 'Plasma-Komet';
    const uniforms = { clockSec: { value: 0 }, impact: { value: 0 } };
    const glow = {
        uniforms, transparent: true, depthWrite: false, toneMapped: false,
        side: T.DoubleSide, blending: T.AdditiveBlending
    };

    // Displace by direction so neighbouring facets keep identical common edges.
    const rock = new T.IcosahedronGeometry(1, 7);
    const vertices = rock.attributes.position;
    for (let i = 0; i < vertices.count; ++i) {
        const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
        const r = 4.85 + .31 * Math.sin(6*x + 3*z) * Math.cos(7*y - z)
            + .23 * Math.cos(13*z - 8*y + x) + .13 * Math.sin(31*x + 23*y + 17*z);
        vertices.setXYZ(i, r*x, r*y, r*z);
    }
    rock.computeVertexNormals();
    const core = new T.Mesh(rock, new T.ShaderMaterial({
        uniforms, toneMapped: false,
        vertexShader: `
            varying vec3 localPos, face, eye;
            void main() {
                localPos = position;
                face = normalMatrix * normal;
                vec4 p = modelViewMatrix * vec4(position,1.);
                eye = -p.xyz;
                gl_Position = projectionMatrix * p;
            }`,
        fragmentShader: `
            uniform float clockSec, impact;
            varying vec3 localPos, face, eye;
            void main() {
                vec3 n = normalize(face);
                float facing = max(dot(n,normalize(eye)),0.);
                float light = dot(n,vec3(-.44,.76,.47));
                vec3 p = localPos;
                float vein = sin(2.4*p.x + sin(3.*p.z)) + cos(2.7*p.y - .54*p.z)
                           + .47*sin(4.*p.z + p.x + clockSec);
                float heat = 1.-smoothstep(.02,.24,abs(vein));
                vec3 rgb = mix(vec3(.12,.02,.22),vec3(.66,.34,.92),
                               smoothstep(-.35,1.14,light*.68 + facing*.54));
                rgb += vec3(.99,.88,.71)*heat + vec3(.53,.43,.65)*pow(1.-facing,3.);
                gl_FragColor = vec4(rgb + impact*vec3(.62,.85,.58),1.);
            }`
    }));
    comet.add(core);

    const corona = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
        ...glow,
        vertexShader: `
            uniform float clockSec, impact;
            varying vec2 uvGlow;
            void main() {
                uvGlow = position.xy;
                vec4 center = modelViewMatrix[3];
                center.xy += position.xy*(16. + .24*sin(clockSec*3.) + impact*3.);
                gl_Position = projectionMatrix * center;
            }`,
        fragmentShader: `
            uniform float impact;
            varying vec2 uvGlow;
            void main() {
                float d = length(uvGlow);
                float falloff = max(0.,1.-d);
                vec3 rgb = vec3(.72,.055,1.)*pow(falloff,3.)*1.17
                         + vec3(.84,.24,.71)*exp(-22.*abs(d-.297));
                gl_FragColor = vec4(rgb*(1.+impact),1.);
            }`
    }));
    comet.add(corona);

    // Batch the broad plasma streams and the fine lightning into one draw.
    let seed = 1279;
    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }
    const coords = [], stream = [], indices = [];
    for (let k = 0; k < 13; ++k) {
        const arc = k >= 4;
        const steps = arc ? 64 : 48;
        const length = k === 0 ? 42 : 22 + random()*20;
        const width = arc ? .19 + random()*.21 : k === 0 ? 6.7 : 3.8;
        for (let i = 0; i <= steps; ++i) {
            const j = coords.length / 3;
            const jitter = arc ? random()-.5 : 0;
            for (const side of [-1, 1]) {
                coords.push(side, i/steps, jitter);
                stream.push(k, length, width);
            }
            if (i) indices.push(j-2,j-1,j, j,j-1,j+1);
        }
    }
    const strips = new T.BufferGeometry();
    strips.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
    strips.setAttribute('stream', new T.Float32BufferAttribute(stream, 3));
    strips.setIndex(indices);
    strips.boundingSphere = new T.Sphere(new T.Vector3(0,0,-20), 27);
    const wake = new T.Mesh(strips, new T.ShaderMaterial({
        ...glow,
        vertexShader: `
            attribute vec3 stream;
            uniform float clockSec;
            varying vec4 flow;
            void main() {
                float k = stream.x, t = position.y;
                float arc = step(3.5,k);
                float phase = 2.4*k + t*(5.+.23*k) - clockSec*1.8;
                float wave = sin(t*21. - clockSec*4. + k);
                float radius = (k < .5 ? 0. : mix(2.45,4.8,arc))*(1.-.52*t)
                             + .72*wave + position.z*sin(phase*3.)*1.35;
                vec2 offset = radius*vec2(cos(phase),sin(phase));
                offset += t*vec2(2.2*sin(7.*t-clockSec),1.6*cos(9.*t-clockSec));
                vec3 p = (modelViewMatrix*vec4(offset,2.-t*(stream.y+2.),1.)).xyz;
                vec3 axis = modelViewMatrix[2].xyz;
                vec2 tangent = axis.xy*(-p.z) + p.xy*axis.z;
                vec2 across = length(tangent) > .0001 ?
                    normalize(vec2(-tangent.y,tangent.x)) : vec2(1.,0.);
                float width = max(stream.z,-p.z*.0019)*(1.-.81*t);
                p.xy += position.x*width*across;
                // Keep the nucleus legible when pursuing directly through the wake.
                float view = length(cross(normalize(p),normalize(axis)));
                flow = vec4(position.x,t,k,smoothstep(.02,.43,view)*smoothstep(1.,6.,-p.z));
                gl_Position = projectionMatrix*vec4(p,1.);
            }`,
        fragmentShader: `
            varying vec4 flow;
            uniform float clockSec, impact;
            void main() {
                float t = flow.y, k = flow.z;
                float arc = step(3.5,k);
                float a = abs(flow.x);
                float edge = max(0.,1.-a);
                float pulse = .8+.2*sin(t*34.-clockSec*6.+k*3.);
                float fade = (1.-smoothstep(.12,1.,t))*smoothstep(0.,.08,t);
                vec3 hue = mix(vec3(.34,.055,1.),vec3(1.,.064,.56),.5+.5*cos(k*2.+t*5.));
                vec3 light = hue*edge*edge + vec3(.66,.53,.9)*exp(-a*9.)*(1.-t);
                gl_FragColor = vec4(light*(1.+impact*.48),fade*pulse*mix(.58,1.,arc)*flow.w);
            }`
    }));
    comet.add(wake);

    const dust = new T.BufferGeometry();
    const seeds = Array.from({ length: 3*156 }, random);
    dust.setAttribute('position', new T.Float32BufferAttribute(seeds,3));
    dust.boundingSphere = strips.boundingSphere.clone();
    const sparks = new T.Points(dust, new T.ShaderMaterial({
        ...glow,
        vertexShader: `
            uniform float clockSec, impact;
            varying vec3 colorSpark;
            void main() {
                float t = fract(position.x + clockSec*(.32+.41*position.z));
                float a = 6.283*position.y + t*1.6;
                float r = 4.+position.z*(1.7+6.*t);
                vec3 p = vec3(r*cos(a),r*sin(a),3.-44.*t);
                vec4 eye = modelViewMatrix*vec4(p,1.);
                gl_Position = projectionMatrix*eye;
                gl_PointSize = clamp((260.+position.y*440.)/max(1.,-eye.z),2.,18.);
                colorSpark = mix(vec3(.5,.32,1.),vec3(1.,.39,.75),position.z)
                           * smoothstep(0.,.09,t)*(1.-t)*(1.3+impact)*smoothstep(1.,5.,-eye.z);
            }`,
        fragmentShader: `
            varying vec3 colorSpark;
            void main() {
                vec2 d = gl_PointCoord*2.-1.;
                gl_FragColor = vec4(colorSpark,1.-smoothstep(.0,1.,dot(d,d)));
            }`
    }));
    comet.add(sparks);

    comet.userData.animate = (timeSec, hit01 = 0, reducedMotion = false) => {
        const t = timeSec * (reducedMotion ? .15 : 1);
        uniforms.clockSec.value = t;
        uniforms.impact.value = reducedMotion ? hit01*.42 : hit01;
        core.rotation.set(.29*t, .47*t, -.16*t);
    };
    return comet;
}
