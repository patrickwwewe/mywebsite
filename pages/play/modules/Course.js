// The gate axes follow the incoming leg, so altitude as well as heading matters.
export const legs = [
    { name:'Aufbruch', gates:[[0,9,-66],[-39,23,-134],[-116,57,-178],[-156,58,-276]] },
    { name:'Im Asteroidengürtel', gates:[[-135,16,-383],[-55,-40,-425],[58,-52,-412],[142,-16,-357]] },
    { name:'Am Ereignishorizont', gates:[[97,36,-298],[86,88,-239],[51,100,-152],[0,16,-32]] }
];
export const targets = legs.flatMap((leg,stage)=>leg.gates.map((point,order)=>({point,order,stage})));
export const GATE = 13;
export const BASE = [0,5,-6];

// A swept test prevents fast flights from skipping a gate between frames.
export function crossesGate(a,b,center,normal,radius=GATE) {
    const da=(a.x-center.x)*normal.x+(a.y-center.y)*normal.y+(a.z-center.z)*normal.z;
    const db=(b.x-center.x)*normal.x+(b.y-center.y)*normal.y+(b.z-center.z)*normal.z;
    if (da*db>0 || da===db) return false;
    const u=da/(da-db);
    const x=a.x+(b.x-a.x)*u-center.x;
    const y=a.y+(b.y-a.y)*u-center.y;
    const z=a.z+(b.z-a.z)*u-center.z;
    return x*x+y*y+z*z < radius*radius;
}

export function createCourse(T,scene) {
    const metal=new T.MeshStandardMaterial({color:0x344452,roughness:.36,metalness:.55});
    const edge=new T.MeshStandardMaterial({color:0xb1c3c6,roughness:.55,metalness:.3});
    const glow=new T.MeshBasicMaterial({color:0x66ffec});
    const gold=new T.MeshBasicMaterial({color:0xffae51});
    const add=(parent,geometry,mat)=>{
        const m=new T.Mesh(geometry,mat);
        parent.add(m);
        return m;
    };
    const hoop=new T.Group();
    scene.add(hoop);
    add(hoop,new T.TorusGeometry(GATE+.54,.65,8,90),metal);
    add(hoop,new T.TorusGeometry(GATE,.22,6,96),glow);
    add(hoop,new T.TorusGeometry(GATE+1.12,.10,6,96),edge);
    const rotor=new T.Group();
    hoop.add(rotor);
    const arc=new T.TorusGeometry(GATE+1.45,.18,6,16,.91);
    const mount=new T.BoxGeometry(1.7,2.1,2.1);
    const strip=new T.BoxGeometry(.8,2.23,2.22);
    for(let i=0;i<6;i++) {
        const a=i*Math.PI/3;
        add(rotor,arc,glow).rotation.z=a+.06;
        const pos=new T.Vector3((GATE+1)*Math.cos(a),(GATE+1)*Math.sin(a),0);
        const box=add(rotor,mount,edge);
        box.position.copy(pos);
        box.rotation.z=a;
        const lamp=add(rotor,strip,gold);
        lamp.position.copy(pos);
        lamp.rotation.z=a;
    }
    const veil=add(hoop,new T.CircleGeometry(GATE,72),new T.ShaderMaterial({
        uniforms:{t:{value:0}},transparent:true,side:T.DoubleSide,
        depthWrite:false,blending:T.AdditiveBlending,
        vertexShader:`varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec2 v;uniform float t;
        void main(){float r=length(v);
        float a=pow(r,6.)*(.25+.3*pow(.5+.5*cos(r*70.+t*4.),4.));
        gl_FragColor=vec4(.15,1.,.89,.025+a);}`
    }));
    const normal=new T.Vector3();
    const next=add(scene,new T.TorusGeometry(GATE,.38,6,72),new T.MeshBasicMaterial({
        color:0x94cfff,transparent:true,opacity:.38,depthWrite:false
    }));
    const dustGeo=new T.BufferGeometry();
    const dots=new Float32Array(150*3);
    dustGeo.setAttribute('position',new T.BufferAttribute(dots,3));
    const burst=new T.Points(dustGeo,new T.PointsMaterial({color:0x82ffea,size:.92,
        transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
    scene.add(burst);
    burst.frustumCulled=false;
    let age=2;
    return {
        hoop,next,normal,
        locate(i) {
            hoop.visible=!!targets[i];
            next.visible=hoop.visible && !!targets[i+1];
            if (!hoop.visible) return;
            hoop.position.set(...targets[i].point);
            const prev=new T.Vector3(...(targets[i-1]?.point||BASE));
            normal.subVectors(hoop.position,prev).normalize();
            hoop.lookAt(prev);
            if(next.visible) {
                next.position.set(...targets[i+1].point);
                next.lookAt(hoop.position);
            }
        },
        passed() {
            age=0;
            burst.position.copy(hoop.position);
            burst.quaternion.copy(hoop.quaternion);
        },
        update(time,dt) {
            rotor.rotation.z=time*.22;
            veil.material.uniforms.t.value=time;
            age+=dt;
            burst.visible=age<1.1;
            if(!burst.visible) return;
            for(let i=0;i<150;i++){
                const v=GATE+age*(6+i%15);
                dots.set([Math.sin(i*2.4)*v,Math.cos(i*2.4)*v,age*(i%27-13)],i*3);
            }
            dustGeo.attributes.position.needsUpdate=true;
            burst.material.opacity=1-age/1.1;
        }
    };
}

// The particles stay still in world space. A short simulated exposure draws
// their trail along the actual velocity, even during sideways thrust or braking.
export function createFlightDust(T,scene) {
    const points=[];
    let seed=21;
    const offset=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296*90;
    for(let i=0;i<460;i++) {
        const x=offset(),y=offset(),z=offset();
        points.push(x,y,z,0,x,y,z,1);
    }
    const geom=new T.BufferGeometry();
    const attr=new T.InterleavedBuffer(new Float32Array(points),4);
    geom.setAttribute('position',new T.InterleavedBufferAttribute(attr,3,0));
    geom.setAttribute('tail',new T.InterleavedBufferAttribute(attr,1,3));
    const uniforms={velocity:{value:new T.Vector3()},strength:{value:0}};
    const material=new T.ShaderMaterial({
        transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms,
        vertexShader:`
            uniform vec3 velocity;
            uniform float strength;
            attribute float tail;
            varying float opacity;
            void main() {
                vec3 p=mod(position-cameraPosition+45.,90.)-45.;
                float d=length(p);
                opacity=strength*(1.-tail)*smoothstep(4.,12.,d)*(1.-smoothstep(26.,44.,d));
                p+=velocity*tail*(.014+.037*strength);
                gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.);
            }`,
        fragmentShader:`
            varying float opacity;
            void main() {
                gl_FragColor=vec4(.55,.83,1.,opacity*.7);
            }`
    });
    const dust=new T.LineSegments(geom,material);
    dust.frustumCulled=false;
    scene.add(dust);
    return (velocity,strength)=>{
        dust.visible=strength>.01;
        uniforms.velocity.value.copy(velocity);
        uniforms.strength.value=strength;
    };
}

// Irregular rocks in an inclined belt. Keep a safe corridor along every race leg.
export function createBelt(T,scene) {
    let seed=78243;
    const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    const track=[BASE,...targets.map(t=>t.point)].map(p=>new T.Vector3(...p));
    const lines=track.slice(1).map((v,i)=>new T.Line3(track[i],v));
    const near=new T.Vector3();
    const rocks=[];
    for (let i=0;i<4;i++) {
        const geom=new T.IcosahedronGeometry(1,2);
        const p=geom.getAttribute('position');
        for (let j=0;j<p.count;j++) {
            const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
            const k=.7+.38*Math.abs(Math.sin(x*11+y*14+z*2+i));
            p.setXYZ(j,x*k,y*k,z*k);
        }
        geom.computeVertexNormals();
        const material=new T.ShaderMaterial({
            vertexShader:`
                varying vec3 vPos, vNormal, vSun;
                void main() {
                    vec4 world=instanceMatrix*vec4(position,1.);
                    vPos=position;
                    vNormal=mat3(instanceMatrix)*normal;
                    vSun=vec3(0.,40.,-280.)-world.xyz;
                    gl_Position=projectionMatrix*viewMatrix*world;
                }`,
            fragmentShader:`
                varying vec3 vPos, vNormal, vSun;
                float rand(vec2 p) {
                    vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
                    a+=dot(a,a.yzx+33.33);
                    return fract((a.x+a.y)*a.z);
                }
                float stone(vec2 p) {
                    vec2 i=floor(p),f=fract(p);
                    f=f*f*(3.-2.*f);
                    return mix(mix(rand(i),rand(i+vec2(1.,0.)),f.x),
                        mix(rand(i+vec2(0.,1.)),rand(i+1.),f.x),f.y);
                }
                void main() {
                    vec2 p=vPos.xy+vPos.z*vec2(.51,.89);
                    float a=stone(p*5.)*.46+stone(p*16.)*.3+stone(p*54.)*.24;
                    float d=stone(p*102.);
                    vec3 n=normalize(vNormal+vec3(a-.5,d-.5,a-d)*1.15);
                    float light=max(0.,dot(n,normalize(vSun)));
                    vec3 c=vec3(.085,.091,.143)*(.61+.64*n.y)+vec3(.59,.45,.39)*light;
                    gl_FragColor=vec4(c*(a+d*.4+.31),1.);
                }`
        });
        const group=new T.InstancedMesh(geom,material,102);
        const object=new T.Object3D();
        for(let j=0;j<group.count;j++) {
            const a=rand()*Math.PI*2;
            const r=130+rand()*105;
            const size=.52+rand()**3*8;
            const pos=object.position.set(Math.sin(a)*r,-7+Math.sin(a+.3)*46+(rand()-.5)*95,Math.cos(a)*r-280);
            if (pos.z>-150 && Math.abs(pos.x)<70) { j--; continue; }
            if (lines.some(l=>l.closestPointToPoint(pos,true,near).distanceTo(pos)<size+21)) { j--; continue; }
            object.rotation.set(rand()*6,rand()*6,rand()*6);
            object.scale.set(size,.55*size+rand()*.45*size,size*(.6+rand()*.48));
            object.updateMatrix();
            group.setMatrixAt(j,object.matrix);
            // Preserve the original transform so the race can always restore the belt.
            rocks.push({position:pos.clone(),radius:size*.89,group,index:j,matrix:object.matrix.clone()});
        }
        scene.add(group);
    }
    return rocks;
}
