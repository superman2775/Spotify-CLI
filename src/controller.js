import * as desktop from './desktop.js';

export function createController() {
    return {
        getStatus: () => desktop.getStatus(),

        play: (uri) => {
            if (uri) return desktop.searchAndPlay(uri);
            return desktop.play();
        },
        pause: () => desktop.pause(),
        toggle: () => { desktop.toggle(); return Promise.resolve(); },
        next: () => { desktop.next(); return Promise.resolve(); },
        prev: () => { desktop.prev(); return Promise.resolve(); },

        setVolume: (level) => Promise.resolve(desktop.setVolume(level)),
        volumeUp: async (step) => {
            const s = await desktop.getStatus();
            desktop.setVolume(Math.min(100, s.volume + step));
        },
        volumeDown: async (step) => {
            const s = await desktop.getStatus();
            desktop.setVolume(Math.max(0, s.volume - step));
        },

        toggleShuffle: () => { desktop.toggleShuffle(); return Promise.resolve(); },
        toggleRepeat: () => { desktop.toggleRepeat(); return Promise.resolve(); },
        like: () => { desktop.toggleLike(); return Promise.resolve(true); },

        searchAndPlay: (query) => desktop.searchAndPlay(query),
        searchResults: () => Promise.resolve([]),

        seekTo: async (pct) => {
            const s = await desktop.getStatus();
            desktop.seekTo(Math.round((pct / 100) * s.durationSec * 1000));
        },
        seekRelative: (sec) => desktop.seekRelative(sec),

        getDevices: () => Promise.resolve([]),
        transferToDevice: () => Promise.resolve(),
        ensureDesktop: () => { desktop.ensureOpen(); return Promise.resolve(); },
    };
}
