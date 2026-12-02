// Mitbringliste: Oberfläche. Daten über api.js, Aufteilung aus aufteilen.js, Termine aus termine.js.
import { aufteilen, zuordnen, bedarf, euro, teilText, zusatzText } from './aufteilen.js';
import { termine, phase, freigabeZeit, kurzDatum, WOCHENTAGE, MONATE, ausIso, iso, ferienLaden } from './termine.js';
import { pushMoeglich, aboHolen, abonnieren } from './push.js';
import { istGuenstig, guenstigGesperrt, guenstigStand } from './regeln.js';
import { macheApi, fehlerText, DEMO_CODES } from './api.js';
import { VORLAGE, EINSTELLUNGEN, STRAFEN } from './vorlage.js';
import { anteile, auslosen, zielWinkel, radSvg, prozentText } from './rad.js';
import { REIHEN, auswahl, teilName, avatarSvg, sauber, standard, zufall, fotoVerkleinern } from './avatar.js';
import { sachBild, postenBild } from './bilder.js';
import { kalenderText } from './kalender.js';

// ---------- Grundlagen ----------
const adresse = new URL(location.href);
const DEMO = adresse.searchParams.has('demo');
const GRUPPE = (adresse.searchParams.get('g') || (DEMO ? 'demo' : 'standard')).toLowerCase();
const TESTZEIT = adresse.searchParams.get('jetzt'); // nur zum Ausprobieren, z. B. ?jetzt=2026-10-05T18:30
const api = macheApi(GRUPPE, DEMO);
const jetzt = () => (TESTZEIT ? new Date(TESTZEIT) : new Date());

const speicher = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privater Modus */ } },
  weg(k) { try { localStorage.removeItem(k); } catch { /* privater Modus */ } },
};
const K = {
  code: 'mb_code_' + GRUPPE, mod: 'mb_mod_' + GRUPPE, ich: 'mb_ich_' + GRUPPE,
  gesehen: 'mb_gesehen_' + GRUPPE, install: 'mb_install_weg', abo: 'mb_abo_' + GRUPPE,
  aboTag: 'mb_abotag_' + GRUPPE, pushAus: 'mb_pushaus_' + GRUPPE, pushFrage: 'mb_pushfrage_' + GRUPPE,
};

const S = {
  code: speicher.get(K.code),
  mod: speicher.get(K.mod),      // Admin-Code oder "Personen-ID:PIN" eines Moderators
  rolle: null,                   // 'admin' | 'mod', sobald in der Moderation angemeldet
  ich: speicher.get(K.ich),
  daten: null, roh: '', termine: [], gewaehlt: null,
  ansicht: 'laden',              // laden | code | einrichten | fehler | haupt | rad | profil | moderation
  tab: 'termin', fehler: '', busy: false,
  entwurf: null, vorschauN: null, modFormFuer: null, installPrompt: null,
  extra: null,                   // Rad und Profilbilder; null = in der Datenbank noch nicht eingerichtet
  zusatz: null, zusatzPause: 0,  // wer welche Zusatz-Sache mitbringt; null = noch nicht eingerichtet
  stand: null, standPause: 0,    // eingefrorene Listen, festgeschriebene günstige Sachen; null = noch nicht eingerichtet
  fotos: {}, fotoStand: '', extraPause: 0,
  dreht: false, winkel: 0, verdeckt: null, // Rad: dreht gerade, aktueller Winkel, noch nicht gezeigtes Ergebnis
  av: null, avTab: 'kopf', radTermin: null,
  push: 'unbekannt',             // an | aus | blockiert | ios | nein | unbekannt
};

// Klassencode aus dem geteilten Link (#k=...) übernehmen und aus der Adresszeile nehmen
const hashCode = new URLSearchParams(location.hash.slice(1)).get('k');
if (hashCode) {
  S.code = hashCode;
  speicher.set(K.code, hashCode);
  history.replaceState(null, '', location.pathname + location.search);
}
if (DEMO && !S.code) S.code = DEMO_CODES.klasse;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uhr = d => d.getMinutes() ? `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')} Uhr` : `${d.getHours()} Uhr`;
const tagMonat = d => `${d.getDate()}.${d.getMonth() + 1}.`;
const istApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const istIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const svg = (inhalt, klasse = 'ic') => `<svg class="${klasse}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inhalt}</svg>`;
const ICON = {
  links: svg('<path d="M15 18l-6-6 6-6"/>'),
  rechts: svg('<path d="M9 18l6-6-6-6"/>'),
  haken: svg('<path d="M20 6L9 17l-5-5"/>'),
  kreuz: svg('<path d="M18 6L6 18M6 6l12 12"/>'),
  warn: svg('<path d="M12 3l10 18H2L12 3z"/><path d="M12 10v4M12 17.5v.5"/>'),
  info: svg('<circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7.5v.5"/>'),
  runter: svg('<path d="M12 5v14M5 12l7 7 7-7"/>'),
  hoch: svg('<path d="M12 19V5M5 12l7-7 7 7"/>'),
  teilen: svg('<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"/>'),
  punkte: svg('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>'),
  zahnrad: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>'),
  muell: svg('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>'),
  tisch: svg('<path d="M2.500 12h19M5.500 12v8M18.500 12v8M7.500 12c0-4 2-6 4.500-6s4.500 2 4.500 6"/>'),
  rad: svg('<circle cx="12" cy="13" r="8.500"/><path d="M12 13L12 4.500M12 13l7.400 4.200M12 13l-7.400 4.200"/><path d="M10 1.500h4l-2 3z"/>'),
  ich: svg('<circle cx="12" cy="8" r="4.500"/><path d="M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7"/>'),
  wuerfel: svg('<rect x="3.500" y="3.500" width="17" height="17" rx="4"/><path d="M8.500 8.500v.01M15.500 15.500v.01M15.500 8.500v.01M8.500 15.500v.01M12 12v.01"/>'),
  kamera: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>'),
  frost: svg('<path d="M12 2v20M3.400 7l17.200 10M20.600 7L3.400 17M9.500 3.500L12 6l2.500-2.500M9.500 20.500L12 18l2.500 2.500M3.500 10.500L6.800 9 6 5.500M20.500 13.500L17.200 15l.8 3.500M20.500 10.500L17.200 9l.8-3.500M3.500 13.500L6.800 15 6 18.500"/>'),
  kalender: svg('<rect x="3.500" y="5" width="17" height="16" rx="3"/><path d="M3.500 10h17M8 3v4M16 3v4"/>'),
  glocke: svg('<path d="M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 01-3.4 0"/>'),
};
const logo = (klasse = '') => `<img src="icon.svg" alt="" class="logo ${klasse}" width="40" height="40">`;
// Das Motto: MMM – Monatlicher Mett-Mittwoch (Anfangsbuchstaben hervorgehoben)
const MOTTO = '<span class="motto"><b>M</b>onatlicher <b>M</b>ett-<b>M</b>ittwoch</span>';

let toastUhr;
function toast(text, art = '') {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.className = 'zeigen ' + art;
  clearTimeout(toastUhr);
  toastUhr = setTimeout(() => { el.className = ''; }, 3200);
}

// ---------- Daten ----------
async function neuLaden(erzwingen = false) {
  try {
    const [d, x, st, zs] = await Promise.all([api.laden(S.code), extraLaden(), standLaden(), zusatzLaden()]);
    const roh = JSON.stringify([d, x, st, zs]);
    if (!erzwingen && roh === S.roh) return;
    S.roh = roh;
    S.daten = d;
    S.extra = x;
    S.stand = st;
    S.zusatz = zs;
    fotosLaden();
    if ((d.rolle === 'admin' || d.rolle === 'mod') && !S.mod) S.mod = S.code;
    if (S.ich && !d.personen.some(p => p.id === S.ich)) { S.ich = null; speicher.weg(K.ich); }
    termineBerechnen();
    if (['laden', 'code', 'fehler'].includes(S.ansicht)) S.ansicht = 'haupt';
    render();
    if (S.push === 'unbekannt') pushStatusLaden().then(() => { if (ANSICHTEN_NUTZER.includes(S.ansicht)) render(); });
  } catch (e) {
    if (e.code === 'falscher_code') {
      speicher.weg(K.code);
      S.code = null;
      S.fehler = 'Der Klassencode stimmt nicht (mehr). Frag in der Klasse nach dem aktuellen Link.';
      S.ansicht = 'code';
      render();
    } else if (e.code === 'keine_gruppe') {
      S.fehler = '';
      S.ansicht = 'einrichten';
      render();
    } else if (!S.daten) {
      S.fehler = fehlerText(e);
      S.ansicht = 'fehler';
      render();
    } else if (erzwingen) {
      toast(fehlerText(e), 'schlecht');
    }
  }
}

const ANSICHTEN_NUTZER = ['haupt', 'rad', 'profil'];

// Rad und Profilbilder. Fehlt der SQL-Block dazu noch, läuft die App ohne beides weiter.
async function extraLaden() {
  if (Date.now() < S.extraPause) return S.extra;
  try {
    return await api.extra(S.code);
  } catch (e) {
    if (e.code === 'kein_sql') { S.extraPause = Date.now() + 300000; return null; }
    return S.extra;
  }
}

// Eingefrorene Listen und festgeschriebene günstige Sachen (ohne den SQL-Block dazu läuft die App wie vorher)
async function standLaden() {
  if (Date.now() < S.standPause) return S.stand;
  try {
    return await api.stand(S.code);
  } catch (e) {
    if (e.code === 'kein_sql') { S.standPause = Date.now() + 300000; return null; }
    return S.stand;
  }
}

// Wer welche Zusatz-Sache mitbringt (ohne den SQL-Block dazu kann man sie nur sehen, nicht nehmen)
async function zusatzLaden() {
  if (Date.now() < S.zusatzPause) return S.zusatz;
  try {
    return await api.zusatz(S.code);
  } catch (e) {
    if (e.code === 'kein_sql') { S.zusatzPause = Date.now() + 300000; return null; }
    return S.zusatz;
  }
}

// Fotos nur holen, wenn sich eins geändert hat
async function fotosLaden() {
  const stand = (S.extra?.bilder || []).filter(b => b.foto).map(b => b.person + b.foto).join('|');
  if (stand === S.fotoStand) return;
  S.fotoStand = stand;
  if (!stand) { S.fotos = {}; return; }
  try {
    S.fotos = await api.fotos(S.code);
    if (ANSICHTEN_NUTZER.includes(S.ansicht)) render();
  } catch { S.fotoStand = ''; }
}

const avatarVon = id => sauber(S.extra?.bilder.find(b => b.person === id)?.avatar, standard(id));
function bild(id, klasse = '') {
  const foto = S.extra?.bilder.find(b => b.person === id)?.foto && S.fotos[id];
  return `<span class="av ${klasse}">${foto ? `<img src="${esc(foto)}" alt="">` : avatarSvg(avatarVon(id))}</span>`;
}
const drehsSichtbar = () => (S.extra?.drehs || []).map(d => (d.id === S.verdeckt ? { ...d, gedreht: null, text: null } : d));

function termineBerechnen() {
  S.termine = termine(jetzt(), S.daten.termine);
  if (!S.termine.some(t => t.schluessel === S.gewaehlt)) {
    const heute = iso(jetzt());
    const kommend = S.termine.filter(t => t.datum >= heute);
    S.gewaehlt = (kommend.find(t => !t.abgesagt) || kommend[0] || S.termine[S.termine.length - 1]).schluessel;
  }
}

// Alles, was man zum gewählten Termin wissen muss
function lage(schluessel = S.gewaehlt) {
  const d = S.daten;
  const t = S.termine.find(x => x.schluessel === schluessel);
  const ph = phase(t, jetzt(), d.einstellungen);
  const ids = new Set(d.personen.map(p => p.id));
  const antworten = d.antworten.filter(a => a.schluessel === t.schluessel && ids.has(a.person));
  const dabei = antworten.filter(a => a.dabei);
  // Eingefroren: niemand kann sich ein- oder austragen, und die Einkaufsliste vom Einfrieren gilt weiter
  const frost = S.stand?.frost.find(f => f.schluessel === t.schluessel) || null;
  const sachen = frost ? frost.sachen : d.sachen;
  const auf = aufteilen(sachen, dabei.length);
  // Zusatz-Sachen: gehören zu keinem Posten, jeweils eine Person bringt sie zusätzlich mit
  const zusatz = sachen.filter(x => x.zusatz).map(x => ({
    sache: x, text: zusatzText(x, dabei.length),
    wer: S.zusatz?.find(z => z.schluessel === t.schluessel && z.sache === x.id)?.person || null,
  }));
  const zu = zuordnen(auf.posten, dabei);
  const meine = antworten.find(a => a.person === S.ich) || null;
  // Günstig-Regel: nach etwas Günstigem ist man beim nächsten Mal bei den teureren Sachen dran (solange davon noch etwas frei ist)
  const abgesagt = new Set(d.termine.filter(x => x.abgesagt).map(x => x.schluessel));
  const gesperrt = id => guenstigGesperrt(id, t.schluessel, d.antworten, d.sachen, abgesagt, S.stand?.guenstig);
  const guenstig = key => istGuenstig(key, guenstigStand(t.schluessel, d.sachen, S.stand?.guenstig));
  const teuerFrei = auf.posten.some((p, i) => zu.belegt[i] === null && !istGuenstig(p.key, d.sachen));
  const sperre = !!S.ich && teuerFrei && gesperrt(S.ich);
  return { t, ph, antworten, dabei, auf, zu, zusatz, meine, frost: !!frost, offen: !frost && (ph === 'anmeldung' || ph === 'liste'), gesperrt, guenstig, sperre };
}

const personName = id => S.daten.personen.find(p => p.id === id)?.name || '?';
const einst = () => ({ ...EINSTELLUNGEN, ...(S.daten.einstellungen || {}) });

function gesehenSetzen(t, text) {
  const g = speicher.get(K.gesehen, {});
  g[t.schluessel + '|' + S.ich] = text;
  speicher.set(K.gesehen, g);
}

// ---------- Ansichten ----------
function render() {
  if (S.dreht) return; // das Rad dreht sich gerade, danach wird neu gezeichnet
  const app = document.getElementById('app');
  const ansichten = {
    laden: () => '<div class="laden">Lädt …</div>',
    code: ansichtCode, einrichten: ansichtEinrichten, fehler: ansichtFehler,
    haupt: ansichtHaupt, rad: ansichtRad, profil: ansichtProfil, moderation: ansichtModeration,
  };
  if (S.ansicht === 'rad' && !S.extra) S.ansicht = 'haupt';
  const merken = [...app.querySelectorAll('[data-merken]')].map(el => [el.id, el.type === 'checkbox' ? el.checked : el.value]);
  const auf = [...app.querySelectorAll('details[open][id]')].map(el => el.id);
  const aktiv = document.activeElement;
  const fokus = app.contains(aktiv) && (aktiv.id ? '#' + CSS.escape(aktiv.id)
    : aktiv.dataset?.a ? ['a', 'id', 'v', 'd', 'key', 'tab'].filter(k => aktiv.dataset[k] !== undefined).map(k => `[data-${k}="${CSS.escape(aktiv.dataset[k])}"]`).join('') : '');
  app.innerHTML = (ansichten[S.ansicht] || ansichtHaupt)();
  for (const [id, wert] of merken) {
    const el = document.getElementById(id);
    if (el) { if (el.type === 'checkbox') el.checked = wert; else el.value = wert; }
  }
  for (const id of auf) { const el = document.getElementById(id); if (el) el.open = true; }
  if (fokus) app.querySelector(fokus)?.focus({ preventScroll: true });
  document.body.classList.toggle('busy', S.busy);
  document.body.classList.toggle('mit-leiste', ANSICHTEN_NUTZER.includes(S.ansicht));
}

// Leiste unten: Tisch, Rad, Ich
function leiste() {
  const dran = drehsSichtbar().some(d => !d.gedreht && d.person === S.ich);
  const knopf = (ansicht, icon, text, marke = '') => `<button class="leiste-knopf${S.ansicht === ansicht ? ' an' : ''}" data-a="gehe" data-v="${ansicht}"${S.ansicht === ansicht ? ' aria-current="page"' : ''}>${icon}<span>${text}</span>${marke}</button>`;
  return `<nav class="leiste" aria-label="Bereiche">
    ${knopf('haupt', ICON.tisch, 'Tisch')}
    ${S.extra ? knopf('rad', ICON.rad, 'Rad', dran ? '<i class="marke" aria-label="Du bist dran"></i>' : '') : ''}
    ${knopf('profil', S.ich ? bild(S.ich, 'av-leiste') : ICON.ich, 'Ich')}
  </nav>`;
}

function ansichtCode() {
  return `<main class="start">
    ${logo('gross')}
    <div class="start-titel"><h1>MMM</h1>${MOTTO}</div>
    <p>Die Mitbringliste: Gib den Klassencode ein. Er steckt im Link aus eurem Klassenchat, sonst frag in der Klasse nach.</p>
    <form class="zeile-form" data-form="code">
      <input id="code-feld" class="feld" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Klassencode" aria-label="Klassencode" required>
      <button class="knopf">Weiter</button>
    </form>
    ${S.fehler ? `<p class="fehler">${esc(S.fehler)}</p>` : ''}
    <button class="link leise" data-a="einrichten-zeigen">Neue Liste einrichten</button>
  </main>`;
}

function ansichtEinrichten() {
  return `<main class="start">
    ${logo('gross')}
    <h1>Neue Liste einrichten</h1>
    <p>Das machst du nur einmal. Danach trägst du die Namen ein und schickst den Link in den Klassenchat.</p>
    <form class="spalte breit-form" data-form="einrichten">
      <label class="feld-label">Name der Runde<input id="ein-name" class="feld" value="MMM" maxlength="40" required></label>
      <label class="feld-label">Klassencode <span class="leise">mind. 4 Zeichen, steckt im Link für alle</span>
        <input id="ein-code" class="feld" autocomplete="off" autocapitalize="off" spellcheck="false" minlength="4" required></label>
      <label class="feld-label">Admin-Code <span class="leise">mind. 6 Zeichen, nur für dich</span>
        <input id="ein-admin" class="feld" type="password" autocomplete="new-password" minlength="6" required></label>
      <button class="knopf">Einrichten</button>
    </form>
    ${S.fehler ? `<p class="fehler">${esc(S.fehler)}</p>` : ''}
    <button class="link leise" data-a="code-zeigen">Zurück</button>
  </main>`;
}

function ansichtFehler() {
  return `<main class="start">
    ${logo('gross')}
    <h1>Das hat nicht geklappt</h1>
    <p class="fehler">${esc(S.fehler)}</p>
    <button class="knopf" data-a="neu-versuchen">Nochmal versuchen</button>
  </main>`;
}

function kopfHaupt() {
  return `<header class="kopf">
    ${logo()}
    <div class="kopf-mitte"><h1>${esc(S.daten.name)}</h1><div class="kopf-unter">${MOTTO}${DEMO ? ' · Demo' : ''}</div></div>
    <button class="knopf-icon" data-a="moderation" aria-label="Moderation">${ICON.zahnrad}</button>
  </header>`;
}

function ansichtHaupt() {
  const L = lage();
  let html = kopfHaupt() + dranKarte() + terminKarte(L);
  if (L.ph !== 'abgesagt') {
    html += S.ich ? ichKarte(L) : namenKarte();
    html += L.ph === 'anmeldung' ? vorschauKarte(L) : listeKarte(L);
    html += werKarte(L);
  }
  return html + installKarte() + fuss() + leiste();
}

// Hinweis, wenn man ans Rad muss oder noch eine Strafe offen hat
function dranKarte() {
  if (!S.extra || !S.ich) return '';
  const meine = drehsSichtbar().filter(d => d.person === S.ich && !d.erledigt);
  const dran = meine.find(d => !d.gedreht);
  if (dran) {
    return `<button class="dran" data-a="gehe" data-v="rad">${ICON.rad}<span><b>Du musst ans Rad!</b> ${esc(dran.grund || 'Du hast etwas vergessen.')}</span>${ICON.rechts}</button>`;
  }
  if (meine.length) {
    return `<button class="dran leise-dran" data-a="gehe" data-v="rad"><span class="dran-emoji">${esc(meine[0].bild || '❗')}</span><span><b>Deine Strafe:</b> ${esc(meine[0].text)}</span>${ICON.rechts}</button>`;
  }
  return '';
}

// Der Frühstückstisch von oben: Wer zugesagt hat, sitzt am Tisch
function tisch(L) {
  const { t, ph, zu, auf, meine } = L;
  const leute = L.dabei.map(a => a.person).sort((a, b) => Number(b === S.ich) - Number(a === S.ich)
    || personName(a).localeCompare(personName(b), 'de'));
  const plaetze = leute.map(id => ({ id }));
  if (L.offen && S.ich && meine?.dabei !== true) plaetze.unshift({ mein: true });
  while (plaetze.length < 6) plaetze.push({});
  const n = plaetze.length;
  const groesse = n <= 8 ? 54 : n <= 12 ? 46 : n <= 16 ? 40 : n <= 22 ? 34 : 28;
  let html = '';
  plaetze.forEach((p, i) => {
    const w = Math.PI / 2 + (i / n) * 2 * Math.PI; // man selbst sitzt unten
    const ort = (rx, ry) => `left:${(50 + rx * Math.cos(w)).toFixed(2)}%;top:${(50 + ry * Math.sin(w)).toFixed(2)}%`;
    if (p.mein) {
      html += `<button class="sitz mein-platz" style="${ort(43, 42)}" data-a="dabei" data-v="1" aria-label="Hinsetzen: Bin dabei">Dein<br>Platz</button>`;
    } else if (!p.id) {
      html += `<span class="sitz leer" style="${ort(43, 42)}"></span>`;
    } else {
      const idx = zu.vonPerson[p.id];
      const posten = ph !== 'anmeldung' && idx !== undefined ? auf.posten[idx] : null;
      html += `<button class="sitz${p.id === S.ich ? ' du' : ''}" style="${ort(43, 42)}" data-a="sitz" data-id="${p.id}" aria-label="${esc(personName(p.id))}">${bild(p.id)}</button>`;
      if (posten) html += `<span class="auf-tisch" style="${ort(n > 12 ? 31 : 28, n > 12 ? 29.5 : 26)}">${sachBild(posten.teile[0].name, posten.teile[0].id)}</span>`;
    }
  });
  const tage = Math.round((ausIso(t.datum) - ausIso(iso(jetzt()))) / 864e5);
  const gross = tage > 1 ? `${tage} Tage` : tage === 1 ? 'Morgen' : tage === 0 ? 'Heute' : 'Vorbei';
  return `<div class="tisch" style="--sitz:${groesse}px">
    <div class="platte"></div>
    <div class="tisch-mitte"><img src="icon.svg" alt="" width="40" height="40"><b>${gross}</b>
      <span>${leute.length ? `${leute.length} am Tisch` : 'Noch ist alles frei'}</span></div>
    ${html}
  </div>`;
}

function terminNav(L, oben, unten) {
  const i = S.termine.findIndex(x => x.schluessel === L.t.schluessel);
  return `<div class="termin-nav">
    <button class="pfeil" data-a="termin" data-d="-1" ${i <= 0 ? 'disabled' : ''} aria-label="Vorheriger Termin">${ICON.links}</button>
    <div class="termin-mitte"><div class="termin-tag">${oben}</div><div class="termin-datum">${unten}</div></div>
    <button class="pfeil" data-a="termin" data-d="1" ${i >= S.termine.length - 1 ? 'disabled' : ''} aria-label="Nächster Termin">${ICON.rechts}</button>
  </div>`;
}

function statusText({ t, ph, frost }) {
  if (frost && (ph === 'anmeldung' || ph === 'liste')) return 'Die Liste ist eingefroren';
  switch (ph) {
    case 'abgesagt': return 'Fällt diesmal aus';
    case 'anmeldung': {
      const f = freigabeZeit(t, einst());
      return `Abstimmung läuft · Liste kommt ${WOCHENTAGE[f.getDay()]}, ${uhr(f)}`;
    }
    case 'liste': return 'Die Mitbringliste ist da';
    case 'heute': return ausIso(t.datum).getDay() === 3 ? 'Heute ist Mett-Mittwoch!' : 'Heute ist es so weit!';
    default: return 'Vorbei';
  }
}

function terminKarte(L) {
  const { t } = L;
  const d = ausIso(t.datum);
  return `<section class="karte termin">
    ${terminNav(L, WOCHENTAGE[d.getDay()], `${d.getDate()}. ${MONATE[d.getMonth()]}`)}
    <div class="status status-${L.ph}${L.frost && ['anmeldung', 'liste'].includes(L.ph) ? ' status-frost' : ''}">${statusText(L)}</div>
    ${L.ph === 'abgesagt' ? '' : tisch(L)}
    ${t.festgelegt && t.datum !== t.regulaer ? `<p class="hinweis">Verlegt, eigentlich ${kurzDatum(t.regulaer)}</p>` : ''}
    ${t.grund ? `<p class="hinweis warn">${ICON.warn}<span>Achtung, ${esc(t.grund)}. Die Moderation entscheidet noch, ob der Termin verlegt wird.</span></p>` : ''}
    ${t.notiz ? `<p class="notiz">${esc(t.notiz)}</p>` : ''}
  </section>`;
}

function namenKarte() {
  const leute = S.daten.personen;
  return `<section class="karte">
    <h2>Wer bist du?</h2>
    ${leute.length
      ? `<p class="leise">Tipp auf deinen Namen. Dein Handy merkt sich das.</p>
         <div class="namen">${leute.map(p => `<button class="name" data-a="ich" data-id="${p.id}">${bild(p.id)}${esc(p.name)}</button>`).join('')}</div>`
      : '<p class="leise">Es sind noch keine Namen eingetragen. Das macht die Moderation über das Zahnrad oben rechts.</p>'}
  </section>`;
}

function ichKarte(L) {
  const { t, ph, meine, offen } = L;
  const d = ausIso(t.datum);
  let html = `<section class="karte ich">
    <div class="ich-kopf"><button class="ich-bild" data-a="gehe" data-v="profil" aria-label="Profilbild ändern">${bild(S.ich)}</button><span>Hallo, <b>${esc(personName(S.ich))}</b>!</span><button class="link" data-a="ich-weg">Nicht du?</button></div>`;
  if (offen) {
    html += `<div class="frage">Bist du am ${WOCHENTAGE[d.getDay()]}, ${tagMonat(d)} dabei?</div>
      <div class="wahl">
        <button class="wahl-knopf ja ${meine?.dabei === true ? 'an' : ''}" data-a="dabei" data-v="1" aria-pressed="${meine?.dabei === true}">${ICON.haken}Bin dabei</button>
        <button class="wahl-knopf nein ${meine?.dabei === false ? 'an' : ''}" data-a="dabei" data-v="0" aria-pressed="${meine?.dabei === false}">${ICON.kreuz}Bin nicht dabei</button>
      </div>`;
  } else {
    const warst = ph === 'vorbei';
    html += `<div class="frage">${meine?.dabei ? (warst ? 'Du warst dabei.' : 'Du bist dabei.') : meine ? (warst ? 'Du warst nicht dabei.' : 'Du bist nicht dabei.') : 'Du hast nicht abgestimmt.'}</div>`;
  }
  if (ph !== 'anmeldung' && meine?.dabei) html += aufgabeBlock(L);
  if (offen && S.push !== 'an') html += erinnerungZeile();
  return html + '</section>';
}

// Benachrichtigungen: bei allen an. Der Browser verlangt auf jedem Gerät einmal ein „Erlauben“.
function erinnerungZeile() {
  const e = einst();
  if (e.erinnerung === false || S.push === 'unbekannt') return '';
  const kalender = `<button class="knopf klein zweit" data-a="kalender">${ICON.kalender}Erinnerungen in den Kalender</button>`;
  switch (S.push) {
    case 'an':
      return `<div class="erinnerung an">${ICON.glocke}<span>Benachrichtigungen sind an.</span>
        <button class="link" data-a="push-aus">Ausschalten</button></div>`;
    case 'aus':
      return `<button class="knopf zweit breit erinnerung-knopf" data-a="push-an">${ICON.glocke}Benachrichtigungen erlauben</button>`;
    case 'blockiert':
      return `<div class="erinnerung leise spalte-links"><span>${ICON.glocke} Dein Browser blockiert Benachrichtigungen für diese Seite. Tipp oben neben der Adresse auf das Schloss oder die Regler und erlaube sie.</span>${kalender}</div>`;
    case 'ios':
      return `<div class="erinnerung leise spalte-links"><span>${ICON.glocke} Auf dem iPhone gehen Benachrichtigungen nur, wenn die App auf dem Home-Bildschirm liegt (unter „Ich“ auf „App herunterladen“). Ohne Installieren erinnert dich dein Kalender.</span>${kalender}</div>`;
    default:
      return `<div class="erinnerung leise spalte-links"><span>${ICON.glocke} Dieser Browser kann keine Benachrichtigungen. Öffne den Link in Chrome, Firefox oder Edge, oder nimm den Kalender.</span>${kalender}</div>`;
  }
}

// Dieses Gerät anmelden. Wirft einen Fehler, wenn es nicht geht.
async function pushAnmelden() {
  const abo = await abonnieren();
  await api.abo(S.code, S.ich, abo.toJSON());
  speicher.set(K.abo, S.ich);
  speicher.set(K.aboTag, iso(jetzt()));
  speicher.weg(K.pushAus);
  S.push = 'an';
}

async function pushStatusLaden() {
  if (!pushMoeglich()) { S.push = istIOS() && !istApp() ? 'ios' : 'nein'; return; }
  if (Notification.permission === 'denied') { S.push = 'blockiert'; return; }
  let abo = null;
  try { abo = await aboHolen(); } catch { /* egal */ }
  S.push = abo ? 'an' : 'aus';
  if (!S.ich || !S.code) return;
  // Einmal am Tag neu melden (und wenn das Abo noch zu einem anderen Namen gehört)
  const heute = iso(jetzt());
  if (abo && (speicher.get(K.abo) !== S.ich || speicher.get(K.aboTag) !== heute)) {
    try {
      await api.abo(S.code, S.ich, abo.toJSON());
      speicher.set(K.abo, S.ich);
      speicher.set(K.aboTag, heute);
    } catch { /* beim nächsten Mal */ }
  }
  // Standardmäßig an: schon erlaubt = still anmelden, noch nicht gefragt = einmal am Tag fragen
  if (abo || speicher.get(K.pushAus) || einst().erinnerung === false) return;
  if (Notification.permission === 'granted') {
    try { await pushAnmelden(); } catch { /* der Knopf bleibt da */ }
  } else if (speicher.get(K.pushFrage) !== heute) {
    speicher.set(K.pushFrage, heute);
    blattZeigen(`<div class="blatt-bild">${ICON.glocke}</div>
      <h2>Benachrichtigungen sind jetzt für alle an</h2>
      <p>Du bekommst eine Nachricht eine Woche vor dem MMM, am Tag davor und wenn bei dir noch etwas fehlt. Dein Handy fragt gleich einmal nach: Tipp auf „Zulassen“.</p>
      <button class="knopf breit" data-a="push-an">Einschalten</button>
      <button class="link leise" data-a="blatt-zu">Später</button>`);
  }
}

// ---------- Blatt von unten (Fragen, Ergebnis vom Rad) ----------
function blattZeigen(inhalt) {
  blattWeg();
  const el = document.createElement('div');
  el.id = 'blatt';
  el.innerHTML = `<div class="blatt" role="dialog" aria-modal="true">${inhalt}</div>`;
  el.addEventListener('click', e => { if (e.target === el) blattWeg(); });
  document.body.append(el);
  el.querySelector('button')?.focus();
}
function blattWeg() { document.getElementById('blatt')?.remove(); }

// Mett und Zwiebeln regnen lassen
function konfetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const el = document.createElement('div');
  el.className = 'konfetti';
  el.innerHTML = Array.from({ length: 36 }, () => `<i style="left:${(Math.random() * 100).toFixed(1)}%;animation-delay:${(Math.random() * .5).toFixed(2)}s;--dreh:${Math.round(Math.random() * 900 - 450)}deg;--weg:${Math.round(Math.random() * 120 - 60)}px;background:${['#e57068', '#fffaf2', '#b77aa8', '#f7cf55', '#7fae55'][Math.floor(Math.random() * 5)]}"></i>`).join('');
  document.body.append(el);
  setTimeout(() => el.remove(), 3200);
}

function notizen(teile) {
  const n = teile.filter(x => x.notiz);
  return n.length ? `<div class="posten-notiz">${n.map(x => esc(n.length > 1 || teile.length > 1 ? x.name + ': ' + x.notiz : x.notiz)).join(' · ')}</div>` : '';
}

function aufgabeBlock(L) {
  const { t, ph, auf, zu } = L;
  const meineZusatz = L.zusatz.filter(z => z.wer === S.ich);
  const idx = zu.vonPerson[S.ich];
  if (idx !== undefined) {
    const p = auf.posten[idx];
    const alt = speicher.get(K.gesehen, {})[t.schluessel + '|' + S.ich];
    if (!alt) gesehenSetzen(t, p.text);
    let html = `<div class="aufgabe">
      <div class="aufgabe-titel">${ph === 'vorbei' ? 'Du hattest' : 'Du bringst mit'}</div>
      <div class="aufgabe-text">${postenBild(p.teile)}<span>${esc(p.text)}</span></div>
      ${notizen(p.teile)}
      ${meineZusatz.length ? `<div class="aufgabe-dazu">Dazu: <b>${esc(meineZusatz.map(z => z.text).join(', '))}</b></div>` : ''}
      <div class="aufgabe-fuss"><span>ca. ${euro(p.kosten)}</span>${ph === 'liste' && !L.frost ? '<button class="link" data-a="abgeben">Wieder abgeben</button>' : ''}</div>
    </div>`;
    if (alt && alt !== p.text) {
      html += `<div class="geaendert">${ICON.info}<div>Geändert, weil sich die Zahl der Leute geändert hat. Vorher: ${esc(alt)}.
        <button class="link" data-a="gesehen">Alles klar</button></div></div>`;
    }
    return html;
  }
  if (L.frost && ph !== 'vorbei') return `<div class="aufgabe leer">${ICON.frost}<span>Die Liste ist eingefroren, du hast dir nichts ausgesucht. Frag die Moderation.</span></div>`;
  if (zu.verloren.includes(S.ich)) {
    return `<div class="aufgabe leer warn">${ICON.info}<span>Dein Posten fällt weg, weil sich die Zahl der Leute geändert hat. Such dir bitte unten etwas Neues aus.</span></div>`;
  }
  if (ph === 'liste') {
    return `<div class="aufgabe leer">${ICON.runter}<span>Such dir unten in der Liste etwas aus.${L.sperre
      ? ' Du hattest letztes Mal etwas Günstiges, diesmal bist du bei den teureren Sachen dran.' : ''}</span></div>`;
  }
  return '';
}

function vorschauKarte(L) {
  const { t, dabei, auf } = L;
  const f = freigabeZeit(t, einst());
  const n = dabei.length;
  return `<section class="karte">
    <h2>Mitbringliste</h2>
    <p>Die Liste zum Aussuchen kommt am <b>${WOCHENTAGE[f.getDay()]}, ${tagMonat(f)} um ${uhr(f)}</b>. Bis dahin einfach oben abstimmen.</p>
    ${n ? `<p class="leise">So viel brauchen wir bei ${n} ${n === 1 ? 'Person' : 'Leuten'} (Stand jetzt):</p>
      <ul class="bedarf">${auf.bedarf.map(b => `<li>${sachBild(b.sache.name, b.sache.id)}${esc(b.text)}</li>`).join('')}</ul>
      ${L.zusatz.length ? `<p class="leise klein">Zusätzlich bringt jemand mit: ${esc(L.zusatz.map(z => z.text).join(', '))}</p>` : ''}
      <p class="leise klein">Zusammen ca. ${euro(auf.gesamt)}, pro Person etwa ${euro(auf.ziel)}</p>`
    : '<p class="leise">Noch hat niemand zugesagt.</p>'}
  </section>`;
}

function listeKarte(L) {
  const { ph, auf, zu } = L;
  const interaktiv = ph === 'liste' && !L.frost;
  const vergeben = zu.belegt.filter(x => x !== null).length;
  const gruppen = [];
  auf.posten.forEach((p, i) => {
    let g = gruppen.find(x => x.key === p.key);
    if (!g) gruppen.push(g = { key: p.key, name: p.name, teile: p.teile, posten: [] });
    g.posten.push({ ...p, i });
  });
  const meinIdx = zu.vonPerson[S.ich];
  const meinKey = meinIdx !== undefined ? auf.posten[meinIdx].key : null;
  let html = `<section class="karte">
    <div class="karte-kopf"><h2>Mitbringliste</h2>${auf.posten.length ? `<span class="pille ${vergeben === auf.posten.length ? 'gut' : ''}">${vergeben} von ${auf.posten.length} vergeben</span>` : ''}</div>`;
  if (!auf.posten.length) html += `<p class="leise">${L.dabei.length ? 'Die Einkaufsliste ist noch leer.' : 'Noch hat niemand zugesagt.'}</p>`;
  for (const g of gruppen) {
    const belegte = g.posten.filter(p => zu.belegt[p.i] !== null);
    const freie = g.posten.filter(p => zu.belegt[p.i] === null);
    const zeilen = belegte.map(p => {
      const wer = zu.belegt[p.i];
      return `<li class="${wer === S.ich ? 'meins' : ''}">
        <div class="posten-links"><span class="posten-text">${esc(p.text)}</span><span class="posten-preis">ca. ${euro(p.kosten)}</span></div>
        <div class="posten-rechts"><span class="wer${wer === S.ich ? ' du' : ''}">${esc(personName(wer))}${wer === S.ich ? ' (du)' : ''}</span>${bild(wer)}</div></li>`;
    });
    // Freie Posten einer Sorte als eine Zeile; wer "Nehm ich" tippt, bekommt den ersten davon
    if (freie.length) {
      const p = freie[0];
      const anzahl = freie.length > 1 ? `noch ${freie.length} frei` : 'frei';
      const gesperrt = L.sperre && istGuenstig(g.key, S.daten.sachen);
      const rechts = interaktiv && meinKey !== g.key && !gesperrt
        ? `<button class="knopf klein" data-a="nehmen" data-key="${esc(g.key)}">Nehm ich</button>`
        : `<span class="frei">${anzahl}</span>`;
      zeilen.push(`<li class="ist-frei">
        <div class="posten-links"><span class="posten-text">${esc(p.text)}</span><span class="posten-preis">ca. ${euro(p.kosten)}${rechts.startsWith('<button') ? ' · ' + anzahl : ''}</span></div>
        <div class="posten-rechts">${rechts}</div></li>`);
    }
    const guenstigTag = L.guenstig(g.key) ? ' <span class="pille klein-pille">günstig</span>' : '';
    html += `<div class="gruppe">
      <div class="gruppe-kopf">${postenBild(g.teile)}<span class="gruppe-name">${esc(g.name)}${guenstigTag}</span>${g.posten.length > 1 ? `<span class="leise klein">${g.posten.length} Portionen</span>` : ''}</div>
      ${notizen(g.teile)}
      <ul class="posten">${zeilen.join('')}</ul>
    </div>`;
  }
  if (L.zusatz.length && L.dabei.length) html += zusatzBlock(L, interaktiv);
  if (auf.posten.length) {
    html += `<div class="summe"><div>Insgesamt: ${auf.bedarf.map(b => esc(b.text)).join(' · ')}</div>
      <div class="leise klein">Zusammen ca. ${euro(auf.gesamt)}, pro Person etwa ${euro(auf.ziel)}</div>
      ${auf.posten.some(p => L.guenstig(p.key))
        ? '<div class="leise klein">Günstig: Wer etwas Günstiges hatte, ist beim nächsten Mal bei den teureren Sachen dran.</div>' : ''}</div>`;
  }
  return html + '</section>';
}

// Zusatz-Sachen: jede bringt eine Person zusätzlich zu ihrem Posten mit
function zusatzBlock(L, interaktiv) {
  const kann = interaktiv && S.zusatz && S.ich && L.meine?.dabei;
  const zeilen = L.zusatz.map(z => {
    const meins = z.wer === S.ich;
    let rechts;
    if (z.wer) rechts = `<span class="wer${meins ? ' du' : ''}">${esc(personName(z.wer))}${meins ? ' (du)' : ''}</span>${bild(z.wer)}`;
    else if (kann) rechts = `<button class="knopf klein zweit" data-a="zusatz" data-v="1" data-key="${esc(z.sache.id)}">Bring ich mit</button>`;
    else rechts = '<span class="frei">frei</span>';
    return `<li class="${meins ? 'meins' : z.wer ? '' : 'ist-frei'}">
      <div class="posten-links"><span class="zusatz-name">${sachBild(z.sache.name, z.sache.id)}<span class="posten-text">${esc(z.text)}</span></span>
        ${z.sache.notiz ? `<span class="posten-notiz">${esc(z.sache.notiz)}</span>` : ''}
        ${meins && kann ? `<button class="link klein links" data-a="zusatz" data-v="0" data-key="${esc(z.sache.id)}">Wieder abgeben</button>` : ''}</div>
      <div class="posten-rechts">${rechts}</div></li>`;
  });
  return `<div class="gruppe">
    <div class="gruppe-kopf"><span class="gruppe-name">Zusätzlich</span><span class="leise klein">zu deinem Posten, freiwillig</span></div>
    <ul class="posten">${zeilen.join('')}</ul>
  </div>`;
}

function werKarte(L) {
  const { antworten, zu, ph } = L;
  const leute = S.daten.personen;
  const antwort = id => antworten.find(a => a.person === id);
  const ja = leute.filter(p => antwort(p.id)?.dabei === true);
  const nein = leute.filter(p => antwort(p.id)?.dabei === false);
  const offen = leute.filter(p => !antwort(p.id));
  const ohne = ph === 'liste' ? ja.filter(p => zu.vonPerson[p.id] === undefined) : [];
  const chips = (liste, art) => liste.map(p => {
    const nichts = ohne.includes(p);
    return `<span class="chip ${art}${p.id === S.ich ? ' du' : ''}${nichts ? ' ohne' : ''}">${bild(p.id)}${esc(p.name)}</span>`;
  }).join('');
  const zeile = (titel, liste, art) => liste.length
    ? `<div class="wer-zeile"><div class="wer-titel ${art}">${titel} <b>${liste.length}</b></div><div class="chips">${chips(liste, art)}</div></div>` : '';
  return `<section class="karte">
    <h2>Wer ist dabei?</h2>
    ${zeile('Dabei', ja, 'ja')}
    ${zeile('Nicht dabei', nein, 'nein')}
    ${zeile(L.offen ? 'Noch keine Antwort' : 'Nicht abgestimmt', offen, 'offen')}
    ${ohne.length ? `<p class="leise klein">Noch nichts ausgesucht: ${ohne.map(p => esc(p.name)).join(', ')}</p>` : ''}
    ${leute.length ? '' : '<p class="leise">Noch keine Namen eingetragen.</p>'}
  </section>`;
}

function installKarte() {
  if (istApp() || speicher.get(K.install)) return '';
  let inhalt;
  if (S.installPrompt) {
    inhalt = `<p>Leg die Mitbringliste auf deinen Startbildschirm, dann ist sie mit einem Tipp da.</p>
      <button class="knopf" data-a="installieren">Zum Startbildschirm hinzufügen</button>`;
  } else if (istIOS()) {
    inhalt = `<p>In Safari unten auf <span class="inline-ic">${ICON.teilen}</span> <b>Teilen</b> tippen, dann <b>„Zum Home-Bildschirm“</b>.</p>
      <p class="leise klein">Beim ersten Öffnen fragt die App nach dem Klassencode: <b class="code">${esc(S.daten.code)}</b></p>`;
  } else {
    inhalt = `<p>Im Browser-Menü <span class="inline-ic">${ICON.punkte}</span> <b>„App installieren“</b> oder <b>„Zum Startbildschirm hinzufügen“</b> wählen.</p>`;
  }
  return `<section class="karte install">
    <div class="karte-kopf"><h2>Als App speichern</h2><button class="knopf-icon klein" data-a="install-weg" aria-label="Hinweis ausblenden">${ICON.kreuz}</button></div>
    ${inhalt}
  </section>`;
}

function fuss() {
  return `<footer class="fuss">
    <button class="knopf zweit" data-a="teilen">${ICON.teilen}Link für die Klasse teilen</button>
    ${DEMO ? `<p class="leise klein">Demo: Alles bleibt nur in diesem Browser. Moderation mit dem Admin-Code „${DEMO_CODES.admin}“.
      <button class="link" data-a="demo-reset">Demo zurücksetzen</button></p>` : ''}
  </footer>`;
}

// ---------- Bestrafungsrad ----------
const monatVon = schluessel => { const d = ausIso(schluessel); return `${MONATE[d.getMonth()]} ${d.getFullYear()}`; };

function ansichtRad() {
  const felder = anteile(S.extra.strafen);
  const drehs = drehsSichtbar();
  const offen = drehs.filter(d => !d.gedreht);
  const mein = offen.find(d => d.person === S.ich);
  const andere = offen.filter(d => d !== mein);
  const buch = drehs.filter(d => d.gedreht);
  let html = `<header class="kopf">${logo()}<div class="kopf-mitte"><h1>Bestrafungsrad</h1><div class="kopf-unter">Wer etwas vergisst, muss drehen</div></div></header>`;
  html += `<section class="karte rad-karte">
    <div class="rad-rahmen"><svg class="zeiger" viewBox="0 0 40 46" aria-hidden="true"><path d="M20 44L7 13a14 14 0 1126 0z" fill="#fff8ee" stroke="#6b3f17" stroke-width="2.500" stroke-linejoin="round"/><circle cx="20" cy="14" r="5" fill="#c2410c"/></svg>
      ${felder.length ? radSvg(felder, esc).replace('class="rad-dreh"', `class="rad-dreh" style="transform:rotate(${S.winkel}deg)"`) : '<div class="rad-leer">Auf dem Rad steht noch nichts. Die Moderation trägt die Strafen ein, du kannst unten welche vorschlagen.</div>'}</div>`;
  if (felder.length) {
    html += mein
      ? `<p class="rad-grund"><b>Du bist dran.</b> ${esc(mein.grund || 'Du hast etwas vergessen.')}</p>
         <button class="knopf breit gross-knopf" data-a="rad-drehen" data-id="${mein.id}">Rad drehen</button>`
      : `<button class="knopf zweit breit" data-a="rad-probe">Probe drehen</button><p class="leise klein mitte-text">Zählt nicht, nur zum Ausprobieren.</p>`;
  }
  html += '</section>';
  if (andere.length) {
    html += `<section class="karte"><h2>Müssen noch drehen</h2><ul class="buch">${andere.map(d => `<li>${bild(d.person)}
      <div class="buch-text"><b>${esc(personName(d.person))}</b><span class="leise klein">${esc(d.grund)}</span></div>
      ${S.mod && felder.length ? `<button class="knopf klein zweit" data-a="rad-drehen" data-id="${d.id}">Drehen</button>` : ''}</li>`).join('')}</ul></section>`;
  }
  if (felder.length) {
    html += `<section class="karte"><h2>Das steht auf dem Rad</h2><ul class="felder-liste">${felder.map(f => `<li>
      <i class="farbe" style="background:${f.farbe}">${esc(f.bild || (f.spass ? '🎭' : '❗'))}</i>
      <span class="feld-text">${esc(f.text)}${f.spass ? ' <span class="pille klein-pille">Spaß</span>' : ''}</span>
      <b class="prozent">${prozentText(f.anteil)}</b></li>`).join('')}</ul></section>`;
  }
  html += `<details class="karte" id="vorschlag-karte"><summary>Eine Strafe vorschlagen</summary>
    <form class="spalte abstand" data-form="vorschlag">
      ${strafeFelder('v')}
      <button class="knopf">Vorschlagen</button>
      <p class="leise klein">Die Moderation schaut drüber, danach steht sie auf dem Rad.</p>
    </form></details>`;
  if (buch.length) {
    html += `<section class="karte"><h2>Strafenbuch</h2><ul class="buch">${buch.slice(0, 40).map(d => `<li class="${d.erledigt ? 'fertig' : ''}">${bild(d.person)}
      <div class="buch-text"><b>${esc(personName(d.person))}</b><span>${esc(d.bild || '')} ${esc(d.text)}</span>
      <span class="leise klein">${esc([d.grund, monatVon(d.schluessel)].filter(Boolean).join(', '))}</span></div>
      ${d.erledigt ? '<span class="pille gut">Erledigt</span>' : '<span class="pille">Offen</span>'}</li>`).join('')}</ul></section>`;
  }
  return html + leiste();
}

const STRAF_EMOJIS = ['🧽', '🍰', '🥯', '🧈', '🧅', '🎭', '📜', '🤸', '🐷', '🎤', '💃', '🧹', '☕', '🍀', '🤡', '❗'];
function strafeFelder(p) {
  return `<label class="feld-label">Strafe<input id="${p}-text" class="feld" maxlength="80" required data-merken placeholder="Ein Lied über Zwiebeln singen"></label>
    <div class="zeile"><label class="feld-label">Bild<select id="${p}-bild" class="feld" data-merken>${STRAF_EMOJIS.map(e => `<option>${e}</option>`).join('')}</select></label>
      <label class="feld-label">Wahrscheinlichkeit in %<input id="${p}-prozent" class="feld" type="number" inputmode="numeric" min="1" max="100" value="10" required data-merken></label></div>
    <label class="haken"><input id="${p}-spass" type="checkbox" data-merken> Spaßstrafe <span class="leise klein">(nur zum Lachen, tut keinem weh)</span></label>`;
}
function strafeLesen(p) {
  return {
    text: document.getElementById(p + '-text').value.trim(), bild: document.getElementById(p + '-bild').value,
    prozent: prozentLesen(document.getElementById(p + '-prozent').value), spass: document.getElementById(p + '-spass').checked,
  };
}
const prozentLesen = v => Math.max(1, Math.min(100, Math.round(zahlLesen(v)) || 1));

const pause = ms => new Promise(r => setTimeout(r, ms));
// Dreht das gezeichnete Rad auf ein Feld. Währenddessen wird nicht neu gezeichnet.
async function radAnimieren(feld) {
  const g = document.querySelector('.rad-dreh');
  if (!g || !feld) return;
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ziel = zielWinkel(feld, S.winkel);
  S.dreht = true;
  document.body.classList.add('busy');
  try {
    oben();
    g.getBoundingClientRect();
    g.style.transition = ruhig ? 'none' : 'transform 5.2s cubic-bezier(.1,.65,.1,1)';
    g.style.transform = `rotate(${ziel}deg)`;
    await pause(ruhig ? 400 : 5500);
    S.winkel = ziel % 360;
    navigator.vibrate?.(120);
  } finally {
    S.dreht = false;
    document.body.classList.remove('busy');
  }
}

function ergebnisZeigen(f, ueber, unter) {
  blattZeigen(`<p class="leise">${ueber}</p><div class="ergebnis-bild">${esc(f.bild || (f.spass ? '🎭' : '❗'))}</div>
    <h2 class="ergebnis-text">${esc(f.text)}</h2>
    ${unter ? `<p class="leise klein">${unter}</p>` : ''}
    <button class="knopf breit" data-a="blatt-zu">Alles klar</button>`);
  if (f.spass) konfetti();
}

// ---------- Profil ----------
function ansichtProfil() {
  let html = `<header class="kopf">${logo()}<div class="kopf-mitte"><h1>${S.ich ? esc(personName(S.ich)) : 'Dein Profil'}</h1><div class="kopf-unter">${S.ich ? 'Dein Profilbild und deine Benachrichtigungen' : ''}</div></div>
    ${S.ich ? '<button class="link" data-a="ich-weg">Nicht du?</button>' : ''}</header>`;
  if (!S.ich) return html + namenKarte() + appKarte() + leiste();
  if (S.extra) {
    if (!S.av) S.av = avatarVon(S.ich);
    const hatFoto = S.extra.bilder.find(b => b.person === S.ich)?.foto;
    const geaendert = JSON.stringify(S.av) !== JSON.stringify(avatarVon(S.ich));
    html += `<section class="karte profil">
      <div class="profil-bild">${hatFoto && !geaendert ? bild(S.ich, 'av-gross') : `<span class="av av-gross">${avatarSvg(S.av)}</span>`}</div>
      <div class="profil-knoepfe">
        <button class="knopf zweit" data-a="av-zufall">${ICON.wuerfel}Zufall</button>
        <label class="knopf zweit" for="foto-datei">${ICON.kamera}Foto nehmen<input id="foto-datei" class="unsichtbar" type="file" accept="image/*"></label>
      </div>
      ${hatFoto ? '<button class="link rot" data-a="foto-weg">Foto entfernen</button>' : ''}
      <div class="av-tabs" role="tablist">${REIHEN.map(([k, n]) => `<button role="tab" aria-selected="${S.avTab === k}" class="av-tab${S.avTab === k ? ' an' : ''}" data-a="av-tab" data-v="${k}">${n}</button>`).join('')}</div>
      <div class="av-wahl">${auswahl(S.avTab).map(v => `<button class="av-teil${S.av[S.avTab] === v ? ' an' : ''}" data-a="av-teil" data-v="${v}" aria-label="${teilName(S.avTab, v)}" aria-pressed="${S.av[S.avTab] === v}"><span class="av">${avatarSvg({ ...S.av, [S.avTab]: v })}</span></button>`).join('')}</div>
      <button class="knopf breit" data-a="av-speichern"${geaendert || hatFoto ? '' : ' disabled'}>${geaendert || !hatFoto ? (geaendert ? 'Profilbild speichern' : 'Gespeichert') : 'Dieses Bild statt Foto nehmen'}</button>
      <p class="leise klein mitte-text">Dein Bild sehen alle, die den Klassencode haben.</p>
    </section>`;
  }
  const zeile = erinnerungZeile();
  if (zeile) {
    html += `<section class="karte"><h2>Benachrichtigungen</h2>
      <p class="leise klein">Eine Woche vor dem MMM, am Tag davor um 10 Uhr und wenn bei dir noch etwas fehlt.</p>${zeile}</section>`;
  }
  const meine = drehsSichtbar().filter(d => d.person === S.ich);
  if (meine.length) {
    html += `<section class="karte"><h2>Deine Strafen</h2><ul class="buch">${meine.map(d => `<li class="${d.erledigt ? 'fertig' : ''}">
      <div class="buch-text"><b>${d.gedreht ? `${esc(d.bild || '')} ${esc(d.text)}` : 'Noch nicht gedreht'}</b><span class="leise klein">${esc([d.grund, monatVon(d.schluessel)].filter(Boolean).join(', '))}</span></div>
      <span class="pille${d.erledigt ? ' gut' : ''}">${d.erledigt ? 'Erledigt' : 'Offen'}</span></li>`).join('')}</ul></section>`;
  }
  return html + appKarte() + leiste();
}

// Fester Knopf zum Herunterladen (anders als der Hinweis am Tisch nicht ausblendbar)
function appKarte() {
  if (istApp()) return '';
  return `<section class="karte"><h2>Die App</h2>
    <p class="leise klein">Dann liegt der MMM als eigenes Symbol auf deinem Startbildschirm.</p>
    <button class="knopf breit" data-a="app-laden">${ICON.runter}App herunterladen</button></section>`;
}

// Anleitung, wenn der Browser die App nicht auf Knopfdruck installieren kann
function installAnleitung() {
  if (istIOS()) {
    return `<p>Öffne diese Seite in Safari, tipp unten auf <span class="inline-ic">${ICON.teilen}</span> <b>Teilen</b> und dann auf <b>„Zum Home-Bildschirm“</b>.</p>
      <p class="leise klein">Beim ersten Öffnen fragt die App nach dem Klassencode: <b class="code">${esc(S.daten.code)}</b></p>`;
  }
  return `<p>Tipp im Browser-Menü <span class="inline-ic">${ICON.punkte}</span> auf <b>„App installieren“</b> oder <b>„Zum Startbildschirm hinzufügen“</b>.</p>
    <p class="leise klein">Steht das dort nicht, hast du die App vielleicht schon. Sonst öffne den Link in Chrome oder Edge.</p>`;
}

// ---------- Moderation ----------
function modName() {
  if (S.rolle === 'admin') return 'Admin';
  const id = String(S.mod || '').split(':')[0];
  return personName(id);
}

function ansichtModeration() {
  const kopf = `<header class="kopf">
    <button class="knopf-icon" data-a="zurueck" aria-label="Zurück">${ICON.links}</button>
    <div class="kopf-mitte"><h1>Moderation</h1><div class="kopf-unter">${S.rolle ? 'Angemeldet: ' + esc(modName()) : esc(S.daten.name)}</div></div>
    <span class="kopf-platz"></span>
  </header>`;
  if (!S.rolle) return kopf + loginKarte();
  const tabs = [['termin', 'Termin'], ['liste', 'Einkauf'], ['leute', 'Leute'], ...(S.extra ? [['rad', 'Rad']] : []), ['mehr', 'Mehr']];
  const inhalt = { termin: tabTermin, liste: tabListe, leute: tabLeute, rad: tabRad, mehr: tabMehr }[S.tab]();
  return kopf + `<nav class="tabs" role="tablist" style="--n:${tabs.length}">${tabs.map(([k, n]) =>
    `<button role="tab" aria-selected="${S.tab === k}" class="tab${S.tab === k ? ' an' : ''}" data-a="tab" data-tab="${k}">${n}</button>`).join('')}</nav>` + inhalt;
}

function loginKarte() {
  const mods = S.daten.personen.filter(p => p.mod);
  return `<section class="karte">
    <h2>Anmelden</h2>
    <p>Termine verlegen oder absagen, die Einkaufsliste und die Namen ändern darf nur die Moderation.</p>
    ${mods.length ? `<form class="spalte" data-form="login-mod">
        <label class="feld-label">Name<select id="login-person" class="feld">${mods.map(p =>
          `<option value="${p.id}"${p.id === S.ich ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
        <label class="feld-label">PIN<input id="login-pin" class="feld" type="password" autocomplete="current-password" required></label>
        <button class="knopf">Anmelden</button>
      </form>
      <div class="trenner"><span>oder mit dem Admin-Code</span></div>` : ''}
    <form class="spalte" data-form="login-admin">
      <label class="feld-label">Admin-Code<input id="login-admin" class="feld" type="password" autocomplete="current-password" required></label>
      <button class="knopf${mods.length ? ' zweit' : ''}">Anmelden</button>
    </form>
    ${DEMO ? `<p class="leise klein">Demo: Der Admin-Code ist „${DEMO_CODES.admin}“.</p>` : ''}
    ${S.fehler ? `<p class="fehler">${esc(S.fehler)}</p>` : ''}
  </section>`;
}

function tabTermin() {
  const L = lage();
  const { t } = L;
  const o = S.daten.termine.find(x => x.schluessel === t.schluessel) || {};
  const r = ausIso(t.regulaer);
  const f = freigabeZeit(t, einst());
  let html = `<section class="karte">
    ${terminNav(L, 'Termin im', `${MONATE[r.getMonth()]} ${r.getFullYear()}`)}
    <p class="mitte-text">Erster Mittwoch: <b>${kurzDatum(t.regulaer)}</b>${t.festgelegt && t.datum !== t.regulaer ? ` · verlegt auf <b>${kurzDatum(t.datum)}</b>` : ''}${t.abgesagt ? ' · <b>fällt aus</b>' : ''}</p>
    ${t.grund ? `<div class="hinweis-box warn">${ICON.warn}<div><b>${esc(t.grund)}</b> (${kurzDatum(t.datum)}). Was soll passieren?
      <div class="knopf-reihe">
        ${t.vorschlag ? `<button class="knopf klein" data-a="t-verlegen" data-datum="${t.vorschlag}">Auf ${kurzDatum(t.vorschlag)} verlegen</button>` : ''}
        <button class="knopf klein zweit" data-a="t-absagen">Absagen</button>
        <button class="knopf klein zweit" data-a="t-bleibt">Bleibt so</button>
      </div></div></div>` : ''}
  </section>
  <section class="karte">
    <h2>Termin ändern</h2>
    <form class="spalte" data-form="termin">
      <label class="feld-label">Datum<input id="t-datum" class="feld" type="date" value="${t.datum}" required></label>
      <label class="haken"><input id="t-abgesagt" type="checkbox"${o.abgesagt ? ' checked' : ''}> Fällt aus</label>
      <label class="haken"><input id="t-frei" type="checkbox"${o.frei ? ' checked' : ''}> Mitbringliste schon jetzt freigeben
        <span class="leise klein">(sonst ${WOCHENTAGE[f.getDay()]}, ${tagMonat(f)} um ${uhr(f)})</span></label>
      <label class="feld-label">Hinweis für alle<input id="t-notiz" class="feld" maxlength="300" value="${esc(t.notiz)}" placeholder="z. B. Diesmal in Raum 204"></label>
      <div class="knopf-reihe">
        <button class="knopf">Speichern</button>
        ${Object.keys(o).length ? '<button type="button" class="knopf zweit" data-a="t-zurueck">Auf ersten Mittwoch zurücksetzen</button>' : ''}
      </div>
    </form>
  </section>`;
  if (S.stand && (L.ph === 'anmeldung' || L.ph === 'liste' || L.ph === 'heute')) {
    html += `<section class="karte">
      <h2>${L.frost ? 'Liste ist eingefroren' : 'Liste einfrieren'}</h2>
      <p class="leise">${L.frost
        ? 'Niemand kann sich ein- oder austragen oder etwas anderes aussuchen. Auch Änderungen am Einkauf wirken nicht auf diese Liste.'
        : 'Danach kann sich niemand mehr ein- oder austragen oder etwas anderes aussuchen. Auch Änderungen am Einkauf wirken dann nicht mehr auf diese Liste.'}</p>
      ${!L.frost && L.ph === 'anmeldung' ? `<p class="hinweis warn">${ICON.warn}<span>Die Mitbringliste ist noch nicht da. Frierst du jetzt ein, kann sich niemand mehr etwas aussuchen.</span></p>` : ''}
      <button class="knopf${L.frost ? ' zweit' : ''} abstand-klein" data-a="frost" data-v="${L.frost ? 0 : 1}">${ICON.frost}${L.frost ? 'Wieder freigeben' : 'Einfrieren'}</button>
    </section>`;
  }
  const festIds = S.stand?.guenstig[t.schluessel];
  if (festIds) {
    const name = id => S.daten.sachen.find(x => x.id === id)?.name || id;
    html += `<section class="karte"><h2>Als günstig festgeschrieben</h2>
      <p class="leise">${festIds.length ? esc(festIds.map(name).join(', ')) : 'Nichts'}. Das wurde am MMM-Tag gespeichert und zählt so für die nächsten Male, auch wenn du die Häkchen später änderst.</p></section>`;
  }
  if (L.ph === 'liste' && !L.frost) {
    const ohne = L.dabei.filter(a => L.zu.vonPerson[a.person] === undefined).length;
    const frei = L.zu.belegt.filter(x => x === null).length;
    html += `<section class="karte">
      <h2>Übrige Posten verteilen</h2>
      <p class="leise">Wer dabei ist, sich aber noch nichts ausgesucht hat, bekommt zufällig einen freien Posten.</p>
      <button class="knopf zweit" data-a="rest-verteilen"${ohne && frei ? '' : ' disabled'}>Zufällig verteilen (${Math.min(ohne, frei)} ${Math.min(ohne, frei) === 1 ? 'Person' : 'Leute'})</button>
    </section>`;
  }
  return html;
}

// Zahlen in der Einkaufsliste: Komma oder Punkt
const ZAHLFELDER = ['proPerson', 'fest', 'schritt', 'preis', 'preisMenge'];
const zahlLesen = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : 0; };
const zahlZeigen = v => (typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? ''));
const sachenSauber = liste => liste
  .filter(s => String(s.name || '').trim())
  .map(s => {
    const name = String(s.name).trim();
    const n = {
      id: String(s.id || name.toLowerCase().replace(/[^a-z0-9]+/g, '-')),
      name, einheit: String(s.einheit || '').trim(), notiz: String(s.notiz || '').trim(),
    };
    for (const f of ZAHLFELDER) n[f] = zahlLesen(s[f]);
    n.guenstig = !!s.guenstig;
    n.zusatz = !!s.zusatz;
    if (!n.schritt) n.schritt = 1;
    if (!n.preisMenge) n.preisMenge = 1;
    return n;
  });

// Wofür gilt der Preis? "10 Brötchen", "100 g Mett", "1 Block Butter"
function preisFuer(s) {
  const sauber = sachenSauber([s])[0];
  return sauber ? teilText(sauber, sauber.preisMenge) : 'die Menge';
}

function sacheInfo(s) {
  const n = Math.max(1, Number(S.vorschauN) || 1);
  const sauber = sachenSauber([s])[0];
  if (!sauber) return 'Ohne Namen wird die Sache nicht gespeichert.';
  if (sauber.zusatz) return `Zusätzlich, zählt nicht zur Aufteilung · bei ${n} ${n === 1 ? 'Person' : 'Leuten'}: ${esc(zusatzText(sauber, n))}`;
  const preis = `Preis: ${euro(sauber.preis)} für ${esc(preisFuer(s))}`;
  const b = bedarf([sauber], n)[0];
  if (!b) return preis + ' · wird gerade nicht gebraucht';
  return `${preis} · bei ${n} ${n === 1 ? 'Person' : 'Leuten'}: ${esc(b.text)} für ca. ${euro(b.kosten)}`;
}

function vorschauHtml() {
  const n = Math.max(1, Math.min(60, Number(S.vorschauN) || 1));
  const auf = aufteilen(sachenSauber(S.entwurf), n);
  const zusaetze = sachenSauber(S.entwurf).filter(x => x.zusatz);
  if (!auf.posten.length) return '<p class="leise">Noch nichts eingetragen.</p>';
  const zeilen = [];
  for (const p of auf.posten) {
    const z = zeilen.find(x => x.text === p.text);
    if (z) z.anzahl++; else zeilen.push({ text: p.text, kosten: p.kosten, anzahl: 1, guenstig: istGuenstig(p.key, sachenSauber(S.entwurf)) });
  }
  return `<ul class="vorschau-liste">${zeilen.map(z => `<li><span>${z.anzahl > 1 ? `<b>${z.anzahl} ×</b> ` : ''}${esc(z.text)}${z.guenstig ? ' <span class="pille klein-pille">günstig</span>' : ''}</span><span class="leise">je ca. ${euro(z.kosten)}</span></li>`).join('')}</ul>
    <p class="leise klein">${auf.posten.length} Posten, zusammen ca. ${euro(auf.gesamt)}, pro Person etwa ${euro(auf.ziel)}</p>
    ${zusaetze.length ? `<p class="leise klein">Zusätzlich: ${esc(zusaetze.map(x => zusatzText(x, n)).join(', '))}</p>` : ''}`;
}

// Feldweise vergleichen (die Datenbank ändert die Reihenfolge der Schlüssel)
const listeVergleich = l => JSON.stringify(sachenSauber(l).map(s => [s.id, s.name, s.einheit, s.notiz, s.guenstig, s.zusatz, ...ZAHLFELDER.map(f => s[f])]));
function listeGeaendert() {
  return listeVergleich(S.entwurf) !== listeVergleich(S.daten.sachen);
}

function tabListe() {
  if (!S.entwurf) S.entwurf = JSON.parse(JSON.stringify(S.daten.sachen));
  if (S.vorschauN === null) S.vorschauN = lage().dabei.length || S.daten.personen.length || 15;
  const feld = (s, i, f, label, attr = '') =>
    `<label class="feld-label">${label}<input class="feld" data-i="${i}" data-f="${f}" value="${esc(ZAHLFELDER.includes(f) ? zahlZeigen(s[f]) : s[f])}" ${attr}></label>`;
  const karten = S.entwurf.map((s, i) => `<section class="karte sache">
    <div class="sache-kopf">
      <input class="feld sache-name" data-i="${i}" data-f="name" value="${esc(s.name)}" placeholder="Name, z. B. Brötchen" aria-label="Name der Sache">
      <button class="knopf-icon klein" data-a="sache-hoch" data-i="${i}"${i === 0 ? ' disabled' : ''} aria-label="Nach oben">${ICON.hoch}</button>
      <button class="knopf-icon klein" data-a="sache-weg" data-i="${i}" aria-label="Entfernen">${ICON.muell}</button>
    </div>
    <div class="felder">
      ${feld(s, i, 'proPerson', 'Pro Person', 'inputmode="decimal"')}
      ${feld(s, i, 'fest', 'Fest dazu', 'inputmode="decimal"')}
      ${feld(s, i, 'einheit', 'Einheit', 'placeholder="Stück, g, Block/Blöcke"')}
      ${feld(s, i, 'schritt', 'In Schritten von', 'inputmode="decimal"')}
      ${feld(s, i, 'preis', `Preis ca. (€) <span class="preis-fuer" data-pf="${i}">für ${esc(preisFuer(s))}</span>`, 'inputmode="decimal"')}
      ${feld(s, i, 'preisMenge', 'Menge zum Preis', 'inputmode="decimal"')}
    </div>
    ${feld(s, i, 'notiz', 'Hinweis in der Liste', 'placeholder="z. B. schon geschnitten" maxlength="80"')}
    <label class="haken abstand-klein"><input type="checkbox" data-i="${i}" data-f="guenstig"${s.guenstig ? ' checked' : ''}> Günstige Sache
      <span class="leise klein">(eigener Posten; wer sie hatte, nimmt beim nächsten Mal etwas Teureres. Was am MMM-Tag angehakt ist, wird für diesen MMM gespeichert.)</span></label>
    <label class="haken abstand-klein"><input type="checkbox" data-i="${i}" data-f="zusatz"${s.zusatz ? ' checked' : ''}> Zusätzliche Sache
      <span class="leise klein">(gehört zu keinem Posten; eine Person bringt sie zusätzlich zu ihrem Posten mit, z. B. Besteck)</span></label>
    <div class="sache-info leise klein" data-info="${i}">${sacheInfo(s)}</div>
  </section>`).join('');
  const geaendert = listeGeaendert();
  return `<section class="karte">
    <h2>Was gebraucht wird</h2>
    <p class="leise klein"><b>Pro Person:</b> so viel braucht jeder. <b>Fest dazu:</b> kommt einmal dazu, egal wie viele kommen (z. B. 2 Blöcke Butter).
    <b>Schritte:</b> wie fein man aufteilen kann (Mett in 50-g-Schritten, Butter nur ganze Blöcke). <b>Preis:</b> grob geschätzt, damit jeder Posten etwa gleich viel kostet.
    Bei der Einheit gehen Einzahl und Mehrzahl mit Schrägstrich, z. B. „Sack/Säcke“.</p>
    <button class="knopf klein zweit abstand-klein" data-a="vorlage-laden">Startliste übernehmen</button>
  </section>
  ${karten}
  <button class="knopf zweit breit" data-a="sache-neu">+ Sache hinzufügen</button>
  <section class="karte">
    <div class="karte-kopf"><h2>Vorschau</h2>
      <label class="klein vorschau-n">für <input id="vorschau-n" class="feld mini" type="number" min="1" max="60" value="${S.vorschauN}"> Leute</label></div>
    <div id="vorschau">${vorschauHtml()}</div>
  </section>
  <div class="speicher-leiste${geaendert ? ' aktiv' : ''}"><button class="knopf breit" id="sachen-speichern" data-a="sachen-speichern"${geaendert ? '' : ' disabled'}>${geaendert ? 'Änderungen speichern' : 'Alles gespeichert'}</button></div>`;
}

function listeAuffrischen() {
  const v = document.getElementById('vorschau');
  if (v) v.innerHTML = vorschauHtml();
  document.querySelectorAll('[data-info]').forEach(el => { el.innerHTML = sacheInfo(S.entwurf[el.dataset.info]); });
  document.querySelectorAll('[data-pf]').forEach(el => { el.textContent = 'für ' + preisFuer(S.entwurf[el.dataset.pf]); });
  const k = document.getElementById('sachen-speichern');
  if (k) {
    const g = listeGeaendert();
    k.disabled = !g;
    k.textContent = g ? 'Änderungen speichern' : 'Alles gespeichert';
    k.parentElement.classList.toggle('aktiv', g);
  }
}

function tabLeute() {
  const leute = S.daten.personen;
  const admin = S.rolle === 'admin';
  const modZeile = p => {
    if (S.modFormFuer === p.id) {
      return `<form class="mod-form" data-form="mod" data-id="${p.id}">
        <input id="mod-pin" class="feld" placeholder="PIN, mind. 4 Zeichen" minlength="4" autocomplete="off" required aria-label="PIN für ${esc(p.name)}">
        <button class="knopf klein">${p.mod ? 'PIN ändern' : 'Moderator machen'}</button>
        <button type="button" class="link" data-a="mod-abbrechen">Abbrechen</button>
      </form>`;
    }
    return `<div class="mod-knoepfe">
      <button class="link" data-a="mod-form" data-id="${p.id}">${p.mod ? 'Neue PIN' : 'Zum Moderator machen'}</button>
      ${p.mod ? `<button class="link rot" data-a="mod-weg" data-id="${p.id}">Rechte entziehen</button>` : ''}
    </div>`;
  };
  return `<section class="karte">
    <h2>Namen hinzufügen</h2>
    <p class="leise klein">Einer pro Zeile. Vornamen reichen.</p>
    <form class="spalte" data-form="leute-neu">
      <textarea id="neue-namen" class="feld" rows="4" placeholder="Anna&#10;Ben&#10;…" aria-label="Neue Namen"></textarea>
      <button class="knopf">Hinzufügen</button>
    </form>
  </section>
  <section class="karte">
    <h2>Alle (${leute.length})</h2>
    ${admin ? '<p class="leise klein">Moderatoren dürfen Termine, Einkaufsliste und Namen ändern. Jeder bekommt eine eigene PIN, die du ihm sagst.</p>' : ''}
    <ul class="leute-liste">${leute.map(p => `<li>
      <div class="leute-zeile">
        ${bild(p.id)}
        <input class="feld" data-person="${p.id}" value="${esc(p.name)}" maxlength="40" aria-label="Name ändern">
        ${p.abo ? `<span class="glocke" title="Hat Benachrichtigungen aktiviert" aria-label="Benachrichtigungen an">${ICON.glocke}</span>` : ''}
        ${p.mod ? '<span class="pille mod">Moderator</span>' : ''}
        <button class="knopf-icon klein" data-a="person-weg" data-id="${p.id}" aria-label="${esc(p.name)} entfernen">${ICON.muell}</button>
      </div>
      ${admin ? modZeile(p) : ''}
      ${S.extra?.bilder.find(b => b.person === p.id)?.foto ? `<button class="link rot klein" data-a="foto-weg-mod" data-id="${p.id}">Foto entfernen</button>` : ''}
    </li>`).join('')}</ul>
    ${leute.length ? `<p class="leise klein">Namen ändern: einfach reinschreiben, gespeichert wird beim Verlassen des Feldes.
      <span class="inline-ic">${ICON.glocke}</span> = hat Benachrichtigungen aktiviert (${leute.filter(p => p.abo).length} von ${leute.length}).</p>` : ''}
  </section>`;
}

// Wer etwas vergessen hat, Strafen auf dem Rad, Vorschläge und offene Strafen
function tabRad() {
  const heute = iso(jetzt());
  const gewesen = S.termine.filter(t => t.datum <= heute && !t.abgesagt).reverse();
  const wahl = gewesen.length ? gewesen : [S.termine.find(t => t.schluessel === S.gewaehlt)];
  if (!wahl.some(t => t.schluessel === S.radTermin)) S.radTermin = wahl[0].schluessel;
  const L = lage(S.radTermin);
  const dabei = new Set(L.dabei.map(a => a.person));
  const leute = [...S.daten.personen].sort((a, b) => Number(dabei.has(b.id)) - Number(dabei.has(a.id)));
  const felder = anteile(S.extra.strafen);
  const anteilVon = id => felder.find(f => f.id === id)?.anteil || 0;
  const summe = felder.reduce((n, f) => n + f.prozent, 0);
  const vorschlaege = S.extra.strafen.filter(x => !x.aktiv);
  const nichtFertig = S.extra.drehs.filter(d => !d.erledigt);
  return `<section class="karte">
    <h2>Wer hat etwas vergessen?</h2>
    <form class="spalte" data-form="vergessen">
      <label class="feld-label">Bei welchem MMM<select id="rad-termin" class="feld">${wahl.map(t => `<option value="${t.schluessel}"${t.schluessel === S.radTermin ? ' selected' : ''}>${kurzDatum(t.datum)} ${ausIso(t.datum).getFullYear()}</option>`).join('')}</select></label>
      <div class="vergessen-liste">${leute.map(p => {
        const idx = L.zu.vonPerson[p.id];
        return `<label class="haken"><input type="checkbox" data-vergessen="${p.id}">${bild(p.id)}<span>${esc(p.name)}
          <span class="leise klein">${idx !== undefined ? esc(L.auf.posten[idx].text) : dabei.has(p.id) ? 'nichts ausgesucht' : 'war nicht dabei'}</span></span></label>`;
      }).join('')}</div>
      <label class="feld-label">Was war los? <span class="leise">(leer lassen: der Posten wird eingetragen)</span><input id="rad-grund" class="feld" maxlength="120" placeholder="Mett zu Hause liegen lassen"></label>
      <button class="knopf">Ans Rad schicken</button>
    </form>
  </section>
  ${nichtFertig.length ? `<section class="karte"><h2>Offene Strafen</h2><ul class="buch">${nichtFertig.map(d => `<li>${bild(d.person)}
    <div class="buch-text"><b>${esc(personName(d.person))}</b><span>${d.gedreht ? `${esc(d.bild || '')} ${esc(d.text)}` : 'Noch nicht gedreht'}</span><span class="leise klein">${esc(d.grund)}</span>
    <span class="knopf-reihe">${d.gedreht ? `<button class="knopf klein zweit" data-a="dreh-erledigt" data-id="${d.id}">Erledigt</button>` : ''}<button class="link rot" data-a="dreh-weg" data-id="${d.id}">Streichen</button></span></div></li>`).join('')}</ul></section>` : ''}
  ${vorschlaege.length ? `<section class="karte"><h2>Vorschläge</h2><ul class="buch">${vorschlaege.map(x => `<li><span class="dran-emoji">${esc(x.bild || '❗')}</span>
    <div class="buch-text"><b>${esc(x.text)}</b><span class="leise klein">${x.prozent} %${x.spass ? ', Spaß' : ''}${x.von ? ', von ' + esc(personName(x.von)) : ''}</span>
    <span class="knopf-reihe"><button class="knopf klein" data-a="strafe-annehmen" data-id="${x.id}">Annehmen</button><button class="link rot" data-a="strafe-weg" data-id="${x.id}">Ablehnen</button></span></div></li>`).join('')}</ul></section>` : ''}
  <section class="karte">
    <h2>Strafen auf dem Rad</h2>
    ${felder.length ? `<p class="leise klein">Änderungen werden beim Verlassen des Feldes gespeichert. Zusammen ${summe} %${summe === 100 ? '.' : ', das wird auf 100 % umgerechnet. Die echte Wahrscheinlichkeit steht jeweils daneben.'}</p>` : ''}
    <ul class="strafen-liste">${S.extra.strafen.filter(x => x.aktiv).map(x => `<li data-strafe="${x.id}">
      <input class="feld emoji-feld" data-sf="bild" value="${esc(x.bild)}" maxlength="16" aria-label="Bild (Emoji)">
      <textarea class="feld" data-sf="text" rows="2" maxlength="80" aria-label="Strafe">${esc(x.text)}</textarea>
      <button class="knopf-icon klein" data-a="strafe-weg" data-id="${x.id}" aria-label="${esc(x.text)} löschen">${ICON.muell}</button>
      <div class="strafe-unten"><label><input class="feld mini" data-sf="prozent" type="number" inputmode="numeric" min="1" max="100" value="${x.prozent}" aria-label="Wahrscheinlichkeit in Prozent"> %</label>
        <span class="leise klein">echt: ${prozentText(anteilVon(x.id))}</span>
        <label class="haken"><input type="checkbox" data-sf="spass"${x.spass ? ' checked' : ''}> Spaß</label></div></li>`).join('')}</ul>
    ${felder.length ? '' : '<button class="knopf zweit breit" data-a="strafen-vorlage">Startstrafen übernehmen</button>'}
  </section>
  <section class="karte"><h2>Neue Strafe</h2>
    <form class="spalte" data-form="strafe-neu">${strafeFelder('n')}<button class="knopf">Aufs Rad setzen</button></form></section>`;
}

function teilLink() {
  const q = DEMO ? '?demo' : GRUPPE !== 'standard' ? '?g=' + encodeURIComponent(GRUPPE) : '';
  return location.origin + location.pathname + q + '#k=' + encodeURIComponent(S.daten.code);
}

function tabMehr() {
  const e = einst();
  const admin = S.rolle === 'admin';
  return `<section class="karte">
    <h2>Allgemein</h2>
    <form class="spalte" data-form="einstellungen">
      <label class="feld-label">Name der Runde<input id="e-name" class="feld" maxlength="40" value="${esc(S.daten.name)}" required></label>
      <div class="feld-label">Die Mitbringliste kommt
        <div class="zeile"><input id="e-tage" class="feld mini" type="number" min="0" max="14" value="${e.tage}" aria-label="Tage vorher"> Tage vorher um
        <input id="e-uhr" class="feld mini" type="number" min="0" max="23" value="${e.uhr}" aria-label="Uhrzeit"> Uhr</div></div>
      <label class="haken"><input id="e-erinnerung" type="checkbox"${e.erinnerung !== false ? ' checked' : ''}> Erinnerungen verschicken
        <span class="leise klein">(fest um 10 Uhr: eine Woche vorher „In einer Woche ist MMM“ und am Tag vorher „Morgen ist MMM“ mit dem, was man mitbringt; dazu zur Zeit unten, falls noch die Stimme oder der Posten fehlt)</span></label>
      <div class="feld-label">Die Erinnerung kommt
        <div class="zeile"><input id="e-etage" class="feld mini" type="number" min="0" max="14" value="${e.erinnerungTage}" aria-label="Tage vorher"> Tage vorher um
        <input id="e-euhr" class="feld mini" type="number" min="0" max="23" value="${e.erinnerungUhr}" aria-label="Uhrzeit der Erinnerung"> Uhr</div></div>
      <button class="knopf">Speichern</button>
    </form>
  </section>
  <section class="karte">
    <h2>Link für die Klasse</h2>
    <div class="link-box">${esc(teilLink())}</div>
    <button class="knopf zweit" data-a="teilen">${ICON.teilen}Teilen oder kopieren</button>
    ${admin ? `<form class="spalte abstand" data-form="klassencode">
      <label class="feld-label">Klassencode ändern<input id="e-code" class="feld" minlength="4" autocomplete="off" autocapitalize="off" required placeholder="neuer Klassencode"></label>
      <p class="leise klein">Danach funktioniert der alte Link nicht mehr, alle brauchen den neuen.</p>
      <button class="knopf zweit">Klassencode ändern</button>
    </form>` : ''}
  </section>
  ${admin ? `<section class="karte">
    <h2>Admin-Code</h2>
    <form class="spalte" data-form="admincode">
      <label class="feld-label">Neuer Admin-Code<input id="e-admin" class="feld" type="password" minlength="6" autocomplete="new-password" required></label>
      <button class="knopf zweit">Admin-Code ändern</button>
    </form>
  </section>` : ''}
  <section class="karte">
    <button class="knopf zweit breit" data-a="abmelden">Auf diesem Gerät abmelden</button>
  </section>`;
}

// ---------- Aktionen ----------
async function mitLaden(fn, erfolg) {
  if (S.busy) return false;
  S.busy = true;
  document.body.classList.add('busy');
  try {
    await fn();
    await neuLaden(true);
    if (erfolg) toast(erfolg, 'gut');
    return true;
  } catch (e) {
    toast(fehlerText(e), 'schlecht');
    return false;
  } finally {
    S.busy = false;
    document.body.classList.remove('busy');
  }
}

function terminSpeichern(t, aenderung, text) {
  const o = S.daten.termine.find(x => x.schluessel === t.schluessel) || {};
  const daten = { schluessel: t.schluessel, datum: o.datum || null, abgesagt: !!o.abgesagt, frei: !!o.frei, notiz: o.notiz || '', ...aenderung };
  return mitLaden(() => api.admin(S.mod, 'termin', daten), text);
}

async function modPruefen() {
  if (!S.mod || S.rolle) return;
  try {
    const r = await api.admin(S.mod, 'pruefen');
    S.rolle = r.rolle;
  } catch {
    S.mod = null;
    speicher.weg(K.mod);
  }
  render();
}

function oben() { window.scrollTo({ top: 0, behavior: 'smooth' }); }

const AKTIONEN = {
  termin(el) {
    const i = S.termine.findIndex(x => x.schluessel === S.gewaehlt) + Number(el.dataset.d);
    if (S.termine[i]) { S.gewaehlt = S.termine[i].schluessel; render(); }
  },
  async ich(el) {
    S.ich = el.dataset.id;
    speicher.set(K.ich, S.ich);
    S.av = null;
    render();
    await pushStatusLaden();
    render();
  },
  gehe(el) {
    if (S.dreht) return;
    if (el.dataset.v !== 'profil') S.av = null;
    S.ansicht = el.dataset.v;
    render();
    window.scrollTo(0, 0);
  },
  sitz(el) {
    const L = lage();
    const id = el.dataset.id;
    const idx = L.zu.vonPerson[id];
    const wer = id === S.ich ? 'Du' : personName(id);
    toast(L.ph !== 'anmeldung' && idx !== undefined
      ? `${wer} ${id === S.ich ? 'bringst' : 'bringt'} mit: ${L.auf.posten[idx].text}`
      : `${wer} ${id === S.ich ? 'bist' : 'ist'} dabei`);
  },
  'blatt-zu'() { blattWeg(); },
  async zusatz(el) {
    if (!S.ich) { toast('Tipp zuerst oben auf deinen Namen.'); oben(); return; }
    const an = el.dataset.v === '1';
    const t = lage().t;
    await mitLaden(() => api.zusatzSetzen(S.code, t.schluessel, S.ich, el.dataset.key, an), an ? 'Eingetragen, danke!' : 'Wieder frei');
  },
  async frost(el) {
    const an = el.dataset.v === '1';
    const t = lage().t;
    if (an && !confirm(`Liste für ${kurzDatum(t.datum)} einfrieren? Danach kann sich niemand mehr ein- oder austragen.`)) return;
    await mitLaden(() => api.frostSetzen(S.mod, t.schluessel, an), an ? 'Liste ist eingefroren' : 'Liste ist wieder offen');
  },
  kalender() {
    const url = URL.createObjectURL(new Blob([kalenderText(S.termine, iso(jetzt()), teilLink())], { type: 'text/calendar' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mmm.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    toast('Öffne die Datei, dann landen die Termine in deinem Kalender.');
  },
  async 'rad-drehen'(el) {
    if (S.busy || S.dreht) return;
    S.busy = true;
    let d;
    try {
      S.verdeckt = el.dataset.id;
      d = await api.radDrehen(S.code, el.dataset.id);
      S.extra = await api.extra(S.code);
      S.roh = '';
      render();
      await radAnimieren(anteile(S.extra.strafen).find(f => f.id === d.strafe));
    } catch (e) {
      toast(fehlerText(e), 'schlecht');
      d = null;
    } finally {
      S.verdeckt = null;
      S.busy = false;
    }
    render();
    if (d) ergebnisZeigen(d, `${esc(personName(d.person))} bekommt`, 'Steht jetzt im Strafenbuch.');
  },
  async 'rad-probe'() {
    if (S.busy || S.dreht) return;
    const f = auslosen(anteile(S.extra.strafen));
    await radAnimieren(f);
    render();
    ergebnisZeigen(f, 'Nur geprobt. Es wäre geworden', 'Zählt nicht.');
  },
  'av-tab'(el) { S.avTab = el.dataset.v; render(); },
  'av-teil'(el) { S.av = { ...S.av, [S.avTab]: el.dataset.v }; render(); },
  'av-zufall'() { S.av = zufall(); render(); },
  async 'av-speichern'() {
    const ok = await mitLaden(() => api.bildSetzen(S.code, S.ich, S.av, ''), 'Profilbild gespeichert');
    if (ok) { S.av = null; render(); konfetti(); }
  },
  async 'foto-weg'() { await mitLaden(() => api.bildSetzen(S.code, S.ich, null, ''), 'Foto entfernt'); },
  async 'foto-weg-mod'(el) {
    if (!confirm(`Das Foto von ${personName(el.dataset.id)} entfernen?`)) return;
    await mitLaden(() => api.radAdmin(S.mod, 'foto_loeschen', { person: el.dataset.id }), 'Foto entfernt');
  },
  async 'dreh-erledigt'(el) { await mitLaden(() => api.radAdmin(S.mod, 'erledigt', { id: el.dataset.id, erledigt: true }), 'Erledigt'); },
  async 'dreh-weg'(el) {
    if (!confirm('Diesen Eintrag streichen? Er verschwindet dann auch aus dem Strafenbuch.')) return;
    await mitLaden(() => api.radAdmin(S.mod, 'dreh_loeschen', { id: el.dataset.id }), 'Gestrichen');
  },
  async 'strafe-annehmen'(el) {
    const x = S.extra.strafen.find(y => y.id === el.dataset.id);
    if (x) await mitLaden(() => api.radAdmin(S.mod, 'strafe', { id: x.id, text: x.text, bild: x.bild, prozent: x.prozent, spass: x.spass }), 'Steht jetzt auf dem Rad');
  },
  async 'strafe-weg'(el) {
    const x = S.extra.strafen.find(y => y.id === el.dataset.id);
    if (!x || !confirm(`„${x.text}“ löschen?`)) return;
    await mitLaden(() => api.radAdmin(S.mod, 'strafe_loeschen', { id: x.id }), 'Gelöscht');
  },
  async 'strafen-vorlage'() {
    await mitLaden(async () => { for (const x of STRAFEN) await api.radAdmin(S.mod, 'strafe', x); }, 'Startstrafen stehen auf dem Rad');
  },
  async 'push-an'() {
    blattWeg();
    if (!S.ich) { toast('Tipp zuerst oben auf deinen Namen.'); return; }
    if (S.busy) return;
    S.busy = true;
    try {
      await pushAnmelden();
      toast('Benachrichtigungen sind an', 'gut');
    } catch (e) {
      if (e.code === 'blockiert') { S.push = 'blockiert'; toast('Benachrichtigungen wurden nicht erlaubt.'); }
      else if (e.code === 'abgebrochen') toast('Ohne Erlaubnis geht es leider nicht.');
      else if (e.code === 'kein_sw') toast('Das klappt gerade nicht. Lade die Seite neu und versuch es nochmal.', 'schlecht');
      else if (e instanceof DOMException) toast('Dieser Browser kann leider keine Benachrichtigungen empfangen. Probier es in Chrome oder als App.', 'schlecht');
      else toast(fehlerText(e), 'schlecht');
    } finally {
      S.busy = false;
      render();
    }
  },
  async 'push-aus'() {
    try {
      const abo = await aboHolen();
      if (abo) {
        await api.aboWeg(S.code, abo.endpoint).catch(() => {});
        await abo.unsubscribe();
      }
      speicher.weg(K.abo);
      speicher.set(K.pushAus, true);
      S.push = 'aus';
      toast('Benachrichtigungen sind aus');
    } catch (e) {
      toast(fehlerText(e), 'schlecht');
    }
    render();
  },
  'ich-weg'() { S.ich = null; S.av = null; speicher.weg(K.ich); render(); oben(); },
  async dabei(el) {
    const L = lage();
    const wert = el.dataset.v === '1';
    if (L.meine?.dabei === wert) return;
    const ok = await mitLaden(() => api.antworten(S.code, L.t.schluessel, S.ich, wert),
      wert ? (L.ph === 'liste' ? 'Schön! Such dir jetzt was aus.' : 'Schön, du bist dabei!') : 'Alles klar, du bist raus.');
    if (ok && !wert) gesehenSetzen(L.t, '');
    if (ok && wert) konfetti();
  },
  async nehmen(el) {
    if (!S.ich) { toast('Tipp zuerst oben auf deinen Namen.'); oben(); return; }
    const L0 = lage();
    if (L0.sperre && istGuenstig(el.dataset.key, S.daten.sachen)) {
      toast('Du hattest letztes Mal etwas Günstiges. Diesmal bitte etwas Teureres.');
      return;
    }
    const t = L0.t;
    const ok = await mitLaden(() => api.nehmen(S.code, t.schluessel, S.ich, el.dataset.key), 'Eingetragen!');
    if (ok) {
      const L = lage();
      const idx = L.zu.vonPerson[S.ich];
      if (idx !== undefined) gesehenSetzen(L.t, L.auf.posten[idx].text);
      render();
    }
  },
  async abgeben() {
    const t = lage().t;
    const ok = await mitLaden(() => api.nehmen(S.code, t.schluessel, S.ich, null), 'Wieder frei. Such dir was anderes aus.');
    if (ok) gesehenSetzen(t, '');
  },
  gesehen() {
    const L = lage();
    const idx = L.zu.vonPerson[S.ich];
    if (idx !== undefined) gesehenSetzen(L.t, L.auf.posten[idx].text);
    render();
  },
  moderation() { S.ansicht = 'moderation'; S.fehler = ''; render(); oben(); modPruefen(); },
  zurueck() {
    if (S.entwurf && listeGeaendert() && !confirm('Die Änderungen an der Einkaufsliste sind nicht gespeichert. Verwerfen?')) return;
    S.entwurf = null; S.vorschauN = null; S.modFormFuer = null;
    S.ansicht = 'haupt';
    render();
    oben();
  },
  tab(el) {
    if (S.tab === 'liste' && el.dataset.tab !== 'liste' && S.entwurf && listeGeaendert()
      && !confirm('Die Änderungen an der Einkaufsliste sind nicht gespeichert. Verwerfen?')) return;
    if (el.dataset.tab !== 'liste') { S.entwurf = null; S.vorschauN = null; }
    S.tab = el.dataset.tab;
    render();
  },
  async 'app-laden'(el) {
    if (S.installPrompt) { await AKTIONEN.installieren(el); return; }
    blattZeigen(`<div class="blatt-bild">${ICON.runter}</div><h2>So lädst du die App</h2>${installAnleitung()}
      <button class="knopf breit" data-a="blatt-zu">Alles klar</button>`);
  },
  async installieren() {
    const p = S.installPrompt;
    if (!p) return;
    p.prompt();
    try { await p.userChoice; } catch { /* egal */ }
    S.installPrompt = null;
    render();
  },
  'install-weg'() { speicher.set(K.install, true); render(); },
  async teilen() {
    const url = teilLink();
    const text = `${S.daten.name}: Stimm ab, ob du dabei bist, und such dir aus, was du mitbringst.`;
    if (navigator.share) {
      try { await navigator.share({ title: S.daten.name, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); toast('Link kopiert', 'gut'); } catch { prompt('Link zum Kopieren:', url); }
  },
  async 'demo-reset'() {
    if (!confirm('Demo auf den Anfang zurücksetzen?')) return;
    await api.admin(DEMO_CODES.admin, 'gruppe_loeschen');
    Object.values(K).forEach(k => speicher.weg(k));
    location.reload();
  },
  'einrichten-zeigen'() { S.fehler = ''; S.ansicht = 'einrichten'; render(); },
  'code-zeigen'() { S.fehler = ''; S.ansicht = 'code'; render(); },
  'neu-versuchen'() { location.reload(); },
  't-verlegen'(el) { terminSpeichern(lage().t, { datum: el.dataset.datum, abgesagt: false }, `Verlegt auf ${kurzDatum(el.dataset.datum)}`); },
  't-absagen'() { terminSpeichern(lage().t, { abgesagt: true }, 'Termin fällt aus'); },
  't-bleibt'() { const t = lage().t; terminSpeichern(t, { datum: t.datum }, 'Termin bleibt'); },
  't-zurueck'() {
    const t = lage().t;
    terminSpeichern(t, { datum: null, abgesagt: false, frei: false, notiz: '' }, 'Zurückgesetzt');
  },
  async 'rest-verteilen'() {
    const L = lage();
    const ohne = L.dabei.map(a => a.person).filter(p => L.zu.vonPerson[p] === undefined);
    const frei = L.auf.posten.filter((_, i) => L.zu.belegt[i] === null);
    for (let i = ohne.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ohne[i], ohne[j]] = [ohne[j], ohne[i]]; }
    // Wer nach der Günstig-Regel dran ist, bekommt zuerst etwas Teureres
    const teuer = frei.filter(p => !istGuenstig(p.key, S.daten.sachen));
    const billig = frei.filter(p => istGuenstig(p.key, S.daten.sachen));
    ohne.sort((a, b) => Number(L.gesperrt(b)) - Number(L.gesperrt(a)));
    const paare = [];
    for (const p of ohne) {
      const posten = (L.gesperrt(p) ? teuer.shift() || billig.shift() : billig.shift() || teuer.shift());
      if (!posten) break;
      paare.push([p, posten.key]);
    }
    if (!paare.length || !confirm(`${paare.length} ${paare.length === 1 ? 'Person bekommt' : 'Leute bekommen'} zufällig einen freien Posten. Weiter?`)) return;
    await mitLaden(async () => {
      for (const [p, key] of paare) await api.nehmen(S.code, L.t.schluessel, p, key);
    }, `${paare.length} ${paare.length === 1 ? 'Posten' : 'Posten'} verteilt`);
  },
  'vorlage-laden'() {
    if (!confirm('Die Einkaufsliste durch die Startliste ersetzen (Brötchen in Fünferschritten, Mett, Butter, Zwiebeln und Gewürze als günstige Sachen)? Danach noch auf „Änderungen speichern“ tippen.')) return;
    S.entwurf = JSON.parse(JSON.stringify(VORLAGE));
    render();
    toast('Startliste geladen. Prüf die Vorschau und speichere dann.');
  },
  'sache-neu'() {
    S.entwurf.push({ id: 's' + Date.now().toString(36), name: '', einheit: 'Stück', proPerson: 0, fest: 1, schritt: 1, preis: 1, preisMenge: 1, notiz: '' });
    render();
    const felder = document.querySelectorAll('.sache-name');
    felder[felder.length - 1]?.focus();
  },
  'sache-hoch'(el) {
    const i = Number(el.dataset.i);
    [S.entwurf[i - 1], S.entwurf[i]] = [S.entwurf[i], S.entwurf[i - 1]];
    render();
  },
  'sache-weg'(el) {
    const i = Number(el.dataset.i);
    const name = S.entwurf[i].name || 'Diese Sache';
    if (!confirm(`${name} von der Liste nehmen?`)) return;
    S.entwurf.splice(i, 1);
    render();
  },
  async 'sachen-speichern'() {
    const sauber = sachenSauber(S.entwurf);
    const ok = await mitLaden(() => api.admin(S.mod, 'sachen', sauber), 'Einkaufsliste gespeichert');
    if (ok) { S.entwurf = JSON.parse(JSON.stringify(S.daten.sachen)); render(); }
  },
  async 'person-weg'(el) {
    const name = personName(el.dataset.id);
    if (!confirm(`${name} entfernen? Die Antworten von ${name} verschwinden auch.`)) return;
    if (el.dataset.id === S.ich) { S.ich = null; speicher.weg(K.ich); }
    await mitLaden(() => api.admin(S.mod, 'person_loeschen', { id: el.dataset.id }), `${name} entfernt`);
  },
  'mod-form'(el) { S.modFormFuer = el.dataset.id; render(); document.getElementById('mod-pin')?.focus(); },
  'mod-abbrechen'() { S.modFormFuer = null; render(); },
  async 'mod-weg'(el) {
    const name = personName(el.dataset.id);
    if (!confirm(`${name} die Moderator-Rechte entziehen?`)) return;
    await mitLaden(() => api.admin(S.mod, 'mod_entfernen', { id: el.dataset.id }), `${name} ist kein Moderator mehr`);
  },
  abmelden() {
    if (S.daten && S.code !== S.daten.code) { S.code = S.daten.code; speicher.set(K.code, S.code); }
    S.mod = null; S.rolle = null; speicher.weg(K.mod);
    S.ansicht = 'haupt';
    neuLaden(true);
    toast('Abgemeldet');
  },
};

const FORMULARE = {
  async vorschlag(f) {
    if (!S.ich) { toast('Wähl zuerst unter „Tisch“ deinen Namen.'); return; }
    const x = strafeLesen('v');
    const ok = await mitLaden(() => api.strafeVorschlagen(S.code, S.ich, x), 'Vorgeschlagen. Die Moderation schaut drüber.');
    if (ok) { document.querySelector('form[data-form="vorschlag"]')?.reset(); document.getElementById('vorschlag-karte').open = false; }
  },
  async 'strafe-neu'() {
    const x = strafeLesen('n');
    const ok = await mitLaden(() => api.radAdmin(S.mod, 'strafe', x), 'Steht jetzt auf dem Rad');
    if (ok) document.querySelector('form[data-form="strafe-neu"]')?.reset();
  },
  async vergessen() {
    const ids = [...document.querySelectorAll('[data-vergessen]:checked')].map(el => el.dataset.vergessen);
    if (!ids.length) { toast('Wähl mindestens eine Person aus.'); return; }
    const L = lage(S.radTermin);
    const eigen = document.getElementById('rad-grund').value.trim();
    await mitLaden(async () => {
      for (const id of ids) {
        const idx = L.zu.vonPerson[id];
        const grund = eigen || (idx !== undefined ? `${L.auf.posten[idx].text} vergessen` : 'Etwas vergessen');
        await api.radAdmin(S.mod, 'vergessen', { person: id, schluessel: S.radTermin, grund: grund.slice(0, 120) });
      }
    }, ids.length === 1 ? `${personName(ids[0])} muss ans Rad` : `${ids.length} Leute müssen ans Rad`);
  },
  code() {
    const v = document.getElementById('code-feld').value.trim();
    if (!v) return;
    S.code = v;
    speicher.set(K.code, v);
    S.fehler = '';
    S.ansicht = 'laden';
    render();
    neuLaden(true);
  },
  async einrichten() {
    const name = document.getElementById('ein-name').value.trim();
    const code = document.getElementById('ein-code').value.trim();
    const admin = document.getElementById('ein-admin').value;
    try {
      await api.einrichten(name, code, admin, VORLAGE);
    } catch (e) {
      S.fehler = fehlerText(e);
      render();
      return;
    }
    S.code = code; speicher.set(K.code, code);
    S.mod = admin; speicher.set(K.mod, admin);
    S.rolle = 'admin';
    S.ansicht = 'laden';
    await neuLaden(true);
    S.ansicht = 'moderation';
    S.tab = 'leute';
    render();
    toast('Eingerichtet! Trag jetzt die Namen ein.', 'gut');
  },
  async 'login-mod'() {
    const cred = document.getElementById('login-person').value + ':' + document.getElementById('login-pin').value;
    await anmelden(cred);
  },
  async 'login-admin'() {
    await anmelden(document.getElementById('login-admin').value);
  },
  async termin() {
    const t = lage().t;
    const datum = document.getElementById('t-datum').value;
    await terminSpeichern(t, {
      datum: datum && (datum !== t.regulaer || t.festgelegt) ? datum : null,
      abgesagt: document.getElementById('t-abgesagt').checked,
      frei: document.getElementById('t-frei').checked,
      notiz: document.getElementById('t-notiz').value.trim(),
    }, 'Termin gespeichert');
  },
  async 'leute-neu'() {
    const namen = document.getElementById('neue-namen').value.split('\n').map(s => s.trim()).filter(Boolean);
    const vorhanden = new Set(S.daten.personen.map(p => p.name.toLowerCase()));
    const neu = [...new Set(namen)].filter(n => !vorhanden.has(n.toLowerCase())).map(n => n.slice(0, 40));
    if (!neu.length) { toast(namen.length ? 'Die Namen gibt es schon.' : 'Schreib mindestens einen Namen rein.'); return; }
    await mitLaden(async () => {
      for (const name of neu) await api.admin(S.mod, 'person_neu', { name });
    }, neu.length === 1 ? `${neu[0]} hinzugefügt` : `${neu.length} Namen hinzugefügt`);
  },
  async mod(f) {
    const pin = document.getElementById('mod-pin').value;
    const name = personName(f.dataset.id);
    const ok = await mitLaden(() => api.admin(S.mod, 'mod_setzen', { id: f.dataset.id, pin }), `${name} ist Moderator. Sag ${name} die PIN.`);
    if (ok) { S.modFormFuer = null; render(); }
  },
  async einstellungen() {
    const zahl = (id, max) => Math.max(0, Math.min(max, Math.round(zahlLesen(document.getElementById(id).value))));
    await mitLaden(() => api.admin(S.mod, 'einstellungen', {
      name: document.getElementById('e-name').value.trim(),
      einstellungen: {
        ...einst(), tage: zahl('e-tage', 14), uhr: zahl('e-uhr', 23),
        erinnerung: document.getElementById('e-erinnerung').checked,
        erinnerungTage: zahl('e-etage', 14), erinnerungUhr: zahl('e-euhr', 23),
      },
    }), 'Gespeichert');
  },
  async klassencode() {
    const code = document.getElementById('e-code').value.trim();
    if (!confirm('Klassencode wirklich ändern? Der alte Link funktioniert dann nicht mehr.')) return;
    const warKlasse = S.code === S.daten.code;
    try {
      await api.admin(S.mod, 'klassencode', { code });
    } catch (e) { toast(fehlerText(e), 'schlecht'); return; }
    if (warKlasse) { S.code = code; speicher.set(K.code, code); }
    await neuLaden(true);
    toast('Neuer Klassencode gilt. Teil den neuen Link.', 'gut');
  },
  async admincode() {
    const code = document.getElementById('e-admin').value;
    try {
      await api.admin(S.mod, 'admincode', { code });
    } catch (e) { toast(fehlerText(e), 'schlecht'); return; }
    if (S.code === S.mod) { S.code = code; speicher.set(K.code, code); }
    S.mod = code; speicher.set(K.mod, code);
    render();
    toast('Neuer Admin-Code gilt.', 'gut');
  },
};

async function anmelden(cred) {
  try {
    const r = await api.admin(cred, 'pruefen');
    S.mod = cred; S.rolle = r.rolle; S.fehler = '';
    speicher.set(K.mod, cred);
    S.tab = 'termin';
    render();
  } catch (e) {
    S.fehler = e.code === 'falscher_code' ? 'Das passt nicht. Prüf Name und PIN oder den Admin-Code.' : fehlerText(e);
    render();
  }
}

async function personUmbenennen(el) {
  const name = el.value.trim();
  const alt = personName(el.dataset.person);
  if (!name || name === alt) { el.value = alt; return; }
  await mitLaden(() => api.admin(S.mod, 'person_name', { id: el.dataset.person, name }), `Umbenannt in ${name}`);
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled || !AKTIONEN[el.dataset.a]) return;
  e.preventDefault();
  AKTIONEN[el.dataset.a](el);
});

document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]');
  if (!f || !FORMULARE[f.dataset.form]) return;
  e.preventDefault();
  if (!S.busy) FORMULARE[f.dataset.form](f);
});

document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.f !== undefined && el.dataset.i !== undefined && S.entwurf) {
    const s = S.entwurf[Number(el.dataset.i)];
    s[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value;
    listeAuffrischen();
  } else if (el.id === 'vorschau-n') {
    S.vorschauN = el.value;
    listeAuffrischen();
  }
});

async function strafeSpeichern(el) {
  const li = el.closest('[data-strafe]');
  const f = k => li.querySelector(`[data-sf="${k}"]`);
  const alt = S.extra.strafen.find(x => x.id === li.dataset.strafe);
  const x = { id: alt.id, text: f('text').value.replace(/\s+/g, ' ').trim() || alt.text, bild: f('bild').value.trim(), prozent: prozentLesen(f('prozent').value), spass: f('spass').checked };
  const ok = await mitLaden(() => api.radAdmin(S.mod, 'strafe', x), 'Gespeichert');
  if (!ok) render();
}

async function fotoNehmen(el) {
  const datei = el.files?.[0];
  if (!datei) return;
  await mitLaden(async () => {
    const foto = await fotoVerkleinern(datei);
    await api.bildSetzen(S.code, S.ich, null, foto);
    S.av = null;
  }, 'Foto gespeichert');
}

document.addEventListener('change', e => {
  if (e.target.dataset.person) personUmbenennen(e.target);
  else if (e.target.dataset.sf) strafeSpeichern(e.target);
  else if (e.target.id === 'rad-termin') { S.radTermin = e.target.value; render(); }
  else if (e.target.id === 'foto-datei') fotoNehmen(e.target);
});

document.addEventListener('keydown', e => { if (e.key === 'Escape') blattWeg(); });

// ---------- App auf dem Startbildschirm ----------
addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  S.installPrompt = e;
  if (ANSICHTEN_NUTZER.includes(S.ansicht)) render();
});
addEventListener('appinstalled', () => {
  S.installPrompt = null;
  speicher.set(K.install, true);
  if (ANSICHTEN_NUTZER.includes(S.ansicht)) render();
  toast('Die App wird installiert', 'gut');
});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}

// Zum Testen auf dem eigenen Rechner: Zustand in der Konsole erreichbar
if (location.hostname === 'localhost') window.__mb = { S, render, lage };

// ---------- Start ----------
ferienLaden().then(neu => {
  if (neu && S.daten) { termineBerechnen(); if (S.ansicht === 'haupt') render(); }
});

if (!S.code) {
  S.ansicht = 'code';
  render();
} else {
  render();
  neuLaden(true);
}

// Alle 20 Sekunden nachsehen, ob sich etwas getan hat (nur wenn die Seite sichtbar ist)
setInterval(() => {
  if (document.visibilityState !== 'visible' || !ANSICHTEN_NUTZER.includes(S.ansicht) || S.busy || S.dreht || !S.code) return;
  neuLaden();
}, 20000);
// Jede Minute neu zeichnen, damit z. B. Montag 18 Uhr die Liste von selbst erscheint
setInterval(() => { if (S.ansicht === 'haupt' && !S.busy && S.daten) { termineBerechnen(); render(); } }, 60000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && ANSICHTEN_NUTZER.includes(S.ansicht) && S.code && !S.busy && !S.dreht) neuLaden();
});
