// index.js — Glimmertal: alle Szenen des Spiels, eine Zeile je Datei. Anleitung: plan/glimmertal/szene-schreiben.md, Vertrag: technik.md 17.
//
// Eine Szene anmelden: unter ihrer Stufe eine Zeile `export { default as name } from './datei.js';` und dieselbe Datei im Store-Katalog
// (catalog/spiele.js · parts, unter derselben Stufe). Die Reihenfolge der Zeilen ist ohne Bedeutung, es zählen order und id.

// B · Vorlagen und Prolog
export { default as gabe } from './gabe.js';
export { default as gebiet } from './gebiet.js';
export { default as umarmung } from './umarmung.js';
export { default as absturz } from './absturz.js';
export { default as empfang } from './empfang.js';
export { default as glimmstein } from './glimmstein.js';
export { default as lindhain } from './lindhain.js';

// C · Altwald

// D · Spiegelsee

// E · Kammgebirge

// F · Dämmermoor

// G · Finale
export { default as finaleBallonfahrt } from './finale-ballonfahrt.js';
export { default as finaleWindharfen } from './finale-windharfen.js';
export { default as finaleSturmwaechter } from './finale-sturmwaechter.js';
export { default as finaleVersoehnung } from './finale-versoehnung.js';
export { default as finaleStein } from './finale-stein.js';
export { default as finaleTal } from './finale-tal.js';

// H · Feste im Jahr danach

// I · Nebengeschichten der Bewohner
