import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { Combat, contact } from '../pages/play/modules/Combat.js';

const T = createRequire(import.meta.url)('../pages/play/vendor/three.min.js');
const vec = (x, y, z) => new T.Vector3(x, y, z);

function patrol(rocks = [], planets = []) {
    const combat = new Combat(T, new T.Scene(), rocks, vec(500, 0, 0), 10, planets, { play() {} }, () => {});
    combat.record = Infinity; // Keep scores local to the test.
    combat.start(vec());
    const game = {
        camera: new T.PerspectiveCamera(), previous: vec(), velocity: vec(),
        forward: vec(0, 0, -1), right: vec(1, 0, 0)
    };
    const tick = (dt, input = {}) => combat.update(dt, game, input);
    return { combat, game, tick };
}

test('Contact returns the first surface, including tangent and inside starts', () => {
    const hit = point => contact(vec(1, 2, 3), vec(0, 0, -1), point, 2);
    assert.equal(hit(vec(1, 2, -7)), 8);
    assert.equal(hit(vec(3, 2, -7)), 10);
    assert.equal(hit(vec(1, 2, 4)), 0);
    assert.equal(hit(vec(1, 2, 8)), Infinity);
    assert.equal(hit(vec(4, 2, -7)), Infinity);
});

test('Held lasers respect cover, hit the nearest drone and wait between shots', () => {
    const planet = { position: vec(0, 0, -20), radius: 5 };
    const { combat, tick } = patrol([], [planet]);
    const [far, near] = combat.enemies;
    far.position.set(0, 0, -80);
    near.position.set(0, 0, -50);
    const fire = () => tick(.02, { fire: true });
    fire();
    assert.equal(combat.focus, null);
    assert.equal(near.hp, 3);
    planet.position.x = 100;
    for (let i = 0; i < 8; i++) fire();
    assert.equal(combat.focus, near);
    assert.equal(near.hp, 2);
    fire();
    assert.equal(near.hp, 2);
    for (let i = 0; i < 16; i++) fire();
    assert.equal(near.alive, false);
    assert.equal(far.hp, 3);
    assert.equal(combat.kills, 1);
    assert.equal(combat.score, 100);
});

test('Mining hides one instance and leaving patrol restores its original transform', () => {
    const group = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 1);
    const matrix = new T.Matrix4().makeTranslation(0, 0, -30);
    group.setMatrixAt(0, matrix);
    const rock = { group, index: 0, matrix, position: vec(0, 0, -30), radius: 2 };
    const { combat, tick } = patrol([rock]);
    tick(.01, { fire: true });
    assert.equal(rock.hp, 1);
    for (let i = 0; i < 8; i++) tick(.02, { fire: true });
    const actual = new T.Matrix4();
    group.getMatrixAt(0, actual);
    assert.equal(actual.determinant(), 0);
    assert.ok(rock.broken > combat.age);
    assert.equal(combat.score, 35);
    assert.equal(combat.loot.filter(item => item.alive).length, 1);
    combat.clear();
    group.getMatrixAt(0, actual);
    assert.ok(actual.equals(matrix));
    assert.equal(rock.broken, 0);
    assert.equal(combat.loot.some(item => item.alive), false);
});

test('EMP clears nearby plasma and stuns the boss only when charged', () => {
    const { combat, game, tick } = patrol();
    const far = combat.enemies[2];
    combat.spawn(combat.boss, vec(0, 0, -80));
    combat.volley(combat.boss, game.velocity);
    combat.volley(far, game.velocity);
    tick(.01, { nova: true });
    assert.equal(combat.shots.filter(s => s.alive).length, 1);
    assert.equal(far.hp, far.max);
    assert.equal(combat.kills, 2);
    assert.equal(combat.boss.hp, combat.boss.max - 11);
    assert.ok(combat.boss.stunnedUntil > combat.age);
    assert.equal(combat.pulse, 13);
    tick(.02, { nova: true });
    assert.equal(combat.boss.hp, combat.boss.max - 11);
    assert.ok(combat.pulse < 13);
    combat.pulse = .01;
    tick(.02, { nova: true });
    assert.equal(combat.boss.hp, combat.boss.max - 22);
});

test('Plasma crosses the ship between ticks, depletes shields first and grants brief immunity', () => {
    const { combat, game, tick } = patrol();
    combat.shield = 5;
    combat.enemies[0].position.set(0, 0, -5);
    combat.volley(combat.enemies[0], game.velocity);
    combat.bolts(.3, game.previous);
    assert.equal(combat.shots[0].alive, false);
    assert.equal(combat.shield, 0);
    assert.equal(combat.hull, 93);
    combat.takeHit(12);
    assert.equal(combat.hull, 93);
    combat.enemies[0].position.z = -70;
    for (let i = 0; i < 20; i++) tick(.02);
    combat.takeHit(12);
    assert.equal(combat.hull, 81);
});

test('Salvage pays for upgrades once, with rising prices and a per-module cap', () => {
    const { combat } = patrol();
    combat.takeHit(110);
    assert.equal(combat.upgrade(1), false);
    combat.drop(combat.player, 3);
    combat.salvage(.01);
    combat.salvage(.01);
    assert.equal(combat.ore, 3);
    assert.equal(combat.shield, 24);
    assert.equal(combat.upgrade(1), true);
    assert.equal(combat.hull, 90);
    assert.equal(combat.shield, 85);
    assert.equal(combat.ore, 0);
    assert.equal(combat.price, 4);
    combat.ore = 30;
    combat.pulse = 13;
    for (let i = 0; i < 4; i++) assert.equal(combat.upgrade(2), true);
    assert.equal(combat.pulse, 5);
    assert.equal(combat.upgrade(2), false);
    assert.equal(combat.ore, 8);
});

test('Seven kills attract the Regent and ranged laser fire cannot pierce its screen', () => {
    const { combat, tick } = patrol();
    for (let i=0;i<7;i++) {
        const raider=combat.enemies[0];
        combat.spawn(raider,vec(-60,0,-40));
        combat.damage(raider,50);
    }
    tick(.01);
    const boss=combat.boss;
    assert.ok(boss.alive);
    assert.ok(boss.protected);
    combat.enemies.slice(0,-1).forEach(e=>e.alive=false);
    boss.position.set(0,0,-91);
    tick(.01,{fire:true});
    assert.equal(boss.hp,boss.max);
    tick(.01,{nova:true});
    assert.equal(boss.protected,false);
    const remaining=boss.hp;
    for(let i=0;i<10;i++) tick(.02,{fire:true});
    assert.ok(boss.hp<remaining);
    boss.disarmedUntil=0;
    boss.position.set(0,0,-68);
    tick(.01);
    assert.equal(boss.protected,false);
});

test('A supply cache repairs, grants rapid fire and needs time and distance to respawn', () => {
    const { combat }=patrol();
    combat.hull=35;
    const crate=combat.caches[0];
    combat.player.copy(crate.position);
    combat.salvage(.01);
    assert.deepEqual([combat.hull,combat.boost,combat.ore,crate.alive],[80,12,3,false]);
    combat.age+=60;
    combat.salvage(.01);
    assert.equal(crate.alive,false);
    combat.player.x+=50;
    combat.salvage(.01);
    assert.equal(crate.alive,true);
});

test('a comet pass can be skipped and the next one arrives without a level transition', () => {
    const {combat,tick}=patrol();
    const h=combat.hunt;
    combat.age=5.875;
    tick(.0625);
    assert.equal(h.comet.alive,false);
    tick(.0625);
    assert.equal(h.comet.alive,true);
    const first=h.comet.position.clone();
    tick(.1);
    assert.ok(first.distanceTo(h.comet.position)>2);
    h.remaining=.02;
    tick(.05);
    assert.equal(h.comet.mesh.visible,false);
    assert.equal(h.escortTime,0);
    assert.equal(combat.score,0);
    combat.age=h.next;
    tick(.1);
    assert.equal(h.passes,2);
    assert.ok(h.comet.velocity.x<0);
    combat.clear();
    assert.equal(h.comet.alive,false);
});

test('destroying a comet awards two temporary escorts, with no free enemy kills', () => {
    const {combat,game,tick}=patrol();
    const h=combat.hunt;
    h.launch(combat,game);
    h.comet.position.set(0,0,-36);
    combat.sight(game.camera,null,false);
    assert.equal(combat.focus,h.comet);
    for(let i=0;i<h.comet.max;i++) combat.fire(game.right,game.forward);
    assert.equal(combat.score,500);
    assert.equal(combat.kills,0);
    assert.equal(h.escortTime,18);
    assert.equal(h.comet.alive,false);
    tick(.05);
    assert.ok(h.wings.every(w=>w.mesh.visible));
    const hp=combat.enemies[0].hp;
    h.reload=0;
    tick(.05);
    assert.equal(combat.enemies[0].hp,hp-1);
    h.escortTime=.01;
    tick(.05);
    assert.ok(h.wings.every(w=>!w.mesh.visible));
    assert.equal(h.escortTime,0);
});

test('an escort gives incoming plasma priority and cannot bypass a solid obstacle', () => {
    const {combat,game}=patrol([], [{position:vec(0,0,-25),radius:12}]);
    const [ship]=combat.enemies;
    combat.enemies.slice(1).forEach(e=>e.alive=false);
    assert.equal(combat.coverFire(vec()),false);
    combat.volley(ship,game.velocity);
    combat.shots[0].position.set(0,0,-15);
    assert.ok(combat.coverFire(vec()));
    assert.equal(combat.shots[0].alive,false);
    assert.equal(ship.hp,ship.max);
});
