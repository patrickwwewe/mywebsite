import { SIGNAL_R, GATE_R, DT } from './Orbit.js';

const tau = Math.PI * 2;
function circle(c,x,y,r) {
    c.beginPath();
    c.arc(x,y,r,0,tau);
}

export function halo(c,x,y,r,color) {
    const grad = c.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0, color);
    grad.addColorStop(.28, color+'80');
    grad.addColorStop(1, color+'00');
    c.fillStyle = grad;
    c.fillRect(x-r,y-r,2*r,2*r);
}

// Local axes: nose points right, engines are mirrored across the fuselage.
export function ship(c,x,y,angle,size,t,thrust) {
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    c.scale(size/100,size/100);
    function plate(color, ...points) {
        c.fillStyle = color;
        c.beginPath();
        for (let i=0; i<points.length; i+=2) c.lineTo(points[i],points[i+1]);
        c.closePath();
        c.fill();
    }
    const hot = .85 + Math.sin(t*35)*.10;
    for (const side of [-1,1]) {
        c.save();
        c.scale(1,side);
        const lit = side < 0;
        plate('#101c2c', -48,7, 42,0,-34,36,-47,36,-30,18);
        plate(lit?'#ffe2c2':'#8192a3', -35,33, 18,9,-21,13,-44,35);
        plate('#314156',-43,34,-8,14,-21,24);
        plate('#ff8743',-39,32,-27,20,-21,20,-34,31);
        plate('#141e2e', -51,7, -39,5,-11,6,2,12,-19,18,-51,18);
        plate(lit?'#f0f3f5':'#68798e', -43,7,3,7,-24,16,-44,16);
        plate('#21314b',-42,10,-16,10,-30,13,-42,13);
        plate('#ff8245',-12,9,10,7,-2,12,-20,13);
        plate('#7ddfff',-51,8,-48,8,-48,16,-51,16);
        c.globalCompositeOperation = 'lighter';
        const length = thrust ? 98*hot : 33*hot;
        const flame = c.createLinearGradient(-48,0,-48-length,0);
        flame.addColorStop(0,'#e2ffff');
        flame.addColorStop(.22,'#43bcff');
        flame.addColorStop(1,'#297bff00');
        plate(flame,-50,8,-51-length,12,-50,16);
        halo(c,-53,12,22,'#238bff');
        halo(c,-51,12,7,'#b7fcff');
        c.restore();
    }
    plate('#132039',-48,-10,-15,-14,18,-10,57,0,20,11,-18,14,-48,9);
    plate('#8f9db0',-45,-7,31,-6,57,0,18,8,-44,8);
    plate('#f7faff',-45,-8,-14,-13,23,-8,57,0,-30,0);
    plate('#d66936',-35,-7,-28,-8,-19,0,-28,1);
    plate('#27354a',-26,-5,9,-7,33,0,2,6,-18,5);
    plate('#76c3e3',-5,-4,9,-6,26,-1,-11,0);
    plate('#fff5d5',0,-5,9,-6,20,-2,10,-3);
    plate('#475c76',-45,-4,-27,-2,-18,0,-39,3);
    c.restore();
}

function signal(c, point, active, t) {
    c.save();
    c.translate(point.x,point.y);
    const color = active ? '#7cfff0' : '#ffc159';
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = active ? .45 : .85;
    halo(c,0,0,active ? 18 : 49,active?'#128b8e':'#f0770b');
    c.strokeStyle = color;
    c.lineWidth = 2;
    if (active) {
        c.beginPath();
        c.moveTo(-9,1);
        c.lineTo(-2,8);
        c.lineTo(12,-7);
        c.stroke();
    } else {
        c.save();
        c.rotate(t);
        c.setLineDash([12,12.35]);
        circle(c,0,0,SIGNAL_R);
        c.stroke();
        c.restore();
        c.rotate(Math.PI/4);
        c.lineWidth = 3;
        c.strokeRect(-11,-11,22,22);
        c.fillStyle = '#fff6db';
        c.fillRect(-6,-6,12,12);
    }
    c.restore();
}

function jumpGate(c,gate,t,open) {
    c.save();
    c.translate(gate.x,gate.y);
    c.globalCompositeOperation = 'lighter';
    halo(c,0,0,77, open ? '#21ada3' : '#155765');
    c.strokeStyle = '#76fff2';
    for (let i=0;i<5;i++) {
        c.rotate((i%2 ? 1 : -2)*t);
        c.lineWidth = i===2 ? 4 : 1.5;
        c.globalAlpha = i===2 ? 1 : .55;
        c.setLineDash(i===2 ? [] : [7+i*10,8]);
        circle(c,0,0,GATE_R+(i-2)*6);
        c.stroke();
    }
    c.restore();
}

function route(c, points, from, to, color, width, dash) {
    if (from>=to) return;
    c.beginPath();
    c.moveTo(points[from].x,points[from].y);
    for (let i=from+1;i<=to;i++) c.lineTo(points[i].x,points[i].y);
    c.lineCap='round';
    c.lineWidth=width;
    c.strokeStyle=color;
    c.setLineDash(dash);
    c.stroke();
    c.setLineDash([]);
}

export function drawFlight(c, level, path, frame, lastPath, t, effects) {
    const points=path.points;
    const p=points[frame];
    const end=points.length-1;
    const ready=path.result==='win';
    if (lastPath && !frame) route(c,lastPath,0,lastPath.length-1,'#f9b88759',2,[5,10]);
    // Black underlay keeps the projected orbit legible across the bright disc.
    route(c,points,frame,end,'#020509aa',6,[2,11]);
    route(c,points,frame,end,ready?'#79f8dc':'#d6e7ff',3,[2,11]);
    route(c,points,0,frame,'#65ccff9c',2,[]);
    route(c,points,Math.max(0,frame-24),frame,'#b9edff',3,[]);
    jumpGate(c,level.gate,t,p.mask===(1<<level.signals.length)-1);
    level.signals.forEach((s,i)=>signal(c,s,p.mask & 1<<i,t+i));
    for (const {x,y,born,color} of effects) {
        const age=t-born;
        if (age<0 || age>.72) continue;
        c.save();
        c.globalCompositeOperation='lighter';
        c.globalAlpha=(1-age/.72)**2;
        c.fillStyle=c.strokeStyle=color;
        c.lineWidth=3;
        circle(c,x,y,age*123+10);
        c.stroke();
        for (let j=1;j<=28;j++) {
            const distance=(j%7*22+50)*age;
            c.fillRect(x+Math.cos(j*2.4)*distance,y+Math.sin(j*2.4)*distance,4,4);
        }
        c.restore();
    }
    const angle=Math.atan2(p.vy,p.vx);
    if (!frame) {
        c.save();
        c.translate(p.x,p.y);
        c.rotate(angle);
        c.lineWidth=2;
        c.strokeStyle='#ffae68';
        c.beginPath();
        c.arc(0,0,68,-.46,.46);
        c.moveTo(36,0);
        c.lineTo(87,0);
        c.lineTo(76,-7);
        c.moveTo(87,0);
        c.lineTo(76,7);
        c.stroke();
        c.restore();
    }
    if (frame!==end) ship(c,p.x,p.y,angle,frame ? 44 : 60,t,frame>0);
    return p;
}

export function seconds(frame) {
    return (frame*DT).toFixed(2).replace('.',',')+' s';
}
