// Kleine Bilder für die Sachen auf der Mitbringliste (reines SVG, 48 x 48).
// Gesucht wird nach Wörtern im Namen, damit auch selbst eingetragene Sachen ein Bild bekommen.

const BILDER = [
  [/br[öo]tchen|broetchen|semmel|schrippe/, `<path d="M6 27c0-10 8-16 18-16s18 6 18 16c0 8-7 11-18 11S6 35 6 27z" fill="#d99a4e"/><path d="M10 23c3-6 8-8 14-8s11 2 14 8c-4-3-9-4-14-4s-10 1-14 4z" fill="#ecc084"/><path d="M15 27c5-3 13-3 18 0" fill="none" stroke="#b57632" stroke-width="2" stroke-linecap="round"/>`],
  [/mett|hack/, `<path d="M6 30c0 7 7 10 18 10s18-3 18-10z" fill="#e9e2da"/><path d="M8 30c0-11 7-18 16-18s16 7 16 18c-5 3-27 3-32 0z" fill="#e57068"/><g fill="#fffaf2"><rect x="15" y="20" width="4" height="3" rx="1"/><rect x="24" y="16" width="4" height="3" rx="1"/><rect x="31" y="23" width="4" height="3" rx="1"/><rect x="22" y="25" width="4" height="3" rx="1"/></g>`],
  [/butter|margarine/, `<path d="M6 34h36l-3 5H9z" fill="#d5dde2"/><path d="M10 22l5-6h22l3 6v12H10z" fill="#f7cf55"/><path d="M10 22l5-6h22l3 6z" fill="#ffe58f"/>`],
  [/zwiebel/, `<path d="M24 8c1 4 3 6 6 8 6 4 10 8 10 13 0 8-7 12-16 12S8 37 8 29c0-5 4-9 10-13 3-2 5-4 6-8z" fill="#b77aa8"/><path d="M24 14c-7 5-9 12-8 20M24 14c7 5 9 12 8 20" fill="none" stroke="#8f5482" stroke-width="1.800" stroke-linecap="round"/>`],
  [/gew[üu]rz|gewuerz|salz|pfeffer/, `<path d="M9 22h12l2 18H7z" fill="#f4f1ec" stroke="#cfc6bb" stroke-width="1"/><path d="M9 22c0-6 2-9 6-9s6 3 6 9z" fill="#9aa5ad"/><path d="M27 22h12l2 18H25z" fill="#4a3b34"/><path d="M27 22c0-6 2-9 6-9s6 3 6 9z" fill="#9aa5ad"/>`],
  [/k[äa]se|kaese/, `<path d="M5 30L34 12c5 2 9 8 9 14v12H5z" fill="#f5c64a"/><path d="M5 30h38v8H5z" fill="#e5ab2c"/><circle cx="28" cy="24" r="3" fill="#d89a1e"/><circle cx="36" cy="34" r="2.500" fill="#c98b15"/><circle cx="17" cy="34" r="2" fill="#c98b15"/>`],
  [/gurke/, `<rect x="5" y="17" width="38" height="15" rx="7.500" fill="#7fae55" transform="rotate(-18 24 24)"/><g fill="#5f8f3c"><circle cx="16" cy="27" r="1.500"/><circle cx="25" cy="22" r="1.500"/><circle cx="34" cy="20" r="1.500"/></g>`],
  [/tomate/, `<circle cx="24" cy="27" r="15" fill="#dc4b3e"/><path d="M24 15l-7-3 5 5-2 5 4-4 4 4-2-5 5-5z" fill="#5f8f3c"/>`],
  [/\beier\b|\bei\b|rührei/, `<ellipse cx="24" cy="26" rx="13" ry="16" fill="#f3dfc6"/><ellipse cx="19" cy="20" rx="4" ry="5" fill="#fff6ea"/>`],
  [/kaffee|tee\b|kakao/, `<path d="M10 18h22v13c0 5-4 8-8 8h-6c-4 0-8-3-8-8z" fill="#fff" stroke="#cfc6bb"/><path d="M32 21h4c5 0 5 9 0 9h-4" fill="none" stroke="#cfc6bb" stroke-width="3"/><path d="M12 20h18v3H12z" fill="#6b4426"/><path d="M17 13c-2-3 2-3 0-6M24 13c-2-3 2-3 0-6" fill="none" stroke="#b9aa9b" stroke-width="2" stroke-linecap="round"/>`],
  [/saft|wasser|cola|getr[äa]nk|limo|milch/, `<path d="M19 5h10v7c4 3 6 6 6 11v16c0 2-1 4-4 4H17c-3 0-4-2-4-4V23c0-5 2-8 6-11z" fill="#8fc4ea"/><path d="M13 25h22v9H13z" fill="#fff"/><path d="M18 4h12v4H18z" fill="#c2410c"/>`],
  [/ketchup|senf|so[ßs]e|mayo/, `<path d="M18 16h12l3 8v15c0 2-1 3-3 3H18c-2 0-3-1-3-3V24z" fill="#d9483b"/><path d="M22 5h4l2 11h-8z" fill="#f4f1ec"/><path d="M15 27h18v8H15z" fill="#fff2d8"/>`],
  [/teller|besteck|messer|serviette|becher/, `<circle cx="24" cy="25" r="17" fill="#f4f1ec" stroke="#cfc6bb"/><circle cx="24" cy="25" r="10" fill="none" stroke="#d8cfc4" stroke-width="2"/>`],
  [/kuchen|torte|muffin|s[üu]ß/, `<path d="M6 24h36v15H6z" fill="#e9b876"/><path d="M6 24c0-6 8-9 18-9s18 3 18 9c-3 5-6 0-9 4-3-4-6 4-9 0-3 4-6-4-9 0-3-4-6 1-9-4z" fill="#f7b0b5"/><circle cx="24" cy="12" r="4" fill="#d1324a"/>`],
];
const KORB = `<path d="M6 22h36l-4 18H10z" fill="#c98743"/><path d="M12 22c0-9 5-14 12-14s12 5 12 14" fill="none" stroke="#a5622a" stroke-width="3"/><path d="M9 28h30M11 34h26" stroke="#a5622a" stroke-width="1.800"/>`;

export function sachBild(name, id = '') {
  const t = (name + ' ' + id).toLowerCase();
  const treffer = BILDER.find(([muster]) => muster.test(t));
  return `<svg class="sach" viewBox="0 0 48 48" aria-hidden="true">${treffer ? treffer[1] : KORB}</svg>`;
}

// Ein Posten kann aus mehreren Sachen bestehen
export const postenBild = teile => `<span class="sachen-bild">${teile.map(x => sachBild(x.name, x.id)).join('')}</span>`;
