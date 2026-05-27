import chalk from 'chalk';
import { spawn } from 'child_process';
import { setVolume } from './desktop.js';

const GREEN = '#1DB954';
const DIM = '#888888';
const ACCENT = chalk.hex(GREEN);
const DIM_COLOR = chalk.hex(DIM);
const POLL_MS = 1000;
const RENDER_MS = 1000;

let prevHeight = 0;

function render(text) {
    const lines = text.split('\n');
    const h = lines.length;
    if (prevHeight > 0) process.stdout.write(`\x1b[${prevHeight}A`);
    for (let i = 0; i < h; i++) {
        process.stdout.write('\x1b[0K' + lines[i]);
        if (i < h - 1) process.stdout.write('\n');
    }
    if (h < prevHeight) {
        const extra = prevHeight - h;
        for (let i = 0; i < extra; i++) process.stdout.write('\n\x1b[0K');
        process.stdout.write(`\x1b[${extra}A`);
    }
    prevHeight = h;
}

function fmtSec(s) {
    const m = Math.floor(s / 60);
    return `${m}:${String(s % 60).padStart(2, '0')}`;
}

function bar(value, width) {
    const filled = Math.round((value / 100) * width);
    return ACCENT('█'.repeat(filled)) + DIM_COLOR('░'.repeat(width - filled));
}

let _pulse = 0;
function pulse(width) {
    _pulse = (_pulse + 3) % (width * 2 - 2);
    const pos = _pulse < width ? _pulse : (width * 2 - 2 - _pulse);
    return ACCENT('░'.repeat(pos)) + '█' + DIM_COLOR('░'.repeat(width - pos - 1));
}

function openSpotify() {
    const cmd = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open';
    const args = process.platform === 'win32' ? ['/c', 'start', 'spotify:'] : ['spotify:'];
    spawn(cmd, args, { detached: true, stdio: 'ignore' }).unref();
}

export async function runInteractive(controller) {
    let status = await controller.getStatus().catch(() => null);
    if (!status) { console.error(chalk.red('  Failed to get status')); process.exit(1); }

    if (!status.isPlaying && status.title === 'Nothing playing!') openSpotify();

    let running = true;
    let rawMode = false;
    let searchMode = false;
    let searchQuery = '';
    let refreshing = false;

    const refresh = async () => {
        if (refreshing) return;
        refreshing = true;
        try { status = await controller.getStatus(); } catch {}
        refreshing = false;
        draw();
    };

    const draw = () => {
        if (!status) return;
        const {
            title, artist, position, duration, progress,
            isPlaying, isShuffled, isRepeating, volume, isLiked,
        } = status;

        const playIcon = isPlaying ? ACCENT('▶') : DIM_COLOR('⏸');
        const heartIcon = isLiked ? chalk.red('♥') : DIM_COLOR('♡');
        const shuffleIcon = isShuffled ? ACCENT('⇄') : DIM_COLOR('⇄');
        const repeatIcon = isRepeating ? ACCENT('↻') : DIM_COLOR('↻');

        let barStr;
        if (progress > 0) barStr = bar(progress, 30);
        else if (isPlaying) barStr = pulse(30);
        else barStr = DIM_COLOR('░'.repeat(30));

        const timeStr = duration ? `${position} / ${duration}` : position;
        const volBar = bar(volume, 10);

        let out = '';
        out += '\n';
        out += '  ' + ACCENT('♫') + '  ' + chalk.bold(trunc(title, 50)) + '\n';
        if (artist) out += '  ' + DIM_COLOR('     ' + trunc(artist, 50)) + '\n';
        out += '\n';
        out += '  ' + DIM_COLOR('  ' + playIcon + '  ') + barStr + DIM_COLOR('  ' + timeStr) + '\n';
        out += '\n';
        out += '  ' + DIM_COLOR('Volume ') + volBar + DIM_COLOR('  ' + volume + '%') + '\n';
        out += '\n';
        out += '  ' + DIM_COLOR('  ' + shuffleIcon + '  Shuffle') + '   ' + DIM_COLOR(repeatIcon + '  Repeat') + '   ' + DIM_COLOR(heartIcon + '  Like') + '\n';
        out += '\n';
        out += '  ' + DIM_COLOR('── Commands') + '\n';
        out += '\n';
        out += '    ' + ACCENT('p') + DIM_COLOR('  play/pause  ') + ACCENT('n') + DIM_COLOR('  next  ') + ACCENT('b') + DIM_COLOR('  prev') + '\n';
        out += '    ' + ACCENT('+') + DIM_COLOR('  vol up      ') + ACCENT('-') + DIM_COLOR('  vol down') + '\n';
        out += '    ' + ACCENT('s') + DIM_COLOR('  shuffle     ') + ACCENT('r') + DIM_COLOR('  repeat  ') + ACCENT('l') + DIM_COLOR('  like') + '\n';
        out += '    ' + ACCENT('/') + DIM_COLOR('  search                       ') + ACCENT('q') + DIM_COLOR('  quit') + '\n';
        out += '\n';
        if (searchMode) {
            out += '  ' + DIM_COLOR('── Search') + '\n';
            out += '\n';
            out += '    ' + chalk.bold('search:') + ' ' + chalk.white(searchQuery + '▌') + '\n';
            out += '    ' + DIM_COLOR('Enter to search · Esc to cancel') + '\n';
            out += '\n';
        }
        render(out);
    };

    const poll = async () => {
        await new Promise(r => setTimeout(r, POLL_MS));
        while (running) {
            const p = controller.getStatus();
            await new Promise(r => setTimeout(r, POLL_MS));
            if (!running) break;
            try { status = await p; draw(); } catch {}
        }
    };

    const tick = () => {
        if (!status || !running) return;
        if (status.isPlaying && status.durationSec > 0 && status.positionSec < status.durationSec) {
            status.positionSec++;
            status.position = fmtSec(status.positionSec);
            status.progress = Math.round((status.positionSec / status.durationSec) * 100);
        }
        if (!searchMode) draw();
    };

    const stop = () => {
        running = false;
        process.stdin.pause();
        try { process.stdin.setRawMode(false); } catch {}
        process.stdout.write('\x1b[?25h');
        console.log('\n  Goodbye!\n');
        process.exit(0);
    };

    const act = (cmd) => {
        try {
            switch (cmd) {
                case 'p': controller.toggle(); if (status) status.isPlaying = !status.isPlaying; break;
                case 'n': controller.next(); break;
                case 'b': controller.prev(); break;
                case '+': case '=':
                    setVolume(Math.min(100, (status?.volume ?? 50) + 5));
                    if (status) status.volume = Math.min(100, status.volume + 5);
                    break;
                case '-':
                    setVolume(Math.max(0, (status?.volume ?? 50) - 5));
                    if (status) status.volume = Math.max(0, status.volume - 5);
                    break;
                case 's': controller.toggleShuffle(); if (status) status.isShuffled = !status.isShuffled; break;
                case 'r': controller.toggleRepeat(); if (status) status.isRepeating = !status.isRepeating; break;
                case 'l': controller.like(); if (status) status.isLiked = !status.isLiked; break;
                default: return;
            }
        } catch {}
        draw();
        refresh();
    };

    try {
        const rl = await import('readline');
        rl.emitKeypressEvents(process.stdin);
        process.stdin.setRawMode(true);
        rawMode = true;

        process.stdin.on('keypress', (str, key) => {
            if (!key) return;
            if (key.ctrl && key.name === 'c') stop();

            if (searchMode) {
                if (key.name === 'return' || key.name === 'enter') {
                    const q = searchQuery;
                    searchMode = false;
                    searchQuery = '';
                    if (q.trim()) {
                        status.title = '🔍 Searching…';
                        status.artist = '';
                        draw();
                        controller.searchAndPlay(q.trim()).then(() => refresh()).catch(() => {});
                    } else {
                        draw();
                    }
                    return;
                }
                if (key.name === 'escape') {
                    searchMode = false;
                    searchQuery = '';
                    draw();
                    return;
                }
                if (key.name === 'backspace') {
                    searchQuery = searchQuery.slice(0, -1);
                } else if (key.name === 'space') {
                    searchQuery += ' ';
                } else if (str && str.length === 1) {
                    searchQuery += str;
                }
                draw();
                return;
            }

            const ch = str || '';
            if (ch === '/') { searchMode = true; searchQuery = ''; draw(); return; }
            if (ch === 'q') { stop(); return; }
            if (ch === ' ' || key.name === 'space') { act('p'); return; }
            if (ch) act(ch);
        });
    } catch {
        rawMode = false;
    }

    if (!rawMode) {
        process.stdin.setEncoding('utf8');
        process.stdin.on('data', (chunk) => {
            let line = chunk.replace(/\r?\n/, '').trim();
            if (!line) return;
            if (line === 'q') { stop(); return; }
            if (line.startsWith('/')) {
                const q = line.slice(1).trim();
                if (q) {
                    status.title = '🔍 Searching…';
                    status.artist = '';
                    draw();
                    controller.searchAndPlay(q).then(() => refresh()).catch(() => {});
                }
                return;
            }
            act(line.toLowerCase());
        });
    }

    process.stdin.resume();
    process.stdout.write('\x1b[?25l');

    draw();
    poll().catch(() => {});
    const tickInterval = setInterval(tick, RENDER_MS);

    await new Promise(() => {});
}

function trunc(s, n) {
    if (!s) return '';
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
}
