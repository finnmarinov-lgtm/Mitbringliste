// Startliste beim Einrichten (Preise von Finn, Gewürze geschätzt; in der App änderbar).
// proPerson: Menge pro Person · fest: Menge unabhängig von der Personenzahl
// schritt: in welchen Schritten man die Sache aufteilen kann · preis: € pro preisMenge
// guenstig: wer das hatte, nimmt beim nächsten Mal etwas Teureres
// zusatz: gehört zu keinem Posten, jemand bringt es zusätzlich zu seinem Posten mit (z. B. Besteck)
export const VORLAGE = [
  { id: 'broetchen', name: 'Brötchen', einheit: 'Stück', proPerson: 3, fest: 0, schritt: 5, preis: 2, preisMenge: 10, notiz: '' },
  { id: 'mett', name: 'Mett', einheit: 'g', proPerson: 300, fest: 0, schritt: 50, preis: 1, preisMenge: 100, notiz: '' },
  { id: 'butter', name: 'Butter', einheit: 'Block/Blöcke', proPerson: 0, fest: 2, schritt: 1, preis: 2, preisMenge: 1, notiz: '' },
  { id: 'zwiebeln', name: 'Zwiebeln', einheit: 'Sack/Säcke', proPerson: 0, fest: 1, schritt: 1, preis: 2, preisMenge: 1, notiz: 'schon geschnitten', guenstig: true },
  { id: 'gewuerze', name: 'Gewürze', einheit: 'Stück', proPerson: 0, fest: 1, schritt: 1, preis: 2.00, preisMenge: 1, notiz: '', guenstig: true },
];

// Liste kommt 2 Tage vorher um 18 Uhr, Erinnerung 1 Tag vorher um 18 Uhr,
// dazu fest um 10 Uhr: eine Woche vorher "In einer Woche ist MMM" (wocheUhr) und am Tag vorher
// "Morgen ist MMM" (vortagUhr), beides nicht in der App einstellbar
export const EINSTELLUNGEN = { tage: 2, uhr: 18, erinnerung: true, erinnerungTage: 1, erinnerungUhr: 18, vortagUhr: 10, wocheUhr: 10 };

// Startstrafen fürs Bestrafungsrad (in der App änderbar). prozent: Wahrscheinlichkeit, spass: nur zum Lachen
export const STRAFEN = [
  { text: 'Nach dem MMM alle Tische abwischen', bild: '🧽', prozent: 20, spass: false },
  { text: 'Beim nächsten Mal Butter und Gewürze extra mitbringen', bild: '🧈', prozent: 15, spass: false },
  { text: 'Einen Kuchen für alle mitbringen', bild: '🍰', prozent: 10, spass: false },
  { text: 'Drei Leuten ein Mettbrötchen schmieren', bild: '🥯', prozent: 15, spass: false },
  { text: 'Ein Gedicht über Mett vortragen (mindestens vier Zeilen)', bild: '📜', prozent: 12, spass: true },
  { text: 'Zehn Hampelmänner vor allen', bild: '🤸', prozent: 12, spass: true },
  { text: 'Grunzen, sobald jemand „Mett“ sagt', bild: '🐷', prozent: 11, spass: true },
  { text: 'Glück gehabt, diesmal keine Strafe', bild: '🍀', prozent: 5, spass: true },
];
