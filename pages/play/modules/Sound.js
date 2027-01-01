// Startfrequenz, Zielfrequenz, Dauer, Pegel, Versatz und Wellenform.
const cues = new Map([
    ['click', [[740, 520, .065, .055]]],
    ['launch', [[82, 330, .48, .105, 0, 'triangle'], [165, 660, .58, .048, .04]]],
    ['collect', [[660, 660, .24, .085], [988, 988, .42, .067, .072]]],
    ['win', [330, 494, 660, 831, 988].map((hz, i) => [hz, hz, .95, .084, i * .12])],
    ['crash', [[185, 36, .51, .21, 0, 'triangle'], [790, 47, .16, .08, 0, 'sawtooth']]],
    ['lost', [[330, 110, 1.15, .09], [247, 82, 1.35, .074, .1]]],
    ['pause', [[440, 330, .18, .067]]],
    ['resume', [[330, 440, .18, .067]]],
    ['laser', [[1260, 245, .084, .036, 0, 'triangle']]],
    ['enemyShot', [[245, 760, .21, .044, 0, 'triangle'], [249, 780, .18, .024]]],
    ['hit', [[930, 275, .13, .065, 0, 'triangle'], [956, 281, .24, .054], [158, 55, .28, .14]]],
    ['boom', [[145, 34, .53, .18, 0, 'triangle'], [2600, 95, .46, .22, 0, 'noise']]],
    ['nova', [[95, 1550, .35, .072], [170, 29, 1.15, .2, .14, 'triangle'],
        [4800, 160, 1.05, .16, .14, 'noise'], [1240, 310, .88, .04, .16]]],
    ['flyby', [[170, 920, .74, .049, 0, 'triangle'], [698, 1397, .52, .04, .11],
        [540, 3000, .66, .037, 0, 'noise']]],
    ['escort', [440, 554, 660, 880].map((hz, i)=>[hz*.92, hz, .65, .062, i*.074])],
    ['wing', [[810, 315, .12, .025, 0, 'triangle']]],
    ['warning', [[680, 570, .14, .061, 0, 'triangle'], [680, 570, .14, .06, .22, 'triangle']]],
    ['lock', [[120, 870, 1.6, .059, 0, 'triangle'], [240, 1740, 1.6, .027]]],
    ['lance', [[2150, 66, .52, .072, 0, 'sawtooth'], [4100, 180, .65, .21, 0, 'noise']]],
    ['return', [[210, 1350, .35, .082, 0, 'triangle'], [350, 2600, .38, .11, 0, 'noise']]],
    ['charged', [[880, 880, .22, .04], [1320, 1320, .25, .048, .075]]],
    ['arc', [[5800, 130, .45, .29, 0, 'noise'], [1100, 72, .29, .065, 0, 'sawtooth'],
        [120, 35, .64, .18, .018, 'triangle'], [3800, 475, .25, .13, .07, 'noise']]],
    ['ring', [330, 495, 660, 990].map((hz, i)=>[hz*.76, hz, .42, .05, i*.055, 'triangle'])],
    ['loot', [[1175, 1175, .15, .048], [1760, 1760, .24, .042, .055]]],
    ['upgrade', [392, 494, 587, 784, 1175].map((hz, i) => [hz, hz, .5, .064, i * .065])]
]);

export class Sound {
    constructor() {
        this.enabled = false;
        this.hidden = false;
        this.intensity = 0;
        this.voices = new Set();
    }

    setEnabled(on) {
        if (on && !this.ctx) {
            const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
            if (!Context) return;
            try {
                this.ctx = new Context();
                this.setup();
            } catch {
                this.ctx?.close().catch(() => {});
                this.ctx = null;
                return;
            }
        }
        this.enabled = Boolean(on);
        this.sync();
    }

    setHidden(flag) {
        this.hidden = Boolean(flag);
        this.sync();
    }

    sync() {
        const ctx = this.ctx;
        if (!ctx) return;
        clearTimeout(this.sleepTimer);
        const active = this.enabled && !this.hidden;
        const now = ctx.currentTime;
        this.master.gain.setTargetAtTime(active ? .65 : 0, now, .012);
        if (active) {
            ctx.resume().catch(() => {});
        } else {
            for (const voice of this.voices) voice.stop(now + .08);
            this.sleepTimer = setTimeout(() => ctx.suspend().catch(() => {}), 400);
        }
    }

    setup() {
        const ctx = this.ctx;
        this.master = ctx.createGain();
        this.master.gain.value = 0;
        this.master.connect(ctx.destination);
        this.bus = ctx.createGain();
        this.bus.connect(this.master);

        // Zwei leise, seitlich versetzte Reflexionen.
        for (const [seconds, pan] of [[.113, -.7], [.191, .7]]) {
            const delay = ctx.createDelay();
            delay.delayTime.value = seconds;
            const wet = ctx.createGain();
            wet.gain.value = .105;
            this.bus.connect(delay).connect(wet);
            if (ctx.createStereoPanner) {
                const stereo = ctx.createStereoPanner();
                stereo.pan.value = pan;
                wet.connect(stereo).connect(this.master);
            } else {
                wet.connect(this.master);
            }
        }

        // Leicht verstimmte Quinten erzeugen eine langsame Schwebung.
        const bed = ctx.createGain();
        bed.gain.value = .022;
        bed.connect(this.bus);
        for (const hz of [82.41, 123.47, 123.62]) {
            const tone = ctx.createOscillator();
            tone.frequency.value = hz;
            tone.connect(bed);
            tone.start();
        }
        this.engine = ctx.createOscillator();
        this.engine.type = 'triangle';
        this.thrust = ctx.createGain();
        this.thrust.gain.value = 0;
        this.engine.connect(this.thrust).connect(this.bus);
        this.engine.start();
        this.updateFlight();
    }

    setFlight(intensity) {
        const value = Math.max(0, Math.min(1, Number(intensity) || 0));
        if (value === this.intensity) return;
        this.intensity = value;
        if (this.ctx) this.updateFlight();
    }

    updateFlight() {
        const now = this.ctx.currentTime;
        this.engine.frequency.setTargetAtTime(55 + 110 * this.intensity, now, .085);
        this.thrust.gain.setTargetAtTime(.085 * this.intensity, now, .055);
    }

    // Ein gemeinsamer Rauschpuffer für Explosionen und EMP.
    noiseSource() {
        const ctx = this.ctx;
        if (!this.noise) {
            this.noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 1.1), ctx.sampleRate);
            const samples = this.noise.getChannelData(0);
            for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        }
        const source = ctx.createBufferSource();
        source.buffer = this.noise;
        return source;
    }

    play(event) {
        const notes = cues.get(event);
        if (!this.enabled || this.hidden || !notes) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        for (const [from, to, duration, level, offset = 0, type = 'sine'] of notes) {
            const start = now + offset;
            const noisy = type === 'noise';
            const voice = noisy ? this.noiseSource() : ctx.createOscillator();
            const filter = noisy ? ctx.createBiquadFilter() : null;
            const gain = ctx.createGain();
            if (filter) {
                filter.type = 'lowpass';
                voice.connect(filter);
            } else {
                voice.type = type;
            }
            const output = filter || voice;
            output.frequency.setValueAtTime(from, start);
            output.frequency.exponentialRampToValueAtTime(to, start + duration * .78);
            gain.gain.setValueAtTime(0, start);
            gain.gain.linearRampToValueAtTime(level, start + .008);
            gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
            output.connect(gain).connect(this.bus);
            this.voices.add(voice);
            voice.onended = () => {
                this.voices.delete(voice);
                voice.disconnect();
                filter?.disconnect();
                gain.disconnect();
            };
            voice.start(start);
            voice.stop(start + duration);
        }
    }
}
