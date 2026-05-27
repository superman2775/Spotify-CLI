import { exec, spawn } from 'child_process';

const APPCOMMAND = {
    PLAY_PAUSE: 917504,
    NEXT:       720896,
    PREV:       786432,
    VOL_UP:     655360,
    VOL_DOWN:   589824,
};

let _trackKey = '';
let _trackStart = 0;

function runPowershell(script) {
    return new Promise((resolve) => {
        const cp = spawn('powershell', [
            '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script,
        ], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000 });
        let out = '';
        cp.stdout.on('data', (c) => { out += c.toString(); });
        cp.on('close', () => resolve(out.trim()));
        cp.on('error', () => resolve(''));
    });
}

function sendAppCommand(cmd) {
    runPowershell(`
        Add-Type -TypeDefinition '
            using System;using System.Runtime.InteropServices;
            public class W{[DllImport("user32.dll")]public static extern IntPtr SendMessage(IntPtr h,uint m,IntPtr w,IntPtr l);}
        ';
        $proc=Get-Process -Name Spotify -ErrorAction SilentlyContinue|Where-Object{$_.MainWindowHandle -ne 0}|Select-Object -First 1;
        if(-not$proc){exit}
        [W]::SendMessage($proc.MainWindowHandle,0x319,[IntPtr]::Zero,[IntPtr]${cmd});
    `);
}

export function ensureOpen() {
    exec(
        'powershell -NoProfile -Command "(Get-Process -Name Spotify -ErrorAction SilentlyContinue).Count -gt 0"',
        { windowsHide: true, timeout: 5000, encoding: 'utf8' },
        (err, stdout) => {
            if (!err && stdout.trim() === 'True') return;
            spawn('explorer.exe', ['spotify:'], { detached: true, stdio: 'ignore' }).unref();
        }
    );
}

export async function getStatus() {
    const raw = await runPowershell(SCRIPT_STATUS);

    let s;
    try { s = JSON.parse(raw); } catch { s = {}; }

    let title = s.title || '';
    let artist = s.artist || '';
    let positionMs = s.positionMs;
    let durationMs = s.durationMs;
    let isPlaying = s.isPlaying;
    let volume = s.volume;
    let isShuffled = s.isShuffled;
    let isRepeating = s.isRepeating;
    let repeatOne = s.repeatOne;

    if (!title) {
        const wt = await runPowershell(
            '(Get-Process -Name Spotify -ErrorAction SilentlyContinue|Where-Object{$_.MainWindowTitle}|Select-Object -First 1).MainWindowTitle'
        );
        const p = parseTitle(wt);
        title = p.title;
        artist = p.artist;
    }

    const trackKey = title + '||' + artist;
    if (trackKey !== _trackKey) {
        _trackKey = trackKey;
        _trackStart = Date.now();
    }

    if (title === 'Nothing playing!' || !title) {
        _trackStart = 0;
        return {
            title: 'Nothing playing!', artist: '',
            position: '0:00', duration: '', positionSec: 0, durationSec: 0, progress: 0,
            isPlaying: false, isShuffled: false, isRepeating: false, repeatOne: false,
            volume: volume ?? 50, isLiked: false, trackStart: 0,
        };
    }

    let positionSec = 0;
    let hasSmtcPos = false;
    if (positionMs != null && positionMs > 0) {
        positionSec = Math.round(positionMs / 1000);
        hasSmtcPos = true;
    } else if (_trackStart > 0) {
        positionSec = Math.round((Date.now() - _trackStart) / 1000);
    }

    let durationSec = 0;
    if (durationMs != null && durationMs > 0) {
        durationSec = Math.round(durationMs / 1000);
    }

    const progress = durationSec > 0 ? Math.round((positionSec / durationSec) * 100) : 0;

    return {
        title: title || 'Nothing playing!', artist: artist || '',
        position: fmtSec(positionSec), duration: durationSec > 0 ? fmtSec(durationSec) : '',
        positionSec, durationSec, progress,
        isPlaying: isPlaying != null ? isPlaying : true,
        isShuffled: isShuffled || false, isRepeating: isRepeating || false,
        repeatOne: repeatOne || false, volume: volume ?? 50, isLiked: false,
        trackStart: hasSmtcPos ? 0 : _trackStart,
    };
}

function parseTitle(raw) {
    if (!raw || /^Spotify( Free| Premium)?$/.test(raw)) return { title: 'Nothing playing!', artist: '' };
    const dash = raw.indexOf(' - ');
    if (dash === -1) return { title: raw, artist: '' };
    return { title: raw.slice(dash + 3), artist: raw.slice(0, dash) };
}

export function toggle()    { sendAppCommand(APPCOMMAND.PLAY_PAUSE); }
export function next()      { sendAppCommand(APPCOMMAND.NEXT); }
export function prev()      { sendAppCommand(APPCOMMAND.PREV); }
export function volumeUp()  { sendAppCommand(APPCOMMAND.VOL_UP); }
export function volumeDown(){ sendAppCommand(APPCOMMAND.VOL_DOWN); }

export async function play()  { const s = await getStatus(); if (!s.isPlaying) toggle(); }
export async function pause() { const s = await getStatus(); if (s.isPlaying) toggle(); }

export function setVolume(target) {
    const clamped = Math.max(0, Math.min(100, Math.round(target)));
    runPowershell(SCRIPT_SET_VOLUME.replace('__VAL__', clamped));
    return clamped;
}

//i present to you: the most shitty code ever made. enjoy :D
export function toggleShuffle() { runPowershell(SCRIPT_CLICK_BUTTON.replace('__NAME__', 'shuffle|Shuffle|willekeurig|aléatoire|aleatorio|zufall|random|mélanger')); }
export function toggleRepeat()  { runPowershell(SCRIPT_CLICK_BUTTON.replace('__NAME__', 'herhalen|Herhalen|repeat|Repeat|répéter|wiederholen|repetir|loop|herhaal|opnieuw')); }
export function toggleLike()    { runPowershell(SCRIPT_CLICK_BUTTON.replace('__NAME__', 'leuk vindt|Toevoegen aan|Verwijderen uit|Save to Your Library|Remove from Your Library|Like|heart|Add to Liked Songs|Ajouter|Supprimer|Hinzufügen|Entfernen|Añadir|Eliminar|favoriet|liked')); }

export function seekTo(positionMs) {
    runPowershell(SCRIPT_SEEK.replace('__VAL__', Math.max(0, Math.round(positionMs))));
}

export async function seekRelative(seconds) {
    const s = await getStatus();
    seekTo(Math.max(0, (s.positionSec + seconds) * 1000));
}

export async function searchAndPlay(query) {
    const escaped = query.replace(/'/g, "''");
    await runPowershell(`
        Start-Process "spotify:search:${escaped}"
        Start-Sleep -Seconds 3
        Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
        $proc = Get-Process -Name Spotify -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
        if (-not $proc) { exit }
        $ae = [System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$proc.MainWindowHandle)
        $all = $ae.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
        # Find play button with track name before action (ends with "afspelen"/"Play")
        foreach ($el in $all) {
            try {
                $ip = $el.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
                $n = $el.Current.Name
                if ($n -match '.+\\b(afspelen|Afspelen|Play|play|Lire|lire|Wiedergabe|Reproducir|Riproduci)\\b$') {
                    $ip.Invoke()
                    break
                }
            } catch {}
        }
    `);
    _trackKey = '';
    _trackStart = 0;
}

//powershell scripts below, if you wanna see some horror

const SCRIPT_STATUS = `
$ErrorActionPreference='SilentlyContinue'
$r=@{}
# SMTC
try{
    Add-Type -AssemblyName System.Runtime.WindowsRuntime
    $asTask=[System.WindowsRuntimeSystemExtensions].GetMethods()|?{$_.Name-eq'AsTask'-and$_.GetParameters().Count-eq 1 -and$_.IsGenericMethodDefinition}|Select -First 1
    if($asTask){
        function Await($O,$T){$t=$asTask.MakeGenericMethod($T).Invoke($null,@($O));$t.Wait(5000)|Out-Null;$t.Result}
        [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]|Out-Null
        $mgr=Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
        $sess=$mgr.GetCurrentSession()
        if($sess){
            $props=Await ($sess.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
            $tl=$sess.GetTimelineProperties()
            $pb=$sess.GetPlaybackInfo()
            $r.title=$props.Title
            $r.artist=$props.Artist
            $r.positionMs=[int]$tl.Position.TotalMilliseconds
            $r.durationMs=[int]$tl.MaxSeekTime.TotalMilliseconds
            $r.isPlaying=($pb.PlaybackStatus -eq 4)
            try{$r.isShuffled=[bool]$pb.IsShuffleActive}catch{}
            try{$rm=[int]$pb.AutoRepeatMode;$r.isRepeating=($rm-ne 0);$r.repeatOne=($rm-eq 2)}catch{}
        }
    }
}catch{}
# UIA for volume
try{
    Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
    $proc=Get-Process -Name Spotify -ErrorAction SilentlyContinue|Where-Object{$_.MainWindowHandle -ne 0}|Select-Object -First 1
    if($proc){
        $ae=[System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$proc.MainWindowHandle)
        $cond=[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::Slider)
        $sliders=$ae.FindAll([System.Windows.Automation.TreeScope]::Descendants,$cond)
        foreach($s in $sliders){
            if($s.Current.Name -match 'volume|Volume'){
                $rv=$s.GetCurrentPattern([System.Windows.Automation.RangeValuePattern]::Pattern)
                $r.volume=[math]::Round($rv.Current.Value * 100)
                break
            }
        }
    }
}catch{}
$r|ConvertTo-Json -Compress
`;

const SCRIPT_SET_VOLUME = `
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$ErrorActionPreference='SilentlyContinue'
$proc=Get-Process -Name Spotify -ErrorAction SilentlyContinue|Where-Object{$_.MainWindowHandle -ne 0}|Select-Object -First 1;if(-not$proc){exit}
$ae=[System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$proc.MainWindowHandle)
$cond=[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::Slider)
$sliders=$ae.FindAll([System.Windows.Automation.TreeScope]::Descendants,$cond)
foreach($s in $sliders){
    if($s.Current.Name -match 'volume|Volume'){
        $rv=$s.GetCurrentPattern([System.Windows.Automation.RangeValuePattern]::Pattern)
        $rv.SetValue((__VAL__)/100)
        break
    }
}
`;

const SCRIPT_SEEK = `
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$ErrorActionPreference='SilentlyContinue'
$proc=Get-Process -Name Spotify -ErrorAction SilentlyContinue|Where-Object{$_.MainWindowHandle -ne 0}|Select-Object -First 1;if(-not$proc){exit}
$ae=[System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$proc.MainWindowHandle)
$cond=[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::Slider)
$sliders=$ae.FindAll([System.Windows.Automation.TreeScope]::Descendants,$cond)
foreach($s in $sliders){
    if($s.Current.Name -match 'voortgang|Voortgang|progress|Progress|Fortschritt|progreso|posizion|seek|Seek|timeline|posición'){
        $rv=$s.GetCurrentPattern([System.Windows.Automation.RangeValuePattern]::Pattern)
        $rv.SetValue(__VAL__)
        break
    }
}
`;

const SCRIPT_CLICK_BUTTON = `
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$ErrorActionPreference='SilentlyContinue'
$proc=Get-Process -Name Spotify -ErrorAction SilentlyContinue|Where-Object{$_.MainWindowHandle -ne 0}|Select-Object -First 1;if(-not$proc){exit}
$ae=[System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$proc.MainWindowHandle)
$all=$ae.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
foreach($el in $all){try{$ip=$el.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern);$n=$el.Current.Name;$h=$el.Current.HelpText;if($n -match '__NAME__' -or ($h -and $h -match '__NAME__')){$ip.Invoke();break}}catch{}}
`;

function fmtSec(s) {
    const m = Math.floor(s / 60);
    return `${m}:${String(s % 60).padStart(2, '0')}`;
}
