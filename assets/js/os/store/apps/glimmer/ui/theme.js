// theme.js — Glimmertal: Holztafeln, Steinflächen und Glimmerlicht im Spielfenster.
// Weitere Ansichten verwenden glim-board (Tafel) und glim-inset (vertieftes Feld).
import { style } from '../../../../kit.js';

style('glimmer-materials', `
.glim {
  --cream: #fff3d8; --amber: #ffda86;
  --wood: #473b30;
  --boards: repeating-linear-gradient(0deg,#40372e 0 2px,#493e32 2px 37px,#4c4033 37px 39px,#493d32 39px 71px);
  --rim: inset 2px 2px #aa8b64, inset -2px -2px #534634, 0 0 0 2px #222820, 3px 4px #17231dd9;
  --well: inset 2px 2px #202921, inset -2px -2px #617061;
  --lit: inset 0 0 0 3px var(--amber), inset 0 0 0 5px #61482e, 0 0 0 2px #232b25;
  container-type: inline-size; background: #24352e; color: var(--cream); color-scheme: dark;
}
.glim :is(.glim-board,.glim-panel-box,.glim-inv-box,.glim-pan-box,.glim-sum-card,.glim-rest-card,.glim-ed-card,.glim-lobby-box) {
  border-radius: 0; border: 3px solid #735c44; background: var(--boards); box-shadow: var(--rim); color: var(--cream);
}
.glim :is(.glim-inset,.glim-world,.glim-new,.glim-world-empty,.glim-lobby-step,.glim-choice-card,.glim-av-stage,.glim-av-group,.glim-village-card,.glim-pan-sel,.glim-pan-job,.glim-inv-empty) {
  background: #303e36; color: var(--cream); border: 1px solid #29352e; border-radius: 0; box-shadow: var(--well);
}
.glim :is(.glim-board,.glim-start,.glim-lobby,.glim-panel,.glim-inv,.glim-pan,.glim-av,.glim-ed,.glim-wheel,.glim-sum,.glim-rest) button,
.glim .glim-hud-bar button, .glim .glim-touch .glim-touch-btn {
  border: 2px solid #262c25; border-radius: 0; color: var(--cream); background: #49564a;
  box-shadow: inset 2px 2px #74816d, inset -2px -2px #324035; text-shadow: none;
}
.glim button:not(:disabled):hover { filter: brightness(1.13); }
.glim :is(.glim-board,.glim-start,.glim-lobby,.glim-panel,.glim-inv,.glim-pan,.glim-av,.glim-ed,.glim-sum,.glim-rest) button:not(:disabled):hover {
  background-color: #506253;
}
.glim :is(.glim-board,.glim-start,.glim-lobby,.glim-panel,.glim-inv,.glim-pan,.glim-av) button:is(.main,.primary),
.glim .glim-ed-btn:is([data-act="save"],[data-act="sel-move"]) {
  color: #2e281b; background: #ddba7b; box-shadow: inset 2px 2px #f6dba3, inset -2px -2px #ab8251;
}
.glim :is(.glim-board,.glim-start,.glim-lobby,.glim-panel,.glim-inv,.glim-pan,.glim-av,.glim-ed) button:is(.main,.primary,[data-act="save"],[data-act="sel-move"]):not(:disabled):hover {
  background-color: #e6c690;
}
.glim :is(.glim-start,.glim-panel) button.danger, .glim :is(.glim-start,.glim-panel) button.danger:hover { background: #823f33; color: #fff3e1; }
.glim .glim-start button:disabled { opacity: .5; }
.glim :is(.glim-board,.glim-start,.glim-lobby,.glim-inv,.glim-pan,.glim-ed) :is(input:not([type="file"]),textarea,select) {
  color: #fff3dc; background: #25342e; border: 2px solid #7f886f; border-radius: 0; box-shadow: inset 2px 2px #19261f;
}
.glim :is(.glim-board,.glim-start,.glim-lobby,.glim-panel,.glim-inv,.glim-pan,.glim-av,.glim-ed,.glim-touch,.glim-wheel,.glim-hud,.glim-sum,.glim-rest)
  :is(button,input,textarea,select):focus-visible {
  outline: 3px solid #fff4bf; outline-offset: -5px; text-decoration: underline; text-underline-offset: 2px;
}
.glim :is(.glim-lobby,.glim-av) {
  background: repeating-linear-gradient(0deg, #27382f 0 3px, #2d4036 3px 39px, #304339 39px 41px);
}
.glim .glim-lobby-box { align-self: flex-start; box-sizing: border-box; margin: auto 0; height: fit-content; padding: 18px; }
.glim .glim-lobby-step { border-left: 4px solid #ab9468; }
.glim :is(.glim-lobby-status,.glim-lobby-alert,.glim-lobby-status i) { border-radius: 0; }
.glim .glim-panel { overflow: auto; place-items: safe center; }
.glim :is(.glim-panel,.glim-inv,.glim-pan,.glim-wheel,.glim-ed-ask,.glim-sum) {
  background: #101e19a8; backdrop-filter: none; -webkit-backdrop-filter: none;
}
.glim :is(.glim-panel h2,.glim-pan h2,.glim-inv h2,.glim-lobby h2,.glim-av h2,.glim-sum h2,.glim-rest h2) {
  font: bold 24px/1.16 Georgia, serif; color: #ffe3af; letter-spacing: .01em;
}
.glim :is(.glim-inv-head,.glim-pan-head,.glim-lobby-head) { padding-bottom: 8px; border-bottom: 2px solid #a48a61; }
.glim :is(.glim-inv-group,.glim-pan h3) { color: #f2d69f; font-family: ui-monospace, monospace; }
.glim :is(.glim-ed-bar,.glim-ed-selbar,.glim-hud-bar) {
  border: 2px solid #765f48; border-radius: 0; background: var(--wood); box-shadow: var(--rim); backdrop-filter: none; -webkit-backdrop-filter: none;
}
.glim .glim-hud-bar button { background: #36443b; }
.glim .glim-hud-slot:is(.is-active,[aria-pressed="true"]),
.glim :is(.glim-inv,.glim-pan,.glim-ed,.glim-av,.glim-lobby) :is(button.is-sel,button[aria-selected="true"],button[aria-pressed="true"],button[aria-checked="true"]),
.glim .glim-touch .glim-touch-btn:is(.is-on,.is-down), .glim .glim-choice-card[data-mine-pick="1"] {
  box-shadow: var(--lit); border-color: #5b523a;
}
.glim .glim-hud-slot.is-active { transform: translateY(-2px); background: #61583e; }
.glim :is(.glim-ed-pill,.glim-hud-key,.glim-hud-count,.glim-hud-clock b,.glim-hud-energy b,.glim-hud-coins b) { font-family: ui-monospace, monospace; }
.glim :is(.glim-hud-pill,.glim-hud-name,.glim-hud-aim,.glim-hud-step,.glim-hud-invite,.glim-hud-hint,.glim-hud-status,.glim-hud-teach,.glim-ed-msg,.glim-ed-help) {
  border-radius: 0; background-color: #22342dec; box-shadow: inset 2px 0 #af986b, 1px 2px #17251fe0;
  backdrop-filter: none; -webkit-backdrop-filter: none;
}
.glim :is(.glim-hud-meter,.glim-hud-meter > span,.glim-ed-pill,.glim-pan-purse,.glim-pan-chips > span,.glim-hud-step-count,.glim-hud-step-ctl,.glim-hud-hint kbd,.glim-hud-hint-ctl) { border-radius: 0; }
.glim .glim-hud-energy[data-low="true"], .glim .glim-hud-save[data-state="error"], .glim .glim-ed-msg[data-kind="error"] { box-shadow: inset 3px 0 #ff9879, 1px 2px #17251f; }
.glim .glim-hud-energy[data-low="true"], .glim .glim-hud-save[data-state="error"] { background-color: rgba(112,26,18,.94); }
.glim :is(.glim-pan-coin,.glim-hud-coin) {
  border-radius: 0; background: #e6b95e; border: 2px solid #ba8c43; box-shadow: inset 2px 2px #ffe2a0, inset -2px -2px #c49145;
  clip-path: polygon(20% 0,80% 0,80% 12%,100% 12%,100% 84%,80% 84%,80% 100%,20% 100%,20% 84%,0 84%,0 12%,20% 12%);
}
.glim .glim-touch .glim-touch-btn { background: #33483fed; }
.glim .glim-touch .glim-touch-btn:is([data-act="place"],[data-act="thread"]) { background: #615238f5; color: #ffe8ad; }
.glim .glim-touch :is(.glim-touch-stick,.glim-touch-knob) { border-radius: 0; }
.glim .glim-av .swatch, .glim .glim-av .swatch:not(:disabled):hover { background: var(--c); }
@container (max-width: 700px) { .glim .glim-av-dock { background: #2a3c32; box-shadow: inset 0 2px #a48a61, 0 -6px 14px #10191499; } }
@container (max-height: 480px) { .glim .glim-pan-head { background: #40372e; } .glim .glim-pan-head h2 { font-size: 20px; } }
/* Tasten: eigene Farben statt der Themenfarben aus core.css */
.glim kbd { background: #243029; color: #ffe3af; box-shadow: inset 0 0 0 1px #0006; }
.glim .glim-wheel-ring { background: #3a392bd9; border: 3px solid #8e7854; border-radius: 0; }
.glim .glim-village .glim-village-card { padding: 14px; }
.glim .glim-village-card:first-child { border-left: 4px solid #d5b477; }
.glim .glim-village-card:first-child > p:not(.glim-village-details) { font: 16px/1.4 Georgia, serif; }
.glim .glim-village-details { color: #e5cfab; }
@media (pointer: coarse) {
  .glim .glim-hud { --slot: clamp(44px, min(7.2cqw, 9.5cqh), 52px); }
  .glim .glim-touch { --bar: calc(9 * clamp(44px, min(7.2cqw, 9.5cqh), 52px) + 46px); }
  @container (max-width: 470px) {
    .glim .glim-hud { --slot: clamp(32px, 8.5cqw, 44px); }
    .glim .glim-touch { --bar: calc(9 * clamp(32px, 8.5cqw, 44px) + 46px); }
  }
}
`);
