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
export { default as altwaldStille } from './altwald-stille.js';
export { default as altwaldBruecke } from './altwald-bruecke.js';
export { default as altwaldErwachen } from './altwald-erwachen.js';
export { default as altwaldVogelrufe } from './altwald-vogelrufe.js';
export { default as altwaldHeimkehr } from './altwald-heimkehr.js';

// D · Spiegelsee
export { default as spiegelseeNachricht } from './spiegelsee-nachricht.js';
export { default as spiegelseeSchleuse } from './spiegelsee-schleuse.js';
export { default as spiegelseeWaechter } from './spiegelsee-waechter.js';
export { default as spiegelseeGlocke } from './spiegelsee-glocke.js';
export { default as spiegelseeHeimkehr } from './spiegelsee-heimkehr.js';

// E · Kammgebirge
export { default as kammgebirgeTiefmine } from './kammgebirge-tiefmine.js';
export { default as kammgebirgeGatter } from './kammgebirge-gatter.js';
export { default as kammgebirgeHerz } from './kammgebirge-herz.js';
export { default as kammgebirgeHeimkehr } from './kammgebirge-heimkehr.js';

// F · Dämmermoor
export { default as daemmermoorRufe } from './daemmermoor-rufe.js';
export { default as daemmermoorIrrlicht } from './daemmermoor-irrlicht.js';
export { default as daemmermoorHeimweg } from './daemmermoor-heimweg.js';
export { default as daemmermoorHeimkehr } from './daemmermoor-heimkehr.js';

// G · Finale
export { default as finaleBallonfahrt } from './finale-ballonfahrt.js';
export { default as finaleWindharfen } from './finale-windharfen.js';
export { default as finaleSturmwaechter } from './finale-sturmwaechter.js';
export { default as finaleVersoehnung } from './finale-versoehnung.js';
export { default as finaleStein } from './finale-stein.js';
export { default as finaleTal } from './finale-tal.js';

// H · Feste im Jahr danach
export { default as festFruehling } from './fest-fruehling.js';
export { default as festSommer } from './fest-sommer.js';
export { default as festHerbst } from './fest-herbst.js';
export { default as festWinter } from './fest-winter.js';

// I · Nebengeschichten der Bewohner
export { default as nebenHedda } from './neben-hedda.js';
export { default as nebenOle } from './neben-ole.js';
export { default as nebenPim } from './neben-pim.js';
export { default as nebenRosweth } from './neben-rosweth.js';
export { default as nebenMira } from './neben-mira.js';
export { default as nebenFabius } from './neben-fabius.js';
export { default as nebenJorin } from './neben-jorin.js';
export { default as nebenJorinHof } from './neben-jorin-hof.js';
export { default as nebenBrannik } from './neben-brannik.js';
export { default as nebenLotte } from './neben-lotte.js';
export { default as nebenAnselm } from './neben-anselm.js';
export { default as nebenGerda } from './neben-gerda.js';
export { default as nebenSelma } from './neben-selma.js';

// Korrektur G25 · Vorhaben des Dorfs
export { default as dorfBild } from './dorf-bild.js';
