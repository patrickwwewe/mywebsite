import { createRaiderFactory } from './Raider.js';
import { createBlasts } from './Blast.js?v=7';
import { CometRun } from './CometRun.js';
import { CombatEvents } from './CombatEvents.js';

const recordKey='space-adventure.patrol.v1';
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const gunRange=285;

// First point of contact with a sphere along a normalized ray. The same
// calculation handles hitscan lasers and enemy bolts between simulation ticks.
export function contact(start,dir,point,radius) {
    const x=point.x-start.x,y=point.y-start.y,z=point.z-start.z;
    const t=x*dir.x+y*dir.y+z*dir.z;
    const c=x*x+y*y+z*z-radius*radius;
    if(c<=0) return 0;
    if(t<=0 || t*t<c) return Infinity;
    return t-Math.sqrt(t*t-c);
}

export const modules=[
    {name:'Impulslaser',info:'Höhere Feuerrate und mehr Schaden'},
    {name:'Schutzfeld',info:'Mehr Schild, schnellere Regeneration und Hüllenreparatur'},
    {name:'Magnetkern',info:'Größere Sammelreichweite und schnellerer EMP'}
];

export class Combat {
    constructor(T,scene,rocks,core,radius,planets,sound,toast) {
        this.T=T;
        this.root=new T.Group();
        scene.add(this.root);
        this.root.visible=false;
        this.sound=sound;
        this.toast=toast;
        this.rocks=rocks;
        this.core=core;
        this.blockers=[{position:core,radius},...planets];
        this.zero=new T.Matrix4().makeScale(0,0,0);
        this.effects=createBlasts(T,this.root);
        const ship=createRaiderFactory(T);
        const vector=()=>new T.Vector3();
        this.enemies=Array.from({length:8},(_,i)=>{
            const boss=i===7;
            const mesh=ship(boss);
            this.root.add(mesh);
            return {mesh,boss,position:mesh.position,velocity:vector(),radius:boss?10:3.4,alive:false};
        });
        this.hunt=new CometRun(T,this.root);
        this.events=new CombatEvents(T,this);
        this.targets=[...this.enemies,this.hunt.comet,this.events.missile];
        this.trace=new T.Vector3();
        this.lance={aim:new T.Vector3(),end:new T.Vector3(),active:false};
        // The Regent's golden screen is only strong at range. Flying inside
        // its perimeter or hitting it with an EMP exposes the core.
        this.barrier=new T.Mesh(new T.SphereGeometry(12.4,32,20),new T.ShaderMaterial({
            transparent:true,depthWrite:false,blending:T.AdditiveBlending,
            uniforms:{time:{value:0},flash:{value:0}},
            vertexShader:`
                varying vec2 grid;
                varying float facing;
                void main() {
                    vec4 p=modelViewMatrix*vec4(position,1.);
                    grid=uv;
                    facing=max(0.,dot(normalMatrix*normal,normalize(-p.xyz)));
                    gl_Position=projectionMatrix*p;
                }`,
            fragmentShader:`
                varying vec2 grid;
                varying float facing;
                uniform float time,flash;
                void main() {
                    vec2 st=grid*vec2(16.,11.);
                    st.x+=mod(floor(st.y),2.)*.5;
                    vec2 edge=abs(fract(st)-.5);
                    float tile=smoothstep(.45,.5,max(edge.x,edge.y));
                    float flow=.5+.5*sin(grid.y*37.-time*4.);
                    float glow=pow(1.-facing,2.)+.07+tile*(.11+.18*flow)+.26*flash;
                    gl_FragColor=vec4(1.,.51,.1,glow);
                }`
        }));
        this.root.add(this.barrier);
        // Reuse plasma bolts and salvage crystals across the whole run.
        const pool=(count,build)=>Array.from({length:count},()=>{
            const mesh=build();
            this.root.add(mesh);
            return {mesh,position:mesh.position,velocity:vector(),alive:false};
        });
        const bolt=new T.CylinderGeometry(.28,.11,3.8,7).rotateX(Math.PI/2);
        const hot=new T.MeshBasicMaterial({color:0xffe6b1});
        const aura=new T.MeshBasicMaterial({color:0xff2813,transparent:true,opacity:.66,depthWrite:false,blending:T.AdditiveBlending});
        const sheath=new T.CylinderGeometry(.62,.27,4.7,7).rotateX(Math.PI/2);
        this.shots=pool(46,()=>{
            const node=new T.Mesh(bolt,hot);
            node.add(new T.Mesh(sheath,aura));
            return node;
        });
        const crystal=new T.OctahedronGeometry(1.05,0);
        const gold=new T.MeshStandardMaterial({color:0xffdf8f,emissive:0xff850c,emissiveIntensity:.76,flatShading:true});
        const halo=new T.MeshBasicMaterial({color:0xffd06a,wireframe:true});
        this.loot=pool(36,()=>{
            const node=new T.Mesh(crystal,gold);
            node.scale.y=1.5;
            const edge=new T.Mesh(crystal,halo);
            edge.scale.setScalar(1.45);
            node.add(edge);
            return node;
        });
        const crate=new T.BoxGeometry(4,4,4);
        const metal=new T.MeshStandardMaterial({color:0x23546a,roughness:.48,metalness:.65});
        const ring=new T.TorusGeometry(4.5,.1,6,40);
        const mint=new T.MeshBasicMaterial({color:0x63ffe5});
        const frame=new T.EdgesGeometry(crate);
        const lines=new T.LineBasicMaterial({color:0x74ffec});
        this.caches=pool(4,()=>{
            const node=new T.Mesh(crate,metal);
            node.add(new T.LineSegments(frame,lines));
            const rim=new T.Mesh(ring,mint);
            node.add(rim);
            const stripe=new T.Mesh(crate,mint);
            stripe.scale.set(1.03,.22,1.03);
            node.add(stripe);
            return node;
        });
        this.v=vector();
        this.a=vector();
        this.b=vector();
        this.d=vector();
        this.end=vector();
        this.muzzle=vector();
        this.wing=vector();
        this.ray=new T.Raycaster();
        this.aim=new T.Vector2();
        this.record=0;
        try {
            const n=Number(localStorage.getItem(recordKey));
            if(Number.isFinite(n)&&n>0) this.record=n;
        } catch {}
    }

    clear() {
        this.lance.active=false;
        this.root.visible=this.barrier.visible=false;
        this.effects.reset();
        this.hunt.reset();
        this.events.reset();
        for(const list of [this.shots,this.enemies,this.loot,this.caches]) {
            for(const item of list) item.mesh.visible=item.alive=false;
        }
        for(const rock of this.rocks) {
            if(rock.broken) this.restore(rock);
            rock.hp=0;
        }
        this.locked=this.focus=null;
    }

    restore(rock) {
        rock.broken=0;
        rock.hp=0;
        rock.group.setMatrixAt(rock.index,rock.matrix);
        rock.group.instanceMatrix.needsUpdate=true;
    }

    start(player) {
        this.clear();
        this.root.visible=true;
        this.player=player;
        this.levels=[0,0,0];
        this.hull=100;
        this.shield=this.capacity=60;
        this.score=this.kills=this.ore=this.chain=this.combo=this.age=0;
        this.regen=this.pulse=this.cool=this.hit=this.hurt=this.boost=this.stun=this.invulnerable=0;
        this.hintUntil=0;
        this.nextSpawn=3.1;
        this.nextBoss=7;
        this.sequence=0;
        this.boss=this.enemies[this.enemies.length-1];
        const positions=[[0,8,-69],[-36,18,-87],[39,1,-105]];
        positions.forEach((xyz,i)=>this.spawn(this.enemies[i],this.v.set(...xyz)));
        [[-50,10,-55],[93,21,-181],[-190,6,-289],[60,-45,-432]].forEach((xyz,i)=>{
            const cache=this.caches[i];
            cache.position.set(...xyz);
            cache.mesh.visible=cache.alive=true;
        });
    }

    get price() {return 3+this.levels.reduce((sum,n)=>sum+n,0);}
    get empTime() {return 13-this.levels[2]*2;}
    get canBuy() {return this.ore>=this.price && this.levels.some(n=>n<4);}

    blocked(from,to) {
        const direction=this.trace.subVectors(to,from);
        const length=direction.length();
        if(!length) return false;
        direction.divideScalar(length);
        return this.coverDistance(from,direction,length)<=length;
    }

    coverDistance(from,direction,length) {
        let nearest=Infinity;
        for(const body of this.blockers) {
            nearest=Math.min(nearest,contact(from,direction,body.position,body.radius));
        }
        for(const rock of this.rocks) {
            if(rock.broken||from.distanceToSquared(rock.position)>(rock.radius+length)**2) continue;
            nearest=Math.min(nearest,contact(from,direction,rock.position,rock.radius));
        }
        return nearest;
    }

    upgrade(i) {
        if(!this.canBuy || !(this.levels[i]<4)) return false;
        this.ore-=this.price;
        this.levels[i]++;
        if(i===1) {
            this.shield=this.capacity+=25;
            this.hull=Math.min(100,this.hull+40);
        }
        if(i===2) this.pulse=Math.min(this.pulse,this.empTime);
        this.sound.play('upgrade');
        this.toast(modules[i].name+' · Stufe '+(this.levels[i]+1));
        return true;
    }

    award(points) {
        this.score+=points;
        if(this.score<=this.record) return;
        this.record=this.score;
        try { localStorage.setItem(recordKey,String(this.record)); } catch {}
    }

    spawn(e,position) {
        const serial=this.sequence++;
        e.alive=e.mesh.visible=true;
        e.position.copy(position);
        e.velocity.set(0,0,0);
        e.flank=serial%2?1:-1;
        e.phase=serial*2.39;
        e.rush=!e.boss && serial%4===3;
        e.hp=e.max=e.boss?36+Math.min(54,this.kills):e.rush?2:3+Math.min(4,Math.floor(this.kills/11));
        e.fire=2.2+serial%3*.98;
        if(e.boss) {
            this.lance.active=false;
            e.heavy=true;
        }
        e.hit=e.charge=e.stunnedUntil=e.disarmedUntil=0;
        e.protected=false;
        e.mesh.lookAt(this.player);
    }

    reinforce(forward) {
        const count=this.enemies.filter(e=>e.alive&&!e.boss).length;
        const boss=this.kills>=this.nextBoss && !this.boss.alive;
        const cap=Math.min(7,4+Math.floor(this.kills/6))-(this.boss.alive?1:0);
        if(!boss && count>=cap) return;
        const e=boss?this.boss:this.enemies.find(enemy=>!enemy.alive&&!enemy.boss);
        if(!e) return;
        // Approach from different bearings. Never materialize in a planet.
        for(let i=0;i<12;i++){
            const angle=(Math.random()-.5)*(boss||count===0?1.1:3.8);
            const pos=this.v.copy(forward).applyAxisAngle(this.a.set(0,1,0),angle);
            pos.y+=(Math.random()-.5)*.88;
            pos.normalize().multiplyScalar(boss?158:105+Math.random()*40).add(this.player);
            if(this.blockers.some(body=>body.position.distanceTo(pos)<body.radius+26)) continue;
            if(this.rocks.some(rock=>!rock.broken&&rock.position.distanceTo(pos)<rock.radius+e.radius)) continue;
            if(this.enemies.some(other=>other.alive&&other.position.distanceTo(pos)<24)) continue;
            this.spawn(e,pos);
            if(boss) {
                this.toast('Kommandoschiff im Anflug',3);
                this.sound.play('lost');
            }
            break;
        }
    }

    target(forward,tracking) {
        if(tracking && this.locked?.alive) return this.locked;
        this.locked=null;
        if(!tracking) return null;
        let best=Infinity;
        for(const e of this.enemies) {
            if(!e.alive) continue;
            this.d.subVectors(e.position,this.player);
            const score=this.d.length()+80*(1-this.d.normalize().dot(forward));
            if(score<best) { this.locked=e;best=score; }
        }
        return this.locked;
    }

    drop(position,amount) {
        for(let i=0;i<amount;i++) {
            const item=this.loot.find(l=>!l.alive);
            if(!item) return;
            item.mesh.visible=item.alive=true;
            item.position.copy(position);
            item.velocity.set(Math.random()-.5,Math.random()-.5,Math.random()-.5).multiplyScalar(14);
            item.life=24;
        }
    }

    damage(e,power) {
        e.hit=1;
        this.hit=.16;
        e.hp-=power;
        if(e.hp>0) return;
        e.alive=e.mesh.visible=false;
        if(e.boss) this.lance.active=this.barrier.visible=false;
        this.kills++;
        this.events.offerRing(e.position);
        if(!this.enemies.some(enemy=>enemy.alive)) this.nextSpawn=Math.min(1.1,this.nextSpawn);
        this.chain=this.combo>0?Math.min(5,this.chain+1):1;
        this.combo=5;
        this.award((e.boss?1300:100)*this.chain);
        this.effects.burst(e.position,e.boss?'boss':'drone');
        this.sound.play('boom');
        this.drop(e.position,e.boss?7:1);
        if(e.boss) {
            this.nextBoss=this.kills+12;
            this.hull=Math.min(100,this.hull+50);
            this.toast('Kommandoschiff zerstört · Hülle repariert',2);
        }
    }

    takeHit(amount) {
        if(this.invulnerable>0) return;
        this.invulnerable=.35;
        this.hurt=1;
        this.regen=4;
        this.hull=Math.max(0,this.hull-Math.max(0,amount-this.shield));
        this.shield=Math.max(0,this.shield-amount);
        this.sound.play('hit');
    }

    nova() {
        if(this.pulse>0) return;
        this.pulse=this.empTime;
        this.stun=2.3;
        this.effects.burst(this.player,'nova');
        this.sound.play('nova');
        const missile=this.events.missile;
        if(missile.alive&&missile.position.distanceTo(this.player)<=100) this.events.reflect(false);
        for(const bullet of this.shots) {
            if(bullet.alive&&bullet.position.distanceTo(this.player)<100) bullet.alive=bullet.mesh.visible=false;
        }
        for(const e of this.enemies) {
            if(!e.alive || e.position.distanceTo(this.player)>100) continue;
            this.damage(e,e.boss?11:3);
            e.fire=Math.max(e.fire,1.5);
            e.stunnedUntil=this.age+this.stun;
            e.disarmedUntil=this.age+6;
            if(e.boss) e.protected=this.barrier.visible=this.lance.active=false;
        }
    }

    // Aim the turret at the cursor. A small magnetic cone compensates for
    // motion on mobile, while real obstructions still stop both weapons.
    sight(camera,pointer,tracking) {
        this.aim.set(pointer?pointer.x:0,pointer?pointer.y:0);
        this.ray.setFromCamera(this.aim,camera);
        const {origin,direction}=this.ray.ray;
        let assisted=null;
        let best=Infinity;
        for(const e of this.targets) {
            if(!e.alive) continue;
            const offset=this.v.subVectors(e.position,origin);
            const range=offset.length();
            if(range>gunRange+10) continue;
            const dot=offset.normalize().dot(direction);
            const cost=(1-dot)*range/Math.max(1,e.radius);
            if(dot>0 && cost<best && (1-dot)<.5*(e.radius/range+(pointer?.touch ? .13 : .07))**2) {
                best=cost;assisted=e;
            }
        }
        // A rock directly under the reticle takes priority over a near miss
        // on a drone. Lock-on follows its target only after turning toward it.
        let distance=gunRange;
        for(const r of this.rocks) {
            if(!r.broken) distance=Math.min(distance,contact(origin,direction,r.position,r.radius*1.12));
        }
        if(assisted && distance<gunRange && distance<contact(origin,direction,assisted.position,assisted.radius)) assisted=null;
        if(!pointer && tracking && this.locked?.alive &&
            this.v.subVectors(this.locked.position,origin).normalize().dot(direction)>.97) assisted=this.locked;
        if(assisted) this.d.subVectors(assisted.position,this.player).normalize();
        else this.d.copy(origin).addScaledVector(direction,distance+.1).sub(this.player).normalize();
        let length=gunRange;
        this.focus=null;
        const test=(object,radius,shootable)=>{
            const t=contact(this.player,this.d,object.position,radius);
            if(t<length) {length=t; this.focus=shootable?object:null;}
        };
        for(const b of this.blockers) test(b,b.radius,false);
        for(const r of this.rocks) if(!r.broken) test(r,r.radius*1.12,true);
        for(const e of this.targets) if(e.alive) test(e,e.protected?12.4:e.radius,true);
        this.end.copy(this.player).addScaledVector(this.d,length);
    }

    fire(right,forward) {
        this.cool+=this.boost>0 ? .09 : .153-.014*this.levels[0];
        this.sound.play('laser');
        for(const side of [-1,1]) {
            this.muzzle.copy(this.player).addScaledVector(right,1.88*side).addScaledVector(forward,1.35);
            this.effects.laser(this.muzzle,this.end);
        }
        if(!this.focus) return;
        const victim=this.focus;
        const power=1+this.levels[0]*.5;
        this.effects.burst(this.end,'spark');
        if(victim.rocket) this.events.intercept();
        else if(victim.comet) this.hunt.strike(this,power);
        else if(victim.group) {
            this.events.addCharge(6);
            this.hit=.16;
            if(!victim.hp) victim.hp=Math.ceil(victim.radius*.75);
            victim.hp-=power;
            if(victim.hp>0) return;
            victim.broken=this.age+42;
            victim.group.setMatrixAt(victim.index,this.zero);
            victim.group.instanceMatrix.needsUpdate=true;
            this.effects.burst(victim.position,'rock');
            this.sound.play('boom');
            this.award(35);
            this.drop(victim.position,victim.radius>4?3:1);
        } else if(victim.protected) {
            victim.hit=1;
            if(this.age>(this.hintUntil||0)) {
                this.toast('Energieschild · Näher als 80 m heranfliegen oder EMP nutzen',2.8);
                this.hintUntil=this.age+6;
            }
        } else {
            this.events.addCharge(victim.boss?6:victim.hp<=power?26:12);
            this.damage(victim,power);
        }
    }

    // Escorts intercept incoming plasma first, then engage nearby targets.
    // They respect the same solid cover and boss shield as the player's guns.
    coverFire(origin) {
        let target=null,range=32;
        for(const shot of this.shots) {
            if(!shot.alive) continue;
            const distance=origin.distanceTo(shot.position);
            if(distance<range && this.d.subVectors(this.player,shot.position).dot(shot.velocity)>0) {
                range=distance;
                target=shot;
            }
        }
        const intercept=!!target;
        if(!intercept) {
            range=153;
            for(const e of this.enemies) {
                if(!e.alive||e.protected) continue;
                const distance=origin.distanceTo(e.position);
                if(distance>=range) continue;
                this.d.subVectors(e.position,origin).normalize();
                const blocked=body=>!body.broken && origin.distanceToSquared(body.position)<(distance+body.radius)**2 &&
                    contact(origin,this.d,body.position,body.radius)<distance-e.radius;
                if(this.blockers.some(blocked)||this.rocks.some(blocked)) continue;
                target=e;
                range=distance;
            }
        }
        if(!target) return false;
        this.effects.laser(origin,target.position);
        this.effects.burst(target.position,'spark');
        this.sound.play('wing');
        if(intercept) target.alive=target.mesh.visible=false;
        else this.damage(target,1);
        return true;
    }

    volley(e,velocity) {
        const distance=e.position.distanceTo(this.player);
        const speed=e.boss?52:39+Math.min(17,this.kills*.45);
        for(let i=e.boss?-1:0;i<=(e.boss?1:0);i++) {
            const shot=this.shots.find(s=>!s.alive);
            if(!shot) break;
            shot.alive=shot.mesh.visible=true;
            shot.position.copy(e.position);
            const target=this.a.copy(this.player).addScaledVector(velocity,Math.min(.46,distance/speed*.33));
            target.x+=i*7;
            target.y+=i*3;
            shot.velocity.subVectors(target,shot.position).normalize().multiplyScalar(speed);
            shot.life=5.5;
            shot.power=e.boss?19:12;
            shot.mesh.lookAt(target);
        }
        this.sound.play('enemyShot');
    }

    // Lock onto a point in space. The pilot has 1.6 s to leave the line of fire.
    chargeLance(boss) {
        const beam=this.lance;
        if(!beam.active) {
            beam.active=true;
            beam.aim.copy(this.player);
            this.sound.play('lock');
        }
        const origin=boss.position;
        const direction=this.trace.subVectors(beam.aim,origin).normalize();
        const length=Math.min(235,this.coverDistance(origin,direction,235));
        beam.end.copy(origin).addScaledVector(direction,length);
        beam.danger=contact(origin,direction,this.player,5.5)<=length;
        const fired=boss.fire<=0;
        this.effects.lance(origin,beam.end,fired);
        if(!fired) return;
        if(beam.danger) this.takeHit(32);
        else this.award(150);
        this.sound.play('lance');
        beam.active=boss.heavy=false;
        boss.fire=1.8;
    }

    hostiles(dt,velocity,forward) {
        this.nextSpawn-=dt;
        if(this.nextSpawn<=0 || (this.kills>=this.nextBoss&&!this.boss.alive)) {
            this.reinforce(forward);
            // Stagger a wingman behind the first arrival after the sky clears.
            const count=this.enemies.filter(e=>e.alive).length;
            this.nextSpawn=count<=1 ? 1.2 : Math.max(1.1,2.4-this.kills*.055);
        }
        for(const e of this.enemies) {
            if(!e.alive) continue;
            const toPlayer=this.d.subVectors(this.player,e.position);
            const distance=toPlayer.length();
            if(distance>360) {
                if(e.boss) {
                    e.position.copy(this.player).addScaledVector(forward,156);
                    this.barrier.position.copy(e.position);
                    this.lance.active=false;
                    e.fire=2.4;
                }
                else e.mesh.visible=e.alive=false;
                continue;
            }
            toPlayer.normalize();
            const sin=Math.sin(e.phase+this.age*.85);
            const stun=e.stunnedUntil>this.age;
            const desired=this.a.copy(toPlayer);
            const hold=e.boss?88:e.rush?21:49;
            desired.multiplyScalar(clamp((distance-hold)*.8,-20,e.rush?44:23));
            desired.x+=toPlayer.z*e.flank*(e.boss?6:9)*sin;
            desired.z-=toPlayer.x*e.flank*(e.boss?6:9)*sin;
            desired.y+=sin*5;
            for(const b of this.blockers) {
                const push=this.v.subVectors(e.position,b.position);
                const delta=b.radius+e.radius+14-push.length();
                if(delta>0) desired.addScaledVector(push.normalize(),delta*3.5);
            }
            for(const other of this.enemies) {
                if(other===e||!other.alive) continue;
                const push=this.v.subVectors(e.position,other.position);
                const overlap=e.radius+other.radius+8-push.length();
                if(overlap>0) desired.addScaledVector(push.normalize(),overlap*2.7);
            }
            if(stun) desired.set(0,0,0);
            e.velocity.lerp(desired,1-Math.exp(-dt*3));
            e.position.addScaledVector(e.velocity,dt);
            if(Math.abs(e.position.x)<18&&Math.abs(e.position.z)<18&&Math.abs(e.position.y)<7) e.position.y=7;
            if(distance<e.radius+2.35) {
                e.position.copy(this.player).addScaledVector(toPlayer,-e.radius-2.6);
                if(!stun) this.takeHit(16);
            }
            if(e.boss) {
                e.protected=distance>80 && e.disarmedUntil<=this.age;
                this.barrier.position.copy(e.position);
                this.barrier.visible=e.protected;
                this.barrier.material.uniforms.time.value=this.age;
                this.barrier.material.uniforms.flash.value=e.hit;
            }
            e.mesh.lookAt(this.player);
            e.mesh.rotateZ(sin*.23);
            if(!stun && (distance<148||e.boss&&this.lance.active)) e.fire-=dt;
            e.charge=stun?0:clamp(1-e.fire/(e.boss&&e.heavy?1.6:.82),0,1);
            if(e.boss&&e.heavy&&!stun&&e.fire<=1.6) this.chargeLance(e);
            else if(e.fire<=0 && !stun) {
                this.volley(e,velocity);
                if(e.boss) e.heavy=true;
                e.fire=e.boss?3.5:Math.max(1.7,3.7-this.kills*.055)+Math.random()*.9;
            }
            e.hit=Math.max(0,e.hit-dt*4);
            e.mesh.userData.animate(this.age,e.hit,e.charge);
        }
    }

    bolts(dt,previous) {
        for(const shot of this.shots) {
            if(!shot.alive) continue;
            shot.life-=dt;
            // Relative motion keeps a boosted ship from tunnelling through plasma.
            const path=this.v.copy(shot.velocity).multiplyScalar(dt);
            const relative=this.b.subVectors(previous,this.player).add(path);
            const relativeLength=relative.length();
            const hit=contact(shot.position,relative.normalize(),previous,2.52);
            const length=path.length();
            path.normalize();
            let obstruction=Infinity;
            for(const b of this.blockers) obstruction=Math.min(obstruction,contact(shot.position,path,b.position,b.radius));
            for(const rock of this.rocks) {
                if(rock.broken || rock.position.distanceToSquared(shot.position)>(rock.radius+length)**2) continue;
                obstruction=Math.min(obstruction,contact(shot.position,path,rock.position,rock.radius));
            }
            if(hit<=relativeLength && obstruction>length) {
                this.takeHit(shot.power);
                shot.life=0;
            }
            if(shot.life<=0 || obstruction<=length) shot.alive=shot.mesh.visible=false;
            else shot.position.addScaledVector(path,length);
        }
    }

    salvage(dt) {
        for(const c of this.caches) {
            if(!c.alive) {
                if(this.age>=c.returnAt && c.position.distanceTo(this.player)>38) c.alive=c.mesh.visible=true;
                continue;
            }
            c.mesh.rotation.y+=dt*.64;
            c.mesh.rotation.x+=dt*.39;
            if(c.position.distanceTo(this.player)>13) continue;
            c.mesh.visible=c.alive=false;
            c.returnAt=this.age+56;
            this.hull=Math.min(100,this.hull+45);
            this.boost=12;
            this.ore+=3;
            this.award(250);
            this.sound.play('upgrade');
            this.effects.burst(c.position,'loot');
            this.toast('Versorgung · Reparatur und 12 s Schnellfeuer',3);
        }
        for(const item of this.loot) {
            if(!item.alive) continue;
            item.life-=dt;
            const toShip=this.d.subVectors(this.player,item.position);
            const range=toShip.length();
            item.mesh.rotation.y+=dt*2;
            if(range<59+this.levels[2]*16) {
                item.velocity.lerp(toShip.normalize().multiplyScalar(Math.min(92,range*6)),1-Math.exp(-7*dt));
            } else item.velocity.multiplyScalar(1-dt*1.8);
            item.position.addScaledVector(item.velocity,dt);
            if(range<5 || item.position.distanceTo(this.player)<5) {
                this.effects.burst(item.position,'loot');
                this.sound.play('loot');
                this.ore++;
                this.shield=Math.min(this.capacity,this.shield+8);
                this.award(20);
                if(this.ore===this.price && this.canBuy) this.toast('Upgrade bereit · Werkstatt öffnen',2);
                item.life=0;
            }
            if(item.life<=0) item.alive=item.mesh.visible=false;
        }
    }

    update(dt,game,input) {
        const {forward,right,velocity,previous,camera}=game;
        this.age+=dt;
        this.cool=Math.max(-dt,this.cool-dt);
        for(const k of ['combo','pulse','hurt','hit','boost','regen','invulnerable']) this[k]=Math.max(0,this[k]-dt);
        if(this.regen===0 && this.hull>0) this.shield=Math.min(this.capacity,this.shield+dt*(6+3*this.levels[1]));
        for(const r of this.rocks) if(r.broken && this.age>=r.broken && this.player.distanceTo(r.position)>r.radius+22) this.restore(r);
        if(input.nova) this.nova();
        this.hostiles(dt,velocity,forward);
        this.hunt.update(dt,this,game,input.reduced);
        this.sight(camera,input.pointer,game.assist);
        if(input.fire && this.cool<=0) {
            const wing=game.ship ? this.wing.set(1,0,0).applyQuaternion(game.ship.quaternion) : right;
            this.fire(wing,forward);
        }
        if(input.arc) this.events.fireArc();
        if(!input.fire) this.cool=Math.max(0,this.cool);
        this.bolts(dt,previous);
        this.events.update(dt,game,input.reduced);
        if(this.hull>0) this.salvage(dt);
        this.effects.update(dt,camera,input.reduced);
    }
}
