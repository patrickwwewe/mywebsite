import { createArcs } from './Arc.js';
import { createFluxRing } from './FluxRing.js';
import { createSeeker } from './Seeker.js';
import { crossesGate } from './Course.js?v=7';

// One live ring and one guided missile at a time keep the flight path readable.
export class CombatEvents {
    constructor(T,battle) {
        this.battle=battle;
        this.arcs=createArcs(T,battle.root);
        this.ring=createFluxRing(T);
        const mesh=createSeeker(T);
        battle.root.add(this.ring,mesh);
        this.missile={mesh,position:mesh.position,velocity:new T.Vector3(),radius:2.1,rocket:true};
        this.normal=new T.Vector3();
        this.aim=new T.Vector3();
        this.end=new T.Vector3();
        this.offset=new T.Vector3();
        this.travel=new T.Vector3();
        this.reset();
    }

    reset() {
        this.arcs.reset();
        this.charge=0;
        this.ring.visible=false;
        this.remaining=this.rings=this.counters=0;
        this.nextRing=1;
        this.nextLaunch=2.2;
        this.clearMissile();
    }

    addCharge(amount) {
        if(this.charge===100) return;
        this.charge=Math.min(100,this.charge+amount);
        if(this.charge===100) this.battle.sound.play('charged');
    }

    offerRing(point) {
        const b=this.battle;
        if(this.ring.visible||b.kills<this.nextRing) return;
        const range=point.distanceTo(b.player);
        if(range<18||range>215||b.blocked(b.player,point)) return;
        if(b.blockers.some(body=>body.position.distanceTo(point)<body.radius+12)) return;
        if(b.rocks.some(rock=>!rock.broken&&rock.position.distanceTo(point)<rock.radius+10)) return;
        this.ring.position.copy(point);
        this.normal.subVectors(b.player,point).normalize();
        this.ring.lookAt(b.player);
        this.ring.visible=true;
        this.remaining=10;
        this.nextRing=b.kills+4;
        if(b.kills===1) b.toast('Durch den blauen Ring für Blitz und Schnellfeuer',2.8);
    }

    updateRing(dt,previous,reduced) {
        if(!this.ring.visible) return;
        const b=this.battle;
        this.remaining=Math.max(0,this.remaining-dt);
        if(crossesGate(previous,b.player,this.ring.position,this.normal,10)) {
            this.rings++;
            this.remaining=0;
            this.addCharge(100);
            b.shield=Math.min(b.capacity,b.shield+25);
            b.boost=Math.max(8,b.boost);
            b.combo=5;
            b.award(350);
            b.effects.burst(b.player,'loot');
            b.sound.play('ring');
            b.toast('Blitz bereit · +25 Schild · 8 s Schnellfeuer',2.3);
        }
        this.ring.visible=this.remaining>0;
        this.ring.userData.animate(b.age,this.remaining,reduced);
    }

    breakScreen(e,seconds) {
        const b=this.battle;
        e.disarmedUntil=Math.max(e.disarmedUntil,b.age+seconds);
        e.protected=b.barrier.visible=false;
        e.hit=1;
    }

    fireArc() {
        if(this.charge<100) return;
        const b=this.battle;
        let origin=b.player;
        const hit=new Set();
        while(hit.size<5) {
            let target=null,range=hit.size?115:185;
            for(const e of b.enemies) {
                if(!e.alive||hit.has(e)) continue;
                const distance=origin.distanceTo(e.position);
                const focused=!hit.size&&e===b.focus;
                if(distance>(focused?185:range)||b.blocked(origin,e.position)) continue;
                target=e;
                range=distance;
                if(focused) break;
            }
            if(!target) break;
            hit.add(target);
            this.arcs.strike(origin,target.position);
            b.effects.burst(target.position,'spark');
            if(target.protected) this.breakScreen(target,4);
            else b.damage(target,target.boss?12:5);
            origin=target.position;
        }
        if(!hit.size) {
            b.toast('Kein Ziel in Reichweite · Blitz bleibt geladen',1.4);
            return;
        }
        this.charge=0;
        b.sound.play('arc');
        b.toast(hit.size===1?'Kettenblitz · 1 Ziel':'Kettenblitz · '+hit.size+' Ziele',1.25);
    }

    clearMissile() {
        const m=this.missile;
        m.alive=m.returning=m.mesh.visible=false;
        m.source=null;
    }

    launch() {
        const b=this.battle,m=this.missile;
        let source=null;
        for(const e of b.enemies) {
            if(!e.alive||e.stunnedUntil>b.age) continue;
            const distance=e.position.distanceTo(b.player);
            if(distance<47||distance>185||b.blocked(e.position,b.player)) continue;
            if(!source||e.boss||(!source.boss&&distance>source.position.distanceTo(b.player))) source=e;
        }
        this.nextLaunch=b.age+.7;
        if(!source) return;
        m.position.copy(source.position);
        m.velocity.subVectors(b.player,m.position).normalize().multiplyScalar(22);
        // Peel away from the shooter so the rocket is visible head-on.
        this.aim.set(-m.velocity.z,0,m.velocity.x).normalize();
        m.velocity.addScaledVector(this.aim,source.flank*43);
        m.velocity.y+=27;
        m.source=source;
        m.life=6;
        m.alive=m.mesh.visible=true;
        m.returning=false;
        this.nextLaunch=b.age+(source.boss?5.8:Math.max(6.6,10-b.kills*.17));
        b.sound.play('warning');
    }

    intercept() {
        if(!this.missile.alive) return;
        const b=this.battle;
        b.effects.burst(this.missile.position,'drone');
        this.clearMissile();
        this.addCharge(30);
        b.award(150);
        b.hit=.16;
        b.sound.play('boom');
        b.toast('Rakete abgefangen · +150',1.35);
    }

    reflect(roll) {
        const b=this.battle,m=this.missile;
        if(!m.alive) return;
        m.alive=false;
        m.returning=true;
        m.life=3;
        m.velocity.multiplyScalar(-1);
        this.arcs.strike(b.player,m.position);
        b.sound.play('return');
        this.counters++;
        if(roll) {
            this.addCharge(100);
            b.award(300);
            b.toast('Perfekte Rolle · Rakete zurück · Blitz bereit',2);
        } else b.toast('EMP · Rakete umgelenkt',1.7);
    }

    updateMissile(dt,game,reduced) {
        const b=this.battle,m=this.missile;
        if(!m.mesh.visible&&!b.lance.active&&b.age>=this.nextLaunch) this.launch();
        if(!m.mesh.visible) return;
        m.life-=dt;
        if(m.life<=0) return this.clearMissile();
        if(m.alive&&game.evadeTime>0&&m.position.distanceTo(game.previous)<=36) this.reflect(true);
        if(m.returning&&!m.source?.alive) {
            m.source=null;
            for(const e of b.enemies) {
                if(e.alive&&(!m.source||m.position.distanceToSquared(e.position)<m.position.distanceToSquared(m.source.position))) m.source=e;
            }
            if(!m.source) {
                b.effects.burst(m.position,'drone');
                return this.clearMissile();
            }
        }
        const target=m.returning?m.source.position:b.player;
        const speed=m.returning?114:Math.min(56,22+(6-m.life)*11);
        this.aim.subVectors(target,m.position).normalize().multiplyScalar(speed);
        // Returning shots immediately turn back. Inbound missiles have limited steering.
        if(m.returning) m.velocity.copy(this.aim);
        else m.velocity.lerp(this.aim,1-Math.exp(-dt*3.1));
        this.end.copy(m.position).addScaledVector(m.velocity,dt);
        if(b.blocked(m.position,this.end)) {
            b.effects.burst(m.position,'drone');
            return this.clearMissile();
        }
        // Closest point of the relative segment also catches fast head-on passes.
        this.offset.subVectors(m.position,m.returning?target:game.previous);
        this.travel.subVectors(this.end,target).sub(this.offset);
        const t=Math.max(0,Math.min(1,-this.offset.dot(this.travel)/(this.travel.lengthSq()||1)));
        const distance=this.offset.addScaledVector(this.travel,t).length();
        if(m.alive&&game.evadeTime>0&&distance<=36) {
            this.reflect(true);
        } else if(distance<=(m.returning?m.source.radius+1:3.4)) {
            if(m.returning) {
                if(m.source.protected) this.breakScreen(m.source,5);
                b.damage(m.source,m.source.boss?15:8);
            } else b.takeHit(26);
            b.effects.burst(m.position,'drone');
            b.sound.play('boom');
            return this.clearMissile();
        }
        m.mesh.lookAt(this.end);
        m.position.copy(this.end);
        m.mesh.userData.animate(b.age,m.returning,reduced);
    }

    update(dt,game,reduced) {
        this.updateMissile(dt,game,reduced);
        this.updateRing(dt,game.previous,reduced);
        this.arcs.update(dt,game.camera,reduced);
    }
}
