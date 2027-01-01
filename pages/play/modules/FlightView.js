// Both takeoff and flight use the same live pose, even after a screen rotation.
export function placeFlightView(game) {
    const {camera,ship,position,rotation,pitch,yaw,roll,cockpit,free}=game;
    rotation.set(pitch,yaw,roll,'YXZ');
    ship.position.copy(position);
    ship.rotation.copy(rotation);
    const tilt=cockpit ? 0 : free ? .045 : .11;
    camera.rotation.set(pitch-tilt,yaw,roll*.38,'YXZ');
    if(cockpit) camera.position.copy(position);
    else {
        const zoom=camera.aspect<1?15:11.4;
        camera.position.set(0,3.2,zoom).applyEuler(rotation).add(position);
    }
}

export function captureLift(camera,ship) {
    const eye=camera.position.clone(),look=camera.quaternion.clone();
    const pad=ship.position.clone(),attitude=ship.quaternion.clone();
    // When starting in front of the nose, pass above the hull on the way aft.
    const clearance=Math.max(0,Math.min(1,(pad.z-eye.z+2)/5))*3.5;
    return progress=>{
        // Zero velocity and acceleration at both ends of the camera move.
        const u=progress**3*(10+progress*(6*progress-15));
        camera.position.lerp(eye,1-u);
        camera.position.y+=clearance*4*u*(1-u);
        camera.quaternion.slerp(look,1-u);
        ship.position.lerp(pad,1-u);
        ship.quaternion.slerp(attitude,1-u);
        return u;
    };
}
