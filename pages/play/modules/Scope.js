// HUD positions use the same camera projection as the game. Direction markers
// stay on the edge when a drone passes behind the pilot.
export function createScope(T,canvas) {
    const c=canvas.getContext('2d');
    const p=new T.Vector3(),v=new T.Vector3();
    const ice='#7cf4ec',red='#ff7768',gold='#ffc060',violet='#ec96ff';
    const el=id=>document.getElementById(id);
    const show=(id,s)=>{if(el(id).textContent!==String(s)) el(id).textContent=s;};
    function arc(x,y,r,start=0,end=Math.PI*2) {
        c.beginPath();c.arc(x,y,r,start,end);c.stroke();
    }
    function line(x1,y1,x2,y2) {
        c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
    }
    function marker(x,y,r,color) {
        c.strokeStyle=color;
        for(const a of [-1,1]) for(const b of [-1,1]) {
            c.beginPath();c.moveTo(x+a*r,y+b*r*.57);
            c.lineTo(x+a*r,y+b*r);c.lineTo(x+a*r*.57,y+b*r);c.stroke();
        }
    }
    // Keep urgent markers on screen even when the ship loops past them.
    function bearing(position,game,w,h) {
        p.copy(position).project(game.camera);
        if(p.z<=1&&Math.abs(p.x)<.84&&Math.abs(p.y)<.65) {
            return {x:(1+p.x)*w/2,y:(1-p.y)*h/2,edge:false};
        }
        v.copy(position).applyMatrix4(game.camera.matrixWorldInverse);
        const a=Math.atan2(-v.y,v.x||.001);
        return {x:w*(.5+.39*Math.cos(a)),y:h*(.5+.26*Math.sin(a)),edge:true,a};
    }
    function tag(label,x,y,w,color) {
        const width=c.measureText(label).width+14;
        x=Math.min(w-width/2-5,Math.max(width/2+5,x));
        c.fillStyle='#041120eb';c.fillRect(x-width/2,y-13,width,20);
        c.fillStyle=color;c.fillText(label,x,y+1);
    }
    function pointer(point,color) {
        c.save();c.translate(point.x,point.y);c.rotate(point.a);
        c.strokeStyle=color;c.lineWidth=3;
        c.beginPath();c.moveTo(-5,-6);c.lineTo(3,0);c.lineTo(-5,6);c.stroke();
        c.restore();
    }
    function events(game,w,h,compact) {
        const b=game.combat,{missile,ring,remaining,charge}=b.events;
        const button=el('arc');
        if(button.dataset.power!==String(charge)) {
            button.dataset.power=charge;
            button.disabled=charge<100;
            button.style.setProperty('--charge',charge+'%');
            show('charge',charge===100?'bereit':charge+' %');
        }
        if(ring.visible) {
            const point=bearing(ring.position,game,w,h);
            const d=game.position.distanceTo(ring.position);
            const color=remaining<2?gold:ice;
            if(point.edge) pointer(point,color);
            else if(d>15) {
                const r=Math.min(h*.18,11*h*game.camera.projectionMatrix.elements[5]/(2*ring.position.distanceTo(game.camera.position)));
                tag((compact?'Ring':'Energiering')+' · '+Math.ceil(remaining)+' s',point.x,Math.max(30,point.y-r-14),w,color);
            }
        }
        if(b.lance.active) {
            const danger=b.lance.danger,color=danger?'#ff8b67':ice;
            const y=h*(compact ? .34 : .26);
            const text=danger?'Schwerer Laser · Ausweichen!':'Außerhalb der Schusslinie';
            const length=c.measureText(text).width+14;
            tag(text,w/2,y,w,color);
            c.fillStyle=color;
            c.fillRect((w-length)/2,y+7,length*Math.max(0,b.boss.fire)/1.6,3);
        }
        if(!missile.mesh.visible) return;
        const point=bearing(missile.position,game,w,h);
        const {x,y}=point;
        const d=game.position.distanceTo(missile.position);
        const ready=game.evadeCooldown<=0&&d<=36;
        const color=missile.returning?ice:ready?gold:'#ff7457';
        if(point.edge) pointer(point,color);
        else {
            c.save();c.translate(x,y);c.rotate(Math.PI/4);
            c.strokeStyle=color;c.lineWidth=2;c.strokeRect(-10,-10,20,20);
            c.restore();
        }
        if(missile.returning) return;
        const label=ready?(compact?'Rolle · Boost + seitwärts':'Jetzt rollen · Shift + A/D'):
            'Rakete · '+Math.round(d)+' m'+(b.pulse<=0&&d<=100?' · EMP':'');
        tag(label,x,y+(y<h*.38?31:-22),w,color);
    }
    function radar(game,size,x,y) {
        const battle=game.combat;
        c.save();c.translate(x,y);
        c.shadowBlur=0;
        c.fillStyle='#061521a8';c.strokeStyle='#92dcec88';c.lineWidth=1;
        arc(0,0,size);c.fill();
        c.strokeStyle='#8cd3f035';arc(0,0,size*.53);
        line(-size,0,size,0);line(0,-size,0,size);
        c.fillStyle='#f6ffff';c.beginPath();c.moveTo(0,-5);
        c.lineTo(3.5,4);c.lineTo(0,2);c.lineTo(-3.5,4);c.fill();
        const dot=(obj,color,r)=>{
            v.subVectors(obj.position,game.position);
            const k=size/Math.max(165,v.length()*1.08);
            const dx=v.dot(game.right)*k;
            const dy=-v.dot(game.forward)*k;
            c.fillStyle=color;
            c.beginPath();c.arc(dx,dy,r,0,Math.PI*2);c.fill();
        };
        dot({position:game.core},'#bb9ff8',3.3);
        if(battle.events.ring.visible) dot(battle.events.ring,ice,3.8);
        if(battle.events.missile.alive) dot(battle.events.missile,'#ff4322',4.2);
        for(const cache of battle.caches) if(cache.alive) dot(cache,ice,2.4);
        for(const item of battle.loot) if(item.alive) dot(item,gold,1.8);
        for(const e of battle.enemies) if(e.alive) dot(e,e.boss?gold:red,e.boss?4.7:3);
        if(battle.hunt.comet.alive) dot(battle.hunt.comet,violet,4.2);
        c.restore();
    }
    return game=>{
        const w=innerWidth,h=innerHeight,b=game.combat;
        const compact=w<=760||matchMedia('(pointer:coarse)').matches;
        const ratio=Math.min(1.5,devicePixelRatio);
        if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)) {
            canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
        }
        c.setTransform(ratio,0,0,ratio,0,0);
        c.clearRect(0,0,w,h);
        el('shieldBar').max=b.capacity;
        el('shieldBar').value=b.shield;
        el('hullBar').value=b.hull;
        show('shieldValue',Math.ceil(b.shield));show('hullValue',Math.ceil(b.hull));
        show('points',b.score.toLocaleString('de-AT'));show('kills',b.kills+(b.kills===1?' Abschuss':' Abschüsse'));
        show('chain',b.combo>0&&b.chain>1?'×'+b.chain:'');
        el('streak').hidden=!(b.combo>0);
        if(b.combo>0) el('streak').firstElementChild.style.transform='scaleX('+b.combo/5+')';
        show('zone',b.boost>0?'Schnellfeuer · '+Math.ceil(b.boost)+' s':b.boss.alive?'Kommandoschiff':'Freies Gefecht');
        const hunt=b.hunt;
        el('trackComet').hidden=!hunt.comet.alive;
        el('escortTime').hidden=hunt.escortTime<=0;
        if(hunt.comet.alive) {
            const tracking=b.locked===hunt.comet;
            el('trackComet').setAttribute('aria-pressed',String(tracking));
            show('cometTime','Komet · '+Math.ceil(hunt.remaining)+' s');
        } else if(hunt.escortTime>0) show('escortTime','Eskorte · '+Math.ceil(hunt.escortTime)+' s');
        show('ore',b.ore+'/'+b.price);
        el('shop').classList.toggle('ready',b.canBuy);
        el('emp').disabled=b.pulse>0;
        const emp=el('emp').querySelector('span');
        const label=b.pulse>0?'EMP '+Math.ceil(b.pulse)+'s':'EMP';
        if(emp.textContent!==label) emp.textContent=label;
        c.font='600 '+(compact?11:13)+'px system-ui';c.textAlign='center';
        c.shadowColor='#030812';c.shadowBlur=4;c.lineWidth=1.6;
        for(const e of b.targets) {
            if(!e.alive||e.rocket) continue;
            const color=e.comet?violet:e.boss?gold:red;
            const dist=game.position.distanceTo(e.position);
            p.copy(e.position).project(game.camera);
            let x=(1+p.x)*w/2,y=(1-p.y)*h/2;
            if(p.z>1||x<15||x>w-15||y<30||y>h-45) {
                v.copy(e.position).applyMatrix4(game.camera.matrixWorldInverse);
                const angle=Math.atan2(-v.y,v.x||.001);
                const dx=Math.cos(angle),dy=Math.sin(angle);
                const k=Math.min(w*.44/Math.max(.001,Math.abs(dx)),h*(compact?.24:.34)/Math.max(.001,Math.abs(dy)));
                c.save();c.translate(w/2+dx*k,h/2+dy*k);c.rotate(angle);
                c.fillStyle=color;c.beginPath();c.moveTo(6,0);c.lineTo(-5,-5);c.lineTo(-2,0);c.lineTo(-5,5);c.fill();
                c.restore();
                continue;
            }
            const locked=game.assist&&b.locked===e;
            const focus=b.focus===e;
            const r=Math.max(14,Math.min(h*.18,e.radius*h*game.camera.projectionMatrix.elements[5]/(2*e.position.distanceTo(game.camera.position))+5));
            marker(x,y,r,locked?ice:color);
            c.fillStyle='#010719d0';c.fillRect(x-r,y-r-8,2*r,4);
            c.fillStyle=color;c.fillRect(x-r,y-r-8,2*r*e.hp/e.max,4);
            if(focus||locked||e.boss||e.comet) {
                c.fillStyle='#fff4e8';
                const name=e.comet?'KOMET · ':e.boss?(e.protected?'SCHILD · ':'REGENT · '):'';
                c.fillText(name+Math.round(dist)+' m',x,y-r-14);
            }
            if(e.charge>0) {
                c.strokeStyle='#ff4933';c.lineWidth=2.2;
                arc(x,y,r+3,-Math.PI/2,Math.PI*2*e.charge-Math.PI/2);
                c.lineWidth=1.6;
            }
        }
        for(const cache of b.caches) {
            const dist=game.position.distanceTo(cache.position);
            if(!cache.alive||dist>255) continue;
            p.copy(cache.position).project(game.camera);
            if(p.z>1||p.y>.69||p.y<-.7||Math.abs(p.x)>.92) continue;
            const x=(p.x+1)*w/2,y=(1-p.y)*h/2;
            c.strokeStyle=ice;c.save();c.translate(x,y);c.rotate(Math.PI/4);c.strokeRect(-6,-6,12,12);c.restore();
            if(dist<125) {
                c.fillStyle=ice;c.fillText((compact?'':'Versorgung · ')+Math.round(dist)+' m',x,y+24);
            }
        }
        events(game,w,h,compact);
        const x=(b.aim.x+1)*w/2,y=(1-b.aim.y)*h/2;
        c.strokeStyle=b.hit>0?gold:b.focus?ice:'#f6feff';
        c.lineWidth=1.5;
        arc(x,y,10);
        c.fillStyle=c.strokeStyle;c.fillRect(x-1.5,y-1.5,3,3);
        for(let i=0;i<4;i++) {
            const a=(i+(b.hit>0?.5:0))*Math.PI*.5;
            const dx=Math.cos(a),dy=Math.sin(a);
            line(x+dx*7,y+dy*7,x+dx*16,y+dy*16);
        }
        if(b.focus?.group) {
            c.fillStyle=gold;c.fillText('Erz · '+Math.round(b.end.distanceTo(game.position))+' m',x,y+32);
        }
        if(!compact) radar(game,54,Math.max(20,w*.038)+54,h-Math.max(24,h*.04)-54);
        else if(h>650 && w>350) radar(game,31,w-49,177);
    };
}
