(() => {
    const canvas = document.getElementById('grid');
    const ctx = canvas.getContext('2d');
    let W, H, cols, rows, cellSize;
    let grid, nextGrid;
    let playing = true;
    let generation = 0;
    let xp = 0, level = 1, highScore = 0;
    let challengeTimer = 30;
    let challengeTarget = 500;
    let challengeActive = true;
    let achievements = new Set();
    let selectedPattern = null;

    const PATTERNS = {
        glider: [[0,1,0],[0,0,1],[1,1,1]],
        pulsar: (function(){
            const p = Array.from({length:15}, () => Array(15).fill(0));
            const coords = [[2,4],[2,5],[2,6],[2,10],[2,11],[2,12],[4,2],[5,2],[6,2],[4,7],[5,7],[6,7],[4,8],[5,8],[6,8],[4,13],[5,13],[6,13],[7,4],[7,5],[7,6],[7,10],[7,11],[7,12]];
            coords.forEach(([r,c]) => { p[r][c] = 1; p[14-r][c] = 1; });
            return p;
        })(),
        gosper: (function(){
            const g = Array.from({length:11}, () => Array(38).fill(0));
            const coords = [[5,1],[5,2],[6,1],[6,2],[5,11],[6,11],[7,11],[4,12],[8,12],[3,13],[9,13],[3,14],[9,14],[6,15],[4,16],[8,16],[5,17],[6,17],[7,17],[6,18],[3,21],[4,21],[5,21],[3,22],[4,22],[5,22],[2,23],[6,23],[1,25],[2,25],[6,25],[7,25],[3,35],[4,35],[3,36],[4,36]];
            coords.forEach(([r,c]) => { if(r<11&&c<38) g[r][c] = 1; });
            return g;
        })()
    };

    function resize() {
        W = canvas.width = window.innerWidth;
        H = canvas.height = window.innerHeight;
        cellSize = Math.max(6, Math.min(12, Math.floor(W / 120)));
        cols = Math.floor(W / cellSize);
        rows = Math.floor(H / cellSize);
        initGrid();
    }

    function initGrid() {
        grid = Array.from({length: rows}, () => Array(cols).fill(0));
        nextGrid = Array.from({length: rows}, () => Array(cols).fill(0));
        // Random seed
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                grid[r][c] = Math.random() < 0.15 ? 1 : 0;
            }
        }
        generation = 0;
    }

    function countNeighbors(r, c) {
        let count = 0;
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                const nr = (r + dr + rows) % rows;
                const nc = (c + dc + cols) % cols;
                count += grid[nr][nc];
            }
        }
        return count;
    }

    function step() {
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const n = countNeighbors(r, c);
                if (grid[r][c]) {
                    nextGrid[r][c] = (n === 2 || n === 3) ? 1 : 0;
                } else {
                    nextGrid[r][c] = n === 3 ? 1 : 0;
                }
            }
        }
        [grid, nextGrid] = [nextGrid, grid];
        generation++;
    }

    function draw() {
        ctx.fillStyle = '#0a0a12';
        ctx.fillRect(0, 0, W, H);

        // Grid lines (subtle)
        ctx.strokeStyle = 'rgba(255,255,255,0.015)';
        ctx.lineWidth = 0.5;
        for (let c = 0; c < cols; c++) {
            ctx.beginPath();
            ctx.moveTo(c * cellSize, 0);
            ctx.lineTo(c * cellSize, H);
            ctx.stroke();
        }
        for (let r = 0; r < rows; r++) {
            ctx.beginPath();
            ctx.moveTo(0, r * cellSize);
            ctx.lineTo(W, r * cellSize);
            ctx.stroke();
        }

        let alive = 0;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (grid[r][c]) {
                    alive++;
                    const n = countNeighbors(r, c);
                    let hue = 140;
                    if (n <= 1) hue = 0;
                    else if (n === 2) hue = 140;
                    else if (n === 3) hue = 180;
                    else hue = 40;

                    ctx.fillStyle = `hsla(${hue}, 100%, 60%, 0.8)`;
                    ctx.fillRect(c * cellSize + 0.5, r * cellSize + 0.5, cellSize - 1, cellSize - 1);

                    // Glow
                    ctx.fillStyle = `hsla(${hue}, 100%, 60%, 0.15)`;
                    ctx.fillRect(c * cellSize - 1, r * cellSize - 1, cellSize + 2, cellSize + 2);
                }
            }
        }

        // Update HUD
        document.getElementById('gen-count').textContent = generation;
        document.getElementById('alive-count').textContent = alive;
        if (alive > highScore) {
            highScore = alive;
            document.getElementById('high-score').textContent = highScore;
        }

        // XP and challenges
        if (generation % 10 === 0 && generation > 0) addXP(1);
        if (challengeActive) {
            const progress = Math.min(1, alive / challengeTarget);
            document.getElementById('cc-bar').style.width = (progress * 100) + '%';
            if (alive >= challengeTarget) {
                addXP(50);
                showAchievement('🎯 Challenge Complete!', `Reached ${challengeTarget} cells`);
                challengeTarget = Math.floor(challengeTarget * 1.5);
                document.getElementById('cc-desc').textContent = `Reach ${challengeTarget} alive cells!`;
            }
        }

        // Achievement checks
        if (generation >= 100 && !achievements.has('centurion')) {
            achievements.add('centurion');
            addXP(25);
            showAchievement('💯 Centurion', '100 generations survived');
        }
        if (alive >= 1000 && !achievements.has('megacity')) {
            achievements.add('megacity');
            addXP(50);
            showAchievement('🌆 Megacity', '1000+ cells alive');
        }
    }

    function addXP(amount) {
        xp += amount;
        const needed = level * 100;
        if (xp >= needed) {
            xp -= needed;
            level++;
            document.getElementById('xp-level').textContent = 'LVL ' + level;
            showAchievement('⬆️ Level Up!', `Now level ${level}`);
        }
        document.getElementById('xp-fill').style.width = (xp / (level * 100) * 100) + '%';
        document.getElementById('xp-amount').textContent = `${xp} / ${level * 100} XP`;
    }

    function showAchievement(title, desc) {
        const popup = document.getElementById('achievement');
        document.getElementById('ap-title').textContent = title;
        document.getElementById('ap-desc').textContent = desc;
        popup.classList.remove('hidden');
        setTimeout(() => popup.classList.add('hidden'), 3000);
    }

    function placePattern(pattern, row, col) {
        for (let r = 0; r < pattern.length; r++) {
            for (let c = 0; c < pattern[r].length; c++) {
                const gr = (row + r) % rows;
                const gc = (col + c) % cols;
                grid[gr][gc] = pattern[r][c];
            }
        }
    }

    let lastStep = 0;
    function loop(t) {
        if (playing && t - lastStep > 80) {
            step();
            lastStep = t;
        }
        draw();
        requestAnimationFrame(loop);
    }

    // Click to toggle cells or place patterns
    canvas.addEventListener('pointerdown', (e) => {
        const c = Math.floor(e.clientX / cellSize);
        const r = Math.floor(e.clientY / cellSize);
        if (selectedPattern && PATTERNS[selectedPattern]) {
            placePattern(PATTERNS[selectedPattern], r, c);
        } else {
            if (r >= 0 && r < rows && c >= 0 && c < cols) {
                grid[r][c] = grid[r][c] ? 0 : 1;
            }
        }
    });

    // Drag to paint
    canvas.addEventListener('pointermove', (e) => {
        if (e.buttons === 1 && !selectedPattern) {
            const c = Math.floor(e.clientX / cellSize);
            const r = Math.floor(e.clientY / cellSize);
            if (r >= 0 && r < rows && c >= 0 && c < cols) {
                grid[r][c] = 1;
            }
        }
    });

    // Pattern selection
    document.querySelectorAll('.pat-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const pat = this.dataset.pattern;
            if (pat === 'random') {
                initGrid();
                return;
            }
            if (selectedPattern === pat) {
                selectedPattern = null;
                document.querySelectorAll('.pat-btn').forEach(b => b.style.borderColor = '');
            } else {
                selectedPattern = pat;
                document.querySelectorAll('.pat-btn').forEach(b => b.style.borderColor = '');
                this.style.borderColor = 'var(--cell)';
            }
        });
    });

    document.getElementById('btn-play').addEventListener('click', function() {
        playing = !playing;
        this.textContent = playing ? '⏸' : '▶';
    });

    document.getElementById('btn-step').addEventListener('click', () => { step(); draw(); });

    document.getElementById('btn-clear').addEventListener('click', () => {
        grid = Array.from({length: rows}, () => Array(cols).fill(0));
        generation = 0;
    });

    // Challenge timer
    setInterval(() => {
        if (challengeActive && challengeTimer > 0) {
            challengeTimer--;
            document.getElementById('cc-timer').textContent = challengeTimer + 's';
            if (challengeTimer <= 0) {
                challengeTimer = 30;
                document.getElementById('cc-timer').textContent = '30s';
            }
        }
    }, 1000);

    // Audio
    const audio = document.getElementById('bg-audio');
    const audioBtn = document.getElementById('audio-toggle');
    let audioStarted = false;
    audioBtn.addEventListener('click', () => {
        if (!audioStarted) { audio.play().catch(()=>{}); audioStarted = true; }
        else { audio.paused ? audio.play() : audio.pause(); }
        audioBtn.classList.toggle('muted', audio.paused);
    });

    window.addEventListener('resize', resize);
    resize();
    requestAnimationFrame(loop);
})();
