/* ============================================
   SCRIPT — Robot Energy Survival Path
   CS 702 — DAA Presentation
   ============================================ */

// ── DOM ─────────────────────────────────────────
let gridEl, robotEl, rowsSlider, colsSlider, speedSlider, rowsValue, colsValue, speedValue;
let btnRandom, btnBF, btnDP, btnWalkDP, btnReset, btnEditMode, editHint, energyBar, energyValue, energyMax, statusText;
let editMode = false;
let treeContainer, treeRoot, bfPanel, bfTotalPaths, bfProgress, bfBestEnergy, bfTimeVal;
let dpPanel, dpCellsFilled, dpMinEnergy, dpTimeVal, dpOptimalCount;
let routeList, pathLog, pathLogContainer, bfPathLog, bfPathLogContainer;

function initDOM() {
    gridEl = document.getElementById('grid');
    robotEl = document.getElementById('robot');
    rowsSlider = document.getElementById('gridRows');
    colsSlider = document.getElementById('gridCols');
    speedSlider = document.getElementById('animSpeed');
    rowsValue = document.getElementById('rowsValue');
    colsValue = document.getElementById('colsValue');
    speedValue = document.getElementById('speedValue');
    btnRandom = document.getElementById('btnRandomize');
    btnBF = document.getElementById('btnBruteForce');
    btnDP = document.getElementById('btnDP');
    btnWalkDP = document.getElementById('btnWalkDP');
    btnReset = document.getElementById('btnReset');
    energyBar = document.getElementById('energyBar');
    energyValue = document.getElementById('energyValue');
    energyMax = document.getElementById('energyMax');
    statusText = document.getElementById('statusText');
    treeContainer = document.getElementById('treeContainer');
    treeRoot = document.getElementById('treeRoot');
    bfPanel = document.getElementById('bfPanel');
    bfTotalPaths = document.getElementById('bfTotalPaths');
    bfProgress = document.getElementById('bfProgress');
    bfBestEnergy = document.getElementById('bfBestEnergy');
    bfTimeVal = document.getElementById('bfTimeVal');
    dpPanel = document.getElementById('dpPanel');
    dpCellsFilled = document.getElementById('dpCellsFilled');
    dpMinEnergy = document.getElementById('dpMinEnergy');
    dpTimeVal = document.getElementById('dpTimeVal');
    dpOptimalCount = document.getElementById('dpOptimalCount');
    routeList = document.getElementById('routeList');
    pathLog = document.getElementById('pathLog');
    pathLogContainer = document.getElementById('pathLogContainer');
    bfPathLog = document.getElementById('bfPathLog');
    bfPathLogContainer = document.getElementById('bfPathLogContainer');

    if (rowsSlider) rowsSlider.addEventListener('input', () => { rows = +rowsSlider.value; if (rowsValue) rowsValue.textContent = rows; generateGrid(); });
    if (colsSlider) colsSlider.addEventListener('input', () => { cols = +colsSlider.value; if (colsValue) colsValue.textContent = cols; generateGrid(); });
    if (speedSlider) speedSlider.addEventListener('input', () => { animSpeed = +speedSlider.value; if (speedValue) speedValue.textContent = animSpeed + '%'; });

    btnEditMode = document.getElementById('btnEditMode');
    editHint    = document.getElementById('editHint');

    if (btnRandom) btnRandom.addEventListener('click', generateGrid);
    if (btnEditMode) btnEditMode.addEventListener('click', toggleEditMode);
    if (btnBF) btnBF.addEventListener('click', runBruteForce);
    if (btnDP) btnDP.addEventListener('click', runDP);
    if (btnWalkDP) btnWalkDP.addEventListener('click', () => {
        if (!optPaths || optPaths.length === 0) return;
        currentOptPathIdx = (currentOptPathIdx + 1) % optPaths.length;
        walkPath(optPaths[currentOptPathIdx], `Route ${currentOptPathIdx + 1}`);
    });
    if (btnReset) btnReset.addEventListener('click', stopAndReset);
}

// ── State ───────────────────────────────────────
let grid = [];
let dpTable = [];
let optPaths = [];
let currentOptPathIdx = -1;
let rows = 5;
let cols = 5;
let animSpeed = 70;
let animating = false;
let solving = false;
let stopRequested = false;
let treeNodeCount = 0;
let bfPathCount = 0;
let bfOptimalResult = null;
let bfTreeLeafNodes = [];

const MAX_TREE_NODES = 10000;
const MAX_OPT_PATHS = 1000;

/** Atomic Survival Calculation */
function getCellReq(r, c, nextReq) {
    if (!grid[r]) return Infinity;
    const val = grid[r][c];
    return Math.max(1, nextReq - val);
}

function calculatePathEnergy(path) {
    if (!path || !path.length) return 1;
    let req = 1; // Need 1 to be alive at the very end
    for (let i = path.length - 1; i >= 0; i--) {
        req = getCellReq(path[i][0], path[i][1], req);
    }
    return req;
}

function getDelay() { return Math.max(5, 600 - (animSpeed * 5.8)); }

// ============================================
// EDIT MODE
// ============================================
function toggleEditMode() {
    if (animating || solving) return;
    editMode = !editMode;
    if (btnEditMode) {
        btnEditMode.textContent = editMode ? '✅ Done Editing' : '✏️ Edit Cells';
        btnEditMode.classList.toggle('active', editMode);
    }
    if (gridEl) gridEl.classList.toggle('edit-mode', editMode);
    if (editHint) editHint.style.opacity = editMode ? '1' : '0';
    if (statusText) statusText.textContent = editMode
        ? 'Edit Mode ON — click any cell to change its value.'
        : 'Edit Mode OFF — grid ready.';
}

function editCell(r, c) {
    if (!editMode || animating || solving) return;
    const cellEl = document.getElementById(`cell-${r}-${c}`);
    if (!cellEl || cellEl.classList.contains('editing')) return;

    // Don't allow editing the destination cell
    if (r === rows - 1 && c === cols - 1) {
        if (statusText) statusText.textContent = 'Destination cell is fixed at 0.';
        return;
    }

    cellEl.classList.add('editing');

    // Hide the label temporarily
    const label = cellEl.querySelector('.cell-label');
    const dpVal = cellEl.querySelector('.dp-value');
    if (label) label.style.visibility = 'hidden';
    if (dpVal) dpVal.style.visibility = 'hidden';

    // Create input
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'cell-edit-input';
    input.value = grid[r][c];
    input.maxLength = 4;
    cellEl.appendChild(input);
    input.focus();
    input.select();

    function confirm() {
        const raw = input.value.trim();
        const parsed = parseInt(raw, 10);
        if (!isNaN(parsed)) {
            grid[r][c] = parsed;
        }
        cellEl.removeChild(input);
        cellEl.classList.remove('editing');
        // Re-render just this cell
        const val = grid[r][c];
        cellEl.className = 'cell';
        if (val > 0) cellEl.classList.add('positive-cell');
        else if (val < 0) cellEl.classList.add('negative-cell');
        else cellEl.classList.add('zero-cell');
        if (label) {
            label.textContent = val > 0 ? `+${val}` : `${val}`;
            label.style.visibility = 'visible';
        }
        if (dpVal) { dpVal.textContent = ''; dpVal.style.visibility = 'visible'; }
        if (editMode && gridEl) gridEl.classList.add('edit-mode');
        if (statusText) statusText.textContent = `Cell (${r},${c}) updated to ${val}. Edit Mode ON.`;
    }

    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); confirm(); }
        if (e.key === 'Escape') { input.value = grid[r][c]; confirm(); }
    });
    input.addEventListener('blur', confirm);
}

// ============================================
// GRID GENERATION
// ============================================
function generateGrid() {
    if (animating || solving) stopAndReset();
    resetDemo();
    grid = [];
    for (let i = 0; i < rows; i++) {
        const row = [];
        for (let j = 0; j < cols; j++) {
            let val;
            if (Math.random() < 0.6) val = -(Math.floor(Math.random() * 10) + 1);
            else val = Math.floor(Math.random() * 8) + 1;
            if (i === rows - 1 && j === cols - 1) val = 0;
            if (i === 0 && j === 0) val = -(Math.floor(Math.random() * 3) + 1);
            row.push(val);
        }
        grid.push(row);
    }
    renderGrid();
    if (statusText) statusText.textContent = `New grid ready.`;
}

function renderGrid() {
    if (!gridEl) return;
    const cells = gridEl.querySelectorAll('.cell');
    cells.forEach(c => c.remove());
    const maxDim = Math.max(rows, cols);
    const szPx = maxDim <= 5 ? 70 : maxDim <= 8 ? 56 : maxDim <= 10 ? 48 : maxDim <= 12 ? 42 : 36;
    const fontSize = maxDim <= 5 ? '1rem' : maxDim <= 8 ? '0.9rem' : maxDim <= 10 ? '0.82rem' : maxDim <= 12 ? '0.72rem' : '0.62rem';
    const dpFontSize = maxDim <= 8 ? '0.6rem' : '0.5rem';
    gridEl.style.gridTemplateColumns = `repeat(${cols}, ${szPx}px)`;
    gridEl.style.gridTemplateRows = `repeat(${rows}, ${szPx}px)`;
    gridEl.style.setProperty('--cell-font', fontSize);
    gridEl.style.setProperty('--dp-font', dpFontSize);
    for (let i = 0; i < rows; i++) {
        for (let j = 0; j < cols; j++) {
            const cell = document.createElement('div');
            cell.className = 'cell'; cell.id = `cell-${i}-${j}`;
            const v = grid[i][j];
            const label = document.createElement('span');
            label.className = 'cell-label';
            if (v > 0) { cell.classList.add('positive-cell'); label.textContent = `+${v}`; }
            else if (v < 0) { cell.classList.add('negative-cell'); label.textContent = v; }
            else { cell.classList.add('zero-cell'); label.textContent = '0'; }
            cell.appendChild(label);
            const ov = document.createElement('span');
            ov.className = 'dp-value'; ov.id = `dp-${i}-${j}`;
            cell.appendChild(ov);
            cell.addEventListener('click', () => editCell(i, j));
            gridEl.appendChild(cell);
        }
    }
}

// ============================================
// BRUTE FORCE
// ============================================
async function runBruteForce() {
    if (!grid.length || solving) return;
    solving = true; stopRequested = false; setButtonsDisabled(true);
    if (bfPanel) bfPanel.style.display = 'block';
    if (bfPathLogContainer) bfPathLogContainer.classList.remove('hidden');
    if (bfPathLog) bfPathLog.innerHTML = '';
    clearOverlays(); treeNodeCount = 0; bfPathCount = 0; bfTreeLeafNodes = [];
    if (treeContainer) treeContainer.classList.remove('hidden');
    if (treeRoot) treeRoot.innerHTML = '';
    const startTime = performance.now();
    let bestE = Infinity;
    let allPaths = [];

    async function solveRecursive(i, j, currentPath, parentUl, branchLabel) {
        if (stopRequested || i >= rows || j >= cols) return;
        currentPath.push([i, j]);

        // Highlight current cell being explored
        const cellEl = document.getElementById(`cell-${i}-${j}`);
        if (cellEl) cellEl.classList.add('bf-exploring');
        await sleep(getDelay() / 8);

        let nodeLi = null;
        if (treeNodeCount < MAX_TREE_NODES) {
            nodeLi = document.createElement('li'); nodeLi.className = 'tree-node';
            if (branchLabel) {
                const label = document.createElement('div'); label.className = 'branch-label'; label.textContent = branchLabel;
                nodeLi.appendChild(label);
            }
            const content = document.createElement('div'); content.className = 'tree-node-content'; content.textContent = `${i},${j}`;
            nodeLi.appendChild(content);
            if (parentUl) parentUl.appendChild(nodeLi);
            else if (treeRoot) {
                const rootUl = document.createElement('ul'); treeRoot.appendChild(rootUl); rootUl.appendChild(nodeLi);
            }
            treeNodeCount++;
        }

        if (i === rows - 1 && j === cols - 1) {
            const needed = calculatePathEnergy(currentPath);
            if (needed < bestE) {
                bestE = needed;
                if (bfBestEnergy) bfBestEnergy.textContent = bestE;
            }
            if (nodeLi) nodeLi.querySelector('.tree-node-content').classList.add('tree-leaf');

            const currentIdx = bfPathCount;
            bfPathCount++;
            if (bfTotalPaths) bfTotalPaths.textContent = bfPathCount;
            if (bfProgress) bfProgress.textContent = `(${i},${j})`;
            if (nodeLi) bfTreeLeafNodes[currentIdx] = nodeLi;

            // Log with energy calculated at runtime
            allPaths.push({ path: [...currentPath], energy: needed, idx: currentIdx });

            if (currentIdx < 100 && bfPathLog) {
                const item = document.createElement('div');
                item.className = 'path-item';
                item.id = `bf-path-item-${currentIdx}`;
                const pathStr = currentPath.map(p => `(${p[0]},${p[1]})`).join('→');
                item.innerHTML = `<div><span class="path-index">#${currentIdx + 1}</span><span class="path-coords">${pathStr}</span></div><span class="path-energy" style="color:var(--accent-orange)">E = ${needed}</span>`;
                item.onclick = () => highlightBFPath(currentIdx);
                bfPathLog.appendChild(item);
            }
            await sleep(getDelay() / 20);
        } else {
            let childUl = null;
            if (nodeLi) { childUl = document.createElement('ul'); childUl.className = 'tree-children'; nodeLi.appendChild(childUl); }
            await solveRecursive(i + 1, j, currentPath, childUl, 'D');
            await solveRecursive(i, j + 1, currentPath, childUl, 'R');
        }

        // Remove highlight when backtracking from this cell
        if (cellEl) cellEl.classList.remove('bf-exploring');
        currentPath.pop();
    }

    await solveRecursive(0, 0, [], null, null);
    bfOptimalResult = bestE;

    // Highlight all optimal paths in the BF log
    const items = bfPathLog.querySelectorAll('.path-item');
    allPaths.forEach((p, i) => {
        if (p.energy === bestE) {
            const el = document.getElementById(`bf-path-item-${p.idx}`);
            if (el) {
                el.style.borderLeft = '4px solid var(--gold)';
                el.style.background = 'var(--gold-dim)';
            }
        }
    });

    if (bfTimeVal) bfTimeVal.textContent = `${(performance.now() - startTime).toFixed(0)}ms`;
    if (statusText) statusText.textContent = `Brute Force finished. Found ${bfPathCount} total paths. Best E: ${bestE}.`;
    solving = false; setButtonsDisabled(false);
}

function highlightBFPath(idx) {
    document.querySelectorAll('#bfPathLog .path-item').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.tree-node, .tree-children').forEach(n => n.classList.remove('branch-active'));
    const item = document.getElementById(`bf-path-item-${idx}`);
    if (item) item.classList.add('active');
    let leaf = bfTreeLeafNodes[idx]; if (!leaf) return;
    let cur = leaf;
    while (cur && cur !== treeRoot) {
        if (cur.classList.contains('tree-node') || cur.classList.contains('tree-children')) cur.classList.add('branch-active');
        cur = cur.parentElement;
    }
    leaf.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
}

// ============================================
// DYNAMIC PROGRAMMING
// ============================================
async function runDP() {
    if (!grid.length || solving) return;
    solving = true; stopRequested = false; setButtonsDisabled(true);
    if (dpPanel) dpPanel.style.display = 'block';
    clearOverlays(); const startTime = performance.now();

    dpTable = Array.from({ length: rows }, () => Array(cols).fill(0));

    // 1. FILL TABLE (Bottom-Up)
    dpTable[rows - 1][cols - 1] = getCellReq(rows - 1, cols - 1, 1);
    for (let j = cols - 2; j >= 0; j--) dpTable[rows - 1][j] = getCellReq(rows - 1, j, dpTable[rows - 1][j + 1]);
    for (let i = rows - 2; i >= 0; i--) dpTable[i][cols - 1] = getCellReq(i, cols - 1, dpTable[i + 1][cols - 1]);
    for (let i = rows - 2; i >= 0; i--) {
        for (let j = cols - 2; j >= 0; j--) {
            dpTable[i][j] = Math.min(getCellReq(i, j, dpTable[i + 1][j]), getCellReq(i, j, dpTable[i][j + 1]));
        }
    }
    const answer = dpTable[0][0]; await animateDPFill();

    // 2. RECONSTRUCT ALL PATHS (Forward Energy Tracking BFS)
    // Fix: old code only followed "locally optimal" steps (target === getCellReq(...)),
    // missing paths where the robot enters a cell with more energy than the DP minimum,
    // allowing a "less efficient" local step that still achieves the same global minimum.
    // Correct approach: track actual energy forward; follow any direction where the robot
    // has >= the DP-required energy to survive the rest of the journey.
    optPaths = [];
    const startEnergy = dpTable[0][0];
    const queue = [{ r: 0, c: 0, path: [[0, 0]], energy: startEnergy }];

    while (queue.length > 0 && optPaths.length < MAX_OPT_PATHS) {
        const { r, c, path, energy } = queue.shift();
        if (r === rows - 1 && c === cols - 1) {
            optPaths.push(path);
            continue;
        }
        const energyAfterCell = energy + grid[r][c];
        // Down — valid if robot has enough energy to enter (r+1,c) and survive from there
        if (r + 1 < rows && energyAfterCell >= dpTable[r + 1][c]) {
            queue.push({ r: r + 1, c, path: [...path, [r + 1, c]], energy: energyAfterCell });
        }
        // Right — valid if robot has enough energy to enter (r,c+1) and survive from there
        if (c + 1 < cols && energyAfterCell >= dpTable[r][c + 1]) {
            queue.push({ r, c: c + 1, path: [...path, [r, c + 1]], energy: energyAfterCell });
        }
    }

    if (dpCellsFilled) dpCellsFilled.textContent = `${rows * cols}`;
    if (dpMinEnergy) dpMinEnergy.textContent = answer;
    if (dpTimeVal) dpTimeVal.textContent = `${(performance.now() - startTime).toFixed(2)}ms`;
    if (dpOptimalCount) dpOptimalCount.textContent = `${optPaths.length}`;
    updateRouteUI();
    if (optPaths[0]) {
        for (const [r, c] of optPaths[0]) {
            const cell = document.getElementById(`cell-${r}-${c}`);
            if (cell) cell.classList.add('on-path');
        }
    }

    // 3. PARITY AUDIT
    if (bfOptimalResult !== null) {
        if (answer !== bfOptimalResult) {
            console.error(`PARITY ALERT: DP Answer (${answer}) vs BF Answer (${bfOptimalResult})`);
            if (statusText) statusText.innerHTML += `<br><span style="color:var(--accent-orange)">⚠️ Parity Mismatch: ${answer} != ${bfOptimalResult}</span>`;
        }
    }

    if (statusText) statusText.textContent = `⚡ DP Solved! Best Energy: ${answer}. Found ${optPaths.length} optimal paths.`;
    solving = false; setButtonsDisabled(false);
    if (btnWalkDP) btnWalkDP.disabled = (optPaths.length === 0);
}

async function animateDPFill() {
    for (let i = rows - 1; i >= 0; i--) {
        for (let j = cols - 1; j >= 0; j--) {
            if (stopRequested) break;
            const cell = document.getElementById(`cell-${i}-${j}`);
            if (cell) cell.classList.add('dp-computing');
            await sleep(getDelay() / 3);
            const dpVal = document.getElementById(`dp-${i}-${j}`);
            if (dpVal) { dpVal.textContent = dpTable[i][j]; dpVal.parentElement.classList.add('dp-filled'); }
            if (cell) cell.classList.remove('dp-computing');
        }
    }
}

function updateRouteUI() {
    if (!routeList || !pathLog) return;
    routeList.innerHTML = ''; pathLog.innerHTML = '';
    if (optPaths.length === 0) {
        routeList.classList.add('hidden'); pathLogContainer.classList.add('hidden'); return;
    }
    routeList.classList.remove('hidden'); pathLogContainer.classList.remove('hidden');
    optPaths.forEach((path, idx) => {
        const btn = document.createElement('button'); btn.className = 'route-btn';
        if (idx === currentOptPathIdx) btn.classList.add('active');
        btn.textContent = `Route ${idx + 1}`; btn.onclick = () => selectRoute(idx);
        routeList.appendChild(btn);
        const item = document.createElement('div'); item.className = 'path-item';
        if (idx === currentOptPathIdx) item.classList.add('active');
        item.id = `path-item-${idx}`;
        const pathStr = path.map(p => `(${p[0]},${p[1]})`).join('→');
        item.innerHTML = `<div><span class="path-index">#${idx + 1}</span><span class="path-coords">${pathStr}</span></div><span class="path-energy">E = ${dpTable[0][0]}</span>`;
        item.onclick = () => selectRoute(idx);
        pathLog.appendChild(item);
    });
}

function selectRoute(idx) {
    currentOptPathIdx = idx;
    document.querySelectorAll('.route-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.path-item').forEach(b => b.classList.remove('active'));
    const btns = routeList.querySelectorAll('.route-btn');
    if (btns[idx]) btns[idx].classList.add('active');
    const item = document.getElementById(`path-item-${idx}`);
    if (item) { item.classList.add('active'); item.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    walkPath(optPaths[idx], `Route ${idx + 1}`);
}

function walkPath(path, label) {
    if (animating || !path) return;
    animating = true; stopRequested = false; setButtonsDisabled(true); clearOverlays(false); initRobot();
    const needed = calculatePathEnergy(path);
    let currentE = needed; const maxE = needed + 25;
    if (energyMax) energyMax.textContent = maxE; updateEnergyBar(currentE, maxE);

    let step = 0;
    const interval = setInterval(() => {
        if (stopRequested || step >= path.length) {
            clearInterval(interval); animating = false; setButtonsDisabled(false); return;
        }
        const [r, c] = path[step]; moveRobot(r, c);
        currentE += grid[r][c]; updateEnergyBar(currentE, maxE);
        const cell = document.getElementById(`cell-${r}-${c}`);
        if (cell) cell.classList.add('on-path');
        if (statusText) statusText.textContent = `🤖 Travelling ${label} | Energy: ${currentE} Path: (${r},${c})`;
        step++;
    }, getDelay() * 2);
}

function moveRobot(r, c) {
    if (!robotEl || !gridEl) return;
    const cell = document.getElementById(`cell-${r}-${c}`); if (!cell) return;
    robotEl.style.left = (cell.offsetLeft + cell.offsetWidth / 2 - robotEl.offsetWidth / 2) + 'px';
    robotEl.style.top = (cell.offsetTop + cell.offsetHeight / 2 - robotEl.offsetHeight / 2) + 'px';
}

function initRobot() {
    if (!robotEl || !gridEl) return;
    robotEl.classList.remove('hidden'); robotEl.style.transition = 'none';
    robotEl.style.opacity = '1'; robotEl.style.transform = 'scale(1)';
    robotEl.offsetHeight; moveRobot(0, 0);
    setTimeout(() => { if (robotEl) robotEl.style.transition = 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)'; }, 100);
}

function updateEnergyBar(current, max) {
    if (!energyBar || !energyValue) return;
    const pct = Math.max(0, Math.min(100, (current / max) * 100));
    energyBar.style.width = pct + '%'; energyValue.textContent = current;
    energyBar.classList.remove('low', 'medium');
    energyValue.style.color = (pct < 40) ? '#fff' : '#000';
    if (pct < 30) energyBar.classList.add('low'); else if (pct < 60) energyBar.classList.add('medium');
}

function clearOverlays(hideRobot = true) {
    document.querySelectorAll('.cell').forEach(c => c.classList.remove('on-path', 'bf-exploring', 'death-cell', 'dp-filled', 'dp-computing'));
    if (hideRobot && robotEl) robotEl.classList.add('hidden');
}

function setButtonsDisabled(disabled) {
    [btnBF, btnDP, btnRandom].forEach(b => { if (b) b.disabled = disabled; });
}

function stopAndReset() { stopRequested = true; animating = false; solving = false; resetDemo(); }

function resetDemo() {
    clearOverlays(); if (treeContainer) treeContainer.classList.add('hidden');
    if (bfPathLogContainer) bfPathLogContainer.classList.add('hidden');
    if (routeList) routeList.classList.add('hidden');
    if (pathLogContainer) pathLogContainer.classList.add('hidden');
    if (energyBar) energyBar.style.width = '0%'; if (energyValue) energyValue.textContent = '—';
    if (bfPanel) bfPanel.style.display = 'none'; if (dpPanel) dpPanel.style.display = 'none';
    dpTable = []; optPaths = []; currentOptPathIdx = -1; bfOptimalResult = null;
    setButtonsDisabled(false); if (statusText) statusText.textContent = 'Ready.';
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function buildBlowupChart() {
    const container = document.getElementById('blowupChart');
    if (!container) return;

    const data = [
        { size:'3×3',  bf:6,         dp:9   },
        { size:'4×4',  bf:20,        dp:16  },
        { size:'5×5',  bf:70,        dp:25  },
        { size:'6×6',  bf:252,       dp:36  },
        { size:'7×7',  bf:924,       dp:49  },
        { size:'8×8',  bf:3432,      dp:64  },
        { size:'9×9',  bf:12870,     dp:81  },
        { size:'10×10',bf:48620,     dp:100 },
        { size:'11×11',bf:184756,    dp:121 },
        { size:'12×12',bf:705432,    dp:144 },
        { size:'13×13',bf:2704156,   dp:169 },
        { size:'14×14',bf:10400600,  dp:196 },
        { size:'15×15',bf:40116600,  dp:225 },
    ];

    const maxLog = Math.log10(40116600);

    function fmt(n) {
        if (n >= 1e6) return (n/1e6).toFixed(1)+'M';
        if (n >= 1e3) return (n/1e3).toFixed(1)+'K';
        return n.toString();
    }

    container.innerHTML = data.map(d => {
        const bfPct = (Math.log10(d.bf) / maxLog * 100).toFixed(1);
        const dpPct = (Math.log10(d.dp) / maxLog * 100).toFixed(1);
        return `<div style="display:grid; grid-template-columns:56px 1fr 1fr; gap:6px; align-items:center; font-size:0.78rem;">
            <span style="color:var(--text-secondary); font-weight:600; text-align:right; padding-right:6px;">${d.size}</span>
            <div style="position:relative; height:18px; background:rgba(255,255,255,0.05); border-radius:4px; overflow:hidden;">
                <div style="position:absolute;left:0;top:0;bottom:0;width:${bfPct}%;background:var(--rose);border-radius:4px;opacity:0.85;transition:width 0.5s;"></div>
                <span style="position:absolute;right:6px;top:50%;transform:translateY(-50%);font-size:0.7rem;color:#fff;font-weight:700;">${fmt(d.bf)}</span>
            </div>
            <div style="position:relative; height:18px; background:rgba(255,255,255,0.05); border-radius:4px; overflow:hidden;">
                <div style="position:absolute;left:0;top:0;bottom:0;width:${dpPct}%;background:var(--emerald);border-radius:4px;opacity:0.85;transition:width 0.5s;"></div>
                <span style="position:absolute;right:6px;top:50%;transform:translateY(-50%);font-size:0.7rem;color:#fff;font-weight:700;">${d.dp}</span>
            </div>
        </div>`;
    }).join('');
}

document.addEventListener('DOMContentLoaded', () => { initDOM(); generateGrid(); buildBlowupChart(); });
