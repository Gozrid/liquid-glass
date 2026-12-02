// invite.js — Glimmertal: Einladung und Antwort als einzeilige Codes für den Messenger. Rein: Browser und Node. Eigentümer: N.
//
// Aufbau:  GLIM<Fassung>-<E|A>-<Einladungs-ID>-<d|j><Inhalt>=
//   Fassung = Protokollfassung aus ../versions.js · E = Einladung, A = Antwort · ID = 8 Zeichen [a-z0-9]
//   d = deflate-raw gepackt, j = ungepackt · Inhalt = base64url von JSON { i: ID, s: Verbindungsbeschreibung (SDP) }
//   Das „=“ am Ende zeigt, dass der Code vollständig kopiert wurde. Die SDP enthält alle gesammelten ICE-Kandidaten.
//   Wiederkehrende SDP-Stücke werden vor dem Packen durch je ein Zeichen ersetzt (verlustfrei, Verfahren wie Sperrzone).
//
// Öffentliche Schnittstelle:
//   newInviteId() → String
//   encodeCode({ kind: 'invite' | 'answer', id, sdp }) → Promise<String>
//   decodeCode(text, { expect: 'invite' | 'answer' }) → Promise<{ kind, id, version, sdp }>   wirft NetError
//   peekCode(text) → { version, kind, id } oder null           Kopf lesen, ohne zu entpacken
//   matchAnswer(answer, inviteId)                              wirft NetError 'mismatch', wenn die Antwort zu einer anderen Einladung gehört
// Fehlercodes: empty, foreign, broken, version, kind, mismatch – jeweils mit verständlicher deutscher Meldung.

import { VERSIONS, SUPPORTED } from '../versions.js';
import { netError } from './protocol.js';

const KIND_LETTER = { invite: 'E', answer: 'A' };
const LETTER_KIND = { E: 'invite', A: 'answer' };
const CODE_RE = /GLIM(\d{1,3})-([A-Z])-([a-z0-9]{4,16})-([dj])([A-Za-z0-9_-]+)(=?)/;
const HEAD_RE = /GLIM(\d{1,3})-([A-Z])-([a-z0-9]{4,16})-/;

export const MESSAGES = Object.freeze({
  empty: 'Füge zuerst einen Code ein.',
  foreign: 'Das ist kein Glimmertal-Code. Ein Glimmertal-Code beginnt mit „GLIM“.',
  broken: 'Der Code ist beschädigt oder unvollständig. Kopiere ihn bitte noch einmal ganz – bis zum „=“ am Ende.',
  version: 'Dieser Code stammt aus einer anderen Glimmertal-Fassung. Aktualisiert beide Glimmertal im App Store.',
  wantInvite: 'Das ist ein Antwortcode. Hier gehört der Einladungscode der Gastgeberin hinein.',
  wantAnswer: 'Das ist ein Einladungscode. Hier gehört der Antwortcode deiner Mitspielerin hinein.',
  mismatch: 'Diese Antwort gehört zu einer anderen Einladung. Deine Mitspielerin braucht deinen aktuellen Einladungscode – oder du erstellst eine neue Einladung.',
});

export function newInviteId() {
  const bytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(bytes);
  return [...bytes].map((b) => (b % 36).toString(36)).join('');
}

// ---------- base64url und Packen ----------
const b64 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64 = (str) => {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
};
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

// Reihenfolge gehört zum Format GLIM1 – nur am Ende anhängen, sonst Fassung erhöhen.
const WORDS = [
  ' 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\na=group:BUNDLE 0\r\na=extmap-allow-mixed\r\na=msid-semantic: WMS\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\nc=IN IP4 0.0.0.0\r\n',
  '\r\na=mid:0\r\na=sctp-port:5000\r\na=max-message-size:262144\r\n',
  '\r\na=ice-options:trickle\r\na=fingerprint:sha-256 ',
  ' typ host generation 0 network-cost 999\r\n', ' generation 0 network-cost 999\r\n', ' generation 0 network-id ', ' network-cost ',
  'm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n', 'c=IN IP4 0.0.0.0\r\n', 'a=group:BUNDLE 0\r\n', 'a=msid-semantic:', 'a=sendrecv\r\n', 'a=end-of-candidates\r\n',
  'a=max-message-size:', 'a=sctp-port:5000\r\n', 'a=mid:0\r\n', 'a=ice-options:trickle\r\n', 'a=fingerprint:sha-256 ',
  '\r\na=setup:actpass', '\r\na=setup:active', '\r\na=setup:passive', 'a=setup:',
  'v=0\r\no=- ', 'v=0\r\no=', '\r\na=ice-pwd:', 'a=ice-ufrag:', 'a=candidate:', ' typ srflx raddr ', ' typ host', ' rport ', ' 1 udp ', ' 1 tcp ', ' tcptype ', '.local ', ' IN IP4 ', '\r\n',
];
const TOK = 0xa1;
const FP = String.fromCharCode(TOK + WORDS.length);
function shrink(sdp) {
  if (/[^\x00-\x7f]/.test(sdp)) return null;
  let s = sdp.replace(/a=fingerprint:sha-256 ((?:[0-9A-F]{2}:){31}[0-9A-F]{2})(?=\r\n)/, (m, hex) => FP + b64(Uint8Array.from(hex.split(':'), (x) => parseInt(x, 16))));
  WORDS.forEach((w, i) => { s = s.split(w).join(String.fromCharCode(TOK + i)); });
  return s;
}
function grow(s) {
  WORDS.forEach((w, i) => { s = s.split(String.fromCharCode(TOK + i)).join(w); });
  return s.replace(new RegExp(`${FP}([A-Za-z0-9_-]{43})`), (m, b) => `a=fingerprint:sha-256 ${[...unb64(b)].map((x) => x.toString(16).padStart(2, '0').toUpperCase()).join(':')}`);
}

// ---------- Codes ----------
export async function encodeCode({ kind, id, sdp }) {
  const letter = KIND_LETTER[kind];
  if (!letter) throw new TypeError(`unbekannte Codeart: ${kind}`);
  if (!/^[a-z0-9]{4,16}$/.test(String(id))) throw new TypeError('Einladungs-ID: 4–16 Zeichen a–z, 0–9');
  if (typeof sdp !== 'string' || !sdp) throw new TypeError('sdp fehlt');
  const z = shrink(sdp);
  const obj = z != null ? { i: id, s: z, z: 1 } : { i: id, s: sdp };
  let bytes = new TextEncoder().encode(JSON.stringify(obj));
  let tag = 'j';
  if (typeof CompressionStream === 'function') {
    try { bytes = await pipe(bytes, new CompressionStream('deflate-raw')); tag = 'd'; } catch { /* ungepackt */ }
  }
  return `GLIM${VERSIONS.protocol}-${letter}-${id}-${tag}${b64(bytes)}=`;
}

/** Liest den Kopf eines Codes ohne Entpacken → { version, kind, id } oder null. */
export function peekCode(text) {
  const m = String(text ?? '').replace(/\s+/g, '').match(HEAD_RE);
  return m ? { version: Number(m[1]), kind: LETTER_KIND[m[2]] || null, id: m[3] } : null;
}

export async function decodeCode(text, { expect } = {}) {
  const flat = String(text ?? '').replace(/\s+/g, '');
  if (!flat) throw netError('empty', MESSAGES.empty);
  const head = flat.match(HEAD_RE);
  if (!head) throw netError('foreign', MESSAGES.foreign);
  const version = Number(head[1]);
  if (!SUPPORTED.protocol.includes(version)) {
    throw netError('version', MESSAGES.version, { theirs: version, mine: [...SUPPORTED.protocol], update: version > Math.max(...SUPPORTED.protocol) ? 'self' : 'other' });
  }
  const kind = LETTER_KIND[head[2]];
  if (!kind) throw netError('broken', MESSAGES.broken);
  if (expect && kind !== expect) throw netError('kind', expect === 'invite' ? MESSAGES.wantInvite : MESSAGES.wantAnswer, { kind });
  const m = flat.match(CODE_RE);
  if (!m || !m[6]) throw netError('broken', MESSAGES.broken);
  let obj;
  try {
    let bytes = unb64(m[5]);
    if (m[4] === 'd') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    obj = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw netError('broken', MESSAGES.broken);
  }
  if (!obj || typeof obj.s !== 'string' || obj.i !== m[3]) throw netError('broken', MESSAGES.broken);
  const sdp = obj.z ? grow(obj.s) : obj.s;
  if (!sdp.startsWith('v=0')) throw netError('broken', MESSAGES.broken);
  return { kind, id: m[3], version, sdp };
}

export function matchAnswer(answer, inviteId) {
  if (!answer || answer.kind !== 'answer') throw netError('kind', MESSAGES.wantAnswer);
  if (answer.id !== inviteId) throw netError('mismatch', MESSAGES.mismatch, { theirs: answer.id, mine: inviteId });
  return answer;
}
