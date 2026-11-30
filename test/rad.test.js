// Prueft Bestrafungsrad und Profilbilder. Aufruf: node test/rad.test.js
import { anteile, auslosen, zielWinkel, feldBei, prozentText, radSvg } from '../js/rad.js';
import { standard, sauber, zufall, avatarSvg, auswahl, REIHEN, teilName } from '../js/avatar.js';
import { sachBild } from '../js/bilder.js';
import { STRAFEN, VORLAGE } from '../js/vorlage.js';

let fehler = 0;
const pruef = (ok, text, extra = '') => { console.log((ok ? 'ok    ' : 'FEHLER') + ' ' + text + (extra ? '  ' + extra : '')); if (!ok) fehler++; };

pruef(STRAFEN.reduce((n, s) => n + s.prozent, 0) === 100, 'Startstrafen ergeben zusammen 100 %');
pruef(STRAFEN.every(s => s.text.length <= 80 && s.bild.length <= 16), 'Startstrafen passen in die Datenbank');
const f = anteile([
  { id: 'a', prozent: 10, aktiv: true, text: 'A' }, { id: 'x', prozent: 90, aktiv: false, text: 'X' },
  { id: 'b', prozent: 30, aktiv: true, text: 'B' }, { id: 'c', prozent: 10, aktiv: true, text: 'C' },
]);
pruef(f.length === 3 && Math.abs(f[1].anteil - .6) < 1e-9 && Math.abs(f[2].bis - 1) < 1e-9, 'Anteile werden auf 100 % umgerechnet, Vorschläge zählen nicht');
pruef(prozentText(.6) === '60 %' && prozentText(1 / 30) === '3,3 %' && prozentText(.05) === '5 %', 'Prozent lesbar', prozentText(1 / 30));
pruef(auslosen(f, 0).id === 'a' && auslosen(f, .5).id === 'b' && auslosen(f, .999999).id === 'c', 'Auslosen trifft das richtige Feld');
const zaehl = { a: 0, b: 0, c: 0 };
for (let i = 0; i < 20000; i++) zaehl[auslosen(f).id]++;
pruef(Math.abs(zaehl.b / 20000 - .6) < .02, 'Verteilung stimmt', JSON.stringify(zaehl));

// Der Zeiger muss immer auf dem ausgelosten Feld stehen bleiben
let falsch = 0, winkel = 0;
for (let n = 1; n <= 12; n++) {
  const felder = anteile(Array.from({ length: n }, (_, i) => ({ id: String(i), prozent: 1 + (i * 37) % 100, aktiv: true, text: 't' + i })));
  for (const feld of felder) for (const s of [0, .5, 1]) {
    const neu = zielWinkel(feld, winkel, 6, s);
    if (neu - winkel < 6 * 360 - 1 || feldBei(felder, neu).id !== feld.id) falsch++;
    winkel = neu;
  }
}
pruef(falsch === 0, 'Zeiger steht immer auf dem ausgelosten Feld', falsch ? String(falsch) : '');
const svg = radSvg(anteile([{ id: 'a', prozent: 1, aktiv: true, bild: '<b>', text: 'x' }]), s => s.replace(/</g, '&lt;'));
pruef(!svg.includes('<b>') && svg.includes('<circle cx="100" cy="100" r="94"'), 'ein einzelnes Feld ist ein ganzer Kreis, Eingaben werden maskiert');

// Profilbilder
pruef(JSON.stringify(standard('abc')) === JSON.stringify(standard('abc')), 'Standardbild ist fest');
const versch = new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify(standard('id-' + i))));
pruef(versch.size >= 28, 'verschiedene Leute bekommen verschiedene Bilder', String(versch.size));
const s = sauber({ kopf: 'igel', farbe: '"/><script>', augen: 'toString' }, standard('x'));
pruef(s.kopf === 'igel' && s.farbe === standard('x').farbe && s.augen === standard('x').augen, 'unbekannte Teile werden ersetzt');
pruef(!avatarSvg(s).includes('undefined') && !avatarSvg(zufall()).includes('undefined'), 'Bild vollständig');
for (const [teil] of REIHEN) pruef(auswahl(teil).length === 8 && auswahl(teil).every(k => teilName(teil, k) !== k), `${teil}: 8 Möglichkeiten mit Namen`);
const korb = sachBild('Irgendwas');
pruef(VORLAGE.every(x => sachBild(x.name, x.id) !== korb), 'alle Sachen der Startliste haben ein eigenes Bild');

console.log(fehler ? `\n${fehler} Fehler` : '\nAlles ok');
process.exit(fehler ? 1 : 0);
