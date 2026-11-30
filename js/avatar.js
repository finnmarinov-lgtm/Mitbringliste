// Profilbilder: aus Teilen zusammengebaute Frühstücksköpfe (reines SVG, 100 x 100).
// Gespeichert wird nur die Auswahl, z. B. { kopf: 'igel', farbe: 'gruen', augen: 'punkte', mund: 'lachen', extra: 'krone' }.
// Wer sich noch keins gebaut hat, bekommt eins, das fest zu seiner ID gehört.

const S = '#3b2417'; // Striche
const strich = (d, b = 3) => `<path d="${d}" fill="none" stroke="${S}" stroke-width="${b}" stroke-linecap="round" stroke-linejoin="round"/>`;

const FARBEN = {
  butter: '#ffd97a', apricot: '#ffb98a', rosa: '#f7b0b5', flieder: '#cdbcf2',
  himmel: '#a9d4f5', minze: '#a8e0c4', gruen: '#c3db8c', creme: '#efdcc2',
};

// Jeder Kopf ist um (50, 58) herum gezeichnet, Augen liegen bei y = 54, der Mund bei y = 66
const KOEPFE = {
  broetchen: `<path d="M18 60C18 38 32 28 50 28s32 10 32 32c0 20-14 27-32 27S18 80 18 60z" fill="#d99a4e"/>
    <path d="M24 50c4-13 14-18 26-18s22 5 26 18c-7-7-16-10-26-10s-19 3-26 10z" fill="#e9b876"/>
    <path d="M36 38c8-5 20-5 28 0" fill="none" stroke="#b57632" stroke-width="3" stroke-linecap="round"/>`,
  mett: `<path d="M17 66c0 15 13 21 33 21s33-6 33-21z" fill="#c98743"/><ellipse cx="50" cy="66" rx="33" ry="7" fill="#f6dcaa"/>
    <path d="M19 67c1-22 14-37 31-37s30 15 31 37c-9 4-53 4-62 0z" fill="#e57068"/>
    <g fill="#fffaf2"><rect x="33" y="38" width="7" height="5" rx="1.5" transform="rotate(-18 36 40)"/><rect x="56" y="35" width="7" height="5" rx="1.5" transform="rotate(22 59 37)"/><rect x="67" y="50" width="7" height="5" rx="1.5" transform="rotate(-12 70 52)"/><rect x="25" y="55" width="7" height="5" rx="1.5" transform="rotate(14 28 57)"/></g>`,
  igel: `<path d="M14 62l5-8-3-9 9-3 1-10 9 2 5-9 8 5 8-6 6 8 10-2 1 10 9 4-3 9 6 8-7 7c-4 12-15 18-28 18s-25-6-29-17z" fill="#d8625a"/>
    <ellipse cx="50" cy="64" rx="26" ry="22" fill="#f6cda4"/>
    <g fill="#fffaf2"><circle cx="30" cy="40" r="2.4"/><circle cx="45" cy="33" r="2.4"/><circle cx="62" cy="35" r="2.4"/><circle cx="73" cy="46" r="2.4"/></g>`,
  schwein: `<path d="M24 42c-5-9-3-16 2-18 6 1 12 5 15 11zM76 42c5-9 3-16-2-18-6 1-12 5-15 11z" fill="#e88f98"/>
    <ellipse cx="50" cy="58" rx="33" ry="29" fill="#f5aab0"/>`,
  zwiebel: `<path d="M50 20c2 8 6 12 12 16 12 7 20 15 20 27 0 15-13 24-32 24s-32-9-32-24c0-12 8-20 20-27 6-4 10-8 12-16z" fill="#b77aa8"/>
    <path d="M50 30c-14 10-20 22-18 38M50 30c14 10 20 22 18 38" fill="none" stroke="#9a5d8c" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M50 22c-2-6-6-8-9-9m9 9c2-6 6-8 9-9" fill="none" stroke="#6f9a4a" stroke-width="3.5" stroke-linecap="round"/>`,
  butter: `<path d="M18 42l10-12h50l6 12v40c0 3-2 5-5 5H23c-3 0-5-2-5-5z" fill="#f7cf55"/><path d="M18 42l10-12h50l6 12z" fill="#ffe58f"/>`,
  gurke: `<rect x="26" y="20" width="48" height="68" rx="24" fill="#7fae55"/><g fill="#5f8f3c"><circle cx="36" cy="34" r="2.6"/><circle cx="64" cy="31" r="2.6"/><circle cx="67" cy="78" r="2.6"/><circle cx="34" cy="76" r="2.6"/><circle cx="50" cy="27" r="2.6"/></g>`,
  salz: `<path d="M28 36h44l5 46c0 3-2 5-5 5H28c-3 0-5-2-5-5z" fill="#f4f1ec"/><path d="M28 38c0-13 9-19 22-19s22 6 22 19z" fill="#9aa5ad"/>
    <g fill="#5d676e"><circle cx="42" cy="29" r="2.2"/><circle cx="50" cy="26" r="2.2"/><circle cx="58" cy="29" r="2.2"/></g>`,
};

const AUGEN = {
  punkte: `<circle cx="39" cy="54" r="4" fill="${S}"/><circle cx="61" cy="54" r="4" fill="${S}"/>`,
  gross: `<circle cx="38" cy="53" r="8" fill="#fff"/><circle cx="62" cy="53" r="8" fill="#fff"/><circle cx="39.5" cy="54" r="4" fill="${S}"/><circle cx="60.5" cy="54" r="4" fill="${S}"/>`,
  froh: strich('M33 56c2-6 9-6 11 0M56 56c2-6 9-6 11 0', 3.4),
  zwinker: `<circle cx="39" cy="54" r="4" fill="${S}"/>${strich('M55 55c4-3 8-3 12 0', 3.4)}`,
  muede: `<path d="M31 52h15a7.5 7.5 0 01-15 0zM54 52h15a7.5 7.5 0 01-15 0z" fill="#fff"/><circle cx="38.5" cy="55" r="3.2" fill="${S}"/><circle cx="61.5" cy="55" r="3.2" fill="${S}"/>${strich('M30 52h17M53 52h17', 3)}`,
  herz: `<path d="M38 60c-6-4-8-7-8-10 0-4 5-5 8-1 3-4 8-3 8 1 0 3-2 6-8 10zM62 60c-6-4-8-7-8-10 0-4 5-5 8-1 3-4 8-3 8 1 0 3-2 6-8 10z" fill="#d1324a"/>`,
  brille: `<circle cx="39" cy="54" r="3.4" fill="${S}"/><circle cx="61" cy="54" r="3.4" fill="${S}"/><g fill="none" stroke="${S}" stroke-width="2.6"><circle cx="38" cy="54" r="9.5"/><circle cx="62" cy="54" r="9.5"/><path d="M47.500 53c2-2 3-2 5 0"/></g>`,
  cool: `<path d="M27 47h46v4c0 8-4 12-10 12-7 0-9-5-11-11h-4c-2 6-4 11-11 11-6 0-10-4-10-12z" fill="#23201e"/><path d="M32 50l6 0-4 7z" fill="#6b6662"/>`,
};

const MUENDER = {
  lachen: strich('M39 66c5 8 17 8 22 0', 3.4),
  offen: `<path d="M38 65h24c0 10-5 15-12 15s-12-5-12-15z" fill="#7a1f24"/><path d="M43 76c3-4 11-4 14 0-2 3-4 4-7 4s-5-1-7-4z" fill="#ee8a8a"/>`,
  zunge: `${strich('M38 67h24', 3.4)}<path d="M48 68h12v7a6 6 0 01-12 0z" fill="#ee8a8a"/>`,
  schief: strich('M42 71c7 1 12-1 17-6', 3.4),
  ernst: strich('M42 70h16', 3.4),
  staunen: `<ellipse cx="50" cy="71" rx="5" ry="6.500" fill="#7a1f24"/>`,
  zahn: `<path d="M38 66h24c-1 8-5 11-12 11s-11-3-12-11z" fill="#fff" stroke="${S}" stroke-width="2.6" stroke-linejoin="round"/><path d="M50 66v11M44 66v9M56 66v9" stroke="${S}" stroke-width="1.6"/>`,
  bart: `<path d="M50 67c-3-4-9-4-12 0-2 3-6 3-9 1 2 7 14 9 21 2 7 7 19 5 21-2-3 2-7 2-9-1-3-4-9-4-12 0z" fill="#5a3722"/>`,
};

const EXTRAS = {
  nichts: '',
  koch: `<path d="M32 33V21c-8 0-9-11-1-12 2-7 12-9 19-5 7-4 17-2 19 5 8 1 7 12-1 12v12z" fill="#fff" stroke="#d8cfc4" stroke-width="2"/><path d="M32 28h36" stroke="#d8cfc4" stroke-width="2"/>`,
  krone: `<path d="M29 32l-4-21 13 9 12-14 12 14 13-9-4 21z" fill="#f2b632" stroke="#b87a12" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="25" r="3" fill="#d1324a"/>`,
  party: `<path d="M50 1l16 32H34z" fill="#5b8def"/><path d="M44 13l14 5M39 23l22 7" stroke="#ffe58f" stroke-width="4"/><circle cx="50" cy="4" r="5" fill="#f25c8a"/>`,
  kappe: `<path d="M24 34c1-15 11-23 26-23s25 8 26 23z" fill="#c2410c"/><path d="M48 34h42c2-5-4-8-14-8z" fill="#8f2f08"/>`,
  schleife: `<path d="M50 24L32 14c-4 5-4 14 0 19zM50 24l18-10c4 5 4 14 0 19z" fill="#e0457b"/><circle cx="50" cy="24" r="5" fill="#b92c5f"/>`,
  petersilie: `<path d="M50 34V20" stroke="#4d7d33" stroke-width="3.500"/><g fill="#6fa64a"><circle cx="42" cy="17" r="8"/><circle cx="58" cy="17" r="8"/><circle cx="50" cy="10" r="8"/></g>`,
  kopfhoerer: `<path d="M20 58C18 34 32 22 50 22s32 12 30 36" fill="none" stroke="#2b2b33" stroke-width="5"/><rect x="11" y="50" width="13" height="22" rx="6" fill="#2b2b33"/><rect x="76" y="50" width="13" height="22" rx="6" fill="#2b2b33"/>`,
};

const ALLE = { kopf: KOEPFE, farbe: FARBEN, augen: AUGEN, mund: MUENDER, extra: EXTRAS };
export const REIHEN = [['kopf', 'Kopf'], ['augen', 'Augen'], ['mund', 'Mund'], ['extra', 'Auf dem Kopf'], ['farbe', 'Farbe']];
export const auswahl = teil => Object.keys(ALLE[teil]);

const NAMEN = {
  broetchen: 'Brötchen', mett: 'Mettbrötchen', igel: 'Mettigel', schwein: 'Schwein', zwiebel: 'Zwiebel', butter: 'Butter', gurke: 'Gurke', salz: 'Salzstreuer',
  punkte: 'Punkte', gross: 'Große Augen', froh: 'Froh', zwinker: 'Zwinkern', muede: 'Müde', herz: 'Herzen', brille: 'Brille', cool: 'Sonnenbrille',
  lachen: 'Lächeln', offen: 'Lachen', zunge: 'Zunge raus', schief: 'Schief', ernst: 'Ernst', staunen: 'Staunen', zahn: 'Zähne', bart: 'Schnurrbart',
  nichts: 'Nichts', koch: 'Kochmütze', krone: 'Krone', party: 'Partyhut', kappe: 'Kappe', schleife: 'Schleife', petersilie: 'Petersilie', kopfhoerer: 'Kopfhörer',
  apricot: 'Aprikose', rosa: 'Rosa', flieder: 'Flieder', himmel: 'Hellblau', minze: 'Minze', gruen: 'Grün', creme: 'Creme',
};
export const teilName = (teil, k) => (teil === 'farbe' && k === 'butter' ? 'Buttergelb' : NAMEN[k] || k);

// Nur bekannte Teile durchlassen (die Auswahl kommt aus der Datenbank)
export function sauber(a, ersatz) {
  const r = {};
  for (const teil of Object.keys(ALLE)) r[teil] = a && Object.hasOwn(ALLE[teil], a[teil]) ? a[teil] : ersatz[teil];
  return r;
}

// Festes Bild für eine ID
export function standard(id) {
  let h = 2166136261;
  for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const r = {};
  for (const teil of Object.keys(ALLE)) {
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    const k = auswahl(teil);
    r[teil] = k[(h >>> 8) % k.length];
  }
  return r;
}

export function zufall() {
  const r = {};
  for (const teil of Object.keys(ALLE)) { const k = auswahl(teil); r[teil] = k[Math.floor(Math.random() * k.length)]; }
  return r;
}

export function avatarSvg(a) {
  // Schweinerüssel unter dem Mund, damit man ihn bei jedem Mund erkennt
  const ruessel = a.kopf === 'schwein' ? '<ellipse cx="50" cy="62" rx="9" ry="6" fill="#e88f98"/><circle cx="46.500" cy="62" r="1.800" fill="#b85c68"/><circle cx="53.500" cy="62" r="1.800" fill="#b85c68"/>' : '';
  const mund = a.kopf === 'schwein' ? `<g transform="translate(0 6)">${MUENDER[a.mund]}</g>` : MUENDER[a.mund];
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${FARBEN[a.farbe]}"/>${KOEPFE[a.kopf]}${ruessel}${mund}${AUGEN[a.augen]}${EXTRAS[a.extra]}</svg>`;
}

// Foto auf ein Quadrat zuschneiden und verkleinern, Ergebnis als data:image/jpeg
export async function fotoVerkleinern(datei, kante = 192) {
  const url = URL.createObjectURL(datei);
  try {
    const img = new Image();
    await new Promise((ja, nein) => { img.onload = ja; img.onerror = () => nein(new Error('kein_bild')); img.src = url; });
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    if (!s) throw new Error('kein_bild');
    const c = document.createElement('canvas');
    c.width = c.height = kante;
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, kante, kante);
    x.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, kante, kante);
    for (const q of [.82, .7, .55, .4]) {
      const d = c.toDataURL('image/jpeg', q);
      if (d.length <= 40000) return d;
    }
    throw new Error('foto_zu_gross');
  } finally {
    URL.revokeObjectURL(url);
  }
}
