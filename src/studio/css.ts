/** The Studio's look: dark, dense, monospace numbers, the film's frame the only bright thing on screen. */
export const STUDIO_CSS = `
:root { --bg: #0d1117; --panel: #151b24; --line: #2a3442; --text: #dce4ee; --dim: #8796a8; --accent: #ffd24a; --cyan: #8ff4ff; --pink: #ff5a8a; }
* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; background: var(--bg); color: var(--text); font: 13px/1.35 system-ui, sans-serif; overflow: hidden; }
button, select, input, textarea { font: inherit; color: var(--text); }
button, select { background: #1f2835; border: 1px solid #364456; border-radius: 4px; padding: 3px 9px; cursor: pointer; }
button:hover { border-color: #5a6e88; }
button.on { background: #2d6fa6; border-color: #4a92cc; }
button.rec.on { background: #a82a3a; border-color: #d84a5a; }
.studio { display: grid; grid-template-rows: auto 1fr auto; height: 100vh; }
.top { display: flex; gap: 6px; align-items: center; padding: 6px 10px; background: var(--panel); border-bottom: 1px solid var(--line); flex-wrap: wrap; }
.top a { color: var(--dim); text-decoration: none; margin-right: 6px; }
.top a:hover { color: var(--text); }
.top .title { font-weight: 600; margin-right: 4px; }
.top .meta { color: var(--dim); font: 12px ui-monospace, monospace; }
.top .gap { flex: 1; }
.mid { position: relative; display: grid; grid-template-columns: 1fr auto; min-height: 0; }
.view { position: relative; overflow: hidden; background: #07090d; min-height: 0; }
.view canvas { position: absolute; display: block; }
.view .labels { position: absolute; inset: 0; pointer-events: none; }
.view .labels span { position: absolute; transform: translate(-50%, -130%); font: 11px ui-monospace, monospace; color: #fff; background: rgba(0,0,0,.6); padding: 1px 4px; border-radius: 3px; white-space: nowrap; }
.view .labels span.off { opacity: .4; }
.view .hud { position: absolute; left: 8px; bottom: 8px; font: 11px ui-monospace, monospace; color: var(--dim); background: rgba(0,0,0,.55); padding: 4px 7px; border-radius: 4px; pointer-events: none; white-space: pre; }
.side { width: 330px; background: var(--panel); border-left: 1px solid var(--line); overflow: auto; padding: 8px 10px; display: none; }
.side.open { display: block; }
.side h4 { margin: 10px 0 4px; font: 600 12px system-ui; color: var(--accent); text-transform: uppercase; letter-spacing: .04em; }
.side h4:first-child { margin-top: 2px; }
.side .row { display: flex; gap: 6px; align-items: center; margin: 4px 0; flex-wrap: wrap; }
.side textarea { width: 100%; min-height: 90px; background: #0a0e14; color: #bfe8ff; border: 1px solid var(--line); font: 11px ui-monospace, monospace; }
.side .hint { color: var(--dim); font-size: 12px; }
.side .actor { display: flex; justify-content: space-between; padding: 3px 6px; border-radius: 3px; cursor: pointer; font: 12px ui-monospace, monospace; }
.side .actor:hover { background: #1f2835; }
.side .actor.off { opacity: .45; }
.side .slider { display: grid; grid-template-columns: 70px 1fr 44px; gap: 6px; align-items: center; font: 11px ui-monospace, monospace; }
.side .slider b { text-align: right; color: var(--accent); font-weight: 600; }
.bottom { background: var(--panel); border-top: 1px solid var(--line); padding: 6px 10px 8px; }
.transport { display: flex; gap: 6px; align-items: center; margin-bottom: 6px; }
.transport .time { font: 13px ui-monospace, monospace; min-width: 150px; }
.transport .shot { color: var(--cyan); font: 12px ui-monospace, monospace; }
.tl { position: relative; user-select: none; cursor: pointer; }
.tl .ruler-row { height: 16px; border-bottom: 1px solid var(--line); }
.tl .ruler-row span { position: absolute; top: 0; font: 10px ui-monospace, monospace; color: var(--dim); transform: translateX(2px); }
.tl .ruler-row i { position: absolute; bottom: 0; width: 1px; height: 5px; background: #3a4656; }
.tl .track { position: relative; height: 18px; border-bottom: 1px solid #1c2430; }
.tl .track .name { position: absolute; left: 0; top: 0; width: 84px; height: 100%; font: 10px/18px ui-monospace, monospace; color: var(--dim); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; background: var(--panel); z-index: 1; padding-left: 2px; }
.tl .lane { position: absolute; left: 88px; right: 0; top: 0; bottom: 0; }
.tl .seg { position: absolute; top: 1px; bottom: 1px; font: 10px/16px ui-monospace, monospace; padding-left: 3px; white-space: nowrap; overflow: hidden; border-radius: 2px; color: #e8eef6; }
.tl .mark { position: absolute; top: 3px; bottom: 3px; width: 3px; border-radius: 1px; }
.tl .head { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--pink); z-index: 3; pointer-events: none; }
.tl .warp { position: absolute; top: 0; bottom: 0; background: rgba(140, 120, 255, .14); pointer-events: none; }
.help { position: fixed; inset: 0; background: rgba(0,0,0,.7); display: none; place-items: center; z-index: 100; }
.help.open { display: grid; }
.help > div { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 16px 20px; max-width: 640px; }
.help table { border-collapse: collapse; }
.help td { padding: 2px 10px 2px 0; vertical-align: top; }
.help td:first-child { font: 12px ui-monospace, monospace; color: var(--accent); white-space: nowrap; }
.toast { position: fixed; left: 50%; top: 52px; transform: translateX(-50%); background: #2d6fa6; color: #fff; padding: 6px 12px; border-radius: 4px; z-index: 120; pointer-events: none; transition: opacity .3s; }
.problems { position: absolute; left: 8px; top: 8px; right: 8px; background: rgba(120, 20, 30, .92); color: #fff; padding: 8px 10px; border-radius: 4px; font: 12px ui-monospace, monospace; white-space: pre-wrap; z-index: 5; }
`;
