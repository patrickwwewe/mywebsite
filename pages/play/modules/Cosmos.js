// The same sky and baked accretion light are used by WebGL and the 2D fallback.
const sky = new Image(), disk = new Image();
sky.src = new URL('../art/sky.webp', import.meta.url);
disk.src = new URL('../art/horizon.webp', import.meta.url);

const vertex = `#version 300 es
in vec2 position;
out vec2 uv;
void main(){
    gl_Position=vec4(position,0.,1.);
    uv=position*vec2(.5,-.5)+.5;
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D sky, disk, grain;
uniform vec2 size, drift;
uniform vec4 holes[2]; // centre, apparent shadow radius, roll
uniform float time, menu, jump;

mat2 rotation(float a) {
    float c=cos(a), s=sin(a);
    return mat2(c,s,-s,c);
}
float noise(vec2 p) { return texture(grain,p/256.).x; }
float detail(vec2 p) {
    return noise(p)*.49 + noise(p*2.13)*.27 + noise(p*4.55)*.15 + noise(p*9.19)*.09;
}

// Approximate bending of sight lines. Outer rays fall off with impact parameter,
// grazing rays curve sharply as they approach the edge of the shadow.
vec2 bend(vec2 ray, vec4 hole) {
    vec2 p=ray-hole.xy;
    float b=max(1.002,length(p)/hole.z);
    float d=.72/(b*b)-.26*log(1.-1./b)/b;
    return ray-p*d;
}

vec3 accretion(vec3 background, vec2 pixel, vec4 hole) {
    vec2 p=rotation(-hole.w)*(pixel-hole.xy)/hole.z;
    float r=length(p);
    if(r>5.3) return background;
    float edge=max(.001,1./hole.z);
    vec3 bg=background*smoothstep(1.-edge,1.+edge,r);
    float a=atan(p.y,p.x);
    float front=smoothstep(.031,.088,p.y)*(1.-smoothstep(.24,.52,p.y));
    float orbit=length(vec2(p.x,(p.y+.045)/.132));
    float phase=atan((p.y+.045)/.132,p.x);
    // Turbulence travels at different angular speeds along neighbouring annuli.
    float rad=mix(r,orbit,front);
    float spin=time*.48/pow(max(.8,rad),1.5);
    float azimuth=mix(a,phase,front)-spin;
    vec2 flow=vec2(cos(azimuth),sin(azimuth))*4.3;
    float eddy=detail(flow+vec2(rad*21.,rad*7.))-.5;
    float streak=noise(flow*1.6+vec2(rad*152.+eddy*2.,0.))-.5;
    float heat=eddy*.44+streak*.15;
    vec2 sampleAt=p+mix(p,vec2(0.,.42),front)*eddy*.018*smoothstep(1.02,1.20,r);
    vec3 light=texture(disk,sampleAt/vec2(9.6,4.8)+.5).rgb;
    // Keep fine filaments in the disc, with a warmer receding edge.
    light+=light*(1.-light)*heat*1.72*smoothstep(.88,1.2,r);
    light*=.27+.73*max(smoothstep(.70,1.01,r),smoothstep(.0,.13,p.y));
    light*=vec3(1.06,1.-.060*p.x,1.-.105*p.x);
    float line=p.y+.045;
    float beam=exp(-abs(line)*92.)*smoothstep(.95,1.8,abs(p.x))*exp(-abs(p.x)*.47);
    light+=vec3(.55,.29,.12)*beam;
    float halo=exp(-abs(r-1.25)*2.1)*(.33+noise(p*6.)*.14);
    light+=vec3(.19,.072,.036)*halo*smoothstep(1.,1.16,r);
    return bg+light;
}

// A sunlit limb with clouds sampled on a sphere in camera space.
vec3 planet(vec3 bg,vec2 p) {
    float d=length(p);
    if(d>1.17) return bg;
    vec3 sun=normalize(vec3(-.72,-.83,-.44));
    vec3 n=vec3(p,sqrt(max(0.,1.-d*d)));
    float facing=max(0.,dot(n,sun));
    vec3 tint=vec3(1.,.61,.39);
    float rim=max(0.,dot(p,sun.xy));
    vec3 glow=(.37*exp(-abs(d-1.)*47.) + .9*exp(-abs(d-1.)*430.))*tint*rim;
    if(d>=1.) return bg+glow;
    vec2 terrain=n.xy*6.+n.z*vec2(1.2,3.8)+vec2(.009*time,0.);
    float clouds=detail(terrain*2.+4.*detail(terrain));
    float m=.24+1.07*smoothstep(.22,.85,clouds)*detail(terrain*18.);
    return glow+vec3(.007,.012,.021)+tint*m*facing*facing*.9+vec3(.031,.057,.091)*m*(1.-n.z);
}

void main(){
    vec2 pixel=uv*size;
    vec2 ray=pixel;
    for(int i=0;i<2;++i) if(holes[i].z>0.) ray=bend(ray,holes[i]);
    vec2 extent=vec2(1.6,1.)*max(size.y,size.x/1.6);
    vec2 tex=.5+(ray-.5*size+drift)/extent*.93;
    vec3 col=texture(sky,tex).rgb*(.62+menu*.55);
    for(int i=0;i<2;++i) if(holes[i].z>0.) col=accretion(col,pixel,holes[i]);
    if(menu>.5 && size.x>size.y) {
        float s=min(size.x*.18,size.y*.35);
        col=planet(col,(pixel-size*vec2(.977,1.107)+drift*2.)/s);
    }
    col*=1.-.41*dot(uv-.5,uv-.5);
    if(jump>0.) {
        // Expanding star trails converge on the final gate.
        vec2 p=(pixel-size*.5)/min(size.x,size.y);
        float a=atan(p.y,p.x)/6.283185+.5;
        float r=length(p);
        float v=jump*jump;
        float shafts=0.;
        for(int i=1;i<=3;i++) {
            float u=a*float(i)*99.;
            vec2 seed=vec2(floor(u),float(i)*8.);
            float travel=fract(noise(seed)+v*(1.9+noise(seed+8.)));
            float d=travel*travel*1.55;
            float ray=exp(-abs(fract(u)-.5)*26.);
            shafts+=ray*smoothstep(d-.22,d,r)*(1.-smoothstep(d,d+.013,r))*travel;
        }
        float fade=smoothstep(.0,.32,jump);
        vec3 tunnel=vec3(.013,.031,.087)+vec3(.35,.8,1.)*shafts*4.;
        tunnel+=vec3(.13,.5,.75)*exp(-r*4.)*(.46+.33*sin(21.*r-v*34.));
        col=mix(col,tunnel,fade)+vec3(.68,.9,1.)*smoothstep(.76,1.,jump)*exp(-r*.76);
    }
    color=vec4(col,1.);
}`;

function stars() {
    const field = document.createElement('canvas');
    field.width = 2400;
    field.height = 1500;
    const c = field.getContext('2d');
    c.fillStyle = '#04070d';
    c.fillRect(0,0,field.width,field.height);
    if (sky.naturalWidth) c.drawImage(sky, 0, 0, field.width, field.height);
    let seed = 894;
    const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12800; i++) {
        const x = random() * field.width, y = random() * field.height;
        const s = .25 + random() ** 7 * 1.15;
        const color = i % 4 ? '#b9dbff' : '#ffdebd';
        c.globalAlpha = .15 + random() * .8;
        c.fillStyle = color;
        c.fillRect(x, y, s, s);
        if (s > 1.31) {
            const g = c.createRadialGradient(x, y, 0, x, y, 11);
            g.addColorStop(0, color);
            g.addColorStop(.14, color + '52');
            g.addColorStop(1, color + '00');
            c.fillStyle = g;
            c.fillRect(x-11, y-11, 22, 22);
            if (i % 5 === 0) {
                c.fillRect(x-11, y, 22, .7);
                c.fillRect(x, y-11, .7, 22);
            }
        }
    }
    return field;
}

function renderer(gl, skyMap) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, 'position');
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(pos);
    const location = name => gl.getUniformLocation(program, name);
    const random = new Uint8Array(256 * 256);
    for (let i = 0; i < random.length; i++) random[i] = Math.random() * 256;
    ['sky', 'disk', 'grain'].forEach((name, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        const t = gl.TEXTURE_2D;
        gl.bindTexture(t, gl.createTexture());
        if (i === 2) gl.texImage2D(t, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, random);
        else gl.texImage2D(t, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i === 0 ? skyMap : disk);
        gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, i === 2 ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(t, gl.TEXTURE_WRAP_S, i === 2 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
        gl.texParameteri(t, gl.TEXTURE_WRAP_T, i === 2 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
        if (i !== 2) gl.generateMipmap(t);
        gl.uniform1i(location(name), i);
    });
    const [size, drift, menu, time, h0, h1, jump] = ['size','drift','menu','time','holes[0]','holes[1]','jump'].map(location);
    return (w,h,dx,dy,home,t,holes,warp) => {
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.uniform2f(size, w,h);
        gl.uniform2f(drift,dx,dy);
        gl.uniform1f(menu, +home);
        gl.uniform1f(time,t);
        gl.uniform1f(jump,warp);
        gl.uniform4fv(h0, holes[0] || [0,0,0,0]);
        gl.uniform4fv(h1, holes[1] || [0,0,0,0]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
}

function fallback(canvas, skyMap) {
    const c = canvas.getContext('2d');
    return (w,h,dx,dy,home,t,holes,warp) => {
        const y = Math.max(h,w/1.6)*1.1;
        c.setTransform(canvas.width/w, 0, 0, canvas.height/h, 0, 0);
        c.fillStyle = '#02050a';
        c.fillRect(0,0,w,h);
        c.globalAlpha = home ? 1 : .58;
        c.drawImage(skyMap, w/2-y*.8-dx, (h-y)/2-dy, y*1.6,y);
        c.globalAlpha = 1;
        for (const [x,y,r,tilt] of holes) {
            c.save();
            c.translate(x,y);
            c.rotate(tilt);
            c.fillStyle = 'black';
            c.beginPath();
            c.arc(0,0,r,0,Math.PI*2);
            c.fill();
            c.globalCompositeOperation = 'screen';
            if (disk.naturalWidth) c.drawImage(disk,-4.8*r,-2.4*r,9.6*r,4.8*r);
            else {
                c.strokeStyle = '#ffb670';
                c.lineWidth = r*.09;
                c.stroke();
                c.beginPath();
                c.ellipse(0,0,r*2.7,r*.24,0,0,Math.PI*2);
                c.stroke();
            }
            c.restore();
        }
        if (warp>0) {
            c.translate(w*.5,h*.5);
            c.fillStyle='rgba(6,17,40,'+Math.min(1,warp*4)+')';
            c.fillRect(-w/2,-h/2,w,h);
            c.fillStyle='#78dffc';
            for (let i=0;i<320;i++) {
                c.rotate(2.4);
                const d=(i*.373+warp*warp*2)%1;
                c.fillRect(d*d*w,0,w*.13*d,1.3);
            }
        }
    };
}

export class Universe {
    constructor(canvas) {
        this.canvas = canvas;
        this.limit = 2200000;
        this.slowFrames = 0;
        this.pointer = [0,0];
        this.dx = this.dy = 0;
        window.addEventListener('pointermove', e => {
            this.pointer = [e.clientX / innerWidth - .5, e.clientY / innerHeight - .5];
        });
        Promise.allSettled([sky.decode(),disk.decode()]).then(() => {
            const map = stars();
            const gl = disk.naturalWidth && canvas.getContext('webgl2', {alpha:false, antialias:false, depth:false});
            if (gl) {
                try {
                    this.draw = renderer(gl, map);
                    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
                    canvas.addEventListener('webglcontextrestored', () => {
                        this.lastFrame = null;
                        this.draw = renderer(gl,map);
                    });
                    return;
                } catch (e) {
                    console.warn('Grafikmodus 2D', e);
                    this.canvas = canvas.cloneNode();
                    canvas.replaceWith(this.canvas);
                }
            }
            this.draw = fallback(this.canvas, map);
        });
    }

    paint(home, t, holes, dt, warp) {
        if (!this.draw) return;
        const w = innerWidth, h = innerHeight;
        if (dt > .045 && this.limit > 620000 && ++this.slowFrames > 12) {
            this.limit *= .66;
            this.slowFrames = 0;
        }
        if (dt <= .045) this.slowFrames = 0;
        const scale = Math.min(devicePixelRatio, Math.sqrt(this.limit / (w*h)));
        if (this.canvas.width !== Math.round(w*scale) || this.canvas.height !== Math.round(h*scale)) {
            this.canvas.width = Math.round(w * scale);
            this.canvas.height = Math.round(h * scale);
        }
        this.dx += ((home && t ? this.pointer[0]*15 : 0)-this.dx)*.047;
        this.dy += ((home && t ? this.pointer[1]*15 : 0)-this.dy)*.047;
        if (home) {
            const portrait = w/h <= .9 || (w <= 760 && w <= h);
            const x = w * (portrait ? .53 : .741);
            const y = h * (portrait ? .288 : .464);
            const r = portrait ? Math.min(w*.239,h*.138) : Math.min(w*.143,h*.236);
            holes = [[x-this.dx*.48, y-this.dy*.48, r*(1+.006*Math.sin(t*.38)), -.223+Math.sin(t*.12)*.032]];
        }
        // Skip the full-screen pass for stationary skies and paused experiments.
        if (Math.abs(this.dx)<.01) this.dx=0;
        if (Math.abs(this.dy)<.01) this.dy=0;
        const key = [w,h,this.canvas.width,this.canvas.height,this.dx,this.dy,home,holes.length ? t : 0,holes,warp].join(',');
        if (this.lastFrame===key) return;
        this.lastFrame=key;
        this.draw(w,h,this.dx,this.dy,home,t,holes,warp);
    }
}
