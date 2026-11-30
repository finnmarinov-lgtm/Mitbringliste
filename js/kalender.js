// Kalenderdatei mit den kommenden Terminen und Erinnerungen, für Geräte ohne Benachrichtigungen
// (z. B. iPhone im Browser). Erinnert wird eine Woche vorher und am Tag vorher, jeweils um 10 Uhr.

const tag = s => s.replaceAll('-', '');
function folgetag(s) {
  const d = new Date(s + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
const maskieren = s => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');

// liste: Termine aus termine(), abgesagte und ungeklärte Ferientermine bleiben draußen
export function kalenderText(liste, heute, link) {
  const ereignis = t => [
    'BEGIN:VEVENT', `UID:mmm-${t.schluessel}@mitbringliste`, `DTSTAMP:${tag(heute)}T000000Z`,
    `DTSTART;VALUE=DATE:${tag(t.datum)}`, `DTEND;VALUE=DATE:${tag(folgetag(t.datum))}`,
    'SUMMARY:MMM – Monatlicher Mett-Mittwoch', `DESCRIPTION:${maskieren('Abstimmen und aussuchen: ' + link)}`, `URL:${link}`,
    // Ganztägig ab 0 Uhr gerechnet: 6 Tage 14 Stunden vorher = eine Woche vorher um 10 Uhr
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:In einer Woche ist MMM. Melde dich an!', 'TRIGGER:-P6DT14H', 'END:VALARM',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Morgen ist MMM!', 'TRIGGER:-PT14H', 'END:VALARM',
    'END:VEVENT',
  ];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MMM//Mitbringliste//DE', 'CALSCALE:GREGORIAN',
    ...liste.filter(t => t.datum >= heute && !t.abgesagt && !t.grund).flatMap(ereignis), 'END:VCALENDAR', ''].join('\r\n');
}
