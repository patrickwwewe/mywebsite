import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { Combat } from '../pages/play/modules/Combat.js';

const T = createRequire(import.meta.url)('../pages/play/vendor/three.min.js');
const vec = (x, y, z) => new T.Vector3(x, y, z);

function patrol(planets = []) {
    const b = new Combat(T, new T.Scene(), [], vec(500, 0, 0), 10, planets, { play() {} }, () => {});
    b.record = Infinity;
    b.start(vec());
    for (const e of b.enemies) e.alive = e.mesh.visible = false;
    const game = {
        previous: vec(), evadeTime: 0, forward: vec(0, 0, -1),
        right: vec(1, 0, 0), camera: new T.PerspectiveCamera()
    };
    return { b, game };
}

test('An arc needs full charge and hits at most five nearby drones', () => {
    const { b } = patrol();
    const fleet = b.enemies.slice(0, 6);
    fleet.forEach((e, i) => b.spawn(e, vec(0, 0, -30 - i * 12)));
    b.events.charge = 99;
    b.events.fireArc();
    assert.ok(fleet.every(e => e.hp === e.max));
    assert.equal(b.events.charge, 99);
    b.events.charge = 100;
    b.events.fireArc();
    assert.equal(b.kills, 5);
    assert.equal(fleet.filter(e => e.alive).length, 1);
    assert.ok(b.events.charge < 100);
});

test('An empty, distant or planet-shielded target list preserves arc charge', () => {
    const planet = { position: vec(0, 0, -25), radius: 8 };
    const { b } = patrol([planet]);
    b.events.charge = 100;
    b.events.fireArc();
    assert.equal(b.events.charge, 100);
    const drone = b.enemies[0];
    b.spawn(drone, vec(0, 0, -50));
    b.events.fireArc();
    assert.equal(drone.hp, drone.max);
    assert.equal(b.events.charge, 100);
    drone.position.set(10000, 0, 0);
    b.events.fireArc();
    assert.equal(drone.hp, drone.max);
    assert.equal(b.events.charge, 100);
});

test('An arc disables the Regent screen without damaging the protected ship', () => {
    const { b } = patrol();
    b.spawn(b.boss, vec(0, 0, -90));
    b.boss.protected = true;
    b.events.charge = 100;
    b.events.fireArc();
    assert.equal(b.boss.protected, false);
    assert.equal(b.boss.hp, b.boss.max);
    assert.ok(b.events.charge < 100);
});

test('Crossing a kill ring between frames grants full charge and rapid fire', () => {
    const { b, game } = patrol();
    const center = vec(0, 0, -50);
    b.spawn(b.enemies[0], center);
    b.damage(b.enemies[0], 5);
    const { ring } = b.events;
    assert.ok(ring.visible);
    assert.ok(ring.position.equals(center));
    game.previous.copy(center).z += 20;
    b.player.copy(center).z -= 20;
    b.events.update(.02, game, false);
    assert.equal(b.events.charge, 100);
    assert.ok(b.boost > 0);
    assert.equal(ring.visible, false);
});

test('An unclaimed ring expires after ten seconds and restarting clears charge', () => {
    const { b, game } = patrol();
    b.spawn(b.enemies[0], vec(0, 0, -50));
    b.damage(b.enemies[0], 5);
    for (let i = 0; i < 499; i++) {
        b.age += .02;
        b.events.update(.02, game, false);
    }
    assert.ok(b.events.ring.visible);
    b.age += .04;
    b.events.update(.04, game, false);
    assert.equal(b.events.ring.visible, false);
    assert.equal(b.boost, 0);
    b.events.charge = 100;
    b.clear();
    b.start(vec());
    assert.equal(b.events.charge, 0);
    assert.equal(b.events.ring.visible, false);
});

test('A fast pass cannot tunnel through a missile or its counter window', () => {
    for (const roll of [false, true]) {
        const { b, game } = patrol();
        const source = b.enemies[0];
        b.spawn(source, vec(0, 0, -80));
        b.events.launch();
        const m = b.events.missile;
        m.position.z = -40;
        b.player.z = -45;
        game.evadeTime = roll ? .2 : 0;
        b.events.update(.1, game, false);
        assert.equal(b.shield, roll ? 60 : 34);
        assert.equal(m.returning, roll);
        assert.equal(m.alive, false);
        assert.equal(b.events.charge, roll ? 100 : 0);
        game.previous.copy(b.player);
        for (let i=0; i<10; i++) b.events.update(.06, game, false);
        assert.equal(source.alive, !roll);
        assert.equal(m.mesh.visible, false);
        assert.equal(b.events.counters, roll ? 1 : 0);
    }
});

test('A laser intercept pays once and an EMP returns a missile to a surviving target', () => {
    const { b, game } = patrol();
    b.spawn(b.enemies[0], vec(0, 0, -76));
    b.events.launch();
    b.events.missile.position.z = -32;
    b.sight(game.camera, null, false);
    assert.equal(b.focus, b.events.missile);
    b.fire(game.right, game.forward);
    b.events.intercept();
    assert.equal(b.events.missile.mesh.visible, false);
    assert.equal(b.score, 150);
    assert.equal(b.events.charge, 30);
    b.events.launch();
    b.events.missile.position.z = -58;
    b.spawn(b.enemies[1], vec(0, 0, -112));
    b.nova();
    assert.equal(b.enemies[0].alive, false);
    assert.equal(b.events.missile.returning, true);
    for (let i=0; i<10; i++) b.events.update(.06, game, false);
    assert.equal(b.enemies[1].alive, false);
    assert.equal(b.events.counters, 1);
    assert.equal(b.events.missile.mesh.visible, false);
});

test('A solid obstacle intercepts a guided missile and stops the heavy beam', () => {
    const planet = { position: vec(40, 0, -24), radius: 5 };
    const { b, game } = patrol([planet]);
    b.spawn(b.boss, vec(0, 0, -70));
    b.events.launch();
    // Let the missile peel off, then put cover on its curved flight path.
    const m = b.events.missile;
    for (let i=0; i<8; i++) b.events.update(.075, game, false);
    assert.ok(Math.abs(m.position.x)>5 && m.alive);
    planet.position.copy(m.position).addScaledVector(m.velocity,.26);
    for (let i=0; i<30; i++) b.events.update(.075, game, false);
    assert.equal(b.events.missile.mesh.visible, false);
    assert.equal(b.shield, 60);
    planet.position.set(0, 0, -24);
    b.boss.fire = 0;
    b.chargeLance(b.boss);
    assert.equal(b.shield, 60);
    assert.equal(b.lance.end.z, -29);
});

test('The Regent locks a fixed point before firing and an EMP cancels the attack', () => {
    for (const action of ['stay', 'move', 'emp']) {
        const { b, game } = patrol();
        b.spawn(b.boss, vec(0, 0, -85));
        b.boss.fire = 1.6;
        b.hostiles(.05, vec(), game.forward);
        assert.ok(b.lance.active && b.lance.danger);
        if (action === 'move') b.player.x += 18;
        if (action === 'emp') b.nova();
        for (let i=0; i<34; i++) {
            b.age += .05;
            b.hostiles(.05, vec(), game.forward);
        }
        assert.equal(b.lance.active, false);
        assert.equal(b.shield, action === 'stay' ? 28 : 60);
    }
});
