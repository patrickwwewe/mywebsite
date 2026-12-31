// A mouse has a single pointer, even with multiple buttons held. During a
// chord, intermediate presses and releases arrive as pointermove events.
export function bindFlightPointer(canvas, {fighting, aim, center, fire, steer}) {
    let active=null;
    let firing=false;

    function setFire(pressed) {
        if(firing===pressed) return;
        firing=pressed;
        fire(pressed);
    }

    function reset() {
        const previous=active;
        active=null;
        setFire(false);
        if(previous && canvas.hasPointerCapture?.(previous.id)) {
            canvas.releasePointerCapture(previous.id);
        }
    }

    function update(e) {
        const {buttons,clientX:x,clientY:y}=e;
        const armed=active.type!=='touch' && fighting();
        const turning=armed ? !!(buttons&2) : !!(buttons&1);
        setFire(armed && !!(buttons&1));
        if(turning) {
            center();
            const dx=x-active.x,dy=y-active.y;
            if(dx||dy) steer(dx,dy,active.type);
        } else if(armed) {
            aim(x,y);
        }
        active.x=x;
        active.y=y;
        active.buttons=buttons;
    }

    canvas.addEventListener('contextmenu',e=>{if(fighting()) e.preventDefault();});
    canvas.addEventListener('pointerdown',e=>{
        if(active || (e.button!==0 && !(e.button===2 && fighting()))) return;
        active={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY};
        canvas.setPointerCapture(e.pointerId);
        update(e);
    });
    canvas.addEventListener('pointermove',e=>{
        if(active?.id===e.pointerId) {
            if(e.buttons) update(e);
            else reset();
        } else if(!active && !e.buttons && fighting() && e.pointerType!=='touch') {
            aim(e.clientX,e.clientY);
        }
    });
    // Mouse events also cover browsers that coalesce stationary button changes.
    function syncButtons(e) {
        if(active?.type==='mouse' && e.buttons!==active.buttons) {
            if(e.buttons) update(e);
            else reset();
        }
    }
    canvas.addEventListener('mousedown',syncButtons);
    canvas.addEventListener('mouseup',syncButtons);
    // Chromium can drop capture after a partial release. The other button
    // remains pressed and must keep controlling the ship across HUD elements.
    canvas.addEventListener('lostpointercapture',e=>{
        if(active?.id!==e.pointerId) return;
        if(active.type==='mouse' && (e.buttons&3)) {
            canvas.setPointerCapture(e.pointerId);
            update(e);
        } else reset();
    });
    for(const type of ['pointerup','pointercancel']) {
        canvas.addEventListener(type,e=>{if(active?.id===e.pointerId) reset();});
    }
    canvas.addEventListener('pointerleave',()=>{if(!active) center();});
    return reset;
}
