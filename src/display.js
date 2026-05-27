import chalk from 'chalk';

const GREEN = '#1DB954';
const DIM = '#888888';
const ACCENT = chalk.hex(GREEN);
const DIM_COLOR = chalk.hex(DIM);

export function bar(value, width = 20) {
    const filled = Math.round((value / 100) * width);
    const empty = width - filled;
    return ACCENT('█'.repeat(filled)) + DIM_COLOR('░'.repeat(empty));
}

let _pulseTick = 0;
export function pulseBar(width = 36) {
    _pulseTick = (_pulseTick + 1) % (width * 2 - 2);
    const pos = _pulseTick < width ? _pulseTick : (width * 2 - 2 - _pulseTick);
    return ACCENT('░'.repeat(pos)) + '█' + DIM_COLOR('░'.repeat(width - pos - 1));
}

export function printStatus(status) {
    const {
        title, artist, position, duration, progress,
        isPlaying, isShuffled, isRepeating, volume, isLiked,
    } = status;

    const playIcon = isPlaying ? ACCENT('▶') : DIM_COLOR('⏸');
    const shuffleIcon = isShuffled ? ACCENT('⇄') : DIM_COLOR('⇄');
    const repeatIcon = isRepeating ? ACCENT('↻') : DIM_COLOR('↻');
    const heartIcon = isLiked ? chalk.red('♥') : DIM_COLOR('♡');

    const W = 52;
    const topBar = '╔' + '═'.repeat(W) + '╗';
    const bottomBar = '╚' + '═'.repeat(W) + '╝';
    const stripAnsi = s => s.replace(/\x1b\[[0-9;]*m/g, '');
    const pad = (content, w = W) => {
        const visible = stripAnsi(content).length;
        return '  ' + content + ' '.repeat(Math.max(0, w - visible));
    };

    console.log('');
    console.log(pad(chalk.bold(ACCENT('♫  Now Playing')), W - 2));
    console.log('  ' + topBar);
    console.log(pad(chalk.bold.white(truncate(title, W - 2)), W - 2));
    console.log(pad(DIM_COLOR(truncate(artist, W - 2)), W - 2));
    console.log('');
    console.log(pad(`  ${playIcon}  ${bar(progress, 30)}  ${DIM_COLOR(duration ? (position + ' / ' + duration) : position)}`, W - 2));
    console.log('');
    console.log(pad(
        `${heartIcon} Liked: ${isLiked ? ACCENT('yes') : DIM_COLOR('no')}   ${shuffleIcon} Shuffle: ${isShuffled ? ACCENT('on') : DIM_COLOR('off')}`,
        W - 2
    ));
    console.log(pad(
        ` ${repeatIcon} Repeat: ${isRepeating ? ACCENT('on') : DIM_COLOR('off')}   Vol: ${bar(volume, 10)} ${DIM_COLOR(volume + '%')}`,
        W - 2
    ));
    console.log('  ' + bottomBar);
    console.log('');
}

export function printSearchResults(results) {
    if (results.length === 0) {
        console.log(chalk.yellow('  No results found :('));
        return;
    }

    const W = 36;
    console.log('');
    console.log(`  ${chalk.bold.white('#')}  ${chalk.bold.white(padR('Title', W))}  ${chalk.bold.white(padR('Artist', 22))}  ${chalk.bold.white('Time')}`);
    console.log('  ' + chalk.gray('─'.repeat(72)));

    results.forEach((r, i) => {
        const num = DIM_COLOR(String(i + 1).padStart(2));
        const title = truncate(r.title, W).padEnd(W);
        const artist = truncate(r.artist, 22).padEnd(22);
        const dur = DIM_COLOR(r.duration.padStart(5));
        console.log(`  ${num}  ${title}  ${artist}  ${dur}`);
    });
    console.log('');
}

export function printError(msg) {
    console.error(chalk.red('  ✗ ') + msg);
}

export function printSuccess(msg) {
    console.log(ACCENT('  ✓ ') + msg);
}

export function printInfo(msg) {
  console.log(DIM_COLOR('  ℹ ') + msg);
}

const CLEAR = '\x1b[2J\x1b[H';
const HIDE_CURSOR = '\x1b[?25l';
const SHOW_CURSOR = '\x1b[?25h';

export function drawInteractive(status, searchMode = false, searchQuery = '', message = '') {
    const {
        title, artist, position, duration, progress,
        isPlaying, isShuffled, isRepeating, repeatOne, volume, isLiked,
    } = status;

    const W = 58;

    const lines = [];
    const line = (text = '') => lines.push(text);

    const topBar    = '╔' + '═'.repeat(W) + '╗';
    const sepBar    = '╠' + '═'.repeat(W) + '╣';
    const bottomBar = '╚' + '═'.repeat(W) + '╝';
    const stripAnsi = s => s.replace(/\x1b\[[0-9;]*m/g, '');
    const rowL = (content) => {
        const visible = stripAnsi(content).length;
        const pad = Math.max(0, W - 2 - visible);
        return '║  ' + content + ' '.repeat(pad) + '║';
    };
    const rowC = (content) => {
        const stripped = content.replace(/\x1b\[[0-9;]*m/g, ''); // strip ansi for centering
        const pad = Math.max(0, W - stripped.length);
        const left = Math.floor(pad / 2);
        const right = pad - left;
        return '║' + ' '.repeat(left) + content + ' '.repeat(right) + '║';
    };
    const emptyRow = rowL('');

    const playIcon = isPlaying ? ACCENT('▶ Playing') : DIM_COLOR('⏸ Paused');
    const shuffleStr = isShuffled ? ACCENT('⇄ ON') : DIM_COLOR('⇄ off');
    const repeatStr  = isRepeating
        ? (repeatOne ? ACCENT('↻¹ ON') : ACCENT('↻  ON'))
        : DIM_COLOR('↻  off');
    const heartStr   = isLiked ? chalk.red('♥  Liked') : DIM_COLOR('♡  Not liked');

    line(topBar);
    line(rowC(chalk.bold.hex(GREEN)(' ♫  Spotify CLI ')));
    line(sepBar);

    line(emptyRow);
    line(rowL(chalk.bold.white(truncate(title, W - 4))));
    line(rowL(DIM_COLOR(truncate(artist, W - 4))));
    line(emptyRow);

    line(emptyRow);

    const showBar = progress > 0 ? bar(progress, 36) : (isPlaying ? pulseBar(36) : DIM_COLOR('░'.repeat(36)));
    const timeStr = DIM_COLOR(duration ? `${position} / ${duration}` : position);
    line(rowL(showBar));
    line(rowL(timeStr));
    line(emptyRow);

    const stateStr = `${playIcon}    ${shuffleStr}   ${repeatStr}   ${heartStr}`;
    line(rowL(stateStr));
    line(emptyRow);

    const volBar = bar(volume, 15);
    line(rowL(`Vol: ${volBar}  ${DIM_COLOR(volume + '%')}`));
    line(emptyRow);

    line(sepBar);

    if (searchMode) {
        line(rowL(chalk.bold('Search: ') + chalk.white(searchQuery + '▌')));
        line(rowL(DIM_COLOR('Press Enter to search, Esc to cancel')));
    } else {
        const kb = [
            [chalk.bold('Space'), 'Play/Pause'],
            [chalk.bold('← →'), 'Prev / Next'],
            [chalk.bold('+ -'), 'Volume'],
        ];
        const kb2 = [
            [chalk.bold('s'), 'Shuffle'],
            [chalk.bold('r'), 'Repeat'],
            [chalk.bold('l'), 'Like'],
            [chalk.bold('/'), 'Search'],
            [chalk.bold('q'), 'Quit'],
        ];

        const fmtKb = (pairs) =>    
            pairs.map(([k, v]) => `${ACCENT(k)}: ${DIM_COLOR(v)}`).join('   ');

        line(rowL(fmtKb(kb)));
        line(rowL(fmtKb(kb2)));
    }

    if (message) {
        line(emptyRow);
        line(rowL(message));
    }

    line(bottomBar);

    return CLEAR + HIDE_CURSOR + lines.join('\n') + '\n';
}

export function restoreCursor() {
    process.stdout.write(SHOW_CURSOR);
}

function truncate(str, max) {
    if (!str) return '';
    return str.length > max ? str.slice(0, max - 1) + '…' : str;
}

function padR(str, len) {
    return str.padEnd(len);
}

