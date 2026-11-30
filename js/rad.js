// Bestrafungsrad: Anteile, Zeichnung und Drehwinkel (reine Logik, auch für die Tests).
// Die Prozentzahlen dürfen zusammen mehr oder weniger als 100 ergeben, sie werden dann umgerechnet.

const FARBEN = ['#d9584f', '#e8b04b', '#7aa35a', '#b9749f', '#5a93b8', '#c98743', '#e58a7c', '#8b7bbf', '#4f9d8d', '#f0cf6a'];

export function anteile(strafen) {
  const aktiv = strafen.filter(s => s.aktiv);
  const summe = aktiv.reduce((n, s) => n + s.prozent, 0);
  let von = 0;
  return aktiv.map((s, i) => {
    const anteil = s.prozent / summe;
    // Das letzte Feld darf nicht dieselbe Farbe haben wie das erste (sie liegen nebeneinander)
    let farbe = FARBEN[i % FARBEN.length];
    if (i && i === aktiv.length - 1 && i % FARBEN.length === 0) farbe = FARBEN[4];
    const feld = { ...s, anteil, von, bis: von + anteil, farbe };
    von += anteil;
    return feld;
  });
}

export const prozentText = a => {
  const p = a * 100;
  return (p >= 10 || Math.abs(p - Math.round(p)) < .05 ? Math.round(p) : p.toFixed(1).replace('.', ',')) + ' %';
};

// Gewichtet auslosen (für das Probedrehen und den Demo-Modus; echte Drehs lost die Datenbank aus)
export function auslosen(felder, zufall = Math.random()) {
  return felder.find(f => zufall < f.bis) || felder[felder.length - 1];
}

// Winkel, um den das Rad gedreht wird, damit der Zeiger oben auf das Feld zeigt.
// streuung 0..1: wo im Feld der Zeiger stehen bleibt (nicht genau am Rand)
export function zielWinkel(feld, bisher = 0, runden = 6, streuung = Math.random()) {
  const mitte = feld.von + (feld.bis - feld.von) * (.12 + .76 * streuung);
  const ziel = 360 - mitte * 360;
  const start = Math.ceil(bisher / 360) * 360;
  return start + runden * 360 + ziel;
}

// Welches Feld liegt bei diesem Winkel oben am Zeiger?
export function feldBei(felder, winkel) {
  const p = ((360 - (winkel % 360)) % 360) / 360;
  return felder.find(f => p >= f.von && p < f.bis) || felder[felder.length - 1];
}

const punkt = (a, r) => [100 + r * Math.sin(a * 2 * Math.PI), 100 - r * Math.cos(a * 2 * Math.PI)].map(x => x.toFixed(2)).join(' ');

export function radSvg(felder, esc) {
  const teile = felder.map(f => {
    const pfad = felder.length === 1
      ? '<circle cx="100" cy="100" r="94"'
      : `<path d="M100 100L${punkt(f.von, 94)}A94 94 0 ${f.anteil > .5 ? 1 : 0} 1 ${punkt(f.bis, 94)}Z"`;
    const m = (f.von + f.bis) / 2;
    const groesse = Math.max(9, Math.min(22, 9 + f.anteil * 90));
    const [x, y] = punkt(m, 70).split(' ');
    return `${pfad} fill="${f.farbe}" stroke="#fff8ee" stroke-width="1.5"/>
      <text x="${x}" y="${y}" font-size="${groesse}" text-anchor="middle" dominant-baseline="central" transform="rotate(${(m * 360).toFixed(1)} ${x} ${y})">${esc(f.bild || (f.spass ? '🎭' : '❗'))}</text>`;
  }).join('');
  return `<svg class="rad" viewBox="0 0 200 200" role="img" aria-label="Bestrafungsrad mit ${felder.length} Feldern">
    <circle cx="100" cy="100" r="99" fill="#a5622a"/><circle cx="100" cy="100" r="96" fill="#d99a4e"/>
    <g class="rad-dreh">${teile}
      <circle cx="100" cy="100" r="21" fill="#f6dcaa" stroke="#a5622a" stroke-width="3"/>
      <path d="M87 103c0-8 6-14 13-14s13 6 13 14c-4 2-22 2-26 0z" fill="#e0665d"/><path d="M87 104c0 6 5 8 13 8s13-2 13-8z" fill="#c07a3a"/>
      <g fill="#fffaf2"><circle cx="95" cy="97" r="1.500"/><circle cx="102" cy="94" r="1.500"/><circle cx="106" cy="100" r="1.500"/><circle cx="99" cy="101" r="1.500"/></g>
    </g></svg>`;
}
