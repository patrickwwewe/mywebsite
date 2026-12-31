import { createComet } from './Comet.js';
import { createEscort } from './Escort.js';

// A flyby is optional. Its trajectory is fixed when the comet enters the
// sector, so the pilot can intercept it or let it pass without losing progress.
export class CometRun {
    constructor(T,group) {
        const mesh=createComet(T);
        group.add(mesh);
        this.comet={mesh,position:mesh.position,radius:5.2,velocity:new T.Vector3(),max:7,comet:true};
        this.wings=[-1,1].map(side=>{
            const drone=createEscort(T,side);
            group.add(drone);
            return {mesh:drone,side,flash:0};
        });
        this.up=new T.Vector3();
        this.place=new T.Vector3();
        this.dest=new T.Vector3();
        this.reset();
    }

    reset() {
        this.comet.alive=this.comet.mesh.visible=false;
        this.remaining=this.escortTime=this.passes=0;
        this.next=6;
        for(const wing of this.wings) wing.mesh.visible=false;
    }

    launch(battle,game) {
        const c=this.comet;
        const {forward,right,velocity}=game;
        this.up.crossVectors(right,forward).normalize();
        const side=this.passes%2===0 ? -1 : 1;
        // Check the approach before committing to it. A flyby should never
        // start behind a planet or inside the black hole.
        for(let i=0;i<8;i++) {
            const angle=i*Math.PI/4;
            const lateral=side*Math.cos(angle),vertical=Math.sin(angle);
            this.dest.copy(right).multiplyScalar(lateral).addScaledVector(this.up,vertical);
            c.position.copy(battle.player).addScaledVector(forward,115)
                .addScaledVector(this.dest,53).addScaledVector(this.up,31);
            c.velocity.copy(this.dest).multiplyScalar(-30).addScaledVector(forward,-6)
                .addScaledVector(this.up,1.3).addScaledVector(velocity,.32);
            let safe=true;
            for(let t=0;t<=4;t+=.5) {
                this.place.copy(c.position).addScaledVector(c.velocity,t);
                if(battle.blockers.some(body=>body.position.distanceTo(this.place)<body.radius+10)) {
                    safe=false;
                    break;
                }
            }
            if(safe) {
                c.mesh.lookAt(this.dest.copy(c.position).add(c.velocity));
                c.hp=c.max;
                c.hit=0;
                c.alive=c.mesh.visible=true;
                this.remaining=12;
                this.passes++;
                battle.sound.play('flyby');
                const touch=globalThis.matchMedia?.('(pointer:coarse)').matches;
                battle.toast(touch?'Tippe auf „Komet“ und halte Feuer für eine Eskorte':'Komet für Begleitschutz zerstören · X zum Anvisieren',3.3);
                return;
            }
        }
        this.next=battle.age+2;
    }

    finish(battle) {
        this.comet.alive=this.comet.mesh.visible=false;
        this.remaining=0;
        this.next=battle.age+26+Math.random()*9;
    }

    strike(battle,power) {
        const c=this.comet;
        if(!c.alive) return;
        c.hit=1;
        battle.hit=.16;
        c.hp=Math.max(0,c.hp-power);
        if(c.hp>0) return;
        this.finish(battle);
        battle.effects.burst(c.position,'comet');
        battle.sound.play('escort');
        battle.award(500);
        this.escortTime=18;
        this.reload=.48;
        this.shot=0;
        for(const wing of this.wings) wing.flash=0;
        battle.toast('Eskorte aktiv · Die Drohnen geben dir Feuerschutz',2.8);
    }

    update(dt,battle,game,reduced) {
        const c=this.comet;
        if(!c.alive && battle.age>=this.next) this.launch(battle,game);
        if(c.alive) {
            this.remaining=Math.max(0,this.remaining-dt);
            c.position.addScaledVector(c.velocity,dt);
            c.hit=Math.max(0,c.hit-dt*4);
            c.mesh.userData.animate(battle.age,c.hit,reduced);
            const blocked=battle.blockers.some(b=>c.position.distanceTo(b.position)<b.radius+c.radius);
            if(!this.remaining || blocked || c.position.distanceTo(battle.player)>470) this.finish(battle);
        }
        if(this.escortTime<=0) return;
        this.escortTime=Math.max(0,this.escortTime-dt);
        this.reload-=dt;
        const {forward,right}=game;
        this.up.crossVectors(right,forward).normalize();
        const deploy=Math.min(1,(18-this.escortTime)*1.8);
        const narrow=Math.max(0,Math.min(1,(1-game.camera.aspect)*1.8));
        const depart=Math.max(0,1-this.escortTime);
        for(const wing of this.wings) {
            const {side,mesh}=wing;
            mesh.visible=this.escortTime>0;
            const bob=reduced?0:Math.sin(battle.age*2.7+side)*.35;
            // Keep the escorts in the player's local frame through full loops.
            const gap=game.cockpit?3.4:4.7-.58*narrow;
            this.place.copy(battle.player)
                .addScaledVector(right,side*(gap+depart*14))
                .addScaledVector(this.up,1.12+bob+depart*7)
                .addScaledVector(forward,(game.cockpit?9+6.5*narrow:2.4)+(1-deploy)*18+depart*28);
            mesh.position.copy(this.place);
            mesh.scale.setScalar(Math.max(.01,deploy*(1-depart)));
            if(game.ship) mesh.quaternion.copy(game.ship.quaternion);
            mesh.rotateZ(-side*.16);
            wing.flash=Math.max(0,wing.flash-dt*5);
            mesh.userData.animate(battle.age,wing.flash,reduced);
        }
        if(this.reload<=0 && this.escortTime>.5) {
            const wing=this.wings[this.shot%2];
            if(battle.coverFire(wing.mesh.position)) {
                wing.flash=1;
                this.shot++;
                this.reload=.39;
            } else this.reload=.11;
        }
    }
}
