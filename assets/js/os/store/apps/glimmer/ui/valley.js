// valley.js — Glimmertal: Titelbild des Weidenhangs, einmal auf einem festen Pixelraster gezeichnet.
export function valleyPicture() {
  const canvas = document.createElement('canvas');
  canvas.className = 'glim-valley';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = 224;
  canvas.height = 240;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  let seed = 8914;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const rect = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(Math.floor(x), Math.floor(y), w, h);
  };
  const sky = g.createLinearGradient(0, 0, 0, 172);
  sky.addColorStop(0, '#142431');
  sky.addColorStop(.52, '#385561');
  sky.addColorStop(.78, '#bd937a');
  sky.addColorStop(1, '#f2c084');
  rect(0, 0, 224, 240, sky);
  for (let i = 0; i < 80; i++) {
    const x = random() * 224, y = random() * 118;
    rect(x, y, 1, 1, i % 4 ? '#849b99' : '#f5dab0');
    if (i % 19 === 0) { rect(x - 1, y, 3, 1, '#e8d0a6'); rect(x, y - 1, 1, 3, '#e8d0a6'); }
  }
  rect(159, 102, 14, 18, '#ffe4ad');
  rect(157, 105, 18, 12, '#ffe4ad');
  for (const [x, y, w] of [[11, 104, 35], [24, 102, 12], [145, 117, 47], [185, 98, 29], [84, 111, 21]]) {
    rect(x, y, w, 1, '#d6ad92');
    rect(x + 4, y - 1, Math.floor(w * .6), 1, '#c2a295');
  }
  function ridge(points, color, step = 2) {
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1], [x1, y1] = points[i];
      for (let x = x0; x < x1; x += step) {
        const y = Math.floor(y0 + (y1 - y0) * (x - x0) / (x1 - x0));
        rect(x, y, Math.min(step, x1 - x), 240 - y, color);
      }
    }
  }
  ridge([[0,119],[20,107],[41,124],[63,119],[82,132],[112,128],[139,111],[158,121],[191,96],[224,113]], '#817879');
  ridge([[0,122],[23,129],[49,110],[63,122],[73,118],[108,145],[138,132],[172,144],[205,118],[224,123]], '#656b72');
  ridge([[0,148],[25,136],[48,142],[73,131],[96,146],[123,152],[163,130],[182,132],[204,124],[224,131]], '#4b6264');
  function pine(x, foot, height, color, light) {
    rect(x - 1, foot - height + 1, 2, height, color);
    for (let y = 2; y < height - 2; y += 2) {
      const width = Math.max(1, Math.floor(y * .27) - (y % 6 === 0 ? 1 : 0));
      rect(x - width, foot - height + y, width * 2 + 1, 2, color);
      if (light && y % 4 === 0) rect(x - width, foot - height + y, width, 1, light);
    }
  }
  for (let x = -2; x < 230; x += 3) {
    const y = 155 - Math.sin(x / 23) * 4;
    pine(x, y, 6 + random() * 9, '#354f50');
  }
  ridge([[0,156],[46,147],[89,154],[135,158],[182,146],[224,141]], '#577462');
  ridge([[0,159],[38,153],[91,161],[142,163],[181,153],[224,149]], '#405e50');
  // Der Bach wird zum vorderen Ufer hin breiter. Jede Zeile bleibt auf dem Pixelraster.
  for (let y = 155; y < 210; y++) {
    const d = y - 155, x = 119 + Math.sin(d / 9) * (6 + d * .53) - d * .35;
    const w = 3 + Math.floor(d * .41);
    rect(x, y, w + 3, 1, '#8a9975');
    rect(x + 1, y, w, 1, '#6d9690');
    if (y % 3 === 0) rect(x + random() * w, y, Math.max(1, Math.floor(w / 3)), 1, '#c5c6a2');
  }
  function cottage(x, y, w, roof) {
    const wall = Math.floor(w * .52), rise = Math.floor(w * .45);
    rect(x, y - wall, w, wall, '#c29c73');
    rect(x + w - 5, y - wall, 5, wall, '#937557');
    for (let r = 0; r < rise; r++) {
      const cut = Math.floor((rise - 1 - r) / 2);
      rect(x - 2 + cut, y - wall - rise + r, w + 4 - 2 * cut, 1, r % 3 ? roof : '#946c56');
    }
    rect(x + 3, y - wall + 2, 4, 4, '#574b43');
    rect(x + 3, y - wall + 2, 3, 3, '#f8cb78');
    rect(x + w - 7, y - 5, 4, 5, '#533f36');
    rect(x + w - 5, y - wall - rise - 2, 2, 5, '#64574e');
  }
  cottage(65, 158, 12, '#88604f');
  cottage(38, 163, 19, '#a76b53');
  cottage(154, 156, 13, '#956653');
  for (const [x,y,h] of [[10,166,19],[27,162,15],[83,161,13],[148,159,12],[188,160,20],[204,158,17]]) {
    pine(x, y, h, '#344f42', '#58705b');
  }
  ridge([[0,177],[24,170],[43,168],[68,179],[88,182],[110,200],[131,209],[160,198],[187,175],[224,166]], '#304d44');
  ridge([[0,181],[22,177],[49,178],[80,189],[110,206],[143,215],[190,187],[224,174]], '#243e38');
  for (let i = 0; i < 460; i++) {
    const x = Math.floor(random() * 224), y = Math.floor(166 + random() * 76);
    if (y < 178 + 32 * Math.exp(-((x - 130) ** 2) / 1800)) continue;
    rect(x, y, 1 + Math.floor(random() * 4), 1, i % 3 ? '#39574a' : '#4e6851');
    if (i % 13 === 0) { rect(x, y - 2, 1, 3, '#658260'); rect(x - 1, y - 2, 2, 1, '#d8b27b'); }
  }
  for (const [x, y, h] of [[5,185,43],[18,177,28],[212,183,36],[224,180,51],[-2,197,47]]) pine(x, y, h, '#203b37', '#365348');
  // Pfosten, Laterne und Kiesweg im Vordergrund.
  rect(47, 182, 3, 16, '#795e46'); rect(47, 182, 1, 16, '#b78c5d');
  rect(39, 181, 11, 2, '#927151'); rect(40, 183, 1, 3, '#b49161');
  rect(38, 186, 5, 7, '#4d483c'); rect(39, 187, 3, 4, '#ffd584'); rect(40, 187, 1, 3, '#fff0bd');
  for (let x = 8; x < 44; x += 9) { rect(x, 191 - Math.floor(x / 12), 10, 2, '#766649'); rect(x, 188 - Math.floor(x / 12), 2, 9, '#a08057'); }
  return canvas;
}

// Gezeichnete Titelschrift. Der Name bleibt als Text in der Überschrift zugänglich.
export function titleMark() {
  const letters = {
    G: '.#### #.... #.... #.### #...# #...# .###.',
    l: '##. .#. .#. .#. .#. .#. ###',
    i: '# . # # # # #',
    m: '....... ....... ##..##. #.##..# #..#..# #..#..# #..#..#',
    e: '..... ..... .###. #...# ##### #.... .####',
    r: '.... .... #.## ##.. #... #... #...',
    t: '.#.. .#.. #### .#.. .#.. .#.. ..##',
    a: '..... ..... .###. ....# .#### #...# .####',
  };
  let x = 0;
  let path = '';
  for (const letter of 'Glimmertal') {
    const rows = letters[letter].split(' ');
    rows.forEach((row, y) => [...row].forEach((ink, i) => { if (ink === '#') path += `M${x + i} ${y}h1v1h-1z`; }));
    x += rows[0].length + 1;
  }
  return `<svg viewBox="0 0 ${x} 9" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path fill="#513e35" transform="translate(0 1)" d="${path}"/><path fill="#ffe5ae" d="${path}"/></svg>`;
}
