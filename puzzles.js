// Puzzle Maker: mazes, word searches and sudoku with answer keys.
// Pure code, no AI. Each page is drawn on a 300 DPI canvas sized to the
// printable area of the chosen trim, then handed to the book builder as a PNG.
(function () {
  const $ = id => document.getElementById(id);
  const DPI = 300, MARGIN = 0.375;
  const rnd = n => Math.floor(Math.random() * n);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const counters = {maze: 0, wordsearch: 0, sudoku: 0};
  let fileNo = 0;
  let pending = []; // generated puzzles not yet added

  // ---------- MAZE ----------
  function makeMaze(cols, rows) {
    const E = 1, S = 2; // wall bits: east and south walls present
    const walls = new Uint8Array(cols * rows).fill(E | S);
    const seen = new Uint8Array(cols * rows);
    const stack = [0]; seen[0] = 1;
    while (stack.length) {
      const c = stack[stack.length - 1], x = c % cols, y = (c / cols) | 0;
      const nb = [];
      if (x > 0 && !seen[c - 1]) nb.push(c - 1);
      if (x < cols - 1 && !seen[c + 1]) nb.push(c + 1);
      if (y > 0 && !seen[c - cols]) nb.push(c - cols);
      if (y < rows - 1 && !seen[c + cols]) nb.push(c + cols);
      if (!nb.length) { stack.pop(); continue; }
      const n = nb[rnd(nb.length)];
      if (n === c + 1) walls[c] &= ~E; else if (n === c - 1) walls[n] &= ~E;
      else if (n === c + cols) walls[c] &= ~S; else walls[n] &= ~S;
      seen[n] = 1; stack.push(n);
    }
    // solve with BFS from top-left to bottom-right
    const end = cols * rows - 1, prev = new Int32Array(cols * rows).fill(-1);
    const q = [0]; prev[0] = 0;
    while (q.length) {
      const c = q.shift(); if (c === end) break;
      const x = c % cols, y = (c / cols) | 0, go = n => { if (prev[n] < 0) { prev[n] = c; q.push(n); } };
      if (x < cols - 1 && !(walls[c] & E)) go(c + 1);
      if (x > 0 && !(walls[c - 1] & E)) go(c - 1);
      if (y < rows - 1 && !(walls[c] & S)) go(c + cols);
      if (y > 0 && !(walls[c - cols] & S)) go(c - cols);
    }
    const path = []; for (let c = end; ; c = prev[c]) { path.push(c); if (c === 0) break; }
    return {type: 'maze', cols, rows, walls, path: path.reverse()};
  }
  function drawMaze(g, m, X, Y, W, H, solved, scale) {
    const pad = scale >= 0.6 ? 70 * scale : 0;
    const cs = Math.min(W / m.cols, (H - 2 * pad) / m.rows);
    const ox = X + (W - cs * m.cols) / 2, oy = Y + pad + (H - 2 * pad - cs * m.rows) / 2;
    g.strokeStyle = '#000'; g.lineCap = 'square'; g.lineWidth = Math.max(2, 7 * scale);
    g.beginPath();
    g.moveTo(ox + cs, oy); g.lineTo(ox + cs * m.cols, oy); // top, gap at start
    g.moveTo(ox, oy); g.lineTo(ox, oy + cs * m.rows); // left
    g.moveTo(ox, oy + cs * m.rows); g.lineTo(ox + cs * (m.cols - 1), oy + cs * m.rows); // bottom, gap at end
    g.moveTo(ox + cs * m.cols, oy); g.lineTo(ox + cs * m.cols, oy + cs * m.rows); // right
    for (let c = 0; c < m.cols * m.rows; c++) {
      const x = c % m.cols, y = (c / m.cols) | 0;
      if ((m.walls[c] & 1) && x < m.cols - 1) { g.moveTo(ox + (x + 1) * cs, oy + y * cs); g.lineTo(ox + (x + 1) * cs, oy + (y + 1) * cs); }
      if ((m.walls[c] & 2) && y < m.rows - 1) { g.moveTo(ox + x * cs, oy + (y + 1) * cs); g.lineTo(ox + (x + 1) * cs, oy + (y + 1) * cs); }
    }
    g.stroke();
    if (scale >= 0.6) {
      g.fillStyle = '#000'; g.font = `700 ${Math.round(44 * scale)}px Poppins`; g.textAlign = 'left';
      g.fillText('START', ox, oy - 14 * scale);
      g.textAlign = 'right'; g.fillText('FINISH', ox + cs * m.cols, oy + cs * m.rows + 48 * scale); g.textAlign = 'center';
    }
    if (solved) {
      g.strokeStyle = '#555'; g.lineWidth = Math.max(2, cs * 0.28); g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath();
      m.path.forEach((c, i) => { const px = ox + (c % m.cols + 0.5) * cs, py = oy + (((c / m.cols) | 0) + 0.5) * cs; i ? g.lineTo(px, py) : g.moveTo(px, py); });
      g.stroke();
    }
  }

  // ---------- WORD SEARCH ----------
  function makeWordSearch(words, size, dirs) {
    const grid = Array(size * size).fill('');
    const placed = [], skipped = [];
    for (const w of shuffle([...words]).sort((a, b) => b.length - a.length)) {
      let ok = false;
      for (let t = 0; t < 400 && !ok; t++) {
        const [dx, dy] = dirs[rnd(dirs.length)];
        const x0 = rnd(size), y0 = rnd(size), x1 = x0 + dx * (w.length - 1), y1 = y0 + dy * (w.length - 1);
        if (x1 < 0 || x1 >= size || y1 < 0 || y1 >= size) continue;
        let fits = true;
        for (let i = 0; i < w.length; i++) { const ch = grid[(y0 + dy * i) * size + x0 + dx * i]; if (ch && ch !== w[i]) { fits = false; break; } }
        if (!fits) continue;
        for (let i = 0; i < w.length; i++) grid[(y0 + dy * i) * size + x0 + dx * i] = w[i];
        placed.push({w, x0, y0, x1, y1}); ok = true;
      }
      if (!ok) skipped.push(w);
    }
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (let i = 0; i < grid.length; i++) if (!grid[i]) grid[i] = A[rnd(26)];
    placed.sort((a, b) => a.w.localeCompare(b.w));
    return {type: 'wordsearch', size, grid, placed, skipped};
  }
  function drawWordSearch(g, p, X, Y, W, H, solved, scale) {
    const listRows = Math.ceil(p.placed.length / 3);
    const listH = scale >= 0.6 ? (listRows * 76 + 60) * scale : 0;
    const cs = Math.min(W / p.size, (H - listH) / p.size);
    const ox = X + (W - cs * p.size) / 2, oy = Y;
    g.lineWidth = Math.max(1.5, 5 * scale); g.strokeStyle = '#000';
    g.strokeRect(ox - 6 * scale, oy - 6 * scale, cs * p.size + 12 * scale, cs * p.size + 12 * scale);
    if (solved) {
      g.strokeStyle = '#666'; g.lineWidth = cs * 0.72; g.lineCap = 'round'; g.globalAlpha = 0.35;
      for (const w of p.placed) { g.beginPath(); g.moveTo(ox + (w.x0 + .5) * cs, oy + (w.y0 + .5) * cs); g.lineTo(ox + (w.x1 + .5) * cs, oy + (w.y1 + .5) * cs); g.stroke(); }
      g.globalAlpha = 1;
    }
    g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${Math.round(cs * 0.58)}px Poppins`;
    for (let i = 0; i < p.grid.length; i++) g.fillText(p.grid[i], ox + (i % p.size + .5) * cs, oy + (((i / p.size) | 0) + .5) * cs);
    g.textBaseline = 'alphabetic';
    if (scale < 0.6) return; // keys skip the word list
    g.font = `700 ${Math.round(54 * scale)}px Poppins`;
    const colW = W / 3, ly = oy + cs * p.size + 100 * scale;
    p.placed.forEach((w, i) => g.fillText(w.w, X + colW * (i % 3 + .5), ly + ((i / 3) | 0) * 76 * scale));
  }

  // ---------- SUDOKU ----------
  function sudokuOk(b, i, v) {
    const r = (i / 9) | 0, c = i % 9, br = r - r % 3, bc = c - c % 3;
    for (let k = 0; k < 9; k++) {
      if (b[r * 9 + k] === v || b[k * 9 + c] === v) return false;
      if (b[(br + ((k / 3) | 0)) * 9 + bc + k % 3] === v) return false;
    }
    return true;
  }
  function fillSudoku(b) {
    const i = b.indexOf(0); if (i < 0) return true;
    for (const v of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) { if (sudokuOk(b, i, v)) { b[i] = v; if (fillSudoku(b)) return true; b[i] = 0; } }
    return false;
  }
  function countSolutions(b, limit) {
    const i = b.indexOf(0); if (i < 0) return 1;
    let n = 0;
    for (let v = 1; v <= 9 && n < limit; v++) if (sudokuOk(b, i, v)) { b[i] = v; n += countSolutions(b, limit - n); b[i] = 0; }
    return n;
  }
  function makeSudoku(givens) {
    const sol = new Array(81).fill(0); fillSudoku(sol);
    const puz = sol.slice();
    let filled = 81;
    for (const i of shuffle([...Array(81).keys()])) {
      if (filled <= givens) break;
      const keep = puz[i]; puz[i] = 0;
      if (countSolutions(puz.slice(), 2) !== 1) puz[i] = keep; else filled--;
    }
    return {type: 'sudoku', puz, sol};
  }
  function drawSudoku(g, p, X, Y, W, H, solved, scale) {
    const s = Math.min(W, H) * 0.95, cs = s / 9, ox = X + (W - s) / 2, oy = Y + (H - s) / 2;
    g.strokeStyle = '#000';
    for (let k = 0; k <= 9; k++) {
      g.lineWidth = k % 3 ? Math.max(1, 2.5 * scale) : Math.max(2, 8 * scale);
      g.beginPath(); g.moveTo(ox + k * cs, oy); g.lineTo(ox + k * cs, oy + s); g.moveTo(ox, oy + k * cs); g.lineTo(ox + s, oy + k * cs); g.stroke();
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 81; i++) {
      const given = p.puz[i], v = given || (solved ? p.sol[i] : 0); if (!v) continue;
      g.fillStyle = given ? '#000' : '#777';
      g.font = `${given ? 700 : 400} ${Math.round(cs * 0.55)}px Poppins`;
      g.fillText(v, ox + (i % 9 + .5) * cs, oy + (((i / 9) | 0) + .55) * cs);
    }
    g.textBaseline = 'alphabetic'; g.fillStyle = '#000';
  }

  // ---------- pages ----------
  const DRAW = {maze: drawMaze, wordsearch: drawWordSearch, sudoku: drawSudoku};
  const HOW = {
    maze: 'Find your way from START to FINISH.',
    wordsearch: 'Find every word in the grid. Words go across',
    sudoku: 'Fill every row, column and 3×3 box with the numbers 1 to 9.'
  };
  function pageSize() {
    const [tw, th] = $('trim').value.split('x').map(Number);
    return {w: Math.round((tw - 2 * MARGIN) * DPI), h: Math.round((th - 2 * MARGIN) * DPI)};
  }
  function puzzlePage(p) {
    const {w, h} = pageSize();
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000';
    const s = w / 2325;
    g.textAlign = 'center';
    let title = p.label; if (p.theme) title = p.theme + ' ' + title;
    let fs = 96 * s; g.font = `700 ${fs}px Poppins`;
    while (g.measureText(title).width > w * 0.92 && fs > 40) { fs -= 4; g.font = `700 ${fs}px Poppins`; }
    g.fillText(title, w / 2, 150 * s);
    g.font = `${50 * s}px Poppins`;
    let how = HOW[p.type];
    if (p.type === 'wordsearch') how += p.dirsText;
    g.fillText(how, w / 2, 235 * s);
    DRAW[p.type](g, p, 110 * s, 320 * s, w - 220 * s, h - 420 * s, false, s);
    return c;
  }
  function keyPage(batch) { // up to 4 answer keys on one page
    const {w, h} = pageSize();
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000';
    const s = w / 2325;
    const cellW = w / 2, cellH = (h - 60 * s) / 2;
    batch.forEach((p, i) => {
      const x = (i % 2) * cellW, y = 60 * s + ((i / 2) | 0) * cellH;
      g.textAlign = 'center'; g.font = `700 ${50 * s}px Poppins`;
      g.fillText(p.label, x + cellW / 2, y + 50 * s);
      DRAW[p.type](g, p, x + 60 * s, y + 100 * s, cellW - 120 * s, cellH - 150 * s, true, s * 0.45);
    });
    return c;
  }
  const toFile = (canvas, name) => new Promise(r => canvas.toBlob(b => r(new File([b], name, {type: 'image/png'})), 'image/png'));

  function parseWords() {
    return [...new Set($('pzWords').value.split(/[\n,]+/).map(w => w.toUpperCase().replace(/[^A-Z]/g, '')).filter(w => w.length >= 2))];
  }
  const LEVELS = {
    maze: {easy: [10, 12], medium: [16, 20], hard: [24, 30]},
    wordsearch: {easy: [10, 8], medium: [13, 12], hard: [15, 16]},
    sudoku: {easy: 40, medium: 32, hard: 27}
  };

  async function generate() {
    const type = $('pzType').value, level = $('pzLevel').value;
    const count = Math.max(1, Math.min(50, parseInt($('pzCount').value, 10) || 1));
    const theme = $('pzTheme').value.trim();
    const status = $('pzStatus');
    let words = [];
    if (type === 'wordsearch') {
      words = parseWords();
      const max = LEVELS.wordsearch[level][0];
      words = words.filter(w => w.length <= max);
      if (words.length < 4) { status.textContent = `Add at least 4 words (2 to ${max} letters each) for a word search.`; status.className = 'bad'; return; }
    }
    $('pzGen').disabled = true; status.className = ''; pending = [];
    $('pzPreview').innerHTML = ''; $('pzAdd').disabled = true;
    await document.fonts.load('700 40px Poppins'); await document.fonts.load('40px Poppins');
    let shortLists = 0;
    for (let i = 0; i < count; i++) {
      status.textContent = `Making puzzle ${i + 1} of ${count}…`;
      await new Promise(r => setTimeout(r, 0));
      let p;
      if (type === 'maze') { const [cw, rh] = LEVELS.maze[level]; const {w, h} = pageSize(); p = makeMaze(cw, Math.round(rh * (h / w) / (3300 / 2550) )); }
      else if (type === 'wordsearch') {
        const [size, n] = LEVELS.wordsearch[level];
        const dirs = level === 'easy' ? [[1, 0], [0, 1]] : level === 'medium' ? [[1, 0], [0, 1], [1, 1]] : [[1, 0], [0, 1], [1, 1], [-1, 0], [0, -1], [1, -1]];
        const pick = words.length > n ? shuffle([...words]).slice(0, n) : words;
        p = makeWordSearch(pick, size, dirs);
        p.dirsText = level === 'easy' ? ' and down.' : level === 'medium' ? ', down and diagonally.' : ', down, diagonally and backwards.';
        if (p.skipped.length) shortLists++;
      } else p = makeSudoku(LEVELS.sudoku[level]);
      p.theme = type === 'sudoku' ? '' : theme;
      p.label = ({maze: 'Maze', wordsearch: 'Word Search', sudoku: 'Sudoku'})[type] + ' ' + (++counters[type]);
      pending.push(p);
      const img = document.createElement('img'); img.src = puzzlePage(p).toDataURL('image/jpeg', 0.6); img.alt = p.label; img.title = p.label;
      $('pzPreview').appendChild(img);
    }
    status.textContent = `${count} ${count === 1 ? 'puzzle' : 'puzzles'} ready, each with an answer key. Check them, then click "Add to my book".` + (shortLists ? ` ${shortLists} word search${shortLists > 1 ? 'es' : ''} left out a word that didn't fit.` : '');
    status.className = 'ok';
    $('pzGen').disabled = false; $('pzAdd').disabled = false;
  }

  const added = new Map(); // activity file name -> puzzle
  async function rebuildKeys() {
    const inBook = window.currentActivityNames();
    const list = [...added.entries()].filter(([name]) => inBook.includes(name)).sort((a, b) => a[0].localeCompare(b[0])).map(([, p]) => p);
    const keys = [];
    for (let i = 0; i < list.length; i += 4) {
      const batch = list.slice(i, i + 4);
      keys.push(await toFile(keyPage(batch), `puzzle-key-${String(i / 4 + 1).padStart(3, '0')}.png`));
    }
    window.setPuzzleKeys(keys);
    return keys.length;
  }
  async function addToBook() {
    if (!pending.length) return;
    $('pzAdd').disabled = true;
    const status = $('pzStatus'); status.textContent = 'Adding to your book…';
    const acts = [];
    for (const p of pending) {
      const n = String(++fileNo).padStart(3, '0');
      const f = await toFile(puzzlePage(p), `puzzle-${n}-${p.label.toLowerCase().replace(/\s+/g, '-')}.png`);
      added.set(f.name, p); acts.push(f);
    }
    window.addPuzzleFiles(acts);
    const k = await rebuildKeys();
    status.textContent = `Added ${acts.length} puzzle page${acts.length > 1 ? 's' : ''} to Activity pages. Your answer keys are on ${k} page${k > 1 ? 's' : ''} in Answer keys, 4 per page. Make more, or scroll down to finish your book.`;
    status.className = 'ok';
    pending = []; $('pzPreview').innerHTML = '';
  }
  window.rebuildPuzzleKeys = rebuildKeys;

  function syncFields() {
    const t = $('pzType').value;
    $('pzWordsWrap').style.display = t === 'wordsearch' ? '' : 'none';
    $('pzThemeWrap').style.display = t === 'sudoku' ? 'none' : '';
  }
  $('pzType').onchange = syncFields; syncFields();
  $('pzGen').onclick = generate;
  $('pzAdd').onclick = addToBook;
  // test hooks
  window.__puzzles = {makeMaze, makeWordSearch, makeSudoku, countSolutions};
})();
