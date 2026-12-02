// transport.mjs — steuerbarer Testtransport für Glimmertal: zwei Enden mit der Schnittstelle von net/peer.js, ohne WebRTC.
// Zustellung, Abbruch und Wiederholung lassen sich von Hand steuern. Läuft in Node und im Browser, keine Importe.
//
//   const pair = createTransportPair();                       // { auto: true } stellt nach jedem send() in einer Mikrotask zu
//   const a = pair.end('a', { onMessage, onState });          // wie createPeer({ onMessage, onState })
//   const b = pair.end('b', { onMessage, onState });
//   pair.connect();                                           // beide Enden melden 'open'
//   a.send('reliable', { type: 'hello', … });                 // Kanäle: 'reliable' (geordnet, nichts geht verloren) und 'fast'
//
// Steuerung:
//   pair.hold()              hält die Zustellung an (Nachrichten sammeln sich in pair.pending())
//   pair.pump(n?)            stellt die nächsten n (ohne Angabe: alle) wartenden Nachrichten in Sendereihenfolge zu → Anzahl
//   pair.release()           stellt wieder automatisch zu (und alles Wartende sofort)
//   pair.drop(fn)            verwirft wartende Nachrichten, für die fn(eintrag) wahr ist → Anzahl. Nur für 'fast' sinnvoll –
//                            der echte zuverlässige Kanal verliert nichts, er bricht höchstens ab (disconnect).
//   pair.duplicate(fn)       stellt passende wartende Nachrichten doppelt in die Schlange → Anzahl
//   pair.reverseFast()       kehrt die Reihenfolge der wartenden 'fast'-Nachrichten um (verspätete Bewegungsmeldung)
//   pair.cutAfter(n, fn?)    trennt die Verbindung, sobald n weitere (passende) Nachrichten zugestellt sind – mitten im Abgleich
//   pair.disconnect()        Verbindung weg: beide Enden melden 'closed', Wartendes ist verloren
//   pair.connect()           neue Verbindung: beide Enden melden 'open'
//   pair.log                 alles Gesendete: { n, from, to, channel, message, delivered, dropped }
//
// Jede Nachricht wird wie auf dem Datenkanal über JSON kopiert – was sich nicht als JSON senden lässt, fällt im Test auf.
// Eintrag in pending()/log: { n, from, to, channel, message }.

export function createTransportPair({ auto = true } = {}) {
  const ends = {};
  const queue = [];
  const log = [];
  let open = false;
  let held = !auto;
  let scheduled = false;
  let n = 0;
  let cut = null;               // { left, match }

  const other = (name) => (name === 'a' ? 'b' : 'a');
  const copy = (value) => JSON.parse(JSON.stringify(value));

  function setState(state) {
    for (const end of Object.values(ends)) {
      if (end.closedByUser) continue;
      end.state = state;
      try { end.handlers.onState?.(state); } catch (err) { console.error('[transport] onState', err); }
    }
  }

  function deliverOne() {
    const item = queue.shift();
    if (!item) return false;
    const target = ends[item.to];
    item.entry.delivered = true;
    if (target && !target.closedByUser && open) {
      try { target.handlers.onMessage?.(item.channel, copy(item.message)); } catch (err) { console.error('[transport] onMessage', err); }
    }
    if (cut && (!cut.match || cut.match(item))) {
      cut.left -= 1;
      if (cut.left <= 0) { cut = null; pair.disconnect(); }
    }
    return true;
  }

  function schedule() {
    if (held || scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      if (held) return;
      while (open && queue.length) deliverOne();
    });
  }

  const pair = {
    log,
    get open() { return open; },

    /** Ein Ende anlegen: name 'a' oder 'b'. Liefert { name, state, send, close } – dazu die Lobby-Aufrufe als Platzhalter. */
    end(name, handlers = {}) {
      if (name !== 'a' && name !== 'b') throw new Error('Ende heißt a oder b');
      const end = {
        name,
        handlers,
        state: open ? 'open' : 'idle',
        closedByUser: false,
        send(channel, message) {
          if (channel !== 'reliable' && channel !== 'fast') throw new Error(`unbekannter Kanal: ${channel}`);
          if (!open || end.closedByUser) return false;
          const entry = { n: ++n, from: name, to: other(name), channel, message: copy(message), delivered: false, dropped: false };
          log.push(entry);
          queue.push({ ...entry, entry });
          schedule();
          return true;
        },
        close() {
          if (end.closedByUser) return;
          end.closedByUser = true;
          end.state = 'closed';
          if (open) pair.disconnect();
        },
        createInvite: async () => { throw new Error('Testtransport: Einladungen gibt es nur mit net/peer.js'); },
        join: async () => { throw new Error('Testtransport: Einladungen gibt es nur mit net/peer.js'); },
        acceptAnswer: async () => { throw new Error('Testtransport: Einladungen gibt es nur mit net/peer.js'); },
      };
      ends[name] = end;
      return end;
    },

    connect() {
      if (open) return;
      open = true;
      setState('open');
    },
    disconnect() {
      if (!open) return;
      open = false;
      for (const item of queue) item.entry.dropped = true;
      queue.length = 0;
      cut = null;
      setState('closed');
    },

    hold() { held = true; },
    release() { held = false; while (open && queue.length) deliverOne(); },
    pending: () => queue.map(({ entry, ...rest }) => rest),
    pump(count = Infinity) {
      let done = 0;
      while (open && done < count && queue.length) { deliverOne(); done += 1; }
      return done;
    },
    drop(match) {
      let dropped = 0;
      for (let i = queue.length - 1; i >= 0; i--) {
        if (match(queue[i])) { queue[i].entry.dropped = true; queue.splice(i, 1); dropped += 1; }
      }
      return dropped;
    },
    duplicate(match) {
      let added = 0;
      for (let i = queue.length - 1; i >= 0; i--) {
        if (match(queue[i])) { queue.splice(i + 1, 0, { ...queue[i], message: copy(queue[i].message) }); added += 1; }
      }
      return added;
    },
    reverseFast() {
      const slots = [];
      const fast = [];
      queue.forEach((item, i) => { if (item.channel === 'fast') { slots.push(i); fast.push(item); } });
      fast.reverse();
      slots.forEach((slot, i) => { queue[slot] = fast[i]; });
      return fast.length;
    },
    cutAfter(count, match = null) { cut = { left: count, match }; },
  };
  return pair;
}
