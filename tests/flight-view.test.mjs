import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { captureLift, placeFlightView } from '../pages/play/modules/FlightView.js';

const T = createRequire(import.meta.url)('../pages/play/vendor/three.min.js');

function snapshot({ camera, ship }) {
    return [camera, ship].map(({ position, quaternion }) => ({
        position: position.clone(), quaternion: quaternion.clone()
    }));
}

function checkPose(game, expected, stage, tolerance = 1e-7) {
    for (const [i, name] of ['camera', 'ship'].entries()) {
        const distance = game[name].position.distanceTo(expected[i].position);
        const angle = game[name].quaternion.angleTo(expected[i].quaternion);
        assert.ok(distance < tolerance, `${stage} ${name} distance ${distance}`);
        assert.ok(angle < tolerance, `${stage} ${name} angle ${angle}`);
    }
}

for (const free of [true, false]) {
    for (const [layout, aspect, finalAspect] of [
        ['landscape', 16 / 9, 16 / 9],
        ['portrait', 9 / 16, 9 / 16],
        ['rotate during lift', 16 / 9, 9 / 16]
    ]) {
        test(`Lift joins ${free ? 'combat' : 'gate race'} flight in ${layout}`, () => {
            const camera = new T.PerspectiveCamera(60, aspect);
            const ship = new T.Group();
            const pitch = free ? 0 : Math.atan2(4, 60);
            const game = {
                camera, ship, free, cockpit: false, pitch, yaw: 0, roll: 0,
                position: new T.Vector3(2, 4, 60), rotation: new T.Euler(pitch, 0, 0, 'YXZ')
            };
            ship.position.set(2, 0, 60);
            ship.rotation.set(.1, -.2, .05);
            camera.position.set(8, 3, 68);
            camera.lookAt(ship.position);
            const start = snapshot(game);
            const blend = captureLift(camera, ship);
            placeFlightView(game);
            blend(0);
            checkPose(game, start, 'start');

            placeFlightView(game);
            const target = snapshot(game);
            blend(.5);
            for (const [i, object] of [camera, ship].entries()) {
                const travel = start[i].position.distanceTo(target[i].position);
                assert.ok(object.position.distanceTo(start[i].position) < travel);
                assert.ok(object.position.distanceTo(target[i].position) < travel);
            }
            camera.aspect = finalAspect;
            camera.updateProjectionMatrix();
            placeFlightView(game);
            const flight = snapshot(game);
            blend(1 - 1e-6);
            checkPose(game, flight, 'just before handoff', 1e-4);
            placeFlightView(game);
            blend(1);
            checkPose(game, flight, 'handoff');
        });
    }
}
