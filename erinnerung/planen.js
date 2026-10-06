// Wer bekommt jetzt eine Erinnerung? Reine Logik, genutzt von senden.js (und in den Tests).
// Erinnert wird einmal pro Termin und Art:
//   'vortag'    fest am Tag vorher um 10 Uhr an alle mit Benachrichtigungen, die nicht abgesagt haben:
//               "Morgen ist MMM" und was man mitbringt (oder dass man sich noch eintragen soll)
//   'abstimmen' noch keine Antwort (zur einstellbaren Erinnerungszeit)
//   'aussuchen' dabei, aber noch kein Posten, sobald die Liste da ist (ebenso)
// Sind für eine Person mehrere Arten gleichzeitig fällig, geht nur eine Nachricht raus
// (die vom Vortag sagt schon alles) und alle Arten gelten als erledigt.
import { termine, phase, erinnerungZeit, iso, ausIso, WOCHENTAGE } from '../js/termine.js';
import { aufteilen, zuordnen } from '../js/aufteilen.js';
import { EINSTELLUNGEN } from '../js/vorlage.js';

export const ADRESSE = 'https://finnmarinov-lgtm.github.io/Mitbringliste/';

function wannText(heute, datum) {
  const tage = Math.round((ausIso(datum) - ausIso(heute)) / 864e5);
  if (tage === 1) return 'morgen';
  if (tage === 0) return 'heute';
  const d = ausIso(datum);
  return `am ${WOCHENTAGE[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}.`;
}

// Fester Zeitpunkt der Vortags-Erinnerung (Tag vor dem Termin, Standard 10 Uhr)
export function vortagZeit(t, einst) {
  const d = ausIso(t.datum);
  const uhr = Number.isFinite(Number(einst?.vortagUhr)) ? Number(einst.vortagUhr) : 10;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, uhr, 0, 0);
}

// g: eine Liste aus mb_versand_daten, jetzt: Date (Zeitzone Europe/Berlin)
export function planen(g, jetzt) {
  const einst = { ...EINSTELLUNGEN, ...(g.einstellungen || {}) };
  if (einst.erinnerung === false) return [];
  const heute = iso(jetzt);
  const t = termine(jetzt, g.termine, 0, 2).find(x => !x.abgesagt && x.datum >= heute);
  // nur bis zum Beginn des Termintags (dann ist die Abstimmung zu)
  if (!t || heute >= t.datum) return [];
  const vortagFaellig = jetzt >= vortagZeit(t, einst);
  const erinnerungFaellig = jetzt >= erinnerungZeit(t, einst);
  if (!vortagFaellig && !erinnerungFaellig) return [];

  const ph = phase(t, jetzt, einst);
  const ids = new Set(g.personen.map(p => p.id));
  const antworten = g.antworten.filter(a => a.schluessel === t.schluessel && ids.has(a.person));
  const dabei = antworten.filter(a => a.dabei);
  const auf = aufteilen(g.sachen, dabei.length);
  const zu = zuordnen(auf.posten, dabei);
  const frei = [...new Set(auf.posten.filter((_, i) => zu.belegt[i] === null).map(p => p.text))];
  const nochFrei = frei.length ? ` Noch frei: ${frei.slice(0, 3).join(', ')}.` : '';
  const schonGesendet = new Set((g.gesendet || []).map(x => `${x.schluessel}|${x.person}|${x.art}`));
  const offen = (person, art) => !schonGesendet.has(`${t.schluessel}|${person}|${art}`);
  const wann = wannText(heute, t.datum);
  const url = ADRESSE + (g.id !== 'standard' ? '?g=' + encodeURIComponent(g.id) : '');

  const plan = [];
  const mitAbo = [...new Set((g.abos || []).map(a => a.person))].filter(id => ids.has(id));
  for (const person of mitAbo) {
    const a = antworten.find(x => x.person === person);
    const posten = a?.dabei && ph === 'liste' && zu.vonPerson[person] !== undefined ? auf.posten[zu.vonPerson[person]] : null;
    const nachrichten = [];

    // Vortag: an alle, die nicht abgesagt haben
    if (vortagFaellig && a?.dabei !== false && offen(person, 'vortag')) {
      let titel = 'Morgen ist MMM!', text;
      if (posten) text = `Vergiss nicht, du bringst mit: ${posten.text}.`;
      else if (!a) text = 'Vergiss nicht, dich in die Liste einzutragen.';
      else if (ph === 'liste') text = 'Vergiss nicht, dich in die Liste einzutragen.' + nochFrei;
      else { titel = 'MMM'; text = 'Vergiss nicht, dass morgen MMM ist.'; }
      nachrichten.push({ art: 'vortag', titel, text });
    }
    if (erinnerungFaellig) {
      if (!a && offen(person, 'abstimmen')) {
        nachrichten.push({
          art: 'abstimmen', titel: `Bist du ${wann} dabei?`,
          text: `${g.name}: Du hast noch nicht abgestimmt. Tipp hier und sag kurz Bescheid.`,
        });
      } else if (a?.dabei && ph === 'liste' && zu.vonPerson[person] === undefined && offen(person, 'aussuchen')) {
        nachrichten.push({
          art: 'aussuchen', titel: 'Such dir noch was aus',
          text: `${g.name}: Du bist ${wann} dabei, hast dir aber noch nichts ausgesucht.` + nochFrei,
        });
      }
    }
    if (!nachrichten.length) continue;
    const [n] = nachrichten;
    plan.push({
      gruppe: g.id, schluessel: t.schluessel, person, art: n.art, arten: nachrichten.map(x => x.art),
      titel: n.titel, text: n.text, url, abos: g.abos.filter(x => x.person === person),
    });
  }
  return plan;
}
