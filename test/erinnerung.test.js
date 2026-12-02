// Prueft, wer wann erinnert wird. Aufruf: node test/erinnerung.test.js
import { planen, naechsteFaelligkeit } from '../erinnerung/planen.js';
import { VORLAGE } from '../js/vorlage.js';

let fehler = 0;
const pruef = (ok, text, extra = '') => { console.log((ok ? 'ok    ' : 'FEHLER') + ' ' + text + (extra ? '  ' + extra : '')); if (!ok) fehler++; };
const T = '2026-10-07';
const leute = ['A', 'B', 'C', 'D', 'E'].map(n => ({ id: 'id-' + n, name: n }));
const basis = () => ({
  id: 'standard', name: 'Mett-Frühstück', sachen: VORLAGE, einstellungen: {}, personen: leute, termine: [],
  antworten: [
    { schluessel: T, person: 'id-A', dabei: true, posten: 'mett', seit: '2026-10-05T18:10:00+00:00' },
    { schluessel: T, person: 'id-B', dabei: true, posten: null, seit: null },
    { schluessel: T, person: 'id-C', dabei: false, posten: null, seit: null },
  ],
  abos: ['A', 'B', 'C', 'D'].map(n => ({ endpoint: 'https://push.example/' + n, person: 'id-' + n, p256dh: 'x', auth: 'y' })),
  // Die Vortags-Erinnerung (10 Uhr) ist schon raus, damit die Prüfungen ab 18 Uhr nur die anderen Arten sehen
  gesendet: ['A', 'B', 'C', 'D'].map(n => ({ schluessel: T, person: 'id-' + n, art: 'vortag' })),
});
const kurz = plan => plan.map(e => e.person.slice(3) + ':' + e.art).sort().join(' ');

pruef(planen(basis(), new Date('2026-10-06T17:59')).length === 0, 'Dienstag 17:59: noch nichts');
let p = planen(basis(), new Date('2026-10-06T18:05'));
pruef(kurz(p) === 'B:aussuchen D:abstimmen', 'Dienstag 18:05: B soll aussuchen, D abstimmen', kurz(p));
const d = p.find(e => e.art === 'abstimmen');
pruef(d.titel === 'Bist du morgen dabei?' && d.url === 'https://finnmarinov-lgtm.github.io/Mitbringliste/', 'Text und Adresse', d.titel);
pruef(p.find(e => e.art === 'aussuchen').text.includes('Noch frei:'), 'freie Posten werden genannt', p.find(e => e.art === 'aussuchen').text);

const g2 = basis();
g2.gesendet.push({ schluessel: T, person: 'id-B', art: 'aussuchen' });
pruef(kurz(planen(g2, new Date('2026-10-06T21:00'))) === 'D:abstimmen', 'nichts doppelt verschicken');

const g3 = basis();
g3.antworten.push({ schluessel: T, person: 'id-D', dabei: true, posten: null, seit: null });
g3.gesendet.push({ schluessel: T, person: 'id-D', art: 'abstimmen' });
pruef(kurz(planen(g3, new Date('2026-10-06T21:00'))) === 'B:aussuchen D:aussuchen', 'wer nach der Erinnerung zusagt, wird ans Aussuchen erinnert');

pruef(planen(basis(), new Date('2026-10-07T07:30')).length === 0, 'am Termintag keine Erinnerung mehr');
pruef(planen({ ...basis(), einstellungen: { erinnerung: false } }, new Date('2026-10-06T18:05')).length === 0, 'Erinnerungen ausgeschaltet');

const g4 = basis();
g4.einstellungen = { tage: 0, uhr: 18 }; // Liste erst am Mittwoch: Dienstag gibt es nur "abstimmen"
pruef(kurz(planen(g4, new Date('2026-10-06T18:05'))) === 'D:abstimmen', 'vor der Liste nur ans Abstimmen erinnern');

const g5 = basis();
g5.termine = [{ schluessel: T, datum: null, abgesagt: true, frei: false, notiz: '' }];
pruef(planen(g5, new Date('2026-10-06T18:05')).length === 0, 'abgesagter Termin: keine Erinnerung');

const g6 = basis();
g6.termine = [{ schluessel: T, datum: '2026-10-14', abgesagt: false, frei: false, notiz: '' }];
pruef(planen(g6, new Date('2026-10-06T18:05')).length === 0, 'verlegter Termin: am alten Dienstag nichts');
pruef(kurz(planen(g6, new Date('2026-10-13T18:05'))) === 'B:aussuchen D:abstimmen', 'verlegter Termin: am Dienstag davor');

const g7 = { ...basis(), id: 'probe' };
pruef(planen(g7, new Date('2026-10-06T18:05'))[0].url.endsWith('?g=probe'), 'andere Liste bekommt ?g= in der Adresse');

// ---------- Vortag: fest um 10 Uhr ----------
const frisch = () => ({ ...basis(), gesendet: [] });
pruef(planen(frisch(), new Date('2026-10-06T09:59')).length === 0, 'Dienstag 9:59: noch nichts');
let v = planen(frisch(), new Date('2026-10-06T10:07'));
pruef(kurz(v) === 'A:vortag B:vortag D:vortag', 'Dienstag 10:07: alle außer Absagen bekommen "Morgen ist MMM"', kurz(v));
const text = n => v.find(e => e.person === 'id-' + n);
pruef(text('A').titel === 'Morgen ist MMM!' && text('A').text === 'Vergiss nicht, du bringst mit: 600 g Mett + 1 Sack Zwiebeln.', 'mit Posten: was man mitbringt', text('A').text);
pruef(text('B').text.startsWith('Vergiss nicht, dich in die Liste einzutragen.') && text('B').text.includes('Noch frei:'), 'dabei ohne Posten: eintragen + frei', text('B').text);
pruef(text('D').text === 'Vergiss nicht, dich in die Liste einzutragen.', 'noch nicht abgestimmt: eintragen', text('D').text);
pruef(v.every(e => e.arten.length === 1), 'um 10 Uhr nur die Vortags-Erinnerung');

const g8 = frisch();
g8.einstellungen = { tage: 0, uhr: 18 }; // Liste noch nicht da: man weiß nicht, was jemand mitbringt
v = planen(g8, new Date('2026-10-06T10:07'));
pruef(v.find(e => e.person === 'id-A').text === 'Vergiss nicht, dass morgen MMM ist.', 'Liste noch nicht da: nur "morgen ist MMM"', v.find(e => e.person === 'id-A').text);

const g9 = frisch();
g9.gesendet = ['A', 'B', 'D'].map(n => ({ schluessel: T, person: 'id-' + n, art: 'vortag' }));
pruef(planen(g9, new Date('2026-10-06T14:00')).length === 0, 'Vortag nicht doppelt');
pruef(kurz(planen(g9, new Date('2026-10-06T18:05'))) === 'B:aussuchen D:abstimmen', 'um 18 Uhr trotzdem die normale Erinnerung');

// Erst nach 18 Uhr gelaufen (z. B. GitHub verspätet): eine Nachricht pro Person, beide Arten erledigt
v = planen(frisch(), new Date('2026-10-06T19:00'));
pruef(kurz(v) === 'A:vortag B:vortag D:vortag', 'verspätet: nur eine Nachricht pro Person', kurz(v));
pruef(v.find(e => e.person === 'id-B').arten.join() === 'vortag,aussuchen' && v.find(e => e.person === 'id-D').arten.join() === 'vortag,abstimmen', 'verspätet: beide Arten gelten als erledigt');

pruef(planen(frisch(), new Date('2026-10-07T07:30')).length === 0, 'Vortag: am Termintag selbst nichts mehr');
pruef(planen({ ...frisch(), einstellungen: { erinnerung: false } }, new Date('2026-10-06T10:07')).length === 0, 'Vortag: ausgeschaltet heißt ganz aus');
const g10 = frisch(); g10.einstellungen = { erinnerungTage: 2, erinnerungUhr: 18 };
pruef(kurz(planen(g10, new Date('2026-10-05T18:05'))) === 'B:aussuchen D:abstimmen', 'frühere Erinnerung (2 Tage vorher) bleibt wie sie ist');

// ---------- Eine Woche vorher um 10 Uhr ----------
const gw = () => ({ ...basis(), gesendet: [] });
pruef(planen(gw(), new Date('2026-09-30T09:59')).length === 0, 'Woche vorher 9:59: noch nichts');
v = planen(gw(), new Date('2026-09-30T10:00'));
pruef(kurz(v) === 'A:woche B:woche D:woche', 'Woche vorher 10:00: alle außer Absagen', kurz(v));
pruef(v.find(e => e.person === 'id-D').text.startsWith('Melde dich jetzt an') && v[0].text.startsWith('Du bist schon angemeldet'), 'Woche vorher: Text', v.find(e => e.person === 'id-D').text);
pruef(planen(gw(), new Date('2026-10-01T10:00')).length === 0, 'einen Tag später stimmt "in einer Woche" nicht mehr');
pruef(planen(gw(), new Date('2026-10-05T10:00')).length === 0, 'zwei Tage vorher keine Wochen-Erinnerung');
const gw2 = gw(); gw2.gesendet = [{ schluessel: T, person: 'id-D', art: 'woche' }];
pruef(kurz(planen(gw2, new Date('2026-09-30T15:00'))) === 'A:woche B:woche', 'Woche nicht doppelt');
// 06.01.2027 ist Heilige Drei Könige: solange ungeklärt, keine Wochen-Erinnerung; nach dem Verlegen schon
const gw3 = { ...gw(), antworten: [] };
pruef(planen(gw3, new Date('2026-12-30T10:05')).length === 0, 'ungeklärter Feiertag: keine Wochen-Erinnerung');
gw3.termine = [{ schluessel: '2027-01-06', datum: '2027-01-13', abgesagt: false, frei: false, notiz: '' }];
pruef(planen(gw3, new Date('2027-01-06T10:05')).length === 4, 'verlegter Termin: eine Woche vor dem neuen Datum');
// Verlegter Termin genau eine Woche vor dem nächsten regulären
const gw4 = { ...gw(), antworten: [], termine: [{ schluessel: '2026-11-04', datum: '2026-11-25', abgesagt: false, frei: false, notiz: '' }] };
pruef(planen(gw4, new Date('2026-11-25T10:05')).every(e => e.art === 'woche' && e.schluessel === '2026-12-02') && planen(gw4, new Date('2026-11-25T10:05')).length === 4, 'am Termintag schon die Wochen-Erinnerung für den nächsten');

// ---------- Nächste Fälligkeit ----------
const nf = (g, z) => { const x = naechsteFaelligkeit([g], new Date(z)); return x ? x.toString().slice(4, 21) : null; };
pruef(nf(basis(), '2026-09-29T20:00') === 'Sep 30 2026 10:00', 'nächste: Woche vorher', nf(basis(), '2026-09-29T20:00'));
pruef(nf(basis(), '2026-09-30T10:00:05') === 'Oct 05 2026 18:00', 'nächste: Liste kommt', nf(basis(), '2026-09-30T10:00:05'));
pruef(nf(basis(), '2026-10-05T23:00') === 'Oct 06 2026 10:00', 'nächste: Vortag', nf(basis(), '2026-10-05T23:00'));
pruef(nf(basis(), '2026-10-06T10:00:05') === 'Oct 06 2026 18:00', 'nächste: 18 Uhr', nf(basis(), '2026-10-06T10:00:05'));
pruef(nf(basis(), '2026-10-06T18:00:05') === 'Oct 28 2026 10:00', 'nächste: eine Woche vor November', nf(basis(), '2026-10-06T18:00:05'));
pruef(nf({ ...basis(), einstellungen: { erinnerung: false } }, '2026-10-05T23:00') === null, 'ausgeschaltet: nichts');

// ---------- Zusatz-Sachen ----------
const gz = { ...gw(), sachen: [...VORLAGE, { id: 'besteck', name: 'Besteck', einheit: 'Stück', proPerson: 0, fest: 1, schritt: 1, preis: 0, preisMenge: 1, notiz: '', zusatz: true }],
  zusatz: [{ schluessel: T, sache: 'besteck', person: 'id-A' }] };
v = planen(gz, new Date('2026-10-06T10:05'));
pruef(v.find(e => e.person === 'id-A').text === 'Vergiss nicht, du bringst mit: 600 g Mett + 1 Sack Zwiebeln und Besteck.', 'Vortag: Zusatz-Sache wird mitgenannt', v.find(e => e.person === 'id-A').text);

// ---------- Eingefrorene Liste ----------
const gf = { ...gw(), frost: [{ schluessel: T, sachen: VORLAGE }] };
v = planen(gf, new Date('2026-10-06T19:00'));
pruef(kurz(v) === 'A:vortag B:vortag D:vortag' && v.every(e => e.arten.join() === 'vortag'), 'eingefroren: niemand wird ans Eintragen erinnert', kurz(v));
pruef(v.find(e => e.person === 'id-A').text.includes('Mett') && v.find(e => e.person === 'id-D').text === 'Vergiss nicht, dass morgen MMM ist.', 'eingefroren: Posten ja, "trag dich ein" nein');
const anders = { ...gf, sachen: VORLAGE.filter(x => x.id !== 'zwiebeln') };
pruef(planen(anders, new Date('2026-10-06T10:05')).find(e => e.person === 'id-A').text === v.find(e => e.person === 'id-A').text, 'eingefroren: spätere Änderung am Einkauf ändert den Posten nicht');

console.log(fehler ? `\n${fehler} Fehler` : '\nAlles ok');
process.exit(fehler ? 1 : 0);
