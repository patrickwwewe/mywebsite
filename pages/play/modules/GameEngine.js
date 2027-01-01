import { Sound } from './Sound.js?v=7';
import { Combat, modules } from './Combat.js?v=7';
import { createScope } from './Scope.js?v=7';
import { bindFlightPointer } from './FlightPointer.js?v=5';
import { captureLift, placeFlightView } from './FlightView.js';
import { createStarship } from './Starship.js?v=6';
import { createStation } from './Station.js';
import { createWorlds } from './Worlds.js';
import { CENTER, RADIUS, createBlackHole } from './BlackHole.js';
import { BASE, createCourse, createBelt, createFlightDust, targets, legs, crossesGate } from './Course.js?v=7';

const T=window.THREE;
const $=id=>document.getElementById(id);
const canvas=$('gameCanvas');
const sound=new Sound();
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const fmt=x=>x.toFixed(1).replace('.',',');
const split=v=>String(v+1).padStart(2,'0');
const text=(id,value)=>{ if($(id).textContent!==value) $(id).textContent=value; };
const keys=new Set();
const axes={x:0,y:0};
const held=(...codes)=>codes.some(k=>keys.has(k));
const movementKeys=new Set(['KeyW','KeyS','KeyA','KeyD','ShiftLeft','ShiftRight','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']);
const liftDuration=1.6;
const progressKey='space-adventure.3d.v1';

class GameEngine {
    constructor() {
        this.scene=new T.Scene();
        this.camera=new T.PerspectiveCamera(67,1,.08,4000);
        this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
        this.renderer.outputEncoding=T.sRGBEncoding;
        this.limit=2050000;
        this.slow=0;
        this.clock=0;
        this.last=0;
        this.core=new T.Vector3(...CENTER);
        this.position=new T.Vector3();
        this.velocity=new T.Vector3();
        this.dodgeVector=new T.Vector3();
        this.forward=new T.Vector3();
        this.right=new T.Vector3();
        this.target=new T.Vector3();
        this.rotation=new T.Euler(0,0,0,'YXZ');
        this.direction=new T.Vector3();
        this.previous=new T.Vector3();
        this.best=0;
        try {
            const n=Number(localStorage.getItem(progressKey));
            if(Number.isFinite(n)&&n>0) this.best=n;
        } catch { /* Scores remain available for this session. */ }
        this.cursor={x:0,y:0};
        this.scope=createScope(T,$('scope'));
        this.setupScene();
        this.bindControls();
        this.resize();
        this.dock();
        $('loadingOverlay').hidden=true;
        $('gameUI').hidden=false;
        this.frame=now=>{
            const dt=clamp((now-this.last)/1000,0,.1);
            this.last=now;
            if (!document.hidden && !$('panel').open) {
                this.clock+=dt;
                if(dt>.048 && this.limit>505000) {
                    if(++this.slow>=14) {
                        this.limit*=.68;
                        this.slow=0;
                        this.resize();
                    }
                } else this.slow=Math.max(0,this.slow-1);
                this.render(dt);
            }
            requestAnimationFrame(this.frame);
        };
        requestAnimationFrame(this.frame);
    }

    setupScene() {
        const scene=this.scene;
        const sky=new T.HemisphereLight(0x9cbaff,0x555880,.56);
        const key=new T.DirectionalLight(0xffc28e,1.21);
        key.position.set(-88,115,-170);
        const fill=new T.DirectionalLight(0xbde5ff,.46);
        fill.position.set(6,14,9);
        const deckLight=new T.PointLight(0x55ddff,.95,13);
        deckLight.position.set(0,4,-3);
        scene.add(sky,key,fill,deckLight);
        this.updateSky=createBlackHole(T,scene,ok=>{
            canvas.dataset.model=ok?'ready':'fallback';
            if(!ok) this.toast('Sternenmodell nicht erreichbar · Ersatzhimmel aktiv');
        });
        this.worlds=createWorlds(T);
        this.station=createStation(T);
        this.ship=createStarship(T);
        scene.add(this.worlds,this.station,this.ship);
        this.course=createCourse(T,scene);
        this.rocks=createBelt(T,scene);
        this.dust=createFlightDust(T,scene);
        this.planets=this.worlds.children.map(group=>({position:group.position,radius:group.scale.x}));
        // Ground contact and a local engine wash on the launch pad.
        const patch=document.createElement('canvas');
        patch.width=patch.height=128;
        const c=patch.getContext('2d');
        const g=c.createRadialGradient(64,64,0,64,64,64);
        g.addColorStop(0,'#000e');g.addColorStop(.52,'#0009');g.addColorStop(1,'#0000');
        c.fillStyle=g;c.fillRect(0,0,128,128);
        this.shadow=new T.Mesh(new T.PlaneGeometry(7,8),new T.MeshBasicMaterial({
            map:new T.CanvasTexture(patch),transparent:true,depthWrite:false
        }));
        this.shadow.rotation.x=-Math.PI/2;
        this.shadow.position.set(0,.026,-6);
        scene.add(this.shadow);
    }

    resize() {
        const w=innerWidth,h=innerHeight;
        this.camera.aspect=w/h;
        this.camera.fov=this.baseFov=w<h ? 78 : 66;
        this.camera.updateProjectionMatrix();
        this.renderer.setPixelRatio(Math.min(2,devicePixelRatio,Math.sqrt(this.limit/(w*h))));
        this.renderer.setSize(w,h,false);
    }

    changeMode(mode) {
        const keepMotion=mode==='lift'||(this.mode==='lift'&&mode==='flight');
        this.mode=document.body.dataset.mode=mode;
        $('deck').inert=mode!=='deck';
        $('deck').hidden=mode!=='deck'&&mode!=='lift';
        $('flight').hidden=mode!=='flight';
        $('orbit').hidden=mode!=='orbit';
        $('observe').hidden=mode!=='deck'&&mode!=='orbit';
        $('observe').setAttribute('aria-pressed',String(mode==='orbit'));
        $('up').hidden=mode==='lift';
        text('up',mode==='deck'?'Springen':'Steigen');
        $('boost').hidden=$('down').hidden=mode!=='flight';
        const combat=this.free&&mode==='flight';
        document.body.toggleAttribute('data-combat',combat);
        $('combat').hidden=!combat;
        $('waypoint').hidden=mode!=='flight'||combat;
        $('assist').title=combat?'Verfolgt eine Drohne':'Richtet die Nase aufs nächste Tor aus';
        $('toast').hidden=true;
        this.clearInput(keepMotion);
        this.setCamera(false);
        this.ship.visible=this.station.visible=mode!=='orbit';
    }

    dock() {
        this.blendLift=null;
        this.liftObjects=null;
        this.combat?.clear();
        this.free=false;
        this.changeMode('deck');
        this.ship.position.set(0,.86,-6);
        this.ship.rotation.set(0,0,0);
        this.position.set(0,2.1,10);
        this.velocity.set(0,0,0);
        this.pitch=.025;
        this.yaw=this.roll=this.elapsed=this.legTime=this.liftTime=0;
        this.gate=0;
        this.shield=0;
        this.course.locate(-1);
        this.shadow.visible=true;
        this.shadow.material.opacity=1;
        this.updateSpeedEffect();
        this.lock(false);
        $('steps').replaceChildren();
        text('phase','Station E-01');
        text('levelValue','Startdeck');
        $('impact').style.opacity=0;
        this.render(0);
    }

    observe() {
        if(this.mode==='orbit') return this.dock();
        if(this.mode!=='deck') return;
        this.changeMode('orbit');
        this.shadow.visible=false;
        this.pitch=-.84;
        this.yaw=0;
        this.distance=435;
        text('phase','Observatorium');
        text('levelValue','Galaxieansicht');
        this.toast('Ziehen zum Drehen · + und − zum Zoomen');
    }

    orbit(dt) {
        if(!reduced.matches) this.yaw+=dt*.025;
        this.camera.position.setFromSphericalCoords(this.distance,Math.PI*.5-this.pitch,this.yaw).add(this.core);
        this.camera.lookAt(this.core);
    }

    launch(free=true) {
        if(this.mode!=='deck') return;
        this.blendLift=captureLift(this.camera,this.ship);
        this.changeMode('lift');
        // Build the scene before the camera moves. Physics and timers wait for flight.
        this.prepareFlight(free);
        this.liftObjects=free
            ? [...this.combat.enemies,...this.combat.caches].filter(item=>item.alive).map(item=>item.mesh)
            : [this.course.hoop,this.course.next];
        this.liftTime=0;
        sound.play('launch');
    }

    lift(dt) {
        this.liftTime+=dt;
        // Avoid an extra stationary frame when e.g. 96 ticks sum to 1.5999999999.
        const done=reduced.matches||this.liftTime>=liftDuration-1e-8;
        placeFlightView(this);
        const u=this.blendLift(done?1:this.liftTime/liftDuration);
        this.shadow.material.opacity=1-u;
        for(const mesh of this.liftObjects) mesh.scale.setScalar(Math.max(.001,u));
        this.liftPower=(.01+4*u)*(1-u);
        sound.setFlight(.85*this.liftPower);
        if(done) {
            this.blendLift=this.liftObjects=null;
            this.enterFlight();
        }
    }

    beginCombat() {
        this.prepareFlight(true);
        this.enterFlight();
    }

    beginLeg(stage) {
        this.prepareFlight(false,stage);
        this.enterFlight();
    }

    prepareFlight(free,stage=0) {
        this.free=free;
        this.velocity.set(0,0,0);
        this.shield=this.roll=this.yaw=this.pitch=0;
        if(free) {
            this.combat??=new Combat(T,this.scene,this.rocks,this.core,RADIUS,this.planets,sound,(s,t)=>this.toast(s,t));
            this.course.locate(-1);
            this.elapsed=this.evadeTime=this.evadeCooldown=0;
            this.evadeHeld=false;
            this.position.set(...BASE);
            this.combat.start(this.position);
            this.lock(matchMedia('(pointer:coarse)').matches);
        } else {
            this.gate=targets.findIndex(t=>t.stage===stage);
            this.position.set(...(targets[this.gate-1]?.point||BASE));
            this.elapsed=this.legTime;
            this.course.locate(this.gate);
            this.lookAtTarget(true);
        }
    }

    enterFlight() {
        this.changeMode('flight');
        this.shadow.visible=false;
        this.flightCamera();
        const touch=matchMedia('(pointer:coarse)').matches;
        if(this.free) {
            this.forward.set(0,0,-1).applyEuler(this.rotation);
            this.right.set(1,0,0).applyEuler(this.rotation);
            this.scope(this);
            this.toast(touch?'Feuer halten · Zielhilfe ist aktiv':'Linksklick oder Leertaste feuern · F für Zielhilfe',3.8);
        } else {
            this.updateGateHud();
            this.toast(touch?'Stick nach vorn für Schub':'W für Schub · F für Zielhilfe',3.6);
        }
    }

    updateGateHud() {
        const {stage,order}=targets[this.gate];
        text('phase','Etappe '+split(stage)+' / '+split(legs.length-1));
        text('levelValue',legs[stage].name);
        $('steps').innerHTML=legs[stage].gates.map((_,i)=>'<i class="'+(i===order?'current':i<order?'done':'')+'"></i>').join('');
    }

    lookAtTarget(snap,dt=0) {
        const point=this.free?this.combat.target(this.forward,true)?.position:this.course.hoop.position;
        if(!point) return;
        this.direction.subVectors(point,this.position).normalize();
        const yaw=Math.atan2(-this.direction.x,-this.direction.z);
        const pitch=Math.asin(clamp(this.direction.y,-1,1));
        const diff=yaw-this.yaw;
        const blend=snap?1:1-Math.exp(-7*dt);
        this.yaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*blend;
        const elevation=pitch-this.pitch;
        this.pitch+=Math.atan2(Math.sin(elevation),Math.cos(elevation))*blend;
    }

    lock(active) {
        this.assist=active;
        if(active) this.pointing=false;
        if(!active&&this.combat) this.combat.locked=null;
        $('assist').setAttribute('aria-pressed',String(active));
    }

    trackComet() {
        if(!this.free||this.mode!=='flight'||!this.combat.hunt.comet.alive) return;
        const b=this.combat;
        if(b.locked===b.hunt.comet) {
            b.locked=null;
            this.lock(this.restoreAssist);
        } else {
            this.restoreAssist=this.assist;
            b.locked=b.hunt.comet;
            this.lock(true);
        }
    }

    setCamera(cockpit) {
        this.cockpit=cockpit;
        $('cockpit').hidden=!cockpit;
        $('view').querySelector('span').textContent=cockpit?'Außen':'Cockpit';
        this.ship.visible=!cockpit;
    }

    toast(msg,seconds=2.2) {
        text('toast',msg);
        $('toast').hidden=false;
        this.until=this.clock+seconds;
    }

    steer(dx,dy) {
        if($('panel').open) return;
        if(this.mode==='lift') {
            // Ease into manual control over the last 400 ms of the camera move.
            const gain=T.MathUtils.smoothstep(this.liftTime,liftDuration-.4,liftDuration);
            dx*=gain;
            dy*=gain;
        }
        if(this.assist && (dx||dy)) this.lock(false);
        const flying=this.mode==='flight'||this.mode==='lift';
        this.yaw-=flying&&Math.cos(this.pitch)<0 ? -dx : dx;
        this.pitch=flying ? this.pitch-dy : clamp(this.pitch-dy,-1.52,1.52);
    }

    walk(dt,forward,strafe,boost) {
        const speed=(boost?9.8:5.25)*dt/Math.max(1,Math.hypot(forward,strafe));
        const x=this.position.x+speed*(strafe*Math.cos(this.yaw)-forward*Math.sin(this.yaw));
        const z=this.position.z+speed*(-forward*Math.cos(this.yaw)-strafe*Math.sin(this.yaw));
        // Walk around the parked ship and stay inside the railings.
        if(Math.abs(x)>2.55 || Math.abs(z+6)>3.13) {
            this.position.x=clamp(x,-11.45,11.45);
            this.position.z=clamp(z,-14.5,14.5);
        }
        this.velocity.y-=17*dt;
        this.position.y+=this.velocity.y*dt;
        if(this.position.y<=2.1) {this.position.y=2.1;this.velocity.y=0;}
        this.camera.position.copy(this.position);
        this.camera.rotation.set(this.pitch,this.yaw,0,'YXZ');
        this.ship.position.y=.86+(reduced.matches?0:.05*Math.sin(this.clock*1.35));
    }

    updateSpeedEffect() {
        const moving=this.mode==='flight' && !reduced.matches;
        const speed=moving?this.velocity.length():0;
        this.dust(this.velocity,clamp((speed-28)/47,0,1));
        const fov=this.baseFov+clamp((speed-40)/35,0,1)*8;
        if(Math.abs(this.camera.fov-fov)>.01) {
            this.camera.fov=fov;
            this.camera.updateProjectionMatrix();
        }
    }

    flightCamera() {
        this.updateSpeedEffect();
        placeFlightView(this);
        if(this.free&&this.evadeTime>0&&!reduced.matches) {
            const progress=1-this.evadeTime/.58;
            this.ship.rotation.z-=this.evadeSide*2*Math.PI*progress*progress*(3-2*progress);
        }
        if(!reduced.matches && this.shield>0) this.camera.position.y+=Math.sin(this.clock*63)*.095*this.shield;
        this.camera.updateMatrixWorld();
        text('speed',Math.round(this.velocity.length()).toString());
        text('timer',fmt(this.elapsed));
        text('altitude','Y '+this.position.y.toFixed(0)+' M');
        if(this.free) return;
        const p=this.course.hoop.position;
        const distance=p.distanceTo(this.position);
        const point=this.target.copy(p).project(this.camera);
        const behind=point.z>1;
        const u=point.x*(behind?-1:1),v=point.y*(behind?1:-1);
        const x=u*innerWidth/2,y=v*innerHeight/2;
        const k=Math.max(1,Math.abs(x)/(.5*innerWidth-68),Math.abs(y)/(.32*innerHeight));
        const arrow=$('waypoint');
        const outside=k>1||behind;
        const sx=behind && Math.abs(x)<4 ? innerWidth*.78 : innerWidth*.5+x/k;
        const sy=innerHeight*.5+y/k;
        const offset=clamp(innerHeight*11/Math.max(1,distance),35,innerHeight*.17);
        arrow.style.left=sx+'px';
        arrow.style.top=clamp(sy-(outside?0:offset),80,innerHeight-62)+'px';
        arrow.querySelector('span').style.transform='rotate('+(outside?Math.atan2(y,x)+Math.PI/2:Math.PI)+'rad)';
        arrow.querySelector('em').textContent=(behind?'Wenden · ':'')+Math.round(distance)+' m';
    }

    fly(dt,drive,strafe,boost) {
        this.elapsed+=dt;
        this.shield=Math.max(0,this.shield-dt);
        if(this.assist) this.lookAtTarget(false,dt);
        this.rotation.set(this.pitch,this.yaw,0,'YXZ');
        this.forward.set(0,0,-1).applyEuler(this.rotation);
        this.right.set(1,0,0).applyEuler(this.rotation);
        const lift=+held(this.free?'KeyE':'Space','up')-held('KeyC','ControlLeft','down');
        const speed=boost?75:38;
        this.direction.copy(this.forward).multiplyScalar(drive).addScaledVector(this.right,strafe);
        this.direction.y+=lift;
        this.direction.clampLength(0,1).multiplyScalar(speed);
        if(this.free) {
            this.evadeCooldown=Math.max(0,this.evadeCooldown-dt);
            this.evadeTime=Math.max(0,this.evadeTime-dt);
            const evade=boost&&Math.abs(strafe)>.72;
            if(evade&&!this.evadeHeld&&this.evadeCooldown===0) {
                this.evadeTime=.58;
                this.evadeCooldown=2.6;
                this.evadeSide=Math.sign(strafe);
                this.dodgeVector.copy(this.right).multiplyScalar(this.evadeSide);
                this.combat.invulnerable=.58;
                sound.play('launch');
            }
            this.evadeHeld=evade;
            if(this.evadeTime>0) {
                this.direction.copy(this.dodgeVector).multiplyScalar(83);
            }
        }
        this.roll+=(-.28*strafe-this.roll)*(1-Math.exp(-6*dt));
        const range=this.position.distanceTo(this.core);
        // Flight computer damps inertia. Gravity increases sharply close to the shadow.
        this.velocity.lerp(this.direction,1-Math.exp(-4.8*dt));
        this.direction.subVectors(this.core,this.position).normalize();
        this.velocity.addScaledVector(this.direction,dt*148000/Math.max(1,range*range));
        this.previous.copy(this.position);
        this.position.addScaledVector(this.velocity,dt);
        const coreDistance=this.position.distanceTo(this.core);
        if(coreDistance<=RADIUS+2) return this.pause('core');
        if(coreDistance>1200) return this.pause('lost');
        for (const body of this.planets) {
            if(this.position.distanceToSquared(body.position)<(body.radius+4)**2) return this.pause('lost');
        }
        if(Math.abs(this.position.x)<16 && Math.abs(this.position.z)<16 && this.position.y<3 && this.position.y>-5) {
            this.position.y=this.previous.y>0 ? 3 : -5;
            this.velocity.y=0;
        }
        for(const rock of this.rocks) {
            if(rock.broken || this.position.distanceToSquared(rock.position)>(rock.radius+1.6)**2) continue;
            const n=this.direction.subVectors(this.position,rock.position).normalize();
            this.position.copy(rock.position).addScaledVector(n,rock.radius+1.7);
            this.velocity.reflect(n).multiplyScalar(.58);
            if(!this.shield) {
                this.shield=.65;
                if(this.free) this.combat.takeHit(9);
                else { sound.play('crash'); this.toast('Asteroidenkontakt · Schutzfeld aktiv'); }
            }
        }
        if (!this.free && crossesGate(this.previous,this.position,this.course.hoop.position,this.course.normal)) {
            this.course.passed();
            this.gate++;
            if(this.gate===targets.length) {
                this.gate--;
                this.best=Math.min(this.best||this.elapsed,this.elapsed);
                try { localStorage.setItem(progressKey,String(this.best)); } catch {}
                sound.play('win');
                return this.pause('win');
            }
            if(targets[this.gate].order===0) {
                this.legTime=this.elapsed;
                this.toast('Etappe geschafft · Kontrollpunkt gespeichert');
            } else this.toast('Tor '+this.gate+' / '+targets.length+' passiert',1.25);
            sound.play('collect');
            this.course.locate(this.gate);
            this.updateGateHud();
        }
        this.flightCamera();
        let impact=Math.max(this.shield,clamp((87-coreDistance)/33,0,1));
        if(this.free) {
            this.combat.update(dt,this,{
                pointer:this.pointing&&!held('Space','fire') ? this.cursor : null, nova:this.wantNova,arc:this.wantArc,
                fire:this.tapShot||held('Space','fire','mouseFire'),reduced:reduced.matches
            });
            this.tapShot=this.wantNova=this.wantArc=false;
            if(this.combat.locked?.comet && !this.combat.locked.alive) {
                this.combat.locked=null;
                this.lock(this.restoreAssist);
            }
            this.scope(this);
            impact=Math.max(impact,this.combat.hurt*.75);
            if(!this.combat.hull) return this.pause('wreck');
        }
        $('impact').style.opacity=String(impact);
        sound.setFlight(Math.min(1,this.velocity.length()/65));
    }

    render(dt) {
        this.resetPointer.tick(dt);
        const drive=+held('KeyW')-held('KeyS')-axes.y;
        const strafe=+held('KeyD')-held('KeyA')+axes.x;
        const boost=held('ShiftLeft','ShiftRight','boost');
        if(this.clock>this.until) $('toast').hidden=true;
        this.steer((+held('ArrowRight')-held('ArrowLeft'))*dt*1.77,(+held('ArrowDown')-held('ArrowUp'))*dt*1.37);
        if(this.mode==='deck') this.walk(dt,drive,strafe,boost);
        else if(this.mode==='orbit') this.orbit(dt);
        else if(this.mode==='lift') this.lift(dt);
        else this.fly(dt,drive,strafe,boost);
        const t=reduced.matches?0:this.clock;
        const thrust=this.mode==='lift' ? this.liftPower : this.mode==='deck' ? .01 : Math.min(1,this.velocity.length()/40);
        const boosting=boost && this.mode==='flight' && drive>0;
        this.ship.userData.animate(t,thrust,boosting);
        this.updateSky(this.camera,t);
        this.worlds.userData.animate(t);
        this.course.update(t,dt);
        this.renderer.render(this.scene,this.camera);
    }

    clearInput(keepMotion=false) {
        const keepPointer=keepMotion&&this.mode==='flight';
        if(!keepPointer) {
            this.resetPointer();
            this.pointing=false;
        }
        this.tapShot=this.wantNova=this.wantArc=false;
        if(keepMotion) {
            // E starts the game and later climbs. Don't carry the launch key.
            for(const code of keys) {
                if(keepPointer&&(code==='mouseFire'||code==='Space'||code==='KeyC')) continue;
                if(!movementKeys.has(code)) keys.delete(code);
            }
        } else {
            keys.clear();
            axes.x=axes.y=0;
            $('pad').firstElementChild.style.transform='';
        }
        document.querySelectorAll('.active').forEach(el=>el.classList.remove('active'));
        sound.setFlight(0);
    }

    pause(reason='menu') {
        if($('panel').open) return;
        this.clearInput();
        this.reason=reason;
        const flying=this.mode==='flight';
        const combat=flying&&this.free;
        const shopping=reason==='shop';
        const dead=reason==='wreck'||reason==='lost'||reason==='core';
        $('restart').hidden=!flying || reason==='win'||shopping||(combat&&!dead);
        text('restart',combat?'Neues Gefecht':'Etappe neu starten');
        $('upgrades').hidden=!shopping;
        $('upgrades').replaceChildren();
        $('home').hidden=this.mode==='deck'||reason==='win'||shopping;
        const descriptions={
            orbit:['Galaxieansicht','Ziehe mit der Maus oder dem Finger über den Himmel, um die Galaxie zu drehen. Mit dem Mausrad oder den Tasten + und − änderst du die Entfernung.'],
            deck:['An Bord der E-01','Erkunde das Startdeck mit WASD. Ziehe mit der Maus, um dich umzusehen. Mit Shift sprintest du, mit der Leertaste springst du.','E startet das freie Gefecht gegen Drohnen. Mit T fliegst du im Torrennen durch zwölf Tore und kehrst zur Station zurück.'],
            combat:['Gefecht pausiert','Linksklick zielt und feuert. Halte die Leertaste für Dauerfeuer nach vorn. Mit gedrückter rechter Maustaste oder den Pfeiltasten fliegst du volle Kreise und Loopings. WASD bewegt dich, E steigt, C sinkt, Shift gibt Boost. Shift mit A oder D löst eine Ausweichrolle aus.','F verfolgt eine Drohne, V wechselt ins Cockpit. Q zündet einen EMP gegen Drohnen und Geschosse im Umkreis von 100 m.','Zerlege Drohnen und Asteroiden. Fliege nahe an goldene Kristalle heran und öffne mit U die Werkstatt. Türkise Versorgungskisten reparieren dich und geben 12 Sekunden Schnellfeuer.'],
            wreck:['Schiff zerstört','Weiche roten Plasmaschüssen mit A und D aus. Dein Schild regeneriert sich nach vier Sekunden ohne Treffer.'],
            shop:['Werkstatt','Wähle ein Modul für diesen Flug.'],
            flight:['Flug pausiert','W und S geben Schub vorwärts und rückwärts. A und D bewegen dich seitwärts. Mit der Maus ziehen oder mit den Pfeiltasten lenken. Leertaste steigt, C sinkt, Shift beschleunigt.','Mit F richtet sich der Bug auf das nächste Tor aus. Gib weiter Schub. V wechselt zwischen Cockpit und Außenansicht.'],
            core:['Vom Kern erfasst','Der Sog hat dein Schiff über den Ereignishorizont gezogen. Bleib beim nächsten Versuch weiter vom Kern entfernt.'],
            lost:['Flugzone verlassen','Du bist zu weit von der Route abgekommen. Am letzten Kontrollpunkt kannst du wieder einsteigen.'],
            win:['Heimkehr','Du hast alle zwölf Tore passiert und die Station erreicht.','Flugzeit '+fmt(this.elapsed)+' s · Bestzeit '+fmt(this.best)+' s']
        };
        const items=descriptions[reason==='menu'?(combat?'combat':flying?'flight':this.mode==='orbit'?'orbit':'deck'):reason];
        text('heading',items[0]);
        $('message').replaceChildren();
        const lines=items.slice(1);
        if(reason==='menu' && this.mode!=='orbit' && matchMedia('(pointer:coarse)').matches) {
            lines[0]='Steuere links mit dem Stick und ziehe rechts zum Umsehen. Im Flug kannst du die Zielhilfe einschalten und mit dem Stick nach vorn Schub geben.';
        }
        if(combat) {
            const b=this.combat;
            if(reason==='lost') lines[0]='Du hast die Flugzone verlassen oder bist mit einem Himmelskörper kollidiert.';
            if(reason==='menu'&&matchMedia('(pointer:coarse)').matches) {
                lines[0]='Links fliegen, rechts ziehen zum Steuern. Halte Feuer gedrückt und nutze die Zielhilfe, um Drohnen zu verfolgen. Für eine Rolle drückst du beim seitlichen Flug auf Boost.';
                lines[1]='EMP trifft Drohnen und Geschosse im Umkreis von 100 m. Die Cockpit-Taste wechselt die Sicht.';
                lines[2]=lines[2].replace('mit U die','die');
            }
            if(reason==='menu') {
                const touch=matchMedia('(pointer:coarse)').matches;
                const controls=touch?'Tippe auf „Komet“':'Drücke X';
                lines.unshift('Schieß Lenkraketen ab oder schick sie mit dem EMP zurück. Eine Rolle innerhalb von 36 m kontert die Rakete und lädt den Blitz sofort auf.');
                lines.unshift('Lasertreffer laden den Kettenblitz. '+(touch?'Tippe auf „Blitz“':'Drücke R')+', um bis zu fünf Gegner zu treffen oder das Bossschild zu öffnen. Flieg durch blaue Ringe für volle Ladung, Schild und Schnellfeuer.');
                lines.push(controls+', um den violetten Kometen zu verfolgen. Zerstöre ihn für 18 Sekunden Begleitschutz.');
            }
            if(shopping) {
                lines[0]=b.levels.every(n=>n===4)?'Alle Module sind voll ausgebaut.':
                    b.ore+' Kristalle an Bord. Ein Upgrade kostet '+b.price+' Kristalle. Sammle sie bei zerstörten Drohnen und Asteroiden. Die Module gelten für diesen Flug.';
                modules.forEach((m,i)=>{
                    const btn=document.createElement('button');
                    btn.textContent=m.name+' · '+(b.levels[i]===4?'Maximalstufe':'Stufe '+(b.levels[i]+2));
                    const hint=document.createElement('span');
                    hint.textContent=m.info;
                    btn.append(hint);
                    btn.disabled=!b.canBuy||b.levels[i]===4;
                    btn.onclick=()=>{
                        if(!b.upgrade(i)) return;
                        $('panel').close();
                        this.scope(this);
                    };
                    $('upgrades').append(btn);
                });
            } else {
                lines.push(b.kills+' Abschüsse · '+b.score+' Punkte · Rekord '+b.record);
                if(b.events.rings||b.events.counters) lines.push('Energieringe '+b.events.rings+' · Raketenkonter '+b.events.counters);
            }
        } else if(reason==='menu'&&this.best) lines.push('Persönliche Bestzeit · '+fmt(this.best)+' s');
        for(const line of lines) {
            const p=document.createElement('p');
            p.textContent=line;
            $('message').append(p);
        }
        $('resume').hidden=dead;
        text('resume',reason==='win'?'Zurück zum Startdeck':'Weiterspielen');
        if(dead) sound.play('crash');
        $('panel').showModal();
    }

    bindControls() {
        $('launch').onclick=()=>this.launch(false);
        $('patrol').onclick=()=>this.launch();
        $('shop').onclick=()=>this.pause('shop');
        $('trackComet').onclick=()=>this.trackComet();
        $('emp').onclick=()=>{this.wantNova=true;};
        $('arc').onclick=()=>{this.wantArc=true;};
        $('observe').onclick=$('return').onclick=()=>this.observe();
        const zoom=factor=>this.distance=clamp(this.distance*factor,95,900);
        $('closer').onclick=()=>zoom(.8);
        $('farther').onclick=()=>zoom(1.25);
        canvas.onwheel=e=>{if(this.mode==='orbit') zoom(e.deltaY>0?1.12:.9);};
        $('menu').onclick=()=>this.pause();
        $('home').onclick=()=>{$('panel').close();this.dock();};
        $('restart').onclick=()=>{
            $('panel').close();
            if(this.free) this.beginCombat();
            else this.beginLeg(targets[this.gate].stage);
        };
        $('resume').onclick=()=>{
            $('panel').close();
            if(this.reason==='win') this.dock();
        };
        $('panel').oncancel=e=>{
            e.preventDefault();
            if(this.reason==='menu'||this.reason==='shop') $('resume').click();
            else $('home').click();
        };
        $('assist').onclick=()=>this.lock(!this.assist);
        $('view').onclick=()=>this.setCamera(!this.cockpit);
        $('audio').onclick=()=>{
            sound.setEnabled(!sound.enabled);
            const label=sound.enabled?'Ton ausschalten':'Ton einschalten';
            $('audio').title=label;
            $('audio').setAttribute('aria-label',label);
            $('wave').setAttribute('d',sound.enabled?'M16 9q2 3 0 6m3-9q5 6 0 12':'M17 10l5 5m0-5-5 5');
            sound.play('click');
        };
        $('fullscreen').hidden=!document.fullscreenEnabled;
        $('fullscreen').onclick=async()=>{
            try {
                if(document.fullscreenElement) await document.exitFullscreen();
                else await document.documentElement.requestFullscreen();
            } catch { $('fullscreen').hidden=true; }
        };
        const jump=()=>{
            if(this.mode==='deck'&&this.position.y<=2.101) this.velocity.y=6.9;
        };
        window.addEventListener('keydown',e=>{
            if(e.ctrlKey||e.altKey||e.metaKey||$('panel').open) return;
            if(e.code==='Escape') {
                e.preventDefault();
                if(!e.repeat) this.pause();
                return;
            }
            if(e.code==='Space'||e.code.startsWith('Arrow')) e.preventDefault();
            if(e.repeat) return;
            keys.add(e.code);
            if(e.code==='Space') jump();
            if(e.code==='KeyE') this.launch();
            if(e.code==='KeyT') this.launch(false);
            if(e.code==='KeyG') this.observe();
            if(this.mode==='orbit' && ['+','-'].includes(e.key)) zoom(e.key==='+'?.8:1.25);
            if(this.mode==='flight') {
                if(e.code==='KeyF') $('assist').click();
                if(e.code==='KeyV') $('view').click();
                if(this.free) {
                    if(e.code==='KeyQ') this.wantNova=true;
                    if(e.code==='KeyR') this.wantArc=true;
                    if(e.code==='KeyX') this.trackComet();
                    if(e.code==='KeyU') this.pause('shop');
                    if(e.code==='Space') {this.tapShot=true;this.pointing=false;}
                    if(e.code.startsWith('Arrow')) this.pointing=false;
                } else if(e.code==='KeyR') this.beginLeg(targets[this.gate].stage);
            }
        });
        window.addEventListener('keyup',e=>keys.delete(e.code));
        this.resetPointer=bindFlightPointer(canvas,{
            fighting:()=>this.free&&(this.mode==='flight'||this.mode==='lift')&&!$('panel').open,
            aim:(x,y)=>{
                this.cursor.x=x*2/innerWidth-1;
                this.cursor.y=1-y*2/innerHeight;
                this.pointing=true;
            },
            center:()=>{this.pointing=false;},
            fire:pressed=>{
                if(pressed) {
                    this.tapShot=true;
                    keys.add('mouseFire');
                } else keys.delete('mouseFire');
            },
            steer:(dx,dy,type)=>{
                const scale=type==='mouse' ? .004 : .006;
                this.steer(dx*scale,dy*scale);
            }
        });
        const pad=$('pad');
        const joystick=e=>{
            if(!pad.hasPointerCapture(e.pointerId)) return;
            const box=pad.getBoundingClientRect();
            const r=box.width*.34;
            const x=(e.clientX-box.left-box.width/2)/r,y=(e.clientY-box.top-box.height/2)/r;
            const k=Math.max(1,Math.hypot(x,y));
            axes.x=x/k;axes.y=y/k;
            pad.firstElementChild.style.transform='translate('+axes.x*r+'px,'+axes.y*r+'px)';
        };
        pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);joystick(e);};
        pad.onpointermove=joystick;
        pad.onlostpointercapture=()=>{axes.x=axes.y=0;pad.firstElementChild.style.transform='';};
        for(const id of ['up','down','boost','fire']) {
            const el=$(id);
            el.onpointerdown=e=>{
                el.setPointerCapture(e.pointerId);
                el.classList.add('active');
                keys.add(id);
                if(id==='up') jump();
                if(id==='fire') {this.tapShot=true;this.pointing=false;}
            };
            el.onlostpointercapture=()=>{keys.delete(id);el.classList.remove('active');};
            el.oncontextmenu=e=>e.preventDefault();
        }
        const suspend=()=>{
            this.clearInput();
            if(this.mode!=='deck') this.pause();
        };
        window.addEventListener('blur',suspend);
        window.addEventListener('resize',()=>this.resize());
        document.addEventListener('visibilitychange',()=>{
            if(document.hidden) suspend();
            sound.setHidden(document.hidden);
        });
        canvas.addEventListener('webglcontextlost',e=>{
            e.preventDefault();
            suspend();
            $('loadingOverlay').hidden=false;
            text('status','Grafikverbindung unterbrochen. Die Szene wird wiederhergestellt.');
        });
        canvas.addEventListener('webglcontextrestored',()=>{this.resize();$('loadingOverlay').hidden=true;});
    }
}

try {
    new GameEngine();
} catch(error) {
    console.error(error);
    text('status','Die 3D-Welt benötigt WebGL. Prüfe die Grafikbeschleunigung oder öffne das Physiklabor.');
}
