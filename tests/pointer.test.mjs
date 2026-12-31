import test from 'node:test';
import assert from 'node:assert/strict';
import { bindFlightPointer } from '../pages/play/modules/FlightPointer.js';

function mouse(fighting = true, lockable = false) {
    const canvas = new EventTarget();
    canvas.setPointerCapture = () => {};
    if (lockable) {
        const doc = canvas.ownerDocument = new EventTarget();
        doc.pointerLockElement = null;
        const changeLock = element => {
            doc.pointerLockElement = element;
            doc.dispatchEvent(new Event('pointerlockchange'));
        };
        canvas.requestPointerLock = () => changeLock(canvas);
        doc.exitPointerLock = () => changeLock(null);
    }
    const state = { firing: false, shots: 0, turns: [] };
    const reset = bindFlightPointer(canvas, {
        fighting: () => fighting,
        aim() {},
        center() {},
        fire(pressed) {
            state.firing = pressed;
            if (pressed) state.shots++;
        },
        steer: (dx, dy) => state.turns.push([dx, dy])
    });
    function send(type, button, buttons, clientX = 100, clientY = 50) {
        canvas.dispatchEvent(Object.assign(new Event(type), {
            pointerId: 1, pointerType: 'mouse', button, buttons, clientX, clientY
        }));
    }
    function moveLocked(movementX, movementY) {
        const props = {
            pointerId: 1, pointerType: 'mouse', button: -1, buttons: 2,
            clientX: 100, clientY: 50, movementX, movementY
        };
        canvas.dispatchEvent(Object.assign(new Event('pointermove'), props));
        canvas.ownerDocument.dispatchEvent(Object.assign(new Event('mousemove'), props));
    }
    return { state, send, reset, canvas, moveLocked };
}

test('pointer lock steers once per relative movement beyond screen edges', () => {
    const { canvas, send, moveLocked, state, reset } = mouse(true, true);
    send('pointerdown', 2, 2);
    assert.equal(canvas.ownerDocument.pointerLockElement, canvas);
    const deltas = [[4096, 2], [8192, -3], [-16384, 0]];
    for (const [dx, dy] of deltas) moveLocked(dx, dy);
    assert.deepEqual(state.turns, deltas);
    reset();
    assert.equal(canvas.ownerDocument.pointerLockElement, null);
});

test('releasing right unlocks the pointer while left keeps firing', () => {
    const { canvas, send, state } = mouse(true, true);
    send('pointerdown', 2, 2);
    send('pointermove', 0, 3);
    assert.equal(canvas.ownerDocument.pointerLockElement, canvas);
    assert.equal(state.firing, true);
    send('pointermove', 2, 1);
    assert.equal(canvas.ownerDocument.pointerLockElement, null);
    assert.equal(state.firing, true);
    assert.equal(state.shots, 1);
    send('pointerup', 0, 0);
    assert.equal(state.firing, false);
});

test('left then right: releasing left stops fire and keeps steering', () => {
    const { state, send } = mouse();
    send('pointerdown', 0, 1);
    assert.equal(state.firing, true);
    send('pointermove', 2, 3);
    send('pointermove', -1, 3, 104, 52);
    assert.equal(state.firing, true);
    assert.deepEqual(state.turns.at(-1), [4, 2]);
    send('pointermove', 0, 2, 104, 52);
    send('lostpointercapture', -1, 2, 104, 52);
    assert.equal(state.firing, false);
    send('pointermove', -1, 2, 110, 49);
    assert.deepEqual(state.turns.at(-1), [6, -3]);
    send('pointerup', 2, 0, 110, 49);
    const count = state.turns.length;
    send('pointermove', -1, 0);
    assert.equal(state.turns.length, count);
});

test('right then left: releasing right keeps firing and stops steering', () => {
    const { state, send } = mouse();
    send('pointerdown', 2, 2);
    assert.equal(state.shots, 0);
    send('pointermove', 0, 3);
    assert.equal(state.firing, true);
    send('pointermove', 2, 1);
    send('lostpointercapture', -1, 1);
    const count = state.turns.length;
    send('pointermove', -1, 1, 105, 54);
    assert.equal(state.turns.length, count);
    assert.equal(state.firing, true);
    assert.equal(state.shots, 1);
    send('pointerup', 0, 0, 105, 54);
    assert.equal(state.firing, false);
});

for (const action of ['pointercancel', 'lostpointercapture', 'reset']) {
    test(action + ' clears fire and allows a fresh drag', () => {
        const { state, send, reset } = mouse();
        send('pointerdown', 0, 1);
        send('pointermove', 2, 3);
        assert.equal(state.firing, true);
        if (action === 'reset') reset();
        else send('pointercancel', -1, 0);
        assert.equal(state.firing, false);
        send('pointerdown', 2, 2, 200, 80);
        send('pointermove', -1, 2, 203, 81);
        assert.deepEqual(state.turns.at(-1), [3, 1]);
        assert.equal(state.firing, false);
        send('pointerup', 2, 0, 203, 81);
    });
}

test('on deck a left drag steers without firing', () => {
    const { state, send } = mouse(false);
    send('pointerdown', 0, 1);
    send('pointermove', -1, 1, 108, 46);
    send('pointerup', 0, 0, 108, 46);
    assert.deepEqual(state.turns.at(-1), [8, -4]);
    assert.equal(state.shots, 0);
});

test('a late lock after release is immediately released', () => {
    const { canvas, send } = mouse(true,true);
    const grant = canvas.requestPointerLock;
    canvas.requestPointerLock = () => {};
    send('pointerdown',2,2);
    send('pointerup',2,0);
    grant();
    assert.equal(canvas.ownerDocument.pointerLockElement,null);
});

test('edge steering continues without lock and ends on release', async () => {
    const { canvas, send, reset, state } = mouse(true,true);
    canvas.requestPointerLock = () => Promise.reject(new Error('Unavailable'));
    canvas.clientWidth = 640;
    send('pointerdown',2,2,320);
    await Promise.resolve();
    send('pointermove',-1,2,640);
    const initial=state.turns.length;
    for(let i=0;i<60;i++) reset.tick(1/60);
    assert.equal(state.turns.length,initial+60);
    assert.ok(state.turns.at(-1)[0]>0);
    send('pointermove',-1,2,0);
    reset.tick(1/60);
    assert.ok(state.turns.at(-1)[0]<0);
    send('pointerup',2,0,0);
    const end=state.turns.length;
    reset.tick(1/60);
    assert.equal(state.turns.length,end);
});
