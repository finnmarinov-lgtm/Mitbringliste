// Verschickt die fälligen Erinnerungen. Läuft als GitHub-Auftrag alle 30 Minuten (.github/workflows/erinnerung.yml).
// Aufruf: TZ=Europe/Berlin MB_GEHEIM=... VAPID_PRIVATE=... node erinnerung/senden.js
//   --probe       nur anzeigen, was verschickt würde (nichts senden, nichts merken)
//   MB_WARTEN=true  danach warten, wenn bald wieder etwas fällig ist (siehe unten)
//   MB_TEST=true  eine Testnachricht an alle angemeldeten Geräte schicken
// Achtung: Die Protokolle öffentlicher Repositories kann jeder lesen, deshalb nur Zahlen ausgeben, keine Namen.
import webpush from 'web-push';
import { SB } from '../js/api.js';
import { VAPID_PUBLIC } from '../js/push-schluessel.js';
import { planen, naechsteFaelligkeit, ADRESSE } from './planen.js';
import { appendFileSync } from 'node:fs';

const PROBE = process.argv.includes('--probe');
const TEST = process.env.MB_TEST === 'true';
const GEHEIM = process.env.MB_GEHEIM;
if (!GEHEIM) { console.log('Erinnerungen sind noch nicht eingerichtet (MB_GEHEIM fehlt).'); process.exit(0); }

async function rpc(fn, body) {
  const res = await fetch(`${SB.url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SB.key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${fn}: HTTP ${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

// Eine Nachricht an ein Gerät: 'ok', 'weg' (abgemeldet) oder 'fehler'
async function schicken(abo, nachricht) {
  try {
    await webpush.sendNotification(
      { endpoint: abo.endpoint, keys: { p256dh: abo.p256dh, auth: abo.auth } },
      JSON.stringify(nachricht),
      { TTL: 6 * 3600, urgency: 'high' },
    );
    return 'ok';
  } catch (err) {
    // 404/410: Das Gerät hat die Erinnerungen abbestellt oder die App gelöscht
    if (err.statusCode === 404 || err.statusCode === 410) return 'weg';
    console.log(`  Versand fehlgeschlagen: HTTP ${err.statusCode || '-'}`);
    return 'fehler';
  }
}

const jetztZeit = () => (process.env.MB_JETZT ? new Date(process.env.MB_JETZT) : new Date());
async function laden() {
  const gruppen = await rpc('mb_versand_daten', { p_geheim: GEHEIM });
  // Eingefrorene Listen (supabase-frost.sql); ohne diesen SQL-Block gibt es keine
  let frost = [];
  try { frost = await rpc('mb_versand_frost', { p_geheim: GEHEIM }); } catch (e) { if (!/HTTP 404/.test(e.message)) throw e; }
  // Zusatz-Sachen (supabase-zusatz.sql); ohne diesen SQL-Block gibt es keine
  let zusatz = [];
  try { zusatz = await rpc('mb_versand_zusatz', { p_geheim: GEHEIM }); } catch (e) { if (!/HTTP 404/.test(e.message)) throw e; }
  return gruppen.map(g => ({ ...g, frost: frost.filter(f => f.gruppe === g.id), zusatz: zusatz.filter(z => z.gruppe === g.id) }));
}
if (!PROBE && process.env.VAPID_PRIVATE) webpush.setVapidDetails(ADRESSE, VAPID_PUBLIC, process.env.VAPID_PRIVATE);

// Alles verschicken, was gerade fällig ist. Gibt die Listen zurück.
async function lauf() {
  const jetzt = jetztZeit();
  const gruppen = await laden();
  const plan = gruppen.flatMap(g => planen(g, jetzt));
  console.log(`${jetzt.toString().slice(0, 21)}: ${gruppen.length} Liste(n) mit Erinnerungen, ${plan.length} fällig`);

  if (PROBE) {
    for (const e of plan) {
      const g = gruppen.find(x => x.id === e.gruppe);
      const name = g.personen.find(p => p.id === e.person)?.name;
      console.log(`  ${e.gruppe} · ${name} · ${e.arten.join('+')} · ${e.abos.length} Gerät(e)\n    ${e.titel}\n    ${e.text}`);
    }
    return gruppen;
  }
  if (!plan.length && !TEST) return gruppen;
  if (!process.env.VAPID_PRIVATE) { console.error('VAPID_PRIVATE fehlt'); process.exit(1); }

  const gesendet = [], abgelaufen = [];
  const zaehler = { ok: 0, weg: 0, fehler: 0 };

  if (TEST) {
    for (const g of gruppen) {
      for (const abo of g.abos) {
        const r = await schicken(abo, {
          titel: 'Test: Erinnerungen funktionieren',
          text: `${g.name}: So sieht eine Erinnerung aus. Tipp drauf, dann öffnet sich die App.`,
          url: ADRESSE + (g.id !== 'standard' ? '?g=' + encodeURIComponent(g.id) : ''), tag: 'test',
        });
        zaehler[r]++;
        if (r === 'weg') abgelaufen.push(abo.endpoint);
      }
    }
  } else {
    for (const e of plan) {
      let angekommen = false;
      for (const abo of e.abos) {
        const r = await schicken(abo, { titel: e.titel, text: e.text, url: e.url, tag: `${e.schluessel}-${e.art}` });
        zaehler[r]++;
        if (r === 'ok') angekommen = true;
        if (r === 'weg') abgelaufen.push(abo.endpoint);
      }
      // Nur merken, wenn es angekommen ist; sonst wird es beim nächsten Lauf nochmal versucht
      if (angekommen) for (const art of e.arten) gesendet.push({ gruppe: e.gruppe, schluessel: e.schluessel, person: e.person, art });
    }
  }
  await rpc('mb_versand_merken', { p_geheim: GEHEIM, p_gesendet: gesendet, p_abgelaufen: abgelaufen });
  console.log(`${TEST ? 'Test: ' : ''}${zaehler.ok} zugestellt, ${zaehler.weg} abgemeldete Geräte entfernt, ${zaehler.fehler} Fehler`);
  if (zaehler.fehler && !zaehler.ok) process.exitCode = 1;
  return gruppen;
}

// GitHub startet geplante Aufträge oft viele Stunden zu spät. Damit die Nachrichten trotzdem pünktlich kommen,
// wartet der Auftrag, wenn in den nächsten 13 Stunden etwas fällig wird. Ein Auftrag darf höchstens 6 Stunden
// laufen, deshalb gibt er nach 5 Stunden an einen neuen weiter (Ausgabe weiter=true, siehe erinnerung.yml).
const VORLAUF = 13 * 3600e3, HOECHSTENS = 5 * 3600e3;
const ende = Date.now() + HOECHSTENS;
for (;;) {
  const gruppen = await lauf();
  if (process.env.MB_WARTEN !== 'true' || PROBE || TEST) break;
  const jetzt = new Date();
  const naechste = naechsteFaelligkeit(gruppen, jetzt);
  if (!naechste || naechste - jetzt > VORLAUF) { console.log(`In den nächsten Stunden nichts fällig. Nächste Fälligkeit: ${naechste ? naechste.toString().slice(0, 21) : 'keine'}`); break; }
  const bis = Math.min(naechste.getTime() + 5000, ende);
  console.log(`Nächste Fälligkeit ${naechste.toString().slice(0, 21)}, warte ${Math.round((bis - jetzt) / 60000)} Minuten.`);
  await new Promise(r => setTimeout(r, Math.max(0, bis - jetzt)));
  if (Date.now() >= ende) {
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'weiter=true\n');
    console.log('Gebe an einen neuen Auftrag weiter.');
    break;
  }
}
