// Entwurf für net/peer.js als Textersatz, nur für die Proben. Prüft, dass jede Stelle genau einmal vorkommt.
export function patch(src) {
  const rep = (a, b) => { if (src.split(a).length !== 2) throw new Error('Stelle: ' + a.slice(0, 60)); src = src.replace(a, () => b); };
  rep("invite: 15 * 60000, wait: 5 * 60000, connect: 20000, lost: 3000 }", "invite: 15 * 60000, wait: 15 * 60000, connect: 90000, lost: 120000, feed: 5000 }");
  rep("  function channelOpen(at) {", `  /** Wege der Gegenseite immer neu anbieten: hält den eigenen Router offen und weckt eine aufgegebene Suche. */
  function feed(at, sdp) {
    const list = sdp.split(/\\r?\\n/).filter((l) => l.startsWith('a=candidate:')).map((l) => l.slice(2).split(' '));
    const usernameFragment = /a=ice-ufrag:(\\S+)/.exec(sdp)?.[1];
    let n = 0;
    at.again = () => {
      if (a !== at) return;
      at.timers.feed = setTimeout(at.again, T.feed);
      if (at.pc.connectionState === 'connected') return;
      n += 1;
      for (const c of list) {
        const f = [...c];
        f[0] = 'candidate:' + (1000 + n);
        f[3] = String(Math.max(1, Number(f[3]) - n * 256));
        at.pc.addIceCandidate({ candidate: f.join(' '), sdpMid: '0', sdpMLineIndex: 0, usernameFragment }).catch(() => {});
      }
    };
    at.timers.feed = setTimeout(at.again, T.feed);
  }
  function channelOpen(at) {`);
  rep("      } else if (s === 'failed' || s === 'closed') {", "      } else if (s === 'failed' && at.again) {\n        if (state === 'open' && !at.timers.lost) timer(at, 'lost', T.lost, () => lost(at));\n      } else if (s === 'failed' || s === 'closed') {");
  rep("if (state === 'open') timer(at, 'lost', T.lost, () => lost(at));", "if (state === 'open' && !at.timers.lost) timer(at, 'lost', T.lost, () => lost(at));");
  rep("      alive(at);\n      await at.pc.setLocalDescription(await at.pc.createAnswer());", "      alive(at);\n      feed(at, inv.sdp);\n      await at.pc.setLocalDescription(await at.pc.createAnswer());");
  rep("      await at.pc.setRemoteDescription({ type: 'answer', sdp: ans.sdp });", "      await at.pc.setRemoteDescription({ type: 'answer', sdp: ans.sdp });\n      if (a === at) feed(at, ans.sdp);");
  return src;
}
