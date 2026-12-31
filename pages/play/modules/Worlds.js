// Surface detail stays in local coordinates. Lighting and eclipses use world space.
const vertex = `
varying vec3 localPos, worldPos;
void main() {
    localPos = position;
    worldPos = (modelMatrix * vec4(position, 1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.);
}`;

const common = `
varying vec3 localPos, worldPos;
uniform vec3 center, axis, haze;
uniform float radius, seconds;
const vec3 source = vec3(0., 40., -280.);
const vec3 sunlight = vec3(1.48, 1.09, .78);

float hash(vec3 p) {
    p = fract(p * vec3(.1031, .1030, .0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
}
float noise3d(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    vec3 e = vec3(1.,0.,0.);
    return mix(mix(mix(hash(i),hash(i+e.xyy),f.x),
                   mix(hash(i+e.yxy),hash(i+e.xxy),f.x),f.y),
               mix(mix(hash(i+e.yyx),hash(i+e.xyx),f.x),
                   mix(hash(i+e.yxx),hash(i+1.),f.x),f.y),f.z);
}
float fbm(vec3 p) {
    float v = 0., a = .51;
    for (int i=0; i<6; i++) {
        v += a * noise3d(p);
        p = p.yzx * 2.09 + 7.7;
        a *= .5;
    }
    return v;
}
float rings(float r) {
    float bands = .5 + .21*sin(77.*r) + .13*sin(211.*r) + .1*sin(459.*r);
    float gap = smoothstep(.018,.03,abs(r-1.64)) * smoothstep(.003,.011,abs(r-1.82));
    return (.43+.55*bands) * gap * smoothstep(1.16,1.36,r)
        * (1.-smoothstep(1.86,1.9,r)) * (1.-.33*smoothstep(1.62,1.66,r));
}`;

const ocean = `
    float land = fbm(p*3.1 + 1.6*fbm(p*5.));
    float shore = smoothstep(.536,.55,land);
    float ice = smoothstep(.79,.94,abs(p.y) + .28*(land-.48));
    vec3 water = mix(vec3(.006,.041,.15), vec3(.025,.34,.41), smoothstep(.47,.55,land));
    vec3 rock = mix(vec3(.23,.18,.09), vec3(.043,.13,.073),smoothstep(.54,.62,land));
    rock *= .48 + fbm(p*65.);
    albedo = mix(mix(water,rock,shore),vec3(.76,.87,.96),ice);
    vec3 q = p;
    float a = seconds*.008 + .23*sin(5.*p.y);
    q.xz = mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
    float eddies = fbm(q*5.);
    float clouds = smoothstep(.42,.69,fbm(q*vec3(7.,15.,7.) + 2.4*eddies)
        + .28*(eddies-.5));
    albedo = mix(albedo, vec3(.94,.97,1.), clouds*.94);
    gleam = (1.-shore)*(1.-ice)*(1.-clouds)*1.6*pow(max(0.,dot(N,normalize(L+V))),155.);
`;

const giant = `
    float swirl = fbm(p * vec3(5.,22.,5.) + .47*fbm(p*14.));
    float latitude = p.y + .053*(swirl-.5);
    float band = .46 + .23*sin(31.*latitude) + .16*sin(68.*latitude)
        + .08*sin(175.*latitude) + .48*(swirl-.5);
    albedo = mix(vec3(.18,.069,.032),vec3(.89,.71,.46),smoothstep(.06,.89,band));
    albedo *= .83 + .31*noise3d(p*vec3(19.,380.,19.));
    float incidence = dot(axis,L);
    if (abs(incidence) > .001) {
        float t = -dot(N,axis)/incidence;
        if (t > 0.) visibility -= rings(length(N+t*L))*.88;
    }
`;

const moon = `
float crater(vec2 p) {
    vec3 cell = vec3(floor(p),17.);
    vec2 delta = fract(p)-.5 + .23*(vec2(hash(cell),hash(cell+5.))-.5);
    float size = .05 + .26*hash(cell+12.);
    float d = length(delta)/size;
    return size*(.36*exp(-48.*(d-1.)*(d-1.)) - .71*max(0.,1.-d*d));
}
float basins(vec3 p, vec3 weights) {
    return dot(weights,vec3(crater(p.yz),crater(p.zx),crater(p.xy)));
}`;

const lunarSurface = `
    vec3 weights = pow(abs(p),vec3(8.));
    weights /= dot(weights,vec3(1.));
    float dust = fbm(p*7.);
    float h = basins(p*4.2,weights) + .4*basins(p*14.,weights) + .24*dust;
    vec3 relief = N*(1.+.105*h);
    vec3 face = cross(dFdx(relief),dFdy(relief));
    if (dot(face,face)>1.e-20) N = normalize(mix(N,normalize(face),.42));
    albedo = vec3(.46,.43,.41)*(.18 + dust + .37*noise3d(p*160.) + h);
`;

function surface(body) {
    return common + (body === lunarSurface ? moon : '') + `
void main() {
    vec3 p = normalize(localPos), N = normalize(worldPos-center);
    vec3 L = normalize(source-worldPos), V = normalize(cameraPosition-worldPos);
    vec3 albedo;
    float visibility = 1., gleam = 0.;
    ` + body + `
    float incidenceLight = dot(N,L);
    float day = max(0.,incidenceLight);
    float rim = pow(1.-clamp(dot(N,V),0.,1.),3.);
    vec3 color = (albedo*day + gleam*smoothstep(0.,.1,day))*sunlight*visibility;
    color += albedo*vec3(.016,.029,.056) + vec3(.017,.041,.079)*rim;
    color += haze*rim*(.07 + 1.6*smoothstep(-.2,.65,incidenceLight))*visibility;
    gl_FragColor = vec4(color,1.);
    #include <encodings_fragment>
}`;
}

const ringFragment = common + `
void main() {
    vec3 L = normalize(source-worldPos);
    vec3 d = (worldPos-center)/radius;
    float opacity = rings(length(d));
    float eclipse = length(d + L*max(0.,-dot(d,L)));
    vec3 tint = mix(vec3(.41,.27,.15),vec3(.83,.71,.57),opacity);
    vec3 color = tint*(vec3(.04,.06,.10) + sunlight*.77*smoothstep(.97,1.03,eclipse));
    gl_FragColor = vec4(color,opacity);
    #include <encodings_fragment>
}`;

const atmosphere = common + `
void main() {
    vec3 V = normalize(cameraPosition-worldPos);
    vec3 d = (worldPos-center)/radius;
    vec3 tangent = d - V*dot(d,V);
    float height = max(0.,length(tangent)-1.);
    float sun = dot(normalize(tangent),normalize(source-worldPos));
    float fade = exp(-85.*height)*(1.-smoothstep(.035,.06,height));
    gl_FragColor = vec4(haze,.68*fade*(.12 + smoothstep(-.31,.53,sun)));
    #include <encodings_fragment>
}`;

export function createWorlds(THREE) {
    const worlds = new THREE.Group();
    const seconds = { value: 0 };
    const sphere = new THREE.SphereGeometry(1, 128, 80);

    function planet(center, radius, tilt, haze, body) {
        const group = new THREE.Group();
        group.position.set(...center);
        group.rotation.set(...tilt);
        group.scale.setScalar(radius);
        worlds.add(group);
        const uniforms = {
            seconds, radius: { value: radius }, center: { value: group.position },
            axis: { value: new THREE.Vector3(0, 1, 0).applyQuaternion(group.quaternion) },
            haze: { value: new THREE.Vector3(...haze) },
        };
        function add(geometry, fragmentShader, options = {}) {
            const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
                uniforms, vertexShader: vertex, fragmentShader, ...options,
            }));
            group.add(mesh);
            return mesh;
        }
        const globe = add(sphere, surface(body), { extensions: { derivatives: true } });
        if (body !== lunarSurface) {
            add(sphere, atmosphere, {
                side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            }).scale.setScalar(1.06);
        }
        if (body === giant) {
            const disk = new THREE.RingGeometry(1.16, 1.9, 192);
            disk.rotateX(-Math.PI / 2);
            add(disk, ringFragment, { side: THREE.DoubleSide, transparent: true, depthWrite: false });
        }
        return globe;
    }

    const saturn = planet([-580, 112, -830], 100, [.39, 0, -.26], [.62,.34,.16], giant);
    const blue = planet([530, -130, 170], 145, [.11, 0, .32], [.09,.39,.95], ocean);
    const satellite = planet([290, 160, -370], 43, [0, 0, .14], [0,0,0], lunarSurface);
    worlds.userData.animate = time => {
        seconds.value = time;
        saturn.rotation.y = time*.021;
        blue.rotation.y = time*.014;
        satellite.rotation.y = time*.003;
    };
    return worlds;
}
