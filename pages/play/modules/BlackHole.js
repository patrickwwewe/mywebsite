// The sky shader uses a ray in world space. Disc intersections, the curved
// counter-image and the apparent shadow all depend on the pilot's position.
export const CENTER = [0, 40, -280];
export const RADIUS = 54;

const vertexShader = `
varying vec3 vRay;
void main() {
    vRay = position;
    vec4 clip = projectionMatrix * vec4(mat3(viewMatrix)*position, 1.);
    gl_Position = clip.xyww;
}`;

const fragmentShader = `
uniform float clock;
uniform float radius;
uniform vec3 center;
uniform sampler2D dust;
uniform sampler2D turbulence;
varying vec3 vRay;
const float PI = 3.14159265;
float noise(vec2 p) { return texture2D(turbulence, p/256.).r; }

float streams(float r, vec2 arc) {
    // Differential rotation, with radially thin streaks and larger eddies.
    float turn = clock*.52 / pow(max(r,.85),1.5) + r*.68;
    float s = sin(turn), c = cos(turn);
    vec2 v = mat2(c,s,-s,c)*arc;
    float n = noise(v*3.+vec2(4.*r,r));
    float q = r + .042*n + .012*noise(v*5.+vec2(15.*r,2.));
    float a = noise(vec2(8.*q,3.)+v*1.65);
    float b = noise(vec2(45.*q,7.)+v*2.7);
    float d = noise(vec2(164.*q,14.)+v*5.);
    float e = noise(vec2(380.*q,70.)+v*7.);
    return exp((a-.5)*1.32+(b-.5)*.95+(d-.5)*.78+(e-.5)*.44+(n-.5)*1.25);
}
vec3 fire(float x,float u) {
    float f=max(0.,x*(1.-.24*u));
    return vec3(1.-exp(-1.48*f), 1.-exp(-.85*pow(f,1.3)), 1.-exp(-.52*pow(f,1.52)));
}
vec3 nebula(vec3 ray) {
    vec2 uv=vec2(atan(ray.x,-ray.z)/(2.*PI)+.5,asin(clamp(ray.y,-1.,1.))/PI+.5);
    vec3 n=texture2D(dust,uv*vec2(2.,1.5)).rgb;
    float mist=noise(ray.xy*7.+ray.z*3.);
    return n*vec3(1.29,.94,1.46)*(.7+mist*.6)+vec3(.008,.003,.022);
}
void main() {
    vec3 ray=normalize(vRay);
    vec3 e=(cameraPosition-center)/radius;
    float dist=length(e);
    vec3 view=e/dist;
    vec3 normal=normalize(vec3(-.21,1.,.026));
    vec3 right=normalize(cross(normal,view)+vec3(.00001,0.,0.));
    vec3 up=cross(view,right);
    float behind=-dot(e,ray);
    float b=length(cross(ray,e));
    vec2 plane=vec2(dot(ray,right),dot(ray,up))*dist;
    vec2 dir=plane/max(.001,b);
    float tilt=dot(view,normal);
    float h=sign(tilt)*dir.y;
    float facing=smoothstep(-.4,.4,behind);
    float rim=b-1.;
    float bend=facing*.76/(max(1.025,b)*dist);
    vec3 sky=nebula(normalize(ray-bend*(right*dir.x+up*dir.y)));
    if (facing>0.) {
        sky*=1.-facing*(1.-smoothstep(.998,1.006,b));
    }
    float light=0.;
    float offset=0.;
    float aa=clamp(fwidth(b),.002,.027);
    if (b<4.8 && facing>0.) {
        // Ring just outside the shadow and the lensed far side of the disc.
        float arc=clamp(.65+h*.43,.24,1.2);
        float dl=rim/(arc*(1.-.58*abs(tilt)));
        float rear=smoothstep(.02,.096,dl)*exp(-5.3*max(dl,0.));
        if (rear>.0004) light+=rear*streams(2.+dl*4.,dir)*1.8;
        light+=exp(-abs(dl-.092)*27.)*.78+exp(-abs(dl-.058)*74.)*.9;
        light+=exp(-abs(rim)*11.)*.23+exp(-abs(rim)*56.)*.47;
        light+=2.9*exp(-abs(rim)/max(.003,aa*.62));
        light+=.17*exp(-abs(rim-.21)*2.7)*smoothstep(.94,1.13,b);
        light*=facing;
        offset=dir.x;
    }
    // Intersect the actual tilted disc. Sample a thin emitting layer even
    // for a nearly edge-on observer. Occlude material behind the shadow.
    float denom=dot(normal,ray);
    float t=-dot(e,normal)/(abs(denom)<.00001?.00001:denom);
    vec3 p=e+t*ray;
    float r=length(p);
    float nearSide=1.-smoothstep(behind-.18,behind+.18,t);
    if (t>0. && r>1.17 && r<4.55 && (nearSide>.1 || b>1.)) {
        vec2 az=vec2(dot(p,right),dot(p,cross(normal,right)))/r;
        float w=smoothstep(1.17,1.61,r)*(1.-smoothstep(2.4,4.55,r));
        float hot=pow(min(1.,1.66/r),3.65);
        float gas=streams(r,az)*w*hot;
        gas+=.53*exp(-abs(r-1.6)*11.);
        light+=gas*(.075+1.42*nearSide);
        offset=mix(offset,az.x,nearSide);
    }
    // Scattered light from the inner edge. The position is derived from
    // the front intersection of the ray with a sphere of radius 1.65.
    float span=sqrt(max(0.,2.72-b*b));
    float y=dot(normal,e+ray*(behind-span));
    float side=plane.x;
    if (behind-span>0.) {
        float glow=exp(-abs(y)/(.034+.014*abs(side)));
        float spread=exp(-abs(y)*5.);
        float outer=1.-smoothstep(1.53,4.5,b);
        light+=outer*(glow*1.51+spread*.38+exp(-abs(y)*124.)*.84);
        light+=.08*exp(-abs(y)*2.1)*outer;
    }
    vec3 col=sky+fire(light,offset);
    gl_FragColor=vec4(col,1.);
}`;

// Keep the original star model and its orientation independent of camera motion.
// Only runtime placement and point materials change. The GLB stays intact.
export function createBlackHole(THREE, scene, onLoad) {
    const center = new THREE.Vector3(...CENTER);
    const rand = new Uint8Array(256*256*4);
    let seed=3279;
    const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    for (let i=0;i<rand.length;i++) rand[i]=random()*256;
    const noise=new THREE.DataTexture(rand,256,256,THREE.RGBAFormat);
    noise.wrapS=noise.wrapT=THREE.RepeatWrapping;
    noise.magFilter=noise.minFilter=THREE.LinearFilter;
    noise.needsUpdate=true;
    const sky=new THREE.TextureLoader().load(new URL('../art/sky.webp',import.meta.url).href);
    sky.wrapS=sky.wrapT=THREE.MirroredRepeatWrapping;
    const uniforms={
        center:{value:center}, radius:{value:RADIUS}, clock:{value:0},
        dust:{value:sky}, turbulence:{value:noise}
    };
    const screen=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),new THREE.ShaderMaterial({
        uniforms,vertexShader,fragmentShader,depthWrite:false,depthTest:false,side:THREE.BackSide,
        extensions:{derivatives:true}
    }));
    screen.renderOrder=-100;
    screen.frustumCulled=false;
    scene.add(screen);
    // Hide distant geometry inside the shadow, preserving the ray shader's colour.
    const mask=new THREE.Mesh(new THREE.SphereGeometry(RADIUS,96,64),
        new THREE.MeshBasicMaterial({colorWrite:false}));
    mask.position.copy(center);
    mask.renderOrder=-90;
    scene.add(mask);

    const points=[];
    for (let i=0;i<9500;i++) {
        const a=random()*Math.PI*2,y=random()*2-1;
        const r=Math.sqrt(1-y*y);
        points.push(1850*r*Math.cos(a),1850*y,1850*r*Math.sin(a));
    }
    const remote=new THREE.BufferGeometry();
    remote.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    // Both star populations use perspective projection and respect the shadow.
    function stellarMaterial(local,colors) {
        return new THREE.ShaderMaterial({
            uniforms:{core:{value:center},radius:{value:RADIUS},clock:uniforms.clock},
            transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
            vertexColors:colors,
            vertexShader:`
                uniform vec3 core;
                uniform float clock, radius;
                varying vec4 tint;
                void main() {
                    vec3 world=(modelMatrix*vec4(position,1.)).xyz;
                    vec3 toCore=core-cameraPosition;
                    vec3 diff=world-cameraPosition;
                    vec3 dir=normalize(diff);
                    float b=length(cross(toCore,dir))/radius;
                    float t=dot(toCore,dir);
                    float occult=t>0. && t<length(diff)?smoothstep(1.035,1.45,b):1.;
                    float seed=fract(sin(dot(position,vec3(15.15,3.8,7.21)))*1028.);
                    float glow=.68+.32*sin(clock*.69+seed*79.);
                    vec3 c=mix(vec3(.48,.66,1.),vec3(1.,.75,.53),seed);
                    #ifdef USE_COLOR
                    c=mix(c,color.rgb,.64);
                    #endif
                    tint=vec4(c,occult*glow*(.21+.71*seed)*${local?'.80':'1.'});
                    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
                    gl_PointSize=clamp((1.1+2.55*pow(seed,7.))*${local?'300./max(18.,length(diff))':'1.'},1.,8.);
                }`,
            fragmentShader:`
                varying vec4 tint;
                void main() {
                    float d=distance(gl_PointCoord,vec2(.5));
                    gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.04,.53,d)));
                }`
        });
    }
    const stars=new THREE.Points(remote,stellarMaterial(false,false));
    stars.frustumCulled=false;
    scene.add(stars);
    const galaxy=new THREE.Group();
    galaxy.position.copy(center);
    galaxy.rotation.z=.208;
    scene.add(galaxy);
    new THREE.GLTFLoader().load(new URL('../../../blender/need_some_space/need_some_space.glb',import.meta.url).href, gltf=>{
        const model=gltf.scene;
        const box=new THREE.Box3().setFromObject(model);
        const size=box.getSize(new THREE.Vector3());
        model.position.sub(box.getCenter(new THREE.Vector3()));
        model.traverse(o=>{
            if (o.isPoints) o.material=stellarMaterial(true,!!o.geometry.getAttribute('color'));
        });
        const root=new THREE.Group();
        root.add(model);
        if (size.z<size.x && size.z<size.y) root.rotation.x=-Math.PI/2;
        if (size.x<size.y && size.x<size.z) root.rotation.z=Math.PI/2;
        root.scale.setScalar(1140/Math.max(1e-6,size.x,size.y,size.z));
        galaxy.add(root);
        onLoad(true);
    },undefined,()=>onLoad(false));
    return (camera,time)=>{
        uniforms.clock.value=time;
        stars.position.copy(camera.position);
        galaxy.rotation.order='ZXY';
        galaxy.rotation.y=.018*time;
    };
}
