import { dailyMission } from './Daily.js';
import { Universe } from './Cosmos.js';
import { Sound } from './Sound.js';
import { DT, missions, trace } from './Orbit.js';
import { drawFlight, seconds, ship } from './Flight.js';
import { experiments } from './Lab.js';

const $ = id => document.getElementById(id);
const field = $('field'), ctx = field.getContext('2d');
const modal = document.querySelector('dialog');
const universe = new Universe($('cosmos'));
const sound = new Sound();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const ranges = [$('a'), $('b')], keys = {};
const number = i => String(i + 1).padStart(2,'0');
const icon = (id, flip=false) => `<svg aria-hidden="true" class="${flip?'flip':''}"><use href="#${id}"/></svg>`;
const text = (el,s) => { if (el.textContent !== s) el.textContent = s; };
const signals = mask => mask.toString(2).split('1').length - 1;
const storageKey = 'space-adventure.event-horizon.v1';
let best = [];
try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) best = missions.map((_,i) => Number.isInteger(saved[i]) && saved[i]>0 ? saved[i] : 0);
} catch { /* Storage is optional in private browsing. */ }

let vertical = false;
let view = 'home', index = 0, running = false, started = false, finished = false;
let path, frame, lastPath, elapsed, attempts, effects, simulation;
let time = 0, previous = 0, resultTime = null, controls = [], jumpStart = null;
const aim = [
    {label:'Winkel', min:-85, max:85, step:1, unit:'°'},
    {label:'Schub', min:20, max:100, step:1, unit:' %'}
];
const isLander = () => view === 'lab' && !experiments[index].controls;
const completed = () => best.filter(Boolean).length;
const nextMission = () => completed() === missions.length ? 0 : completed();

function progress() {
    text($('completed'), completed() + ' / ' + missions.length);
    $('progress').innerHTML = missions.map((_,i) => `<i class="${best[i]?'done':''}"></i>`).join('');
}

function releaseKeys() {
    for (const key of Object.keys(keys)) keys[key]=false;
    document.querySelectorAll('.firing').forEach(el => el.classList.remove('firing'));
    sound.setFlight(0);
}

function setView(name) {
    modal.close();
    releaseKeys();
    running = started = finished = false;
    resultTime = jumpStart = null;
    simulation = null;
    document.body.dataset.view = view = name;
    $('home').hidden = name !== 'home';
    $('console').hidden = $('back').hidden = name === 'home';
    $('notice').hidden = true;
    window.scrollTo(0,0);
    if (name==='home') progress();
    else sizeField();
}

function sizeField() {
    const {width,height} = $('stage').getBoundingClientRect();
    if (!width || !height) return;
    vertical = view==='flight' && height > width*1.04;
    const w=vertical ? 640 : 1000, h=vertical ? 1000 : 640;
    const scale = Math.min(width/w,height/h);
    field.style.width = scale*w+'px';
    field.style.height = scale*h+'px';
    const ratio = Math.min(2.5,Math.max(1,scale*devicePixelRatio));
    field.width = Math.round(ratio*w);
    field.height = Math.round(ratio*h);
    if (vertical) ctx.setTransform(0,-field.height/1000,field.width/640,0,0,field.height);
    else ctx.setTransform(field.width/1000,0,0,field.height/640,0,0);
}
new ResizeObserver(sizeField).observe($('stage'));

function notice(message='') {
    text($('notice'),message);
    $('notice').hidden = !message;
}
function setControls(specs) {
    controls = specs || [];
    $('ranges').hidden = !specs;
    $('pilot').hidden = !!specs;
    controls.forEach(({label,min,max,step,value},i) => {
        const input = ranges[i];
        text(input.parentNode.querySelector('span'), label);
        input.setAttribute('aria-label', label);
        Object.assign(input,{min,max,step,value});
        input.disabled=false;
    });
}
function readControls() {
    return controls.map(({unit},i)=>{
        const value = ranges[i].valueAsNumber;
        const s = String(value).replace('.',',')+(/^[a-zA-Z]/.test(unit)?' ':'')+unit;
        text(ranges[i].parentNode.querySelector('output'),s);
        ranges[i].setAttribute('aria-valuetext',s);
        return value;
    });
}

function updateButton() {
    const action = finished ? (view==='flight' && path.result==='win' ? 'Weiter' : 'Nochmal')
        : running ? 'Pause' : started ? 'Fortsetzen' : view==='flight' ? 'Abflug' : 'Start';
    $('go').innerHTML = icon(running?'pause':'play') + action;
    ranges.forEach(input=>input.disabled = view==='flight' && started);
    $('assist').disabled = view==='flight' && started;
}

function prepare() {
    releaseKeys();
    frame = elapsed = 0;
    effects = [];
    resultTime = jumpStart = null;
    started = running = finished = false;
    notice();
    updateButton();
}

function plan() {
    path = trace(currentMission,...readControls());
    const ready = path.result==='win';
    const count = currentMission.signals.length;
    text($('telemetry'),ready ? 'Flugbahn passt · Bereit zum Start' :
        `Signale auf Kurs  ${signals(path.points.at(-1).mask)} / ${count} · Tor verfehlt`);
    text($('hint'),ready ? 'Die grüne Linie führt durch alle Signale ins Tor. Starte mit Abflug oder der Leertaste.'
        : index===0 ? 'Erhöhe den Winkel, bis die Linie grün wird. Der Schub passt bereits.'
        : 'Ziehe im Flugfeld zum Zielen. Verändere den Schub, um die Kurve anzupassen.');
}
let currentMission, dailyKey, dailyBest;
function startDaily() {
    const now = new Date();
    const day = [now.getFullYear(), now.getMonth()+1, now.getDate()]
        .map(n => String(n).padStart(2,'0')).join('-');
    level(-1, day);
}
function level(i, day = '') {
    index = i;
    dailyKey = day ? storageKey+'.daily.'+day : '';
    dailyBest = 0;
    if (day) {
        try {
            const saved = Number(localStorage.getItem(dailyKey));
            if (Number.isSafeInteger(saved) && saved > 0) dailyBest = saved;
        } catch {}
    }
    const mission = currentMission = day ? dailyMission(day) : missions[i];
    setView('flight');
    attempts=0;
    lastPath=null;
    $('sector').innerHTML = day ? day.split('-').reverse().join('.')+' '+icon('map') : 'Mission '+number(i)+' / 06 '+icon('map');
    text($('title'),dailyBest ? 'Tagesflug · '+seconds(dailyBest) : mission.name);
    text($('objective'),mission.signals.length===1 ? 'Sammle das goldene Signal und fliege ins türkise Tor.' :
        `Sammle alle ${mission.signals.length} goldenen Signale und fliege ins türkise Tor.`);
    setControls([{...aim[0],value:mission.angle},{...aim[1],value:mission.power}]);
    text($('assist'),'Flughilfe');
    prepare();
    plan();
}

function experiment(i) {
    index = i;
    const lab = experiments[i];
    setView('lab');
    $('sector').innerHTML = 'Physiklabor / '+number(i)+' '+icon('map');
    text($('title'),lab.name);
    text($('objective'),lab.goal);
    text($('hint'),lab.hint);
    text($('assist'),'Experimente');
    setControls(lab.controls);
    prepare();
    simulation=lab.create(...readControls());
    if (!isLander() && !reduced.matches) toggle();
}

function reset() {
    prepare();
    if (view==='flight') {
        plan();
    } else {
        if (isLander()) simulation.reset();
        else simulation=experiments[index].create(...readControls());
    }
}

function toggle() {
    if (finished) {
        if (view==='flight' && path.result==='win') next();
        else reset();
        return;
    }
    running=!running;
    if (running) {
        if (!started && view==='flight') {
            attempts++;
            text($('hint'),'Flug läuft · Mit der Leertaste pausieren oder mit R zurück zum Start.');
        }
        sound.play(started?'resume':view==='flight'||isLander()?'launch':'click');
        started=true;
        notice();
    } else {
        releaseKeys();
        sound.play('pause');
        notice('Pausiert');
    }
    updateButton();
}

function stop() {
    releaseKeys();
    finished = true;
    running = false;
    updateButton();
}

function next() {
    if (dailyKey || index===missions.length-1) setView('home');
    else level(index+1);
}

function finishFlight() {
    stop();
    const win=path.result==='win';
    text($('hint'),win ? 'Alle Signale geborgen. Sprungtor erreicht.' : 'Die gestrichelte Spur hilft dir beim nächsten Versuch.');
    sound.play(path.result==='timeout'?'lost':path.result);
    const point=path.points[frame];
    effects.push({...point,born:reduced.matches?elapsed:time,color:win?'#6cfaeb':'#ff9954'});
    lastPath=path.points;
    if (win && dailyKey) {
        dailyBest = Math.min(dailyBest || frame, frame);
        try { localStorage.setItem(dailyKey,String(dailyBest)); } catch {}
        text($('title'),'Tagesflug · '+seconds(dailyBest));
    } else if (win) {
        best[index]=Math.min(best[index] || frame, frame);
        try { localStorage.setItem(storageKey,JSON.stringify(best)); } catch {}
        progress();
    }
    if (win && index===missions.length-1 && !reduced.matches) jumpStart=time+.32;
    resultTime=jumpStart===null ? time+(reduced.matches ? .08 : .68) : jumpStart+1.62;
}

function fly(dt) {
    const mission=currentMission;
    if (running) {
        elapsed+=dt;
        const old=path.points[frame];
        frame=Math.min(path.points.length-1,Math.floor(elapsed/DT));
        const p=path.points[frame];
        const picked=old.mask^p.mask;
        if (picked) {
            sound.play('collect');
            mission.signals.forEach((s,i)=>{
                if (picked & 1<<i) effects.push({...s,born:reduced.matches?elapsed:time,color:'#ffca65'});
            });
        }
        sound.setFlight(Math.min(1,Math.hypot(p.vx,p.vy)/520));
        text($('telemetry'),`${signals(p.mask)} / ${mission.signals.length} ${mission.signals.length===1?'Signal':'Signale'} · ${seconds(frame)}`);
        if (frame===path.points.length-1) finishFlight();
    }
    drawFlight(ctx,mission,path,frame,lastPath,reduced.matches ? elapsed : time,effects);
    if (resultTime !== null && time>=resultTime && !modal.open) {
        jumpStart=resultTime=null;
        summary();
    }
    return mission.holes;
}

function labFrame(dt) {
    const status = simulation.draw(ctx,running ? dt : 0,keys);
    text($('telemetry'),status);
    if (isLander() && running) {
        sound.setFlight(keys.thrust ? .85 : .06);
        if (simulation.result) {
            stop();
            sound.play(simulation.result);
            notice(simulation.result==='win' ? 'Sanft gelandet!' : 'Bruchlandung · Versuche es erneut');
        }
    }
    return simulation.holes || [];
}

function animate(now) {
    const dt=Math.max(0,Math.min((now-previous)/1000,.1));
    previous=now;
    let holes=[];
    if (document.hidden) {
        requestAnimationFrame(animate);
        return;
    }
    if (!modal.open && (!started || running || finished)) time+=dt;
    if (view!=='home') {
        const rect=field.getBoundingClientRect();
        ctx.clearRect(0,0,1000,640);
        const bodies=view==='flight' ? fly(dt) : labFrame(dt);
        holes=bodies.map(({x,y,r,tilt},i)=>[
            rect.left+(vertical ? y/640 : x/1000)*rect.width,
            rect.top+(vertical ? 1-x/1000 : y/640)*rect.height,
            r*(vertical ? rect.height : rect.width)/1000,
            tilt ?? (i ? .32 : -.24)
        ]);
    }
    const clock=reduced.matches ? 0 : time;
    const warp=jumpStart===null ? 0 : Math.max(0,Math.min(1,(time-jumpStart)/1.62));
    document.body.classList.toggle('jump',warp>0);
    universe.paint(view==='home',clock,holes,dt,warp);
    if (view==='home') scout(clock);
    requestAnimationFrame(animate);
}

// A small fly-by, independent of the WebGL context.
const craft=document.createElement('canvas');
craft.id='scout';
craft.width=520;
craft.height=320;
craft.setAttribute('aria-hidden','true');
$('home').prepend(craft);
const craftCtx=craft.getContext('2d');
function scout(t) {
    craftCtx.clearRect(0,0,520,320);
    ship(craftCtx,306+Math.cos(t*.32)*18,128+Math.sin(t*.61)*14,-.48+.04*Math.sin(t*.5),142,t,true);
}

function adjust() {
    if (view==='flight') plan();
    else simulation=experiments[index].create(...readControls());
}
ranges.forEach(input=>input.oninput=adjust);
function steer(e) {
    if (view!=='flight' || started || !field.hasPointerCapture(e.pointerId)) return;
    const rect=field.getBoundingClientRect();
    const u=(e.clientX-rect.left)/rect.width, v=(e.clientY-rect.top)/rect.height;
    const x=(vertical ? 1-v : u)*1000-currentMission.start.x;
    const y=currentMission.start.y-(vertical ? u : v)*640;
    if (Math.hypot(x,y)<16) return;
    $('a').value=Math.round(Math.atan2(y,Math.max(1,x))*180/Math.PI);
    plan();
}
field.onpointerdown=e=>{
    if (view!=='flight'||started||e.button!==0||!e.isPrimary) return;
    field.setPointerCapture(e.pointerId);
    steer(e);
};
field.onpointermove=steer;

function pilot(key,pressed) {
    keys[key]=pressed;
    document.querySelector(`[data-key="${key}"]`).classList.toggle('firing',pressed);
}
for (const el of document.querySelectorAll('[data-key]')) {
    el.onpointerdown=e=>{
        el.setPointerCapture(e.pointerId);
        pilot(el.dataset.key,true);
    };
    el.onlostpointercapture=()=>pilot(el.dataset.key,false);
    el.oncontextmenu=e=>e.preventDefault();
}

function show(label,title) {
    if (running) toggle();
    text($('modalLabel'),label);
    text($('modalTitle'),title);
    $('modalBody').replaceChildren();
    if (!modal.open) modal.showModal();
    $('closeDialog').focus();
}
function paragraph(message) {
    const p=document.createElement('p');
    p.textContent=message;
    $('modalBody').append(p);
}
function choice(html,action,style='line',disabled=false) {
    const b=document.createElement('button');
    b.className=style;
    b.innerHTML=html;
    b.disabled=disabled;
    b.onclick=()=>{ modal.close(); action(); };
    $('modalBody').append(b);
}
function missionList() {
    show('Event Horizon','Missionen');
    missions.forEach((m,i)=>{
        const locked=i>completed();
        choice(`<span>${number(i)}</span> ${m.name}`+
            (locked ? '<small>Gesperrt</small>' : best[i] ? '<small>'+seconds(best[i])+'</small>'+icon('check') : icon('arrow')),
            ()=>level(i),'line',locked);
    });
}
function labList() {
    show('Fünf Experimente','Physiklabor');
    experiments.forEach((lab,i)=>{
        choice(`<span>${number(i)}</span>${lab.name}<small>${lab.type}</small>`,()=>experiment(i));
    });
    paragraph('Verändere die Parameter und beobachte die Wirkung. Alle Experimente verwenden vereinfachte Modelle und simulierte Daten.');
}
function help() {
    if (view==='lab') {
        const lab=experiments[index];
        show('Physiklabor',lab.name);
        paragraph(lab.goal);
        paragraph(lab.explanation);
        if (!isLander()) paragraph('Jede Regleränderung startet die Berechnung neu. Mit Pause kannst du das Bild einfrieren.');
        choice('Experimente',labList,'primary');
    } else {
        show('Flughandbuch','So spielst du');
        paragraph('1. Ziehe auf dem Spielfeld oder stelle den Winkel ein. Mehr Schub macht die Flugbahn flacher.');
        paragraph('2. Lenke die gepunktete Linie durch alle goldenen Rauten ins türkise Tor. Wird sie grün, stimmt der Kurs. Der dunkle Kern zieht dein Schiff hinein.');
        paragraph('3. Drücke Abflug. Während des Flugs kannst du pausieren. Die gestrichelte Spur zeigt beim nächsten Versuch deinen letzten Kurs.');
        paragraph('Tastatur · ↑ ↓ Winkel, ← → Schub, Leertaste Start oder Pause, R Neustart, Esc Menü.');
        if (view==='home') choice('Spiel starten '+icon('arrow'),()=>level(nextMission()),'primary');
        else choice('Verstanden',()=>{},'primary');
    }
}
function assist() {
    const solution=currentMission.solution;
    show('Flughilfe',currentMission.name);
    const delta=solution.angle-$('a').valueAsNumber;
    paragraph(delta===0 ? 'Der Winkel passt bereits.' : delta>0 ? 'Erhöhe den Winkel, damit du höher startest.' : 'Verringere den Winkel, damit du tiefer startest.');
    paragraph('Ein möglicher Kurs liegt bei '+solution.angle+'° und '+solution.power+' % Schub.');
    choice('Kurs übernehmen',()=>{
        $('a').value=solution.angle;
        $('b').value=solution.power;
        plan();
    },'primary');
}

function summary() {
    const win=path.result==='win';
    const final=win && index===missions.length-1;
    const crash=path.result==='crash';
    const title=win ? (final?'Zurück zu Hause':'Tor erreicht') : crash ? 'Im Schwarzen Loch' : path.result==='timeout' ? 'Zeit abgelaufen' : 'Kurs verfehlt';
    show(dailyKey ? 'Tagesflug' : 'Mission '+number(index)+' / '+currentMission.name,title);
    if (win) {
        if (final) paragraph('Alle sechs Missionen sind geschafft. Dein Schiff hat die Signale nach Hause gebracht.');
        paragraph(`Flugzeit ${seconds(frame)} · Bestzeit ${seconds(dailyKey ? dailyBest : best[index])} · ${attempts===1 ? 'Erster Versuch' : attempts+' Versuche'}`);
        choice((final || dailyKey?'Zum Hauptmenü':'Nächste Mission')+icon('arrow'),next,'primary');
        choice(final?'Experimente öffnen':'Noch einmal fliegen',final?labList:reset,'plain again');
    } else {
        const missing=currentMission.signals.length-signals(path.points[frame].mask);
        paragraph(crash ? 'Dein Schiff ist dem Kern zu nahe gekommen. Versuche mehr Schub oder einen größeren Bogen.'
            : missing ? 'Dir fehlen noch Signale. Führe die gepunktete Linie zuerst durch jede goldene Raute.'
            : 'Alle Signale an Bord! Ändere den Winkel ein wenig, damit die Linie auch das Tor trifft.');
        choice('Kurs ändern',reset,'primary');
        choice('Flughilfe',()=>{reset();assist();},'plain again');
    }
}

$('start').onclick=()=>level(nextMission());
$('back').onclick=()=>setView('home');
$('guide').onclick=$('info').onclick=help;
$('lab').onclick=labList;
$('daily').onclick=startDaily;
$('mapOpen').onclick=missionList;
$('sector').onclick=()=>view==='lab'?labList():missionList();
$('closeDialog').onclick=()=>modal.close();
$('go').onclick=toggle;
$('resetFlight').onclick=reset;
$('assist').onclick=()=>view==='lab'?labList():assist();
function tool(id,glyph,label) {
    $(id).title=label;
    $(id).setAttribute('aria-label',label);
    $(id).innerHTML=icon(glyph);
}
$('audio').onclick=()=>{
    sound.setEnabled(!sound.enabled);
    tool('audio',sound.enabled?'loud':'quiet',sound.enabled?'Ton ausschalten':'Ton einschalten');
    sound.play('click');
};
$('full').hidden=!document.fullscreenEnabled;
$('full').onclick=async()=>{
    try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
    } catch { $('full').hidden=true; }
};
document.addEventListener('fullscreenchange',()=>tool('full',document.fullscreenElement?'shrink':'expand',document.fullscreenElement?'Vollbild beenden':'Vollbild'));
const pilotKeys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'thrust',KeyA:'left',KeyD:'right',KeyW:'thrust'};
window.addEventListener('keydown',e=>{
    if (e.altKey||e.ctrlKey||e.metaKey||modal.open||view==='home') return;
    if (e.code==='Escape') {
        if (running) toggle();
        else setView('home');
    } else if (e.code==='Space'||e.code==='KeyR') {
        e.preventDefault();
        if (!e.repeat) e.code==='Space' ? toggle() : reset();
    } else if (isLander() && pilotKeys[e.code]) {
        e.preventDefault();
        pilot(pilotKeys[e.code],true);
    } else if (view==='flight' && !started && e.code.startsWith('Arrow') && e.target.tagName!=='INPUT') {
        e.preventDefault();
        const input=e.code==='ArrowUp'||e.code==='ArrowDown' ? $('a') : $('b');
        input.value=input.valueAsNumber+(e.code==='ArrowUp'||e.code==='ArrowRight' ? 1 : -1);
        plan();
    }
});
window.addEventListener('keyup',e=>{
    if (pilotKeys[e.code]) pilot(pilotKeys[e.code],false);
});
function suspend() {
    if (running) toggle();
    releaseKeys();
}
window.addEventListener('blur',suspend);
document.addEventListener('visibilitychange',()=>{
    if (document.hidden) suspend();
    sound.setHidden(document.hidden);
});
progress();
$('labStatus').hidden = true;
$('labIntro').hidden = false;
document.querySelectorAll('#home button, .tools button').forEach(button => button.disabled = false);
if (location.hash === '#experimente') labList();
requestAnimationFrame(animate);
