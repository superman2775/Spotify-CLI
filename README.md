# ♫ spotify-cli

Use Spotify from your command line!
There might be some lag though, but it is almost unsolveable, since I didn't want to use the API, because Spotify made it only available to Premium users :(

## Requirements

- Windows 10 or later
- Node.js 18+
- npm
- Spotify Desktop app
    
It is preferable that the desktop app is not installed through the Microsoft Store. You can just download it from [here](https://download.scdn.co/SpotifySetup.exe)

## Installation

```bash
git clone https://github.com/superman2775/Spotify-CLI.git
cd Spotify-CLI
npm install
npm link
```

You can now use `spotify-cli`.

## Commands

This is a list of all commands. It is recommended to use spotify-cli and just use the interactive menu. This way, you don't need 5 hours of studying commands. Yippie!

| Command | Alias | Description |
|---|---|---|
| `spotify-cli` | | Launch interactive player (default) |
| `spotify-cli interactive` | `i` | Live interactive player |
| `spotify-cli status` | | Show currently playing track |
| `spotify-cli play [query]` | | Resume playback, or search and open a track |
| `spotify-cli pause` | | Pause playback |
| `spotify-cli toggle` | `t` | Toggle play/pause |
| `spotify-cli next` | `n` | Skip to next track |
| `spotify-cli prev` | `p` | Previous track |
| `spotify-cli volume [level]` | `vol` | Get or set volume (0–100, up, down, +N, -N) |
| `spotify-cli shuffle` | | Toggle shuffle |
| `spotify-cli repeat` | | Toggle repeat |
| `spotify-cli like` | | Like / unlike current track |


### Keyboard shortcuts

| Key | Action |
|---|---|
| `Space` | Play / Pause |
| `→` | Next track |
| `←` | Previous track |
| `+` / `=` | Volume up 10% |
| `-` | Volume down 10% |
| `s` | Toggle shuffle |
| `r` | Toggle repeat |
| `l` | Like / unlike |
| `/` | Search (type query, Enter to search in Spotify) |
| `q` / `Ctrl+C` | Quit |


Disclaimer: This project might not work, if it doesn't, please open an issue so I can try to fix it.
This project has lots of unreliable code. This is my first time making a CLI tool, and i kinda overestimated myself lol. I had to fix half of it with AI because I simply didn't know how to do it. Code might become better soon.