// During a mouse chord only the first press and the last release are
// pointerdown/up events. Intermediate changes arrive in the buttons mask.
export function bindFlightPointer(canvas, {fighting, aim, center, fire, steer}) {
    const doc=canvas.ownerDocument;
    const locked=()=>doc?.pointerLockElement===canvas;
    let active=null;
    let firing=false;
    let pending=false;
    let releasing=false;

    function setFire(pressed) {
        if(firing===pressed) return;
        firing=pressed;
        fire(pressed);
    }

    function unlock() {
        if(!locked()||releasing) return;
        releasing=true;
        doc.exitPointerLock();
    }

    function reset() {
        const previous=active;
        active=null;
        setFire(false);
        unlock();
        if(previous && canvas.hasPointerCapture?.(previous.id)) {
            canvas.releasePointerCapture(previous.id);
        }
    }

    function request() {
        if(!canvas.requestPointerLock||locked()||pending) return;
        pending=true;
        try {
            // Some browsers return a Promise, others only emit DOM events.
            canvas.requestPointerLock()?.catch(()=>{pending=false;});
        } catch { pending=false; }
    }

    doc?.addEventListener('pointerlockerror',()=>{pending=false;});
    doc?.addEventListener('pointerlockchange',()=>{
        pending=false;
        if(locked()) {
            // A quick click may already be over when permission arrives.
            if(!active?.turning) unlock();
        } else {
            const escaped=!releasing;
            releasing=false;
            if(escaped && active?.turning) reset();
            else if(active?.type==='mouse') capture();
        }
    });

    // Under Pointer Lock absolute coordinates stay fixed. Only consume one
    // stream of relative deltas, even when both pointermove and mousemove fire.
    doc?.addEventListener('mousemove',e=>{
        if(locked() && active?.turning && (e.movementX||e.movementY)) {
            steer(e.movementX,e.movementY,'mouse');
        }
    });

    function capture() {
        if(!active || locked()) return;
        // A release can race the async unlock notification.
        try { canvas.setPointerCapture(active.id); } catch { reset(); }
    }

    function update(e) {
        const {buttons,clientX:x,clientY:y}=e;
        const armed=active.type!=='touch' && fighting();
        const turning=armed ? !!(buttons&2) : !!(buttons&1);
        const start=turning&&!active.turning;
        active.turning=turning;
        setFire(armed && !!(buttons&1));
        if(turning) {
            center();
            if(start && active.type==='mouse') request();
            const dx=x-active.x,dy=y-active.y;
            if(!locked() && (dx||dy)) steer(dx,dy,active.type);
        } else {
            unlock();
            if(armed) aim(x,y);
        }
        active.x=x;
        active.y=y;
        active.buttons=buttons;
    }

    canvas.addEventListener('contextmenu',e=>{if(fighting()) e.preventDefault();});
    canvas.addEventListener('pointerdown',e=>{
        if(active || (e.button!==0 && !(e.button===2 && fighting()))) return;
        active={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY};
        capture();
        if(active) update(e);
    });
    canvas.addEventListener('pointermove',e=>{
        if(active?.id===e.pointerId) {
            if(e.buttons) update(e);
            else reset();
        } else if(!active && !e.buttons && fighting() && e.pointerType!=='touch') {
            aim(e.clientX,e.clientY);
        }
    });
    function syncButtons(e) {
        if(active?.type==='mouse' && e.buttons!==active.buttons) {
            if(e.buttons) update(e);
            else reset();
        }
    }
    canvas.addEventListener('mousedown',syncButtons);
    canvas.addEventListener('mouseup',syncButtons);
    canvas.addEventListener('lostpointercapture',e=>{
        // Acquiring Pointer Lock itself releases pointer capture.
        if(active?.id!==e.pointerId || locked() || pending || releasing) return;
        if(active.type==='mouse' && (e.buttons&3)) {
            capture();
            if(active) update(e);
        } else reset();
    });
    for(const type of ['pointerup','pointercancel']) {
        canvas.addEventListener(type,e=>{if(active?.id===e.pointerId) reset();});
    }
    canvas.addEventListener('pointerleave',()=>{if(!active) center();});

    // Touch and browsers that decline Pointer Lock can turn continuously
    // by holding the drag near the left or right edge.
    reset.tick=dt=>{
        if(!active?.turning || locked() || pending || !canvas.clientWidth) return;
        const band=Math.min(68,canvas.clientWidth*.1);
        const x=active.x;
        const distance=Math.min(x,canvas.clientWidth-x);
        const intensity=Math.max(0,Math.min(1,1-distance/band));
        const speed=x<canvas.clientWidth/2 ? -intensity : intensity;
        if(speed) steer(dt*speed*(active.type==='mouse'?640:425),0,active.type);
    };
    return reset;
}
