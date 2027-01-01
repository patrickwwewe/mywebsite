// Local Z is the flight axis. The torus leaves a ten-metre clear radius.
export function createFluxRing(T) {
    const ring = new T.Group();
    ring.name = 'Energiering';
    const uniforms = { phase: { value: 0 }, urgency: { value: 0 } };
    const palette = `
        uniform float phase, urgency;
        varying vec2 plane;
        vec3 plasma() {
            return mix(vec3(.015,.87,1.), vec3(1.,.32,.055), urgency);
        }
        vec3 edge() {
            return mix(vec3(.035,.26,.95), vec3(.96,.075,.02), urgency);
        }`;

    // A solid tube keeps the target legible on a grazing approach.
    const tube = new T.Mesh(new T.TorusGeometry(10.5, .5, 16, 192), new T.ShaderMaterial({
        uniforms, toneMapped: false,
        vertexShader: `
            varying vec2 plane;
            varying float turn;
            varying vec3 face, eye;
            void main() {
                plane = position.xy;
                turn = uv.x;
                face = normalMatrix * normal;
                vec4 p = modelViewMatrix * vec4(position,1.);
                eye = -p.xyz;
                gl_Position = projectionMatrix * p;
            }`,
        fragmentShader: palette + `
            varying float turn;
            varying vec3 face, eye;
            void main() {
                float r = length(plane) - 10.5;
                float d = abs(r);
                float rim = 1. - max(0.,dot(normalize(face),normalize(eye)));
                float rail = 1. - smoothstep(.025,.088,abs(d-.35));
                float channel = 1. - smoothstep(.12,.29,d);
                // Twelve chevrons and a counter-rotating series of rail lights.
                float arc = fract(12.*(turn-phase) - .16*d);
                float arrow = 1. - smoothstep(.042,.065,abs(arc-.5));
                float dash = smoothstep(.34,.38,fract(24.*turn+7.*phase));
                vec3 rgb = edge()*(.37+.65*rim*rim) + plasma()*(.22+.78*channel);
                rgb += rail*mix(plasma(),vec3(.86,1.,1.),dash);
                rgb += vec3(.96,1.,1.)*arrow*(1.-smoothstep(.31,.44,d));
                gl_FragColor = vec4(rgb,1.);
            }`
    }));
    ring.add(tube);

    // Only the narrow annulus is shaded. No texture or bloom pass is needed.
    const halo = new T.Mesh(new T.RingGeometry(8.7, 12.3, 192), new T.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false, toneMapped: false,
        side: T.DoubleSide, blending: T.AdditiveBlending,
        vertexShader: `
            varying vec2 plane;
            void main() {
                plane = position.xy;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
            }`,
        fragmentShader: palette + `
            void main() {
                float d = max(0., abs(length(plane)-10.5)-.49);
                float fade = 1.-smoothstep(.42,1.29,d);
                vec3 rgb = plasma()*.49*exp(-5.*d) + edge()*.28*exp(-2.*d);
                gl_FragColor = vec4(rgb,fade);
            }`
    }));
    ring.add(halo);

    ring.userData.animate = (time, remaining = 10, reduced = false) => {
        const late = Math.min(1, Math.max(0, 1 - remaining / 2));
        uniforms.urgency.value = late * (2 - late);
        uniforms.phase.value = reduced ? 0 : (time * .043 + .072 * late * late) % 1;
    };
    return ring;
}
