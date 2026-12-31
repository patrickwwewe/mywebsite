import { halo } from './Flight.js';

export const mergerControls = [
    {label:'Massenverhältnis',min:.3,max:1,value:.75,step:.05,unit:'×'},
    {label:'Blickwinkel',min:0,max:80,value:47,step:1,unit:'°'}
];

// A dimensionless inspiral model. The leading-order separation scales like
// (time remaining)^1/4. The last orbit and damped ringdown are illustrative.
export function createMerger(ratio, inclination) {
    const tilt=inclination*Math.PI/180;
    const mu=4*ratio/(1+ratio)**2;
    const duration=10/mu;
    let t=0;
    const cx=500, cy=255;
    function phase(at) {
        const f=Math.max(.004,1-at/duration);
        return (1-f**.625)*duration*1.41-.56;
    }
    function wave(at) {
        if (at<0) return 0;
        const dt=at-duration;
        const amp=dt>0 ? Math.exp(-dt*3.4) : Math.pow(Math.max(.004,-dt/duration),-.25)*.255;
        const angle=phase(at)*2+Math.max(0,dt)*21;
        return amp*Math.sin(angle)*mu*(1+Math.cos(tilt)**2)*.5;
    }
    const remnant=108;
    return {
        holes:[],
        draw(c,dt) {
            t=(t+dt)%(duration+3.4);
            const left=duration-t;
            const a=phase(t);
            const separation=492*Math.max(0,left/duration)**.25;
            const dx=Math.cos(a)*separation;
            const dy=Math.sin(a)*Math.cos(tilt)*separation;
            const r=125/(1+ratio);
            if (left>.03) {
                this.holes=[
                    { x:cx+dx*ratio/(1+ratio), y:cy+dy*ratio/(1+ratio), r, tilt:-.3+Math.sin(a)*.32 },
                    { x:cx-dx/(1+ratio), y:cy-dy/(1+ratio), r:r*ratio, tilt:-.3-Math.sin(a)*.32 }
                ];
                if (Math.sin(a)<0) this.holes.reverse();
            } else {
                this.holes=[{x:cx,y:cy,r:remnant+Math.cos(22*left)*7*Math.exp(3*left),tilt:-.26}];
            }
            c.save();
            c.globalCompositeOperation='lighter';
            c.lineWidth=1.6;
            // Dust orbits the barycentre in the inclined plane.
            for(let i=0;i<490;i++) {
                const radius=216+193*Math.sin(91*i)**2;
                const angle=2.4*i+t*11000/Math.pow(radius,1.5);
                c.strokeStyle=i%4 ? '#bce6ff69':'#ffd89c99';
                c.beginPath();
                c.ellipse(cx,cy,radius,radius*(.43+.16*Math.cos(tilt)),.08,angle,angle+.028);
                c.stroke();
            }
            if(left<.03 && left> -1.65) {
                c.globalAlpha=Math.min(1,Math.exp(left*4));
                halo(c,cx,cy,520,'#ffb277');
                c.globalAlpha=Math.max(0,1+left/1.65);
                c.strokeStyle='#ffdbab';
                c.lineWidth=5;
                c.beginPath();
                c.arc(cx,cy,130-left*278,0,Math.PI*2);
                c.stroke();
            }
            c.restore();
            c.fillStyle='#050b15cb';
            c.fillRect(50,494,900,144);
            c.fillStyle='#94adbf';
            c.font='18px monospace';
            c.fillText('GRAVITATIONSWELLE  /  MODELL',72,524);
            c.strokeStyle='#506476';
            c.beginPath();
            c.moveTo(72,576);
            c.lineTo(928,576);
            c.stroke();
            c.beginPath();
            for(let x=0;x<=856;x++) c.lineTo(72+x,576-53*wave(t-(856-x)/94));
            c.strokeStyle='#69fae1';
            c.lineWidth=3;
            c.stroke();
            return left>0 ? 'Verschmelzung in '+left.toFixed(1).replace('.',',')+' s' : 'Nachschwingen';
        }
    };
}
