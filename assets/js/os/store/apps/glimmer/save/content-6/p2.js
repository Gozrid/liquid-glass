// P2 · Stamm und Wurzeln des Leuchtbaums in bestehenden Welten (korrekturen.md, Paket k26). Vertrag: index.js in diesem Ordner.
// Der Ort himmelsinseln kommt aus dem Code. Hier nur, was er allein nicht kann: Zellen des Stamms neben eigenen Bauten (y bis 45)
// und Figuren zu Luft, nach `vereint` die übrigen Adern zu block.crown_glow. G17 setzt den Herzblock in denselben Ort: Steht dort
// eine Figur, braucht auch diese Zelle Luft.

export default Object.freeze({ id: 'p2', needs: Object.freeze(['himmelsinseln']), run: null });
