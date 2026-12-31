import { createMerger, mergerControls } from './Merger.js';
import { createGalaxies, galaxyControls } from './Galaxies.js';
import { createParticles, particleControls } from './Particles.js';
import { createPendulums, pendulumControls } from './Pendulums.js';
import { createLander } from './Lander.js';

export const experiments = [
    {
        name: 'Schwarze Löcher', type: 'Verschmelzung',
        create: createMerger, controls: mergerControls,
        goal: 'Beobachte, wie die Wellen vor der Verschmelzung dichter werden.',
        hint: 'Ändere die Massen und vergleiche die simulierte Welle aus verschiedenen Blickwinkeln.',
        explanation: 'Die Löcher umkreisen sich immer schneller. Die Welle zeigt ein vereinfachtes Modell für das Signal, das dabei entsteht. Nach der Verschmelzung klingt es rasch ab. Die Animation wiederholt sich automatisch.'
    },
    {
        name: 'Galaxienkollision', type: 'Gravitation',
        create: createGalaxies, controls: galaxyControls,
        goal: 'Wie stark zieht eine Galaxie die andere auseinander?',
        hint: 'Senke das Seitentempo für eine engere Begegnung. E steht für relative Streckeneinheiten.',
        explanation: 'Jeder Stern spürt die Anziehung beider Kerne. Sterne am äußeren Rand können in langen Schweifen davongeschleudert werden. Die Anziehung zwischen einzelnen Sternen bleibt in diesem Modell unberücksichtigt.'
    },
    {
        name: 'Mondlandung', type: 'Flugspiel',
        create: createLander,
        goal: 'Lande auf dem Pad. Höchstens 2,5 m/s abwärts und 2 m/s seitlich.',
        hint: 'Mit ← → über das Pad steuern. Mit ↑ in kurzen Schüben bremsen.',
        explanation: 'Drücke Start. Fliege mit den Pfeiltasten oder den Tasten am Bildschirm nach rechts und lass kurz vor dem Pad los. Die Rakete bremst seitlich selbst ab. Bei etwa 6 m Höhe solltest du schon bremsen. Beide Füße müssen das Pad treffen. Die letzten drei Versuche siehst du als gestrichelte Spuren.'
    },
    {
        name: 'Teilchenkollision', type: 'Magnetfeld',
        create: createParticles, controls: particleControls,
        goal: 'Lenke die Spuren geladener Teilchen mit einem Magnetfeld ab.',
        hint: 'Setze das Magnetfeld auf 0 T und kehre dann die Feldrichtung um.',
        explanation: 'Geladene Teilchen bewegen sich im gleichförmigen Magnetfeld auf Schraubenbahnen. Die Ladung bestimmt die Richtung der Krümmung. Die Kollisionen und die Spuren im Detektor werden hier künstlich erzeugt.'
    },
    {
        name: 'Doppelpendel', type: 'Chaos',
        create: createPendulums, controls: pendulumControls,
        goal: '40 Doppelpendel starten mit nur 0,05° Abstand zum Nachbarn.',
        hint: 'Ändere die Schwerkraft und beobachte, wann sich die Spuren trennen.',
        explanation: 'Jede Farbe gehört zu einem Pendel. Die beiden Arme sind je einen Meter lang. Winzige Unterschiede im Startwinkel können nach wenigen Sekunden völlig verschiedene Bewegungen auslösen.'
    }
];
