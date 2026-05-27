import { program } from 'commander';
import chalk from 'chalk';
import { printStatus, printError, printSuccess, printInfo } from '../src/display.js';
import { createController } from '../src/controller.js';

const GREEN = '#1DB954';
const ACCENT = chalk.hex(GREEN);

function wrap(fn) {
    return async (...args) => {
        try {
            await fn(createController(), ...args);
        } catch (err) {
            printError(err.message);
        }
    };
}

program
    .name('spotify-cli')
    .description(ACCENT('♫  spotify-cli') + '  Control Spotify from your terminal')
    .version('1.0.0');

program
    .command('status')
    .description('Show currently playing track')
    .action(wrap(async (c) => printStatus(await c.getStatus())));

program
    .command('play [query]')
    .description('Play/resume, or search and play a track')
    .action(wrap(async (c, query) => {
        c.ensureDesktop();
        if (query) {
            await c.searchAndPlay(query);
            const s = await c.getStatus();
            if (s.title !== 'Nothing playing!') {
                printSuccess(`Playing: ${chalk.bold(s.title)} — ${s.artist}`);
            } else {
                printInfo('Could not play. Try a different query.');
            }
        } else {
            const s = await c.getStatus();
            if (s.isPlaying) {
                printInfo('Already playing.');
            } else {
                await c.play();
                printSuccess('Resumed playback');
            }
        }
    }));

program
    .command('pause')
    .description('Pause playback')
    .action(wrap(async (c) => { await c.pause(); printSuccess('Paused'); }));

program
    .command('toggle').alias('t')
    .description('Toggle play/pause')
    .action(wrap(async (c) => {
        c.toggle();
        const s = await c.getStatus();
        printSuccess(s.isPlaying ? 'Playing' : 'Paused');
    }));

program
    .command('next').alias('n')
    .description('Skip to next track')
    .action(wrap(async (c) => {
        c.next();
        const s = await c.getStatus();
        printSuccess(`Skipped — ${s.title}`);
    }));

program
    .command('prev').alias('p')
    .description('Previous track')
    .action(wrap(async (c) => {
        c.prev();
        const s = await c.getStatus();
        printSuccess(`Previous — ${s.title}`);
    }));

program
    .command('volume [level]')
    .alias('vol')
    .description('Get or set volume (0–100), or up/down')
    .action(wrap(async (c, level) => {
        if (level === undefined) {
            const s = await c.getStatus();
            printInfo(`Volume: ${s.volume}%`);
            return;
        }
        const n = parseVolumeArg(level);
        if (n === null) { printError('Usage: volume (0–100 | up | down | +N | -N)'); return; }
        let v;
        if (typeof n === 'number' && n >= 0 && n <= 100) {
            v = await c.setVolume(n);
        } else if (n > 0) {
            await c.volumeUp(n);
            const s = await c.getStatus();
            v = s.volume;
        } else {
            await c.volumeDown(-n);
            const s = await c.getStatus();
            v = s.volume;
        }
        printSuccess(`Volume: ${v}%`);
    }));

program
    .command('shuffle')
    .description('Toggle shuffle')
    .action(wrap(async (c) => { c.toggleShuffle(); printSuccess('Shuffle toggled'); }));

program
    .command('repeat')
    .description('Toggle repeat')
    .action(wrap(async (c) => { c.toggleRepeat(); printSuccess('Repeat toggled'); }));

program
    .command('like')
    .description('Like / unlike current track')
    .action(wrap(async (c) => { c.like(); printSuccess('Liked / unliked'); }));

program
    .command('interactive').alias('i')
    .description('Live interactive player')
    .action(async () => {
        const { runInteractive } = await import('../src/interactive.js');
        try {
            const c = createController();
            c.ensureDesktop();
            await runInteractive(c);
        } catch (err) {
            printError(err.message);
            process.exit(1);
        }
    });

if (process.argv.length === 2) process.argv.push('interactive');

function parseVolumeArg(s) {
    if (!s) return null;
    if (s === 'up') return 10;
    if (s === 'down') return -10;
    if (s.startsWith('+')) return parseInt(s.slice(1)) || null;
    if (s.startsWith('-')) return -(parseInt(s.slice(1)) || null);
    const n = parseInt(s);
    if (!isNaN(n) && n >= 0 && n <= 100) return n;
    return null;
}

program.parse(process.argv);
