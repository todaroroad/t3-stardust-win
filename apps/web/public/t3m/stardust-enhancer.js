/**
 * T3M版 Built-in Enhancer Suite v4.1.0 (Desktop Electron + Web + Installed PWA)
 *
 *  1) Telegram-style Left Vertical Project Folder Rail + macOS Finder-style Multi-Favorites Links (68px, pinned divider, dual-color live badges)
 *  2) Bottom Utility Actions: 提醒 (Removable Completed List) · 导出 · 工作流
 *  3) Native OS Notification Passthrough (zero custom OS/toast notification duplication so Windows click-to-jump works natively)
 *  4) Turn-Fold & Live Working Row Model + Token Usage Pills + Hi-Res Vinyl Glass Audio Preview Deck CSS
 */
(() => {
  'use strict';

  const initEnhancer = () => {
    if (window.__T3_WEB_ENHANCER_CLEANUP__) {
      try {
        window.__T3_WEB_ENHANCER_CLEANUP__();
      } catch {}
    }

    const RAIL_WIDTH = 68;
    const COMPLETED_LIST_KEY = 't3m:completed-threads:v1';
    const RAIL_ORDER_KEY = 't3m:project-rail-order:v1';
    const RAIL_FAVORITES_KEY = 't3m:rail-favorites:v1';
    const RAIL_UTILITY_ORDER_KEY = 't3m:rail-utility-order:v1';
    const RAIL_UTILITY_TOP_SET_KEY = 't3m:rail-utility-top:v1';
    const DEFAULT_UTILITY_ORDER = ['__notify__', '__export__'];
    const IS_ELECTRON = Boolean(window.desktopBridge);

    const MODEL_NAMES = {
      'gemini-4-carbon': 'Gemini 4 Carbon',
      'gemini-4-neon': 'Gemini 4 Neon',
      'gemini-4-argon': 'Gemini 4 Argon',
      'claude-opus-4-7': 'Claude Opus 4.7',
      'claude-opus-4-6': 'Claude Opus 4.6',
      'claude-sonnet-4-6': 'Claude Sonnet 4.6',
      'gpt-5.4': 'GPT-5.4',
      'gpt-5.3-codex': 'GPT-5.3 Codex',
    };

    const EFFORT_NAMES = {
      minimal: 'Minimal',
      low: 'Low',
      medium: 'Medium',
      high: 'High',
      xhigh: 'XHigh',
      max: 'Max',
      ultrathink: 'Ultrathink',
    };

    const COLOR_MAP = {
      emerald: '#10b981',
      green: '#22c55e',
      lime: '#84cc16',
      teal: '#14b8a6',
      cyan: '#06b6d4',
      sky: '#38bdf8',
      blue: '#3b82f6',
      indigo: '#6366f1',
      violet: '#8b5cf6',
      purple: '#a855f7',
      fuchsia: '#d946ef',
      pink: '#ec4899',
      rose: '#f43f5e',
      red: '#ef4444',
      orange: '#f97316',
      amber: '#f59e0b',
      yellow: '#eab308',
      gray: '#94a3b8',
    };

    const FALLBACK_PALETTE = [
      'sky',
      'emerald',
      'purple',
      'amber',
      'rose',
      'cyan',
      'lime',
      'indigo',
      'orange',
      'teal',
      'pink',
      'blue',
    ];

    const LUCIDE_SVGS = {
      all: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8"/><path d="M8 13h5"/>',
      layers:
        '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
      'layers-3':
        '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
      'folder-code':
        '<path d="M10 10.5 8 13l2 2.5"/><path d="m14 10.5 2 2.5-2 2.5"/><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>',
      'folder-git-2':
        '<path d="M9 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v5"/><circle cx="13" cy="12" r="2"/><path d="M18 19c-2.8 0-5-2.2-5-5v8"/><circle cx="20" cy="19" r="2"/>',
      server:
        '<rect width="20" height="8" x="2" y="2" rx="2" ry="2"/><rect width="20" height="8" x="2" y="14" rx="2" ry="2"/><line x1="6" x2="6.01" y1="6" y2="6"/><line x1="6" x2="6.01" y1="18" y2="18"/>',
      'message-square-dashed':
        '<path d="M10 17H7l-4 4v-7"/><path d="M14 17h1"/><path d="M14 3h1"/><path d="M19 3a2 2 0 0 1 2 2"/><path d="M21 14v1a2 2 0 0 1-2 2"/><path d="M21 9v1"/><path d="M3 9v1"/><path d="M5 3a2 2 0 0 0-2 2"/><path d="M9 3h1"/>',
      folder:
        '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
      code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
      'code-2': '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>',
      terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/>',
      globe:
        '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
      'globe-2':
        '<path d="M21.54 15H17a2 2 0 0 0-2 2v4.54"/><path d="M7 3.34V5a3 3 0 0 0 3 3a2 2 0 0 1 2 2c0 1.1.9 2 2 2a2 2 0 0 0 2-2c0-1.1.9-2 2-2h3.17"/><path d="M11 21.95V18a2 2 0 0 0-2-2a2 2 0 0 1-2-2v-1a2 2 0 0 0-2-2H2.05"/><circle cx="12" cy="12" r="10"/>',
      cpu: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
      bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
      database:
        '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/>',
      'book-open':
        '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
      book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>',
      rocket:
        '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
      star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
      heart:
        '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
      zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
      flame:
        '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
      compass:
        '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
      'graduation-cap':
        '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
      clapperboard:
        '<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="m6.2 5.3 3.1 3.9"/><path d="m12.4 3.4 3.1 4"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
      headphones:
        '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
      image:
        '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
      cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
      'git-branch':
        '<line x1="6" x2="6" y1="3" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
      bug: '<path d="m8 2 1.88 1.88"/><path d="M14.12 3.88 16 2"/><path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"/><path d="M12 20v-9"/><path d="M6.53 9C4.6 8.8 3 7.1 3 5"/><path d="M6 13H2"/><path d="M3 21c0-2.1 1.7-3.9 3.8-4"/><path d="M20.97 5c0 2.1-1.6 3.8-3.5 4"/><path d="M22 13h-4"/><path d="M17.2 17c2.1.1 3.8 1.9 3.8 4"/>',
      bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
      'file-text':
        '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
      'file-spreadsheet':
        '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M8 13h2"/><path d="M14 13h2"/><path d="M8 17h2"/><path d="M14 17h2"/>',
      monitor:
        '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
      'volume-2':
        '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
      sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
      calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
      'key-round':
        '<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>',
      'shield-check':
        '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
      'flask-conical':
        '<path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2"/><path d="M6.453 15h11.094"/><path d="M8.5 2h7"/>',
      film: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>',
      music:
        '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
      'audio-lines':
        '<path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/>',
      palette:
        '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
      video:
        '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
      smartphone: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
      'app-window': '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M10 4v4"/><path d="M2 8h20"/><path d="M6 4v4"/>',
      'trending-up': '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
      'pen-line': '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
      workflow: '<rect width="8" height="8" x="3" y="3" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect width="8" height="8" x="13" y="13" rx="2"/>',
      archive:
        '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
      inbox:
        '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
      wrench:
        '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
      blocks:
        '<rect width="7" height="7" x="14" y="3" rx="1"/><path d="M10 21V8a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1H3"/>',
      lightbulb:
        '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
      package:
        '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><polyline points="3.29 7 12 12 20.71 7"/><path d="m7.5 4.27 9 5.15"/>',
      gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
      'chart-no-axes-column': '<line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/>',
      presentation: '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>',
      sparkles:
        '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
      'sliders-horizontal':
        '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
      'folder-plus':
        '<path d="M12 10v6"/><path d="M9 13h6"/><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
      bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
      'check-circle':
        '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
      pin: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
      'pin-off':
        '<path d="M12 17v5"/><path d="M15 9.34V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H7.89"/><path d="m2 2 20 20"/><path d="M9 9v1.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h11"/>',
      'arrow-up': '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
      'arrow-down': '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
      download:
        '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
      'folder-down':
        '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/><path d="M12 10v6"/><path d="m15 13-3 3-3-3"/>',
      'chevron-right': '<path d="m9 18 6-6-6-6"/>',
      check: '<polyline points="20 6 9 17 4 12"/>',
      'list-checks':
        '<rect width="7" height="7" x="3" y="3" rx="1"/><path d="m4.5 6.5 1.5 1.5 2.5-3"/><path d="M14 5h7"/><path d="M14 9h7"/><rect width="7" height="7" x="3" y="14" rx="1"/><path d="M14 16h7"/><path d="M14 20h7"/>',
      'panel-top': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/>',
      'folder-heart':
        '<path d="M11 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v1.5"/><path d="M13.9 17.45c-1.2-1.2-1.14-2.8-.2-3.73a2.43 2.43 0 0 1 3.44 0l.36.34.36-.34a2.43 2.43 0 0 1 3.45.01c.95.95 1 2.53-.2 3.74L17.5 21Z"/>',
      plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
      'trash-2':
        '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
      search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
      'link-2':
        '<path d="M9 17H7A5 5 0 0 1 7 7h2"/><path d="M15 7h2a5 5 0 1 1 0 10h-2"/><line x1="8" x2="16" y1="12" y2="12"/>',
      x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    };

    const SEMANTIC_FOLDER_RULES = [
      [/总控|控制台|中枢|control|dashboard|console|admin|hub/i, 'sliders-horizontal', 'amber'],
      [/工作箱|ai[-_\s]?workspace|agent[-_\s]?box|workbench/i, 'folder-code', 'emerald'],
      [/日常|每日|生活|日记|日程|待办|daily|life|journal|routine/i, 'sun', 'amber'],
      [/资源|教程|书签|收藏|课程|导航|指南|手册|resource|tutorial|guide|bookmark|course/i, 'bookmark', 'cyan'],
      [/越狱|红队|渗透|密钥|鉴权|权限|漏洞|jailbreak|redteam|exploit|auth/i, 'key-round', 'teal'],
      [/安全|防护|合规|审计|加密|隐私|security|shield|audit|crypto/i, 'shield-check', 'emerald'],
      [/逆向|反编译|二进制|脱壳|破解|固件|调试|reverse|decompile|binary|ida|ghidra/i, 'cpu', 'violet'],
      [/大模型|本地模型|模型|推理|微调|训练|llm|ollama|vllm|comfy|lora|checkpoint/i, 'bot', 'purple'],
      [/文献|论文|学术|科研|期刊|paper|literature|scholar/i, 'book-open', 'rose'],
      [/学习|总结|汇总|知识库|笔记|读书|阅读|summary|study|note|wiki/i, 'file-text', 'indigo'],
      [/生信|基因|组学|单细胞|转录|测序|蛋白|临床|医学|实验|bio|rna|dna|genom|clinic|med|lab/i, 'flask-conical', 'teal'],
      [/视频|影视|短剧|分镜|动画|剪辑|漫剧|video|movie|film|anime|storyboard|toon/i, 'film', 'emerald'],
      [/音乐|音频|歌曲|配音|播客|声学|编曲|music|audio|song|voice|tts|podcast/i, 'audio-lines', 'pink'],
      [/图片|图像|画图|生图|视觉|摄影|设计|美术|海报|image|photo|design|art|ui|ux/i, 'palette', 'pink'],
      [/软件|网站|网页|前端|站点|博客|门户|浏览器|web|site|frontend|portal|saas|app/i, 'globe-2', 'sky'],
      [/手机|移动端|安卓|小程序|ios|android|mobile|apk/i, 'smartphone', 'blue'],
      [/桌面|客户端|窗口|windows|mac|electron|desktop/i, 'app-window', 'blue'],
      [/服务器|部署|运维|云|容器|节点|集群|代理|server|cloud|infra|devops|docker|vps|clash|proxy/i, 'server', 'cyan'],
      [/数据库|数据|表格|爬虫|采集|统计|报表|data|sql|db|sheet|excel|crawl|analytics/i, 'database', 'blue'],
      [/量化|交易|股票|基金|金融|行情|策略|回测|财务|账单|quant|trade|trading|finance|stock|billing/i, 'trending-up', 'amber'],
      [/写作|内容|小说|文案|公众号|自媒体|剧本|创作|稿件|writing|content|novel|story|blog|post/i, 'pen-line', 'orange'],
      [/工作流|自动化|定时|流水线|编排|workflow|automation|pipeline|cron/i, 'workflow', 'violet'],
      [/归档|备份|历史|旧版|封存|回收|archive|backup|legacy|old|history/i, 'archive', 'lime'],
      [/下载|临时|草稿|未归类|杂项|download|temp|tmp|scratch|inbox|misc/i, 'inbox', 'gray'],
      [/索引|规则|规范|配置|预设|模板|index|rule|config|preset|template/i, 'layers-3', 'indigo'],
      [/工具|插件|脚本|助手|效率|实用|tool|plugin|script|util|helper|cli/i, 'wrench', 'cyan'],
      [/开发|代码|工程|编程|源码|仓库|框架|组件|dev|code|repo|sdk|lib|pkg/i, 'code-2', 'sky'],
    ];

    const SEMANTIC_FALLBACK_SPECS = [
      ['folder-code', 'sky'],
      ['layers-3', 'indigo'],
      ['sparkles', 'purple'],
      ['blocks', 'emerald'],
      ['lightbulb', 'amber'],
      ['folder-git-2', 'cyan'],
      ['package', 'orange'],
      ['gauge', 'teal'],
      ['terminal', 'blue'],
      ['chart-no-axes-column', 'rose'],
    ];

    function resolveSemanticProjectIcon(title) {
      const cleaned = String(title || '').normalize('NFKC').trim();
      if (!cleaned) return { name: 'folder', color: 'sky' };
      for (const [re, name, color] of SEMANTIC_FOLDER_RULES) {
        if (re.test(cleaned)) return { name, color };
      }
      const pair = SEMANTIC_FALLBACK_SPECS[hashString(cleaned.toLowerCase()) % SEMANTIC_FALLBACK_SPECS.length];
      return { name: pair[0], color: pair[1] };
    }

    function svgIcon(name, size = 16) {
      const inner = LUCIDE_SVGS[name] || LUCIDE_SVGS.folder;
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
    }

    function hashString(str) {
      let h = 2166136261;
      for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return h >>> 0;
    }

    function pickMonogramGlyph(title) {
      if (!title) return 'P';
      const cleaned = title.trim();
      const first = [...cleaned][0] || 'P';
      if (/^[a-z]$/i.test(first)) {
        const two = cleaned.slice(0, 2);
        return /^[a-z]{2}$/i.test(two) ? two.toUpperCase() : first.toUpperCase();
      }
      return first;
    }

    function shortRailLabel(label) {
      if (!label) return '';
      if (label === 'No project' || label === '无项目') return '未归类';
      if (label === 'Downloads') return '下载';
      if (label === 'Dropbox下载') return 'Dropbox';
      return label;
    }

    function fmtTok(n) {
      if (typeof n !== 'number' || !Number.isFinite(n)) return null;
      if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
      if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
      return String(Math.round(n));
    }

    function fmtDuration(startedAt, completedAt) {
      if (!startedAt) return '';
      const t0 = Date.parse(startedAt);
      const t1 = completedAt ? Date.parse(completedAt) : Date.now();
      if (!Number.isFinite(t0) || !Number.isFinite(t1) || t1 <= t0) return '';
      const sec = Math.max(1, Math.round((t1 - t0) / 1000));
      if (sec < 60) return `${sec}s`;
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      if (m < 60) return s > 0 ? `${m}m ${s}s` : `${m}m`;
      const h = Math.floor(m / 60);
      return `${h}h ${m % 60}m`;
    }

    function fmtClockTime(ts) {
      try {
        const d = new Date(ts);
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      } catch {
        return '';
      }
    }

    function formatModelLabel(run) {
      if (!run) return null;
      const rawSlug = run.executedModel || run.modelSelection?.model || run.model || null;
      if (!rawSlug) return null;
      const base = MODEL_NAMES[rawSlug] || rawSlug;
      const opts = Array.isArray(run.modelSelection?.options) ? run.modelSelection.options : [];
      const effortOpt = opts.find(
        (o) => o && (o.id === 'thought_level' || o.id === 'effort' || o.id === 'reasoningEffort')
      );
      const rawEffort = effortOpt?.value ? String(effortOpt.value) : null;
      const effort = rawEffort ? EFFORT_NAMES[rawEffort.toLowerCase()] || rawEffort : null;
      return effort ? `${base} (${effort})` : base;
    }

    // ==================== Removable Completed-Sessions List (Pure Notice List, Zero OS/Toast Duplication) ====================
    function loadCompletedList() {
      try {
        const raw = localStorage.getItem(COMPLETED_LIST_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
      } catch {
        return [];
      }
    }

    let completedHistory = loadCompletedList();

    function saveCompletedList() {
      try {
        localStorage.setItem(COMPLETED_LIST_KEY, JSON.stringify(completedHistory));
      } catch {}
    }

    const DISMISSED_COMPLETED_KEY = 't3m:dismissed-completed:v1';
    let isPressingNotifPopover = false;
    let lastNotifRenderSig = '';
    let cachedDismissedCompletedMap = null;
    let cachedAckAttentionMap = null;
    let cachedExportEnabled = null;
    let dismissedCacheVer = 0;
    let ackCacheVer = 0;
    let completedListVer = 0;

    function getEffectiveRoutePath() {
      try {
        const rawHash = window.location.hash || '';
        if (rawHash.startsWith('#/')) {
          const withoutHash = rawHash.slice(1);
          const qIdx = withoutHash.indexOf('?');
          const hIdx = withoutHash.indexOf('#');
          let end = withoutHash.length;
          if (qIdx >= 0 && qIdx < end) end = qIdx;
          if (hIdx >= 0 && hIdx < end) end = hIdx;
          return withoutHash.slice(0, end) || '/';
        }
      } catch {}
      return window.location.pathname || '/';
    }

    function isModalRoutePath(path) {
      return (
        path === '/settings' ||
        path.startsWith('/settings/') ||
        path === '/usage' ||
        path.startsWith('/usage/')
      );
    }

    const BLOCKING_MODAL_OVERLAY_SELECTOR = [
      '[data-slot="dialog-popup"]:not([data-closed]):not([hidden])',
      '[data-slot="alert-dialog-popup"]:not([data-closed]):not([hidden])',
      '[data-slot="command-dialog-popup"]:not([data-closed]):not([hidden])',
      '[data-project-scope-popup="true"]:not([data-closed]):not([hidden])',
    ].join(', ');

    const MODAL_AUTO_CLOSE_SELECTOR = [
      BLOCKING_MODAL_OVERLAY_SELECTOR,
      '[data-slot="combobox-popup"][data-open]',
    ].join(', ');

    function isBlockingModalOpen() {
      return Boolean(
        isModalRoutePath(getEffectiveRoutePath()) ||
          document.querySelector(BLOCKING_MODAL_OVERLAY_SELECTOR)
      );
    }

    function setFloatingOpenState(el, isOpen) {
      if (!el) return;
      el.setAttribute('data-open', isOpen ? '1' : '0');
      el.classList.toggle('is-open', Boolean(isOpen));
    }

    function readDismissedCompletedMap() {
      if (cachedDismissedCompletedMap !== null) return cachedDismissedCompletedMap;
      try {
        const raw = localStorage.getItem(DISMISSED_COMPLETED_KEY);
        if (!raw) {
          cachedDismissedCompletedMap = {};
          return cachedDismissedCompletedMap;
        }
        const parsed = JSON.parse(raw);
        cachedDismissedCompletedMap =
          parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
        return cachedDismissedCompletedMap;
      } catch {
        cachedDismissedCompletedMap = {};
        return cachedDismissedCompletedMap;
      }
    }

    function markDismissedCompleted(entriesObj) {
      if (!entriesObj || typeof entriesObj !== 'object') return;
      const keys = Object.keys(entriesObj);
      if (!keys.length) return;
      try {
        const cur = { ...readDismissedCompletedMap() };
        for (const k of keys) {
          cur[k] = String(entriesObj[k] || 'dismissed');
        }
        const trimmed = Object.fromEntries(Object.entries(cur).slice(-300));
        cachedDismissedCompletedMap = trimmed;
        dismissedCacheVer++;
        localStorage.setItem(DISMISSED_COMPLETED_KEY, JSON.stringify(trimmed));
      } catch {}
    }

    function refreshCompletedUi(forcePopover = false) {
      completedListVer++;
      saveCompletedList();
      invalidateRailSignatures();
      renderProjectRail();
      if (document.getElementById('t3-notif-popover')?.getAttribute('data-open') === '1') {
        renderNotifPopoverContent(forcePopover);
      }
    }

    const THREAD_EXPORT_ENABLED_KEY = 't3m:thread-export-enabled:v1';
    const THREAD_EXPORT_PREFS_KEY = 't3m:thread-export-prefs:v1';
    function getExportBridge() {
      return window.__t3mThreadExport || null;
    }
    function isThreadExportEnabled() {
      const bridge = getExportBridge();
      if (bridge && typeof bridge.isEnabled === 'function') {
        try {
          return Boolean(bridge.isEnabled());
        } catch {}
      }
      if (cachedExportEnabled !== null) return cachedExportEnabled;
      try {
        const raw = localStorage.getItem(THREAD_EXPORT_ENABLED_KEY);
        cachedExportEnabled = raw === null ? true : raw !== '0' && raw !== 'false';
        return cachedExportEnabled;
      } catch {
        cachedExportEnabled = true;
        return true;
      }
    }
    function setThreadExportUiEnabledFromRail(next) {
      cachedExportEnabled = Boolean(next);
      try {
        const bridge = getExportBridge();
        if (bridge && typeof bridge.setEnabled === 'function') {
          bridge.setEnabled(next);
        } else {
          localStorage.setItem(THREAD_EXPORT_ENABLED_KEY, next ? '1' : '0');
          window.dispatchEvent(new CustomEvent('t3m:thread-export-changed', { detail: { enabled: next } }));
        }
      } catch {}
    }
    function readExportPrefsFromRail() {
      const bridge = getExportBridge();
      if (bridge && typeof bridge.getPreferences === 'function') {
        try {
          return bridge.getPreferences();
        } catch {}
      }
      try {
        const raw = localStorage.getItem(THREAD_EXPORT_PREFS_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return {
          format: parsed?.format === 'md' ? 'md' : 'html',
          multiBundleMode:
            parsed?.multiBundleMode === 'merged' || parsed?.multiBundleMode === 'separate'
              ? parsed.multiBundleMode
              : 'zip',
          loadFullHistory: typeof parsed?.loadFullHistory === 'boolean' ? parsed.loadFullHistory : true,
          includeReasoning: typeof parsed?.includeReasoning === 'boolean' ? parsed.includeReasoning : true,
          includeToolSummary:
            typeof parsed?.includeToolSummary === 'boolean' ? parsed.includeToolSummary : false,
          inlineImagesBase64:
            typeof parsed?.inlineImagesBase64 === 'boolean' ? parsed.inlineImagesBase64 : true,
        };
      } catch {
        return {
          format: 'html',
          multiBundleMode: 'zip',
          loadFullHistory: true,
          includeReasoning: true,
          includeToolSummary: false,
          inlineImagesBase64: true,
        };
      }
    }
    function updateExportPrefsFromRail(patch) {
      const bridge = getExportBridge();
      if (bridge && typeof bridge.updatePreferences === 'function') {
        try {
          return bridge.updatePreferences(patch);
        } catch {}
      }
      const next = { ...readExportPrefsFromRail(), ...patch };
      try {
        localStorage.setItem(THREAD_EXPORT_PREFS_KEY, JSON.stringify(next));
        window.dispatchEvent(new CustomEvent('t3m:thread-export-prefs-changed', { detail: next }));
      } catch {}
      return next;
    }

    function readAckAttentionMapFromStorage() {
      if (cachedAckAttentionMap !== null) return cachedAckAttentionMap;
      try {
        const raw = localStorage.getItem('t3m:ack-attention:v1');
        if (!raw) {
          cachedAckAttentionMap = {};
          return cachedAckAttentionMap;
        }
        const parsed = JSON.parse(raw);
        cachedAckAttentionMap =
          parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
        return cachedAckAttentionMap;
      } catch {
        cachedAckAttentionMap = {};
        return cachedAckAttentionMap;
      }
    }

    function acknowledgeThreadsInStorage(entriesObj, notifyReact = true) {
      if (!entriesObj || typeof entriesObj !== 'object') return;
      const keys = Object.keys(entriesObj);
      if (!keys.length) return;
      try {
        const cur = { ...readAckAttentionMapFromStorage() };
        let changed = false;
        for (const k of keys) {
          const tok = String(entriesObj[k] || 'ack');
          if (cur[k] !== tok) {
            cur[k] = tok;
            changed = true;
          }
        }
        if (changed) {
          const trimmed = Object.fromEntries(Object.entries(cur).slice(-200));
          cachedAckAttentionMap = trimmed;
          ackCacheVer++;
          localStorage.setItem('t3m:ack-attention:v1', JSON.stringify(trimmed));
        }
      } catch {}
      const bridge = window.__t3mProjectRailBridge;
      if (bridge && typeof bridge.markThreadVisited === 'function') {
        const nowIso = new Date().toISOString();
        for (const k of keys) {
          try {
            bridge.markThreadVisited(k, nowIso);
          } catch {}
        }
      }
      if (notifyReact) {
        try {
          window.dispatchEvent(new CustomEvent('t3m:ack-attention-sync'));
        } catch {}
      }
    }

    function isWorkflowThreadRecord(t) {
      return Boolean(
        t &&
          (t.workflowRun != null ||
            t.lineage?.workflowStep === true ||
            String(t.id || '').startsWith('workflow:'))
      );
    }

    function readActiveRouteScopedKey() {
      try {
        const segs = getEffectiveRoutePath().split('/').filter(Boolean);
        if (segs.length !== 2) return null;
        const reserved = new Set(['settings', 'projects', 'pair', 'login', 'welcome', 'chat', 'workflows', 'usage']);
        if (reserved.has(segs[0]) || reserved.has(segs[1])) return null;
        return `${decodeURIComponent(segs[0])}:${decodeURIComponent(segs[1])}`;
      } catch {
        return null;
      }
    }

    function addCompletedRecord(entry) {
      // Replace existing record for same scoped thread so the list never stacks duplicates for one conversation
      completedHistory = completedHistory.filter(
        (item) =>
          !(
            item.threadId === entry.threadId &&
            (item.environmentId || '') === (entry.environmentId || '')
          )
      );
      completedHistory.unshift({
        ...entry,
        uid: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: typeof entry.createdAt === 'number' ? entry.createdAt : Date.now(),
      });
      if (completedHistory.length > 30) completedHistory.length = 30;
      refreshCompletedUi();
    }

    function removeCompletedItem(uid) {
      const target = completedHistory.find((item) => item.uid === uid);
      const before = completedHistory.length;
      completedHistory = completedHistory.filter((item) => item.uid !== uid);
      if (target && target.environmentId && target.threadId) {
        const key = `${target.environmentId}:${target.threadId}`;
        const tok = target.ackToken || 'ack';
        markDismissedCompleted({ [key]: tok });
        acknowledgeThreadsInStorage({ [key]: tok });
      }
      if (completedHistory.length !== before) {
        refreshCompletedUi(true);
      }
    }

    function clearAllCompletedItems() {
      if (!completedHistory.length) return;
      const patch = {};
      for (const item of completedHistory) {
        if (item.environmentId && item.threadId) {
          patch[`${item.environmentId}:${item.threadId}`] = item.ackToken || 'ack';
        }
      }
      completedHistory = [];
      markDismissedCompleted(patch);
      acknowledgeThreadsInStorage(patch);
      refreshCompletedUi(true);
    }

    // ==================== Router & Direct Thread Jump ====================
    function findTanStackRouter() {
      const rootEl = document.getElementById('root');
      if (!rootEl) return null;
      const rfk = Object.keys(rootEl).find(
        (k) => k.startsWith('__reactContainer$') || k.startsWith('__reactFiber$')
      );
      if (!rfk) return null;
      const q = [rootEl[rfk]];
      let seen = 0;
      while (q.length && seen < 350) {
        const n = q.shift();
        if (!n) continue;
        seen++;
        const mp = n.memoizedProps;
        if (mp?.router && typeof mp.router.navigate === 'function') return mp.router;
        if (mp?.value?.router && typeof mp.value.router.navigate === 'function') return mp.value.router;
        if (n.child) q.push(n.child);
        if (n.sibling) q.push(n.sibling);
      }
      return null;
    }

    function findSidebarThreadRow(scopedKey) {
      if (!scopedKey) return null;
      const esc =
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(scopedKey)
          : String(scopedKey).replace(/["\\]/g, '\\$&');
      return (
        document.querySelector(
          `[data-sidebar-row="${esc}"][aria-current="page"], [data-sidebar-row^="slot:"][data-sidebar-row$=":${esc}"][aria-current="page"]`
        ) ||
        document.querySelector(
          `li[data-thread-item="${esc}"] [data-sidebar-row], [data-sidebar-row="${esc}"]`
        ) ||
        document.querySelector(`[data-sidebar-row="slot:folder:${esc}"]`) ||
        document.querySelector(`[data-sidebar-row^="slot:cat"][data-sidebar-row$=":${esc}"]`) ||
        document.querySelector(`[data-sidebar-row="slot:working:${esc}"]`) ||
        document.querySelector(`[data-sidebar-row^="slot:"][data-sidebar-row$=":${esc}"]`)
      );
    }

    function jumpToTask(environmentId, threadId, projectValue, item) {
      if (!environmentId || !threadId) return;
      try {
        window.focus();
      } catch {}

      const scopedKey = `${environmentId}:${threadId}`;
      acknowledgeThreadsInStorage({ [scopedKey]: item?.ackToken || 'ack' });

      let markedRead = false;
      for (const entry of completedHistory) {
        if (
          entry.threadId === threadId &&
          (entry.environmentId || '') === (environmentId || '') &&
          entry.unread !== false
        ) {
          entry.unread = false;
          markedRead = true;
        }
      }
      closeNotifPopover();
      if (markedRead) {
        refreshCompletedUi();
      }

      if (!item?.isWorkflow) {
        const ctx = findSidebarState() || latestSidebarCtx;
        if (ctx?.cbProps) {
          const curVal = ctx.cbProps.value;
          const curKey = !Array.isArray(curVal) ? curVal?.value : null;
          if (curKey && curKey !== 'all' && projectValue && curKey !== projectValue) {
            invokeProjectSelection(projectValue, new MouseEvent('click'));
          }
        }
      }

      const bridge = window.__t3mProjectRailBridge;
      if (bridge && typeof bridge.navigateToThread === 'function') {
        bridge.navigateToThread(environmentId, threadId);
        if (!item?.isWorkflow) {
          setTimeout(() => {
            const row = findSidebarThreadRow(scopedKey);
            row?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
          }, 120);
        }
        return;
      }

      const mobileCloseTrigger = document.querySelector(
        '[data-slot="sidebar"][data-mobile="true"][data-open] [data-sidebar="trigger"]'
      );
      mobileCloseTrigger?.click();

      const encodedPath = `/${encodeURIComponent(environmentId)}/${encodeURIComponent(threadId)}`;
      const router = findTanStackRouter();
      if (router) {
        Promise.resolve(
          router.navigate({
            to: '/$environmentId/$threadId',
            params: { environmentId, threadId },
          })
        ).then(() => {
          if (!item?.isWorkflow) {
            setTimeout(() => {
              const row = findSidebarThreadRow(scopedKey);
              row?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
            }, 120);
          }
        });
      } else {
        window.location.assign(encodedPath);
      }
    }

    // ==================== React Fiber Readers ====================
    let cachedFiberPropKey = null;
    function getReactFiberFromElement(el) {
      if (!el) return null;
      if (cachedFiberPropKey && cachedFiberPropKey in el) {
        return el[cachedFiberPropKey];
      }
      const fk = Object.keys(el).find((k) => k.startsWith('__reactFiber$'));
      if (!fk) return null;
      cachedFiberPropKey = fk;
      return el[fk];
    }

    const containerFiberCache = new WeakMap();

    function resolveMountedTwinFiber(fiber) {
      if (!fiber) return null;
      let root = fiber;
      let hops = 0;
      while (root.return && hops < 90) {
        root = root.return;
        hops++;
      }
      const rootCurrent = root.stateNode?.current;
      if (!rootCurrent) {
        return fiber;
      }
      if (rootCurrent === root) return fiber;
      if (fiber.alternate && root.alternate === rootCurrent) return fiber.alternate;
      return null;
    }

    function readLatestRunIdFromFiber(fiber) {
      const mp = fiber?.memoizedProps;
      if (!mp) return null;
      if (mp.value && typeof mp.value === 'object' && 'latestRunId' in mp.value) {
        return mp.value.latestRunId || null;
      }
      if (typeof mp.runningRunId === 'string' && mp.runningRunId) {
        return mp.runningRunId;
      }
      if (mp.latestRun && typeof mp.latestRun === 'object' && mp.latestRun.id) {
        return mp.latestRun.id;
      }
      return null;
    }

    function readProjectionFromFiberSlot(fiber, hookIdx) {
      if (!fiber) return null;
      if (hookIdx < 0) {
        const p = fiber.memoizedProps?.projection;
        return p && Array.isArray(p.runs) && Array.isArray(p.providerTurns) ? p : null;
      }
      let st = fiber.memoizedState;
      let idx = 0;
      while (st && idx < hookIdx) {
        st = st.next;
        idx++;
      }
      const ms = st?.memoizedState;
      const p = ms && typeof ms === 'object' ? ms.projection : null;
      return p && Array.isArray(p.runs) && Array.isArray(p.providerTurns) ? p : null;
    }

    function findProjectionFromAnchor(anchor, container) {
      if (!anchor) return null;
      const cacheKey = container && container.nodeType === 1 ? container : anchor;
      const cached = containerFiberCache.get(cacheKey);
      if (cached && cacheKey.isConnected) {
        const liveProjFiber = resolveMountedTwinFiber(cached.projFiber);
        const liveProj = liveProjFiber
          ? readProjectionFromFiberSlot(liveProjFiber, cached.projHookIdx)
          : null;
        if (liveProj) {
          cached.projFiber = liveProjFiber;
          let latestRunId = null;
          if (cached.runIdFiber) {
            const liveRunFiber = resolveMountedTwinFiber(cached.runIdFiber);
            if (liveRunFiber) {
              cached.runIdFiber = liveRunFiber;
              latestRunId = readLatestRunIdFromFiber(liveRunFiber);
            }
          }
          return { projection: liveProj, latestRunId };
        }
        containerFiberCache.delete(cacheKey);
      }

      let cur = getReactFiberFromElement(anchor);
      if (!cur) return null;

      let projection = null;
      let projFiber = null;
      let projHookIdx = -1;
      let latestRunId = null;
      let runIdFiber = null;
      let depth = 0;

      while (cur && depth < 75) {
        const mp = cur.memoizedProps;
        if (mp) {
          if (!latestRunId) {
            const rid = readLatestRunIdFromFiber(cur);
            if (rid) {
              latestRunId = rid;
              runIdFiber = cur;
            }
          }
          if (mp.projection?.runs && mp.projection?.providerTurns) {
            projection = mp.projection;
            projFiber = cur;
            projHookIdx = -1;
            break;
          }
        }
        let st = cur.memoizedState;
        let h = 0;
        while (st && h < 45) {
          const ms = st.memoizedState;
          if (ms && typeof ms === 'object' && ms.projection?.runs && ms.projection?.providerTurns) {
            projection = ms.projection;
            projFiber = cur;
            projHookIdx = h;
            break;
          }
          st = st.next;
          h++;
        }
        if (projection) break;
        cur = cur.return;
        depth++;
      }

      if (projection && projFiber && cacheKey) {
        containerFiberCache.set(cacheKey, {
          projFiber,
          projHookIdx,
          runIdFiber,
        });
      }

      return projection ? { projection, latestRunId } : null;
    }

    function findSidebarState() {
      const sidebar =
        document.querySelector('[data-slot="sidebar"][data-mobile="true"][data-open]') ||
        document.querySelector('[data-slot="sidebar"]:not([data-mobile="true"])') ||
        document.querySelector('[data-slot="sidebar"]');
      if (!sidebar) return null;

      const triggerBtn = sidebar.querySelector('[data-slot="combobox-trigger"]');
      const bridge = window.__t3mProjectRailBridge;
      const snap =
        bridge && typeof bridge.getRailSnapshot === 'function' ? bridge.getRailSnapshot() : null;
      if (snap && Array.isArray(snap.scopeItems)) {
        const selectedKeys = Array.isArray(snap.selectedScopeKeys) ? snap.selectedScopeKeys : [];
        const cbValue =
          selectedKeys.length > 1
            ? selectedKeys.map((v) => ({ value: v }))
            : selectedKeys.length === 1
              ? { value: selectedKeys[0] }
              : { value: 'all' };
        return {
          sidebar,
          triggerBtn,
          cbProps: {
            items: snap.scopeItems,
            value: cbValue,
            selectedKeys,
          },
          pvProps: null,
          projects: Array.isArray(snap.projects) ? snap.projects : [],
          threads: Array.isArray(snap.threads) ? snap.threads : [],
          fromBridge: true,
        };
      }

      if (!triggerBtn) return null;

      const fk = Object.keys(triggerBtn).find((k) => k.startsWith('__reactFiber$'));
      if (!fk) return null;

      let cur = triggerBtn[fk];
      let cbProps = null;
      let pvProps = null;
      let projects = null;
      let threads = null;
      let d = 0;

      while (cur && d < 42) {
        const mp = cur.memoizedProps;
        if (mp && Array.isArray(mp.items) && typeof mp.onValueChange === 'function') {
          cbProps = mp;
        }
        if (mp && 'projectScope' in mp && typeof mp.onNewThread === 'function' && !pvProps) {
          pvProps = mp;
        }

        let st = cur.memoizedState;
        let hi = 0;
        while (st && hi < 55) {
          const ms = st.memoizedState;
          if (Array.isArray(ms) && ms.length > 0 && ms[0] && typeof ms[0] === 'object') {
            const k0 = Object.keys(ms[0]);
            if (!projects && k0.includes('workspaceRoot') && k0.includes('id')) {
              projects = ms;
            } else if (!threads && k0.includes('projectId') && k0.includes('environmentId')) {
              threads = ms;
            }
          }
          st = st.next;
          hi++;
        }

        cur = cur.return;
        d++;
      }

      if (!cbProps) return null;
      return { sidebar, triggerBtn, cbProps, pvProps, projects: projects || [], threads: threads || [] };
    }

    function matchProjectRecord(item, projects) {
      if (!item || !projects?.length) return null;
      const valLower = String(item.value || '').toLowerCase();
      for (const p of projects) {
        if (!p || p.deletedAt || p.archivedAt) continue;
        if (p.repositoryIdentity?.canonicalKey && p.repositoryIdentity.canonicalKey === item.value) {
          return p;
        }
        if (p.workspaceRoot && valLower.endsWith(':' + String(p.workspaceRoot).toLowerCase())) {
          return p;
        }
      }
      return projects.find((p) => p && !p.deletedAt && p.title === item.label) || null;
    }

    function matchAllProjectRecords(item, projects) {
      if (!item || !projects?.length) return [];
      const valLower = String(item.value || '').toLowerCase();
      const matched = [];
      const seen = new Set();
      const pushUnique = (p) => {
        if (!p || p.deletedAt || p.archivedAt || !p.id || !p.environmentId) return;
        const k = `${p.environmentId}:${p.id}`;
        if (seen.has(k)) return;
        seen.add(k);
        matched.push(p);
      };
      for (const p of projects) {
        if (!p || p.deletedAt || p.archivedAt) continue;
        if (p.repositoryIdentity?.canonicalKey && p.repositoryIdentity.canonicalKey === item.value) {
          pushUnique(p);
          continue;
        }
        if (
          p.workspaceRoot &&
          p.environmentId &&
          valLower === `${p.environmentId}:${p.workspaceRoot}`.toLowerCase()
        ) {
          pushUnique(p);
          continue;
        }
        if (p.workspaceRoot && valLower.endsWith(':' + String(p.workspaceRoot).toLowerCase())) {
          pushUnique(p);
        }
      }
      if (matched.length === 0) {
        for (const p of projects) {
          if (p && !p.deletedAt && !p.archivedAt && p.title === item.label) {
            pushUnique(p);
          }
        }
      }
      return matched;
    }

    function resolveProjectVisual(projectId, projects, cbItems) {
      const p = projects.find((x) => x && x.id === projectId) || null;
      const projectTitle = p?.title || '未归类';
      const iconObj = p?.projectIcon || null;
      const colorKey =
        (iconObj?.color && COLOR_MAP[iconObj.color] ? iconObj.color : null) ||
        FALLBACK_PALETTE[hashString(p?.id || projectTitle) % FALLBACK_PALETTE.length];
      const colorHex = COLOR_MAP[colorKey] || COLOR_MAP.emerald;

      let projectValue = null;
      if (p && Array.isArray(cbItems)) {
        const hit = cbItems.find((it) => {
          if (!it || it.value === 'all' || it.value === 'add-project') return false;
          if (p.repositoryIdentity?.canonicalKey && it.value === p.repositoryIdentity.canonicalKey) return true;
          if (p.workspaceRoot && String(it.value).toLowerCase().endsWith(':' + String(p.workspaceRoot).toLowerCase())) {
            return true;
          }
          return it.label === p.title;
        });
        projectValue = hit?.value || null;
      }
      return { projectTitle, projectValue, colorHex };
    }

    function computeProjectStats(projects, threads) {
      const byProjectId = new Map();
      let totalActive = 0;
      let totalRunning = 0;

      for (const t of threads) {
        if (!t || t.deletedAt || t.archivedAt || t.settledAt || t.settledOverride === 'settled') continue;
        if (t.lineage?.parentThreadId) continue;

        const isRunning =
          t.latestRun?.status === 'running' ||
          t.latestRun?.status === 'starting' ||
          t.runtime?.activeRunId != null ||
          Boolean(t.hasPendingApprovals) ||
          Boolean(t.hasPendingUserInput);

        totalActive++;
        if (isRunning) totalRunning++;

        if (t.projectId) {
          let rec = byProjectId.get(t.projectId);
          if (!rec) {
            rec = { active: 0, running: 0 };
            byProjectId.set(t.projectId, rec);
          }
          rec.active++;
          if (isRunning) rec.running++;
        }
      }

      return { byProjectId, totalActive, totalRunning };
    }

    // ==================== Completed-Session Recorder ====================
    const threadSnapshotMap = new Map();
    let hasBootstrappedThreads = false;
    const UNVISITED_WORKFLOW_WINDOW_MS = 72 * 60 * 60 * 1000;

    function resolveVisitedMsForThread(t, localVisitedMap) {
      const key = `${t.environmentId || ''}:${t.id}`;
      const sMs = t.lastVisitedAt ? Date.parse(t.lastVisitedAt) : Number.NaN;
      const lStr = localVisitedMap ? localVisitedMap[key] : undefined;
      const lMs = lStr ? Date.parse(lStr) : Number.NaN;
      if (Number.isFinite(sMs) && Number.isFinite(lMs)) return Math.max(sMs, lMs);
      if (Number.isFinite(sMs)) return sMs;
      if (Number.isFinite(lMs)) return lMs;
      return Number.NaN;
    }

    function checkTaskTransitions() {
      const ctx = findSidebarState() || latestSidebarCtx;
      const bridge = window.__t3mProjectRailBridge;
      const threads =
        (bridge && typeof bridge.getThreadsSnapshot === 'function'
          ? bridge.getThreadsSnapshot()
          : null) || ctx?.threads;
      if (!threads?.length) return;
      const projects =
        (bridge && typeof bridge.getProjectsSnapshot === 'function'
          ? bridge.getProjectsSnapshot()
          : null) ||
        ctx?.projects ||
        [];
      const localVisitedMap =
        bridge && typeof bridge.getLocalVisitedMap === 'function'
          ? bridge.getLocalVisitedMap()
          : {};
      const cbItems = Array.isArray(ctx?.cbProps?.items) ? ctx.cbProps.items : [];
      const activeScopedKey = readActiveRouteScopedKey();
      const ackMap = readAckAttentionMapFromStorage();
      const dismissedMap = readDismissedCompletedMap();
      const nowMs = Date.now();

      let listMutated = false;

      // 1. Mark any item the user is actively viewing right now as read (keep in list until dismissed!)
      if (activeScopedKey) {
        for (const it of completedHistory) {
          if (`${it.environmentId || ''}:${it.threadId}` === activeScopedKey && it.unread !== false) {
            it.unread = false;
            listMutated = true;
          }
        }
      }

      // 2. Sync recent completed workflow runs (persist both unread & read until manually dismissed via × / 清空全部)
      const completedWorkflowCandidates = [];

      for (const t of threads) {
        if (!t || !t.id || !isWorkflowThreadRecord(t)) continue;
        const runStatus = t.latestRun?.status || null;
        const isRunning =
          runStatus === 'running' ||
          runStatus === 'starting' ||
          t.runtime?.activeRunId != null ||
          Boolean(t.hasPendingApprovals) ||
          Boolean(t.hasPendingUserInput);
        if (isRunning) continue;
        if (
          t.deletedAt ||
          t.archivedAt ||
          t.settledAt ||
          t.settledOverride === 'settled' ||
          runStatus !== 'completed' ||
          !t.latestRun?.completedAt
        ) {
          continue;
        }
        const completedMs = Date.parse(t.latestRun.completedAt);
        if (!Number.isFinite(completedMs)) continue;
        if (nowMs - completedMs > UNVISITED_WORKFLOW_WINDOW_MS) continue;
        const snapKey = `${t.environmentId || ''}:${t.id}`;
        completedWorkflowCandidates.push({ thread: t, completedMs, snapKey });
      }

      completedWorkflowCandidates.sort((a, b) => b.completedMs - a.completedMs);
      for (const { thread: t, completedMs, snapKey } of completedWorkflowCandidates.slice(0, 20)) {
        const ackToken = t.latestRun?.runId || t.latestRun?.completedAt || 'completed';
        if (dismissedMap[snapKey] === ackToken) continue;

        const visitedMs = resolveVisitedMsForThread(t, localVisitedMap);
        const isUnread =
          activeScopedKey !== snapKey &&
          ackMap[snapKey] !== ackToken &&
          (Number.isFinite(visitedMs)
            ? completedMs > visitedMs
            : nowMs - completedMs <= UNVISITED_WORKFLOW_WINDOW_MS);

        const existing = completedHistory.find(
          (it) => `${it.environmentId || ''}:${it.threadId}` === snapKey
        );
        if (!existing || existing.ackToken !== ackToken) {
          const projVis = resolveProjectVisual(t.projectId, projects, cbItems);
          const durationStr = fmtDuration(t.latestRun?.startedAt, t.latestRun?.completedAt);
          completedHistory = completedHistory.filter(
            (it) => `${it.environmentId || ''}:${it.threadId}` !== snapKey
          );
          completedHistory.push({
            environmentId: t.environmentId,
            threadId: t.id,
            title: t.title || t.workflowRun?.workflow || '工作流结果',
            projectTitle:
              projVis.projectTitle && projVis.projectTitle !== '未归类'
                ? `${projVis.projectTitle} · 工作流`
                : '工作流结果',
            projectValue: projVis.projectValue,
            colorHex: '#f59e0b',
            durationStr,
            isWorkflow: true,
            unread: isUnread,
            ackToken,
            uid: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            createdAt: completedMs,
          });
          listMutated = true;
        } else if (Boolean(existing.unread !== false) !== isUnread) {
          existing.unread = isUnread;
          listMutated = true;
        }
      }

      // Prune only deleted/archived workflow threads or explicitly dismissed records
      const deletedWorkflowKeySet = new Set();
      for (const t of threads) {
        if (!t || !t.id || !isWorkflowThreadRecord(t)) continue;
        if (t.deletedAt || t.archivedAt) {
          deletedWorkflowKeySet.add(`${t.environmentId || ''}:${t.id}`);
        }
      }
      const beforePrune = completedHistory.length;
      completedHistory = completedHistory.filter((it) => {
        const k = `${it.environmentId || ''}:${it.threadId}`;
        if (dismissedMap[k] && dismissedMap[k] === (it.ackToken || 'ack')) return false;
        if (it.isWorkflow && deletedWorkflowKeySet.has(k)) return false;
        return true;
      });
      if (completedHistory.length !== beforePrune) {
        listMutated = true;
      }

      // 3. Ordinary user threads: real-time completion recorder
      for (const t of threads) {
        if (!t || !t.id || t.deletedAt || t.archivedAt) continue;
        if (t.lineage?.parentThreadId || isWorkflowThreadRecord(t)) continue;

        const runId = t.latestRun?.runId || t.runtime?.activeRunId || null;
        const runStatus = t.latestRun?.status || null;
        const isRunning =
          runStatus === 'running' ||
          runStatus === 'starting' ||
          t.runtime?.activeRunId != null;

        const snapKey = `${t.environmentId || ''}:${t.id}`;
        const prev = threadSnapshotMap.get(snapKey);
        threadSnapshotMap.set(snapKey, { isRunning, runId, runStatus });

        if (!hasBootstrappedThreads) continue;
        if (!prev) continue;
        if (activeScopedKey === snapKey) continue;

        const completedJustNow =
          (prev.isRunning && !isRunning && runStatus === 'completed') ||
          (!prev.isRunning &&
            !isRunning &&
            runId &&
            prev.runId !== runId &&
            runStatus === 'completed' &&
            t.latestRun?.completedAt &&
            nowMs - Date.parse(t.latestRun.completedAt) < 15000);

        if (completedJustNow) {
          const tok = runId || t.latestRun?.completedAt || 'completed';
          if (dismissedMap[snapKey] === tok) continue;
          const projVis = resolveProjectVisual(t.projectId, projects, cbItems);
          const durationStr = fmtDuration(t.latestRun?.startedAt, t.latestRun?.completedAt);
          completedHistory = completedHistory.filter(
            (item) =>
              !(
                item.threadId === t.id &&
                (item.environmentId || '') === (t.environmentId || '')
              )
          );
          completedHistory.unshift({
            environmentId: t.environmentId,
            threadId: t.id,
            title: t.title || '未命名会话',
            projectTitle: projVis.projectTitle,
            projectValue: projVis.projectValue,
            colorHex: projVis.colorHex,
            durationStr,
            unread: true,
            ackToken: tok,
            uid: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            createdAt: Date.now(),
          });
          listMutated = true;
        }
      }

      if (listMutated) {
        completedHistory.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
        if (completedHistory.length > 30) completedHistory.length = 30;
      }

      hasBootstrappedThreads = true;
      if (listMutated) {
        refreshCompletedUi();
      }
    }

    // ==================== Global Popover & Context Menu Dismissal ====================
    const onDocPointerDown = (e) => {
      const ctxMenu = document.getElementById('t3-rail-ctx-menu');
      const ctxSub = document.getElementById('t3-rail-ctx-submenu');
      if (
        ctxMenu &&
        ctxMenu.getAttribute('data-open') === '1' &&
        !ctxMenu.contains(e.target) &&
        !(ctxSub && ctxSub.contains(e.target))
      ) {
        closeRailContextMenu();
      }

      const expPop = document.getElementById('t3-export-popover');
      if (
        expPop &&
        expPop.getAttribute('data-open') === '1' &&
        !expPop.contains(e.target) &&
        !e.target?.closest?.('[data-rail-value="__export__"]')
      ) {
        closeExportPopover();
      }

      const favPop = document.getElementById('t3-fav-popover');
      if (
        favPop &&
        favPop.getAttribute('data-open') === '1' &&
        !favPop.contains(e.target) &&
        !e.target?.closest?.('[data-rail-kind="favorite"]')
      ) {
        closeFavPopover();
      }

      const pop = document.getElementById('t3-notif-popover');
      if (!pop || pop.getAttribute('data-open') !== '1') return;
      if (pop.contains(e.target) || e.target?.closest?.('[data-rail-value="__notify__"]')) return;
      closeNotifPopover();
    };
    const onDocKeyDown = (e) => {
      if (e.isComposing || e.keyCode === 229 || e.defaultPrevented) return;
      if (e.key === 'Escape') {
        const favBackdrop = document.getElementById('t3-fav-dialog-backdrop');
        if (favBackdrop && favBackdrop.getAttribute('data-open') === '1') {
          e.preventDefault();
          closeFavoriteEditorDialog();
          return;
        }
        closeRailContextMenu();
        closeExportPopover();
        closeFavPopover();
        closeNotifPopover();
        closeWorkflowQuickHubFromRail();
      }
    };
    document.addEventListener('pointerdown', onDocPointerDown);
    document.addEventListener('keydown', onDocKeyDown);

    function closeWorkflowQuickHubFromRail() {
      try {
        window.__t3mWorkflowHub?.close?.();
      } catch {}
    }

    function readWorkflowHubSummary() {
      try {
        const hub = window.__t3mWorkflowHub;
        if (hub && typeof hub.getSummary === 'function') {
          const s = hub.getSummary();
          return {
            open: Boolean(s?.open),
            activeCount: Number(s?.activeCount) || 0,
            attentionCount: Number(s?.attentionCount) || 0,
          };
        }
      } catch {}
      return { open: false, activeCount: 0, attentionCount: 0 };
    }

    function syncWorkflowButtonOpenAttr(isOpen) {
      document
        .querySelectorAll('#t3-project-rail button[data-rail-value="__workflow_fixed__"]')
        .forEach((btn) => {
          if (isOpen) btn.setAttribute('data-popover-open', '1');
          else btn.removeAttribute('data-popover-open');
        });
    }

    // ==================== Rail Custom Order & Right-Click Context Menu ====================
    function uniqueStringList(arr, allowedSet = null) {
      if (!Array.isArray(arr)) return [];
      const seen = new Set();
      const out = [];
      for (const v of arr) {
        if (typeof v !== 'string' || !v || seen.has(v)) continue;
        if (allowedSet && !allowedSet.has(v)) continue;
        seen.add(v);
        out.push(v);
      }
      return out;
    }

    let cachedRailOrder = null;
    let cachedUtilityOrder = null;
    let cachedUtilityTopSet = null;
    let cachedRailFavorites = null;
    let railFavoritesVer = 0;
    let activeFavPopoverId = null;
    let latestEnrichedProjects = [];
    let railLocateTimer = 0;

    const FAVORITE_ICON_CHOICES = [
      'folder-heart',
      'star',
      'bookmark',
      'sparkles',
      'flame',
      'rocket',
      'code-2',
      'pen-line',
      'trending-up',
      'server',
      'bot',
      'globe-2',
    ];
    const FAVORITE_COLOR_CHOICES = [
      'amber',
      'sky',
      'emerald',
      'indigo',
      'rose',
      'cyan',
      'orange',
      'purple',
    ];

    function normalizeFavoriteEntry(raw, fallbackIdx) {
      if (!raw || typeof raw !== 'object') return null;
      const id =
        typeof raw.id === 'string' && raw.id.trim()
          ? raw.id.trim()
          : `fav_${Date.now()}_${fallbackIdx}`;
      const name =
        typeof raw.name === 'string' && raw.name.trim()
          ? raw.name.trim().slice(0, 28)
          : `收藏夹 ${fallbackIdx + 1}`;
      const icon =
        typeof raw.icon === 'string' && LUCIDE_SVGS[raw.icon] ? raw.icon : 'folder-heart';
      const color =
        typeof raw.color === 'string' && COLOR_MAP[raw.color]
          ? raw.color
          : FAVORITE_COLOR_CHOICES[fallbackIdx % FAVORITE_COLOR_CHOICES.length];
      const projectKeys = uniqueStringList(Array.isArray(raw.projectKeys) ? raw.projectKeys : []);
      return { id, name, icon, color, projectKeys };
    }

    function loadRailFavorites() {
      if (cachedRailFavorites !== null) return cachedRailFavorites;
      try {
        const raw = localStorage.getItem(RAIL_FAVORITES_KEY);
        if (!raw) {
          cachedRailFavorites = [];
          return cachedRailFavorites;
        }
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          cachedRailFavorites = [];
          return cachedRailFavorites;
        }
        const seenIds = new Set();
        const out = [];
        for (let i = 0; i < parsed.length; i++) {
          const entry = normalizeFavoriteEntry(parsed[i], i);
          if (!entry || seenIds.has(entry.id)) continue;
          seenIds.add(entry.id);
          out.push(entry);
        }
        cachedRailFavorites = out;
        return cachedRailFavorites;
      } catch {
        cachedRailFavorites = [];
        return cachedRailFavorites;
      }
    }

    function saveRailFavorites(list) {
      const seenIds = new Set();
      const clean = [];
      if (Array.isArray(list)) {
        for (let i = 0; i < list.length; i++) {
          const entry = normalizeFavoriteEntry(list[i], i);
          if (!entry || seenIds.has(entry.id)) continue;
          seenIds.add(entry.id);
          clean.push(entry);
        }
      }
      cachedRailFavorites = clean;
      railFavoritesVer++;
      try {
        localStorage.setItem(RAIL_FAVORITES_KEY, JSON.stringify(clean));
      } catch {}
      invalidateRailSignatures();
      renderProjectRail();
      if (activeFavPopoverId) {
        if (clean.some((f) => f.id === activeFavPopoverId)) {
          renderFavPopoverContent(activeFavPopoverId);
        } else {
          closeFavPopover();
        }
      }
    }

    function pulseRailButtonBySelector(selector, attrName = 'data-rail-located') {
      const btn = document.querySelector(selector);
      if (!btn) return;
      document.querySelectorAll(`.t3-rail-btn[${attrName}="1"]`).forEach((el) => {
        el.removeAttribute(attrName);
      });
      btn.setAttribute(attrName, '1');
      if (railLocateTimer) clearTimeout(railLocateTimer);
      railLocateTimer = window.setTimeout(() => {
        railLocateTimer = 0;
        btn.removeAttribute(attrName);
      }, 950);
    }

    function revealRailProjectButton(projectKey, attempt = 0) {
      if (!projectKey || projectKey === 'all') return;
      renderProjectRail();
      const scrollBox = document.querySelector('#t3-project-rail .t3-rail-scroll');
      if (!scrollBox) {
        if (attempt < 2) {
          requestAnimationFrame(() => revealRailProjectButton(projectKey, attempt + 1));
        }
        return;
      }
      const targetBtn = [
        ...scrollBox.querySelectorAll('button.t3-rail-btn[data-rail-kind="project"]'),
      ].find((b) => b.getAttribute('data-rail-value') === projectKey);
      if (!targetBtn) {
        if (attempt < 2) {
          requestAnimationFrame(() => revealRailProjectButton(projectKey, attempt + 1));
        }
        return;
      }

      const sRect = scrollBox.getBoundingClientRect();
      const bRect = targetBtn.getBoundingClientRect();
      if (sRect.height > 0 && bRect.height > 0) {
        const offsetInScroll = bRect.top - sRect.top + scrollBox.scrollTop;
        const maxTop = Math.max(0, scrollBox.scrollHeight - scrollBox.clientHeight);
        const centeredTop = Math.max(
          0,
          Math.min(maxTop, Math.round(offsetInScroll - (scrollBox.clientHeight - bRect.height) / 2))
        );
        const reduceMotion = Boolean(
          window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        );
        scrollBox.scrollTo({
          top: centeredTop,
          behavior: reduceMotion ? 'auto' : 'smooth',
        });
      }

      document.querySelectorAll('.t3-rail-btn[data-rail-located="1"]').forEach((el) => {
        el.removeAttribute('data-rail-located');
      });
      targetBtn.setAttribute('data-rail-located', '1');
      if (railLocateTimer) clearTimeout(railLocateTimer);
      railLocateTimer = window.setTimeout(() => {
        railLocateTimer = 0;
        targetBtn.removeAttribute('data-rail-located');
      }, 950);
    }

    function addProjectToFavorite(favId, projectKey) {
      if (!favId || !projectKey) return false;
      const favs = loadRailFavorites();
      const next = favs.map((f) => {
        if (f.id !== favId) return f;
        if (f.projectKeys.includes(projectKey)) return f;
        return { ...f, projectKeys: [...f.projectKeys, projectKey] };
      });
      saveRailFavorites(next);
      pulseRailButtonBySelector(`#t3-project-rail button[data-rail-value="fav:${favId}"]`);
      return true;
    }

    function toggleProjectInFavorite(favId, projectKey) {
      if (!favId || !projectKey) return;
      const favs = loadRailFavorites();
      const next = favs.map((f) => {
        if (f.id !== favId) return f;
        const exists = f.projectKeys.includes(projectKey);
        return {
          ...f,
          projectKeys: exists
            ? f.projectKeys.filter((k) => k !== projectKey)
            : [...f.projectKeys, projectKey],
        };
      });
      saveRailFavorites(next);
    }

    function moveFavoriteItem(favId, direction) {
      const favs = [...loadRailFavorites()];
      const idx = favs.findIndex((f) => f.id === favId);
      const swapIdx = idx + direction;
      if (idx < 0 || swapIdx < 0 || swapIdx >= favs.length) return;
      const tmp = favs[idx];
      favs[idx] = favs[swapIdx];
      favs[swapIdx] = tmp;
      saveRailFavorites(favs);
    }

    function deleteFavoriteById(favId) {
      const favs = loadRailFavorites().filter((f) => f.id !== favId);
      if (activeFavPopoverId === favId) closeFavPopover();
      saveRailFavorites(favs);
    }

    function loadRailOrder() {
      if (cachedRailOrder !== null) return cachedRailOrder;
      try {
        const raw = localStorage.getItem(RAIL_ORDER_KEY);
        if (!raw) {
          cachedRailOrder = [];
          return cachedRailOrder;
        }
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          cachedRailOrder = [];
          return cachedRailOrder;
        }
        const clean = uniqueStringList(parsed);
        cachedRailOrder = clean;
        if (clean.length !== parsed.length) {
          saveRailOrder(clean);
        }
        return cachedRailOrder;
      } catch {
        cachedRailOrder = [];
        return cachedRailOrder;
      }
    }

    function saveRailOrder(order) {
      const clean = uniqueStringList(order);
      cachedRailOrder = clean;
      try {
        localStorage.setItem(RAIL_ORDER_KEY, JSON.stringify(clean));
      } catch {}
    }

    const ALLOWED_UTILITY_SET = new Set(DEFAULT_UTILITY_ORDER);

    function loadUtilityOrder() {
      if (cachedUtilityOrder !== null) return [...cachedUtilityOrder];
      try {
        const raw = localStorage.getItem(RAIL_UTILITY_ORDER_KEY);
        if (!raw) {
          cachedUtilityOrder = [...DEFAULT_UTILITY_ORDER];
          return [...cachedUtilityOrder];
        }
        const parsed = JSON.parse(raw);
        const valid = uniqueStringList(parsed, ALLOWED_UTILITY_SET);
        let changed = Array.isArray(parsed) && valid.length !== parsed.length;
        if (!valid.includes('__export__')) {
          const notifyIdx = valid.indexOf('__notify__');
          if (notifyIdx >= 0) valid.splice(notifyIdx + 1, 0, '__export__');
          else valid.push('__export__');
          changed = true;
        }
        for (const id of DEFAULT_UTILITY_ORDER) {
          if (!valid.includes(id)) {
            valid.push(id);
            changed = true;
          }
        }
        cachedUtilityOrder = valid;
        if (changed) {
          saveUtilityOrder(valid);
        }
        return [...cachedUtilityOrder];
      } catch {
        cachedUtilityOrder = [...DEFAULT_UTILITY_ORDER];
        return [...cachedUtilityOrder];
      }
    }

    function saveUtilityOrder(order) {
      const clean = uniqueStringList(order, ALLOWED_UTILITY_SET);
      for (const id of DEFAULT_UTILITY_ORDER) {
        if (!clean.includes(id)) clean.push(id);
      }
      cachedUtilityOrder = clean;
      try {
        localStorage.setItem(RAIL_UTILITY_ORDER_KEY, JSON.stringify(clean));
      } catch {}
    }

    function loadUtilityTopSet() {
      if (cachedUtilityTopSet !== null) return new Set(cachedUtilityTopSet);
      try {
        const raw = localStorage.getItem(RAIL_UTILITY_TOP_SET_KEY);
        if (!raw) {
          cachedUtilityTopSet = new Set();
          return new Set();
        }
        const parsed = JSON.parse(raw);
        cachedUtilityTopSet = new Set(uniqueStringList(parsed, ALLOWED_UTILITY_SET));
        return new Set(cachedUtilityTopSet);
      } catch {
        cachedUtilityTopSet = new Set();
        return new Set();
      }
    }

    function saveUtilityTopSet(setObj) {
      const clean = uniqueStringList([...setObj], ALLOWED_UTILITY_SET);
      cachedUtilityTopSet = new Set(clean);
      try {
        localStorage.setItem(RAIL_UTILITY_TOP_SET_KEY, JSON.stringify(clean));
      } catch {}
    }

    function moveUtilityItem(targetValue, direction, fallbackTierValues) {
      const topSet = loadUtilityTopSet();
      const full = loadUtilityOrder();
      const isTop = topSet.has(targetValue);
      const topTier = full.filter((v) => topSet.has(v));
      const botTier = full.filter((v) => !topSet.has(v));
      const activeTier = isTop ? topTier : botTier.length ? botTier : [...(fallbackTierValues || [])];
      const pos = activeTier.indexOf(targetValue);
      const swapPos = pos + direction;
      if (pos < 0 || swapPos < 0 || swapPos >= activeTier.length) return;
      const tmp = activeTier[pos];
      activeTier[pos] = activeTier[swapPos];
      activeTier[swapPos] = tmp;

      saveUtilityOrder([...topTier, ...botTier]);
      invalidateRailSignatures();
      renderProjectRail();
    }

    function toggleUtilityItemTop(targetValue) {
      const topSet = loadUtilityTopSet();
      const full = loadUtilityOrder();
      const topTier = full.filter((v) => topSet.has(v) && v !== targetValue);
      const botTier = full.filter((v) => !topSet.has(v) && v !== targetValue);
      if (topSet.has(targetValue)) {
        topSet.delete(targetValue);
        botTier.unshift(targetValue);
      } else {
        topSet.add(targetValue);
        topTier.push(targetValue);
      }
      saveUtilityTopSet(topSet);
      saveUtilityOrder([...topTier, ...botTier]);
      invalidateRailSignatures();
      renderProjectRail();
    }

    function openUtilityContextMenu(mouseEvent, cfg, tierValues, isAtTop) {
      mouseEvent.preventDefault();
      mouseEvent.stopPropagation();
      if (isBlockingModalOpen()) {
        closeAllFloatingPopovers();
        return;
      }
      hideRailTooltip();
      closeNotifPopover();
      closeExportPopover();
      closeWorkflowQuickHubFromRail();
      closeRailSubmenu();

      const idx = tierValues.indexOf(cfg.value);
      const canMoveUp = idx > 0;
      const canMoveDown = idx >= 0 && idx < tierValues.length - 1;

      const menu = ensureRailContextMenu();
      menu.innerHTML = '';

      const titleBar = document.createElement('div');
      titleBar.className = 't3-rcm-header';
      titleBar.textContent = cfg.label;
      menu.appendChild(titleBar);

      const actions = [
        {
          id: 'zone',
          label: isAtTop ? '移回底部栏' : '置顶到最上方',
          icon: isAtTop ? 'pin-off' : 'pin',
          disabled: false,
          onRun: () => toggleUtilityItemTop(cfg.value),
        },
        {
          id: 'up',
          label: '向上移动',
          icon: 'arrow-up',
          disabled: !canMoveUp,
          onRun: () => moveUtilityItem(cfg.value, -1, tierValues),
        },
        {
          id: 'down',
          label: '向下移动',
          icon: 'arrow-down',
          disabled: !canMoveDown,
          onRun: () => moveUtilityItem(cfg.value, 1, tierValues),
        },
      ];

      for (const act of actions) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 't3-rcm-item';
        btn.setAttribute('role', 'menuitem');
        if (act.disabled) btn.disabled = true;
        btn.innerHTML = `<span class="t3-rcm-icon">${svgIcon(act.icon, 14)}</span><span class="t3-rcm-label"></span>`;
        btn.querySelector('.t3-rcm-label').textContent = act.label;
        btn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          closeRailContextMenu();
          if (!act.disabled) act.onRun();
        });
        menu.appendChild(btn);
      }

      menu.style.left = '-9999px';
      menu.style.top = '-9999px';
      lastResizeWidth = window.innerWidth;
      setFloatingOpenState(menu, true);
      const mRect = menu.getBoundingClientRect();
      const x = Math.min(window.innerWidth - Math.max(168, mRect.width) - 8, Math.max(8, mouseEvent.clientX + 6));
      const y = Math.min(window.innerHeight - Math.max(148, mRect.height) - 10, Math.max(8, mouseEvent.clientY - 6));
      menu.style.left = `${Math.round(x)}px`;
      menu.style.top = `${Math.round(y)}px`;
    }

    const optimisticPinMap = new Map();
    let optimisticPinSeq = 0;

    function isItemEffectivelyPinned(value, rawPinned) {
      const ov = optimisticPinMap.get(value);
      if (ov && ov.until > Date.now()) {
        if (ov.pinned === rawPinned) {
          optimisticPinMap.delete(value);
          return rawPinned;
        }
        return ov.pinned;
      }
      if (ov) optimisticPinMap.delete(value);
      return rawPinned;
    }

    function setOptimisticProjectPinned(projectValue, nextPinned) {
      const bridge = window.__t3mProjectRailBridge;
      if (
        bridge &&
        typeof bridge.canPinProject === 'function' &&
        !bridge.canPinProject(projectValue)
      ) {
        return false;
      }
      const seq = ++optimisticPinSeq;
      optimisticPinMap.set(projectValue, {
        pinned: nextPinned,
        until: Date.now() + 20000,
        seq,
      });
      if (bridge && typeof bridge.setProjectPinned === 'function') {
        try {
          const res = bridge.setProjectPinned(projectValue, nextPinned);
          if (res && typeof res.then === 'function') {
            res.then(
              (ok) => {
                const cur = optimisticPinMap.get(projectValue);
                if (!cur || cur.seq !== seq) return;
                if (ok === false) {
                  optimisticPinMap.delete(projectValue);
                  invalidateRailSignatures();
                  renderProjectRail();
                }
              },
              () => {
                const cur = optimisticPinMap.get(projectValue);
                if (!cur || cur.seq !== seq) return;
                optimisticPinMap.delete(projectValue);
                invalidateRailSignatures();
                renderProjectRail();
              }
            );
          }
        } catch {
          optimisticPinMap.delete(projectValue);
          return false;
        }
      }
      return true;
    }

    function readCurrentRailTierValues() {
      const scrollBox = document.querySelector('#t3-project-rail .t3-rail-scroll');
      if (!scrollBox) return null;
      const pinned = [];
      const unpinned = [];
      scrollBox
        .querySelectorAll('button.t3-rail-btn[data-rail-kind="project"]')
        .forEach((b) => {
          const val = b.getAttribute('data-rail-value');
          if (!val) return;
          if (b.getAttribute('data-rail-pinned') === '1') pinned.push(val);
          else unpinned.push(val);
        });
      return {
        pinned: uniqueStringList(pinned),
        unpinned: uniqueStringList(unpinned),
      };
    }

    function persistCanonicalProjectOrder(pinnedValues, unpinnedValues) {
      const combined = uniqueStringList([...pinnedValues, ...unpinnedValues]);
      const activeSet = new Set(combined);
      const rest = loadRailOrder().filter((v) => !activeSet.has(v));
      saveRailOrder([...combined, ...rest]);
      window.dispatchEvent(new CustomEvent('t3m:rail-order-updated'));
    }

    function sortRailItemsWithOrder(items) {
      const baseOrder = loadRailOrder();
      let order = baseOrder;
      const known = new Set(baseOrder);
      let orderChanged = false;
      for (const it of items) {
        if (it && typeof it.value === 'string' && it.value && !known.has(it.value)) {
          if (!orderChanged) {
            order = [...baseOrder];
            orderChanged = true;
          }
          order.push(it.value);
          known.add(it.value);
        }
      }
      if (orderChanged) {
        saveRailOrder(order);
      }
      const idxMap = new Map();
      for (let i = 0; i < order.length; i++) {
        if (!idxMap.has(order[i])) idxMap.set(order[i], i);
      }
      const sortTier = (arr) =>
        [...arr].sort((a, b) => {
          const ia = idxMap.has(a.value) ? idxMap.get(a.value) : 1e9;
          const ib = idxMap.has(b.value) ? idxMap.get(b.value) : 1e9;
          if (ia !== ib) return ia - ib;
          return 0;
        });
      const pinnedTier = sortTier(items.filter((it) => it.pinned));
      const unpinnedTier = sortTier(items.filter((it) => !it.pinned));
      return { pinnedTier, unpinnedTier, combined: [...pinnedTier, ...unpinnedTier] };
    }

    function moveRailItem(targetValue, direction, fallbackTierItems) {
      const live = readCurrentRailTierValues();
      let pinned = live ? [...live.pinned] : [];
      let unpinned = live ? [...live.unpinned] : [];
      if (!live && Array.isArray(fallbackTierItems)) {
        for (const it of fallbackTierItems) {
          if (!it?.value) continue;
          if (it.pinned) pinned.push(it.value);
          else unpinned.push(it.value);
        }
      }
      const inPinned = pinned.includes(targetValue);
      const tier = inPinned ? pinned : unpinned;
      const pos = tier.indexOf(targetValue);
      const swapPos = pos + direction;
      if (pos < 0 || swapPos < 0 || swapPos >= tier.length) return;
      const tmp = tier[pos];
      tier[pos] = tier[swapPos];
      tier[swapPos] = tmp;

      persistCanonicalProjectOrder(pinned, unpinned);
      invalidateRailSignatures();
      renderProjectRail();
    }

    function toggleRailItemPin(item, allTierValues) {
      if (item.canPin === false) return;
      const nextPinned = !item.pinned;
      if (!setOptimisticProjectPinned(item.value, nextPinned)) return;

      const live = readCurrentRailTierValues();
      let pinned = live
        ? live.pinned.filter((v) => v !== item.value)
        : [];
      let unpinned = live
        ? live.unpinned.filter((v) => v !== item.value)
        : (allTierValues || []).filter((v) => v !== item.value);

      if (nextPinned) {
        pinned = [item.value, ...pinned];
      } else {
        unpinned = [item.value, ...unpinned];
      }
      persistCanonicalProjectOrder(pinned, unpinned);
      invalidateRailSignatures();
      renderProjectRail();
    }

    function ensureRailContextMenu() {
      let menu = document.getElementById('t3-rail-ctx-menu');
      if (!menu) {
        menu = document.createElement('div');
        menu.id = 't3-rail-ctx-menu';
        menu.setAttribute('data-quota-ui-managed', 'true');
        menu.setAttribute('role', 'menu');
        menu.setAttribute('data-open', '0');
        document.body.appendChild(menu);
      }
      return menu;
    }

    function ensureRailSubmenu() {
      let sub = document.getElementById('t3-rail-ctx-submenu');
      if (!sub) {
        sub = document.createElement('div');
        sub.id = 't3-rail-ctx-submenu';
        sub.setAttribute('data-quota-ui-managed', 'true');
        sub.setAttribute('role', 'menu');
        sub.setAttribute('data-open', '0');
        document.body.appendChild(sub);
      }
      return sub;
    }

    function closeRailSubmenu() {
      const sub = document.getElementById('t3-rail-ctx-submenu');
      if (sub && sub.getAttribute('data-open') === '1') {
        setFloatingOpenState(sub, false);
      }
      document
        .querySelectorAll('#t3-rail-ctx-menu .t3-rcm-item[data-sub-open="1"]')
        .forEach((el) => el.removeAttribute('data-sub-open'));
    }

    function closeRailContextMenu() {
      closeRailSubmenu();
      const menu = document.getElementById('t3-rail-ctx-menu');
      if (menu && menu.getAttribute('data-open') === '1') {
        setFloatingOpenState(menu, false);
      }
    }

    function resolveRailItemProjectRefs(item) {
      const bridge = getExportBridge();
      const bridgeProjects =
        bridge && typeof bridge.listProjectsSnapshot === 'function'
          ? bridge.listProjectsSnapshot()
          : [];
      const pool =
        Array.isArray(bridgeProjects) && bridgeProjects.length > 0
          ? bridgeProjects
          : latestSidebarCtx?.projects || [];
      const matched = matchAllProjectRecords(item, pool);
      return matched.map((p) => ({ environmentId: p.environmentId, projectId: p.id }));
    }

    function openProjectExportSubmenu(triggerBtn, item) {
      const sub = ensureRailSubmenu();
      sub.innerHTML = '';
      triggerBtn.setAttribute('data-sub-open', '1');

      const bridge = getExportBridge();
      const projectRefs = resolveRailItemProjectRefs(item);
      const counts =
        bridge && typeof bridge.countProjectThreads === 'function' && projectRefs.length > 0
          ? bridge.countProjectThreads(projectRefs)
          : { activeOrSettled: item.activeCount || 0, archived: 0, total: item.activeCount || 0 };
      const countHint = `${counts.activeOrSettled} 条`;

      const subItems = [
        {
          icon: 'globe-2',
          iconColor: 'var(--primary)',
          label: '导出全部为 HTML 文件夹 (.zip)',
          hint: countHint,
          disabled: counts.activeOrSettled === 0,
          onRun: () => {
            if (bridge && typeof bridge.exportProjectFolderZip === 'function') {
              void bridge.exportProjectFolderZip({
                projectRefs,
                projectTitle: item.label,
                format: 'html',
              });
            }
          },
        },
        {
          icon: 'file-text',
          iconColor: 'var(--success-foreground, var(--success, #10b981))',
          label: '导出全部为 Markdown 文件夹 (.zip)',
          hint: countHint,
          disabled: counts.activeOrSettled === 0,
          onRun: () => {
            if (bridge && typeof bridge.exportProjectFolderZip === 'function') {
              void bridge.exportProjectFolderZip({
                projectRefs,
                projectTitle: item.label,
                format: 'md',
              });
            }
          },
        },
        { sep: true },
        {
          icon: 'list-checks',
          iconColor: '',
          label: '勾选会话 / 含已归档 / 合并单文件…',
          hint: counts.archived > 0 ? `+${counts.archived} 归档` : '',
          disabled: false,
          onRun: () => {
            if (bridge && typeof bridge.openBatchPickerDialog === 'function') {
              bridge.openBatchPickerDialog({
                projectRefs,
                projectTitle: item.label,
              });
            }
          },
        },
      ];

      for (const entry of subItems) {
        if (entry.sep) {
          const sep = document.createElement('div');
          sep.className = 't3-rcm-sep';
          sub.appendChild(sep);
          continue;
        }
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 't3-rcm-item';
        btn.setAttribute('role', 'menuitem');
        if (entry.disabled) btn.disabled = true;
        btn.innerHTML = `<span class="t3-rcm-icon" ${entry.iconColor ? `style="color:${entry.iconColor}"` : ''}>${svgIcon(entry.icon, 14)}</span><span class="t3-rcm-label"></span><span class="t3-rcm-hint"></span>`;
        btn.querySelector('.t3-rcm-label').textContent = entry.label;
        btn.querySelector('.t3-rcm-hint').textContent = entry.hint || '';
        btn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          closeRailContextMenu();
          if (!entry.disabled) entry.onRun();
        });
        sub.appendChild(btn);
      }

      const parentMenu = document.getElementById('t3-rail-ctx-menu');
      if (parentMenu && sub.previousElementSibling !== parentMenu) {
        document.body.appendChild(sub);
      }
      sub.style.left = '-9999px';
      sub.style.top = '-9999px';
      setFloatingOpenState(sub, true);

      const parentRect = parentMenu ? parentMenu.getBoundingClientRect() : triggerBtn.getBoundingClientRect();
      const trigRect = triggerBtn.getBoundingClientRect();
      const subRect = sub.getBoundingClientRect();

      let left = parentRect.right + 5;
      if (left + subRect.width > window.innerWidth - 8) {
        left = Math.max(8, parentRect.left - subRect.width - 5);
      }
      const top = Math.min(
        window.innerHeight - subRect.height - 10,
        Math.max(8, trigRect.top - 5)
      );
      sub.style.left = `${Math.round(left)}px`;
      sub.style.top = `${Math.round(top)}px`;
    }

    function openRailContextMenu(mouseEvent, item, tierItems, allCombinedValues) {
      mouseEvent.preventDefault();
      mouseEvent.stopPropagation();
      if (isBlockingModalOpen()) {
        closeAllFloatingPopovers();
        return;
      }
      hideRailTooltip();
      closeNotifPopover();
      closeExportPopover();
      closeWorkflowQuickHubFromRail();
      closeRailSubmenu();

      const tierIdx = tierItems.findIndex((it) => it.value === item.value);
      const canMoveUp = tierIdx > 0;
      const canMoveDown = tierIdx >= 0 && tierIdx < tierItems.length - 1;

      const menu = ensureRailContextMenu();
      menu.innerHTML = '';

      const titleBar = document.createElement('div');
      titleBar.className = 't3-rcm-header';
      titleBar.textContent = item.label;
      menu.appendChild(titleBar);

      const actions = [
        {
          id: 'pin',
          label: item.pinned ? '取消置顶' : '置顶',
          icon: item.pinned ? 'pin-off' : 'pin',
          disabled: item.canPin === false,
          onRun: () => toggleRailItemPin(item, allCombinedValues),
        },
        {
          id: 'up',
          label: '向上移动',
          icon: 'arrow-up',
          disabled: !canMoveUp,
          onRun: () => moveRailItem(item.value, -1, tierItems),
        },
        {
          id: 'down',
          label: '向下移动',
          icon: 'arrow-down',
          disabled: !canMoveDown,
          onRun: () => moveRailItem(item.value, 1, tierItems),
        },
      ];

      for (const act of actions) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 't3-rcm-item';
        btn.setAttribute('role', 'menuitem');
        if (act.disabled) btn.disabled = true;
        btn.innerHTML = `<span class="t3-rcm-icon">${svgIcon(act.icon, 14)}</span><span class="t3-rcm-label"></span>`;
        btn.querySelector('.t3-rcm-label').textContent = act.label;
        btn.addEventListener('pointerenter', () => {
          closeRailSubmenu();
        });
        btn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          closeRailContextMenu();
          if (!act.disabled) act.onRun();
        });
        menu.appendChild(btn);
      }

      const sepFav = document.createElement('div');
      sepFav.className = 't3-rcm-sep';
      menu.appendChild(sepFav);

      const favSubBtn = document.createElement('button');
      favSubBtn.type = 'button';
      favSubBtn.className = 't3-rcm-item t3-rcm-item--sub';
      favSubBtn.setAttribute('role', 'menuitem');
      favSubBtn.setAttribute('aria-haspopup', 'menu');
      favSubBtn.innerHTML = `<span class="t3-rcm-icon">${svgIcon('folder-heart', 14)}</span><span class="t3-rcm-label">加入收藏夹</span><span class="t3-rcm-arrow">${svgIcon('chevron-right', 13)}</span>`;
      favSubBtn.addEventListener('pointerenter', () => {
        closeRailSubmenu();
        openProjectFavoriteSubmenu(favSubBtn, item);
      });
      favSubBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        closeRailSubmenu();
        openProjectFavoriteSubmenu(favSubBtn, item);
      });
      menu.appendChild(favSubBtn);

      const sep = document.createElement('div');
      sep.className = 't3-rcm-sep';
      menu.appendChild(sep);

      const exportSubBtn = document.createElement('button');
      exportSubBtn.type = 'button';
      exportSubBtn.className = 't3-rcm-item t3-rcm-item--sub';
      exportSubBtn.setAttribute('role', 'menuitem');
      exportSubBtn.setAttribute('aria-haspopup', 'menu');
      exportSubBtn.innerHTML = `<span class="t3-rcm-icon">${svgIcon('folder-down', 14)}</span><span class="t3-rcm-label">导出项目文件夹</span><span class="t3-rcm-arrow">${svgIcon('chevron-right', 13)}</span>`;
      exportSubBtn.addEventListener('pointerenter', () => {
        closeRailSubmenu();
        openProjectExportSubmenu(exportSubBtn, item);
      });
      exportSubBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        openProjectExportSubmenu(exportSubBtn, item);
      });
      menu.appendChild(exportSubBtn);

      menu.style.left = '-9999px';
      menu.style.top = '-9999px';
      lastResizeWidth = window.innerWidth;
      setFloatingOpenState(menu, true);
      const mRect = menu.getBoundingClientRect();
      const x = Math.min(window.innerWidth - Math.max(184, mRect.width) - 8, Math.max(8, mouseEvent.clientX + 6));
      const y = Math.min(window.innerHeight - Math.max(190, mRect.height) - 10, Math.max(8, mouseEvent.clientY - 6));
      menu.style.left = `${Math.round(x)}px`;
      menu.style.top = `${Math.round(y)}px`;
    }

    function ensureNotifPopover() {
      let pop = document.getElementById('t3-notif-popover');
      if (!pop) {
        pop = document.createElement('div');
        pop.id = 't3-notif-popover';
        pop.setAttribute('data-quota-ui-managed', 'true');
        pop.setAttribute('aria-label', '已完成对话列表');
        pop.setAttribute('data-open', '0');
        pop.addEventListener('pointerdown', () => {
          isPressingNotifPopover = true;
        });
        const releasePress = () => {
          isPressingNotifPopover = false;
        };
        window.addEventListener('pointerup', releasePress, true);
        window.addEventListener('pointercancel', releasePress, true);
        document.body.appendChild(pop);
      }
      return pop;
    }

    function closeNotifPopover() {
      isPressingNotifPopover = false;
      const pop = document.getElementById('t3-notif-popover');
      if (pop && pop.getAttribute('data-open') === '1') {
        setFloatingOpenState(pop, false);
      }
    }

    function positionRailPopoverAtAnchor(pop, anchorBtn, preferTopHalf = false) {
      if (!pop || !anchorBtn) return;
      const r = anchorBtn.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      const vh = Math.max(180, window.innerHeight);
      const vw = Math.max(280, window.innerWidth);
      const maxCap = pop.id === 't3-notif-popover' ? 440 : 520;
      pop.style.maxHeight = `${Math.min(maxCap, Math.max(150, vh - 24))}px`;
      const pRect = pop.getBoundingClientRect();
      const popW = Math.min(vw - 24, Math.max(220, pRect.width || 304));
      const popH = Math.min(vh - 24, Math.max(120, pRect.height || 240));
      const clampedLeft = Math.max(12, Math.min(vw - popW - 12, Math.round(r.right + 10)));
      pop.style.left = `${clampedLeft}px`;
      const openDownward = preferTopHalf ? r.top < vh * 0.5 : r.top + popH <= vh - 12;
      const maxOffset = Math.max(12, vh - popH - 12);
      if (openDownward) {
        pop.style.top = `${Math.max(12, Math.min(maxOffset, Math.round(r.top)))}px`;
        pop.style.bottom = 'auto';
      } else {
        pop.style.top = 'auto';
        pop.style.bottom = `${Math.max(12, Math.min(maxOffset, Math.round(vh - r.bottom)))}px`;
      }
    }

    function repositionOpenRailPopovers() {
      const notifPop = document.getElementById('t3-notif-popover');
      if (notifPop && notifPop.getAttribute('data-open') === '1') {
        const btn = document.querySelector('#t3-project-rail button[data-rail-value="__notify__"]');
        if (btn) positionRailPopoverAtAnchor(notifPop, btn, true);
      }
      const expPop = document.getElementById('t3-export-popover');
      if (expPop && expPop.getAttribute('data-open') === '1') {
        const btn = document.querySelector('#t3-project-rail button[data-rail-value="__export__"]');
        if (btn) positionRailPopoverAtAnchor(expPop, btn, false);
      }
      const favPop = document.getElementById('t3-fav-popover');
      if (favPop && favPop.getAttribute('data-open') === '1' && activeFavPopoverId) {
        const btn = document.querySelector(
          `#t3-project-rail button[data-rail-value="fav:${activeFavPopoverId}"]`
        );
        if (btn) positionRailPopoverAtAnchor(favPop, btn, true);
      }
    }

    function renderNotifPopoverContent(force = false) {
      const pop = ensureNotifPopover();
      const sig = completedHistory
        .map((it) => `${it.uid}:${it.unread !== false ? 1 : 0}:${it.title || ''}`)
        .join('|');
      if (!force && (isPressingNotifPopover || (sig === lastNotifRenderSig && pop.children.length > 0))) {
        return;
      }
      lastNotifRenderSig = sig;
      const prevNpScroll = pop.querySelector('.t3-np-list')?.scrollTop || 0;
      pop.innerHTML = '';

      const unreadLen = completedHistory.filter((it) => it.unread !== false).length;
      const header = document.createElement('div');
      header.className = 't3-np-header';
      header.innerHTML = `
        <div class="t3-np-title-wrap">
          <span class="t3-np-title">已完成列表</span>
          <span class="t3-np-pwa-tag">${unreadLen > 0 ? `${unreadLen} 未读 / 共 ${completedHistory.length}` : completedHistory.length}</span>
        </div>
        <div class="t3-np-actions">
          ${completedHistory.length > 0 ? '<button type="button" class="t3-np-link-btn" data-act="clear">清空全部</button>' : ''}
        </div>
      `;
      const clearBtn = header.querySelector('[data-act="clear"]');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          clearAllCompletedItems();
        });
      }
      pop.appendChild(header);

      const list = document.createElement('div');
      list.className = 't3-np-list';
      if (!completedHistory.length) {
        const empty = document.createElement('div');
        empty.className = 't3-np-empty';
        empty.textContent = '暂无已完成的对话记录 · 对话完成后将在此列出，可点击跳转或单独移除';
        list.appendChild(empty);
      } else {
        for (const item of completedHistory) {
          const isItemUnread = item.unread !== false;
          const row = document.createElement('div');
          row.className = 't3-np-item';
          if (!isItemUnread) {
            row.style.opacity = '0.78';
          }
          const iconHtml = item.isWorkflow
            ? '<span class="t3-np-item-wf-icon" style="display:inline-flex;align-items:center;color:' +
              (isItemUnread ? 'var(--warning-foreground, var(--warning, #f59e0b))' : 'var(--muted-foreground)') +
              ';flex-shrink:0;margin-top:2px;">' +
              svgIcon('workflow', 13) +
              '</span>'
            : '<span class="t3-np-item-dot" style="--dot-color:' +
              (isItemUnread ? item.colorHex || 'var(--success, #10b981)' : 'var(--muted-foreground)') +
              '"></span>';
          const projStyle =
            item.isWorkflow && isItemUnread
              ? 'color:var(--warning-foreground, var(--warning, #f59e0b));font-weight:600;'
              : '';
          const durPrefix = item.durationStr ? item.durationStr + ' · ' : '';
          row.innerHTML =
            '<button type="button" class="t3-np-item-jump">' +
            iconHtml +
            '<span class="t3-np-item-main">' +
            '<span class="t3-np-item-top">' +
            '<span class="t3-np-item-proj"' +
            (projStyle ? ' style="' + projStyle + '"' : '') +
            '></span>' +
            '<span class="t3-np-item-time">' +
            durPrefix +
            fmtClockTime(item.createdAt) +
            '</span>' +
            '</span>' +
            '<span class="t3-np-item-title"></span>' +
            '</span>' +
            '</button>' +
            '<button type="button" class="t3-np-item-remove" aria-label="移除此记录" title="移除此记录">' +
            svgIcon('x', 13) +
            '</button>';
          row.querySelector('.t3-np-item-proj').textContent = item.projectTitle || '未归类';
          row.querySelector('.t3-np-item-title').textContent = item.title || '未命名会话';
          row.querySelector('.t3-np-item-jump').addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            jumpToTask(item.environmentId, item.threadId, item.projectValue, item);
          });
          row.querySelector('.t3-np-item-remove').addEventListener('click', (e) => {
            e.stopPropagation();
            removeCompletedItem(item.uid);
          });
          list.appendChild(row);
        }
      }
      pop.appendChild(list);
      if (prevNpScroll > 0) {
        list.scrollTop = prevNpScroll;
      }
    }

    function toggleNotifPopover(anchorBtn) {
      if (isBlockingModalOpen()) {
        closeAllFloatingPopovers();
        return;
      }
      closeExportPopover();
      closeFavPopover();
      closeWorkflowQuickHubFromRail();
      closeRailContextMenu();
      const pop = ensureNotifPopover();
      if (pop.getAttribute('data-open') === '1') {
        closeNotifPopover();
        return;
      }
      renderNotifPopoverContent(true);
      pop.style.left = '-9999px';
      pop.style.top = '-9999px';
      pop.style.bottom = 'auto';
      lastResizeWidth = window.innerWidth;
      setFloatingOpenState(pop, true);
      positionRailPopoverAtAnchor(pop, anchorBtn, true);
    }

    // ==================== Left Rail Favorites Popover & Editor (#t3-fav-popover / #t3-fav-dialog) ====================
    function resolveFavoriteLinkedItems(fav, enrichedPool = latestEnrichedProjects) {
      if (!fav || !Array.isArray(fav.projectKeys)) return [];
      const byVal = new Map();
      for (const it of enrichedPool) {
        if (it && it.value) byVal.set(it.value, it);
      }
      const linked = [];
      for (const key of fav.projectKeys) {
        const found = byVal.get(key);
        if (found) linked.push(found);
      }
      return linked;
    }

    function ensureFavPopover() {
      let pop = document.getElementById('t3-fav-popover');
      if (!pop) {
        pop = document.createElement('div');
        pop.id = 't3-fav-popover';
        pop.setAttribute('data-quota-ui-managed', 'true');
        pop.setAttribute('role', 'dialog');
        pop.setAttribute('aria-label', '收藏夹项目快捷清单');
        pop.setAttribute('data-open', '0');
        document.body.appendChild(pop);
      }
      return pop;
    }

    function syncFavButtonOpenAttr(openFavId) {
      document
        .querySelectorAll('#t3-project-rail button[data-rail-kind="favorite"]')
        .forEach((btn) => {
          const isMatch = openFavId && btn.getAttribute('data-rail-value') === `fav:${openFavId}`;
          if (isMatch) btn.setAttribute('data-popover-open', '1');
          else btn.removeAttribute('data-popover-open');
        });
    }

    function closeFavPopover() {
      activeFavPopoverId = null;
      const pop = document.getElementById('t3-fav-popover');
      if (pop && pop.getAttribute('data-open') === '1') {
        setFloatingOpenState(pop, false);
      }
      syncFavButtonOpenAttr(null);
    }

    function selectMultipleProjectsFromFavorite(projectKeys) {
      if (!Array.isArray(projectKeys) || projectKeys.length === 0) return;
      if (projectKeys.length === 1) {
        invokeProjectSelection(projectKeys[0], null, { revealInRail: true });
        return;
      }
      const bridge = window.__t3mProjectRailBridge;
      if (bridge && typeof bridge.selectProjectScopes === 'function') {
        if (bridge.selectProjectScopes(projectKeys, { revealFirstInRail: false })) {
          renderProjectRail();
          return;
        }
      }
      invokeProjectSelection(projectKeys[0], null, { revealInRail: true });
    }

    function renderFavPopoverContent(favId) {
      const pop = ensureFavPopover();
      pop.innerHTML = '';
      const fav = loadRailFavorites().find((f) => f.id === favId);
      if (!fav) {
        closeFavPopover();
        return;
      }
      const linkedItems = resolveFavoriteLinkedItems(fav);
      const colorHex = COLOR_MAP[fav.color] || COLOR_MAP.amber;

      const header = document.createElement('div');
      header.className = 't3-fp-header';
      header.innerHTML = `
        <div class="t3-fp-title-wrap">
          <span class="t3-fp-title-icon" style="color:${colorHex}">${svgIcon(fav.icon || 'folder-heart', 15)}</span>
          <span class="t3-fp-title"></span>
          <span class="t3-fp-count">${linkedItems.length}</span>
        </div>
        <div class="t3-fp-header-actions">
          ${linkedItems.length >= 2 ? '<button type="button" class="t3-fp-merge-btn" data-act="merge" title="在会话栏合并筛选显示此收藏夹内全部项目的会话">合并查看全部</button>' : ''}
          <button type="button" class="t3-fp-icon-btn" data-act="edit" aria-label="编辑收藏夹" title="编辑名称、图标与链接项目">${svgIcon('pen-line', 13)}</button>
        </div>
      `;
      header.querySelector('.t3-fp-title').textContent = fav.name;
      const mergeBtn = header.querySelector('[data-act="merge"]');
      if (mergeBtn) {
        mergeBtn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          const keys = linkedItems.map((it) => it.value);
          closeFavPopover();
          selectMultipleProjectsFromFavorite(keys);
        });
      }
      header.querySelector('[data-act="edit"]').addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        closeFavPopover();
        openFavoriteEditorDialog(fav);
      });
      pop.appendChild(header);

      const list = document.createElement('div');
      list.className = 't3-fp-list';
      if (linkedItems.length === 0) {
        const empty = document.createElement('div');
        empty.className = 't3-fp-empty';
        empty.innerHTML = `
          <div class="t3-fp-empty-text">此收藏夹暂未添加项目链接（也可以直接把下方项目拖到此图标上）</div>
          <button type="button" class="t3-fp-empty-btn">${svgIcon('plus', 13)}<span>选择项目加入此收藏夹</span></button>
        `;
        empty.querySelector('.t3-fp-empty-btn').addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          closeFavPopover();
          openFavoriteEditorDialog(fav);
        });
        list.appendChild(empty);
      } else {
        for (const proj of linkedItems) {
          const row = document.createElement('div');
          row.className = 't3-fp-row';
          if (proj.selected) row.setAttribute('data-selected', '1');

          const jumpBtn = document.createElement('button');
          jumpBtn.type = 'button';
          jumpBtn.className = 't3-fp-row-jump';

          const iconSpan = document.createElement('span');
          iconSpan.className = 't3-fp-row-icon';
          iconSpan.style.setProperty('--item-color', proj.colorHex || 'var(--primary)');
          if (proj.iconSvg) {
            iconSpan.innerHTML = proj.iconSvg;
          } else {
            const mono = document.createElement('span');
            mono.className = 't3-rail-monogram';
            mono.textContent = proj.monogram || 'P';
            iconSpan.appendChild(mono);
          }

          const nameSpan = document.createElement('span');
          nameSpan.className = 't3-fp-row-name';
          nameSpan.textContent = proj.label;

          jumpBtn.appendChild(iconSpan);
          jumpBtn.appendChild(nameSpan);

          if (proj.runningCount > 0 || proj.activeCount > 0) {
            const pill = document.createElement('span');
            pill.className =
              proj.runningCount > 0 ? 't3-fp-row-badge t3-fp-row-badge--run' : 't3-fp-row-badge';
            pill.textContent =
              proj.runningCount > 0 ? `${proj.runningCount} 运行中` : String(proj.activeCount);
            jumpBtn.appendChild(pill);
          }

          jumpBtn.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            closeFavPopover();
            invokeProjectSelection(proj.value, ev, { revealInRail: true });
          });

          const unlinkBtn = document.createElement('button');
          unlinkBtn.type = 'button';
          unlinkBtn.className = 't3-fp-row-unlink';
          unlinkBtn.title = '从收藏夹移除快捷链接（不影响下方原项目）';
          unlinkBtn.setAttribute('aria-label', '从收藏夹移除快捷链接');
          unlinkBtn.innerHTML = svgIcon('x', 12);
          unlinkBtn.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            toggleProjectInFavorite(fav.id, proj.value);
          });

          row.appendChild(jumpBtn);
          row.appendChild(unlinkBtn);
          list.appendChild(row);
        }
      }
      pop.appendChild(list);

      if (linkedItems.length > 0) {
        const footer = document.createElement('button');
        footer.type = 'button';
        footer.className = 't3-fp-footer-btn';
        footer.innerHTML = `${svgIcon('plus', 12)}<span>添加或管理链接项目…</span>`;
        footer.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          closeFavPopover();
          openFavoriteEditorDialog(fav);
        });
        pop.appendChild(footer);
      }
    }

    function toggleFavPopover(favId, anchorBtn) {
      if (isBlockingModalOpen()) {
        closeAllFloatingPopovers();
        return;
      }
      closeNotifPopover();
      closeExportPopover();
      closeWorkflowQuickHubFromRail();
      closeRailContextMenu();
      const pop = ensureFavPopover();
      if (pop.getAttribute('data-open') === '1' && activeFavPopoverId === favId) {
        closeFavPopover();
        return;
      }
      activeFavPopoverId = favId;
      renderFavPopoverContent(favId);
      pop.style.left = '-9999px';
      pop.style.top = '-9999px';
      pop.style.bottom = 'auto';
      lastResizeWidth = window.innerWidth;
      setFloatingOpenState(pop, true);
      syncFavButtonOpenAttr(favId);
      positionRailPopoverAtAnchor(pop, anchorBtn, true);
    }

    function openProjectFavoriteSubmenu(triggerBtn, item) {
      const sub = ensureRailSubmenu();
      sub.innerHTML = '';
      triggerBtn.setAttribute('data-sub-open', '1');

      const favs = loadRailFavorites();
      if (favs.length > 0) {
        for (const fav of favs) {
          const isLinked = fav.projectKeys.includes(item.value);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 't3-rcm-item';
          btn.setAttribute('role', 'menuitemcheckbox');
          btn.setAttribute('aria-checked', isLinked ? 'true' : 'false');
          const cHex = COLOR_MAP[fav.color] || COLOR_MAP.amber;
          btn.innerHTML = `<span class="t3-rcm-icon" style="color:${cHex}">${svgIcon(fav.icon || 'folder-heart', 14)}</span><span class="t3-rcm-label"></span><span class="t3-rcm-hint"></span>`;
          btn.querySelector('.t3-rcm-label').textContent = fav.name;
          if (isLinked) {
            btn.querySelector('.t3-rcm-hint').innerHTML = svgIcon('check', 13);
            btn.querySelector('.t3-rcm-hint').style.color = 'var(--primary)';
          } else {
            btn.querySelector('.t3-rcm-hint').textContent = `${fav.projectKeys.length}`;
          }
          btn.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            closeRailContextMenu();
            toggleProjectInFavorite(fav.id, item.value);
          });
          sub.appendChild(btn);
        }
        const sep = document.createElement('div');
        sep.className = 't3-rcm-sep';
        sub.appendChild(sep);
      }

      const createBtn = document.createElement('button');
      createBtn.type = 'button';
      createBtn.className = 't3-rcm-item';
      createBtn.setAttribute('role', 'menuitem');
      createBtn.innerHTML = `<span class="t3-rcm-icon" style="color:var(--primary)">${svgIcon('plus', 14)}</span><span class="t3-rcm-label">新建收藏夹并加入…</span>`;
      createBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        closeRailContextMenu();
        openFavoriteEditorDialog(null, [item.value]);
      });
      sub.appendChild(createBtn);

      const parentMenu = document.getElementById('t3-rail-ctx-menu');
      if (parentMenu && sub.previousElementSibling !== parentMenu) {
        document.body.appendChild(sub);
      }
      sub.style.left = '-9999px';
      sub.style.top = '-9999px';
      setFloatingOpenState(sub, true);

      const parentRect = parentMenu ? parentMenu.getBoundingClientRect() : triggerBtn.getBoundingClientRect();
      const trigRect = triggerBtn.getBoundingClientRect();
      const subRect = sub.getBoundingClientRect();

      let left = parentRect.right + 5;
      if (left + subRect.width > window.innerWidth - 8) {
        left = Math.max(8, parentRect.left - subRect.width - 5);
      }
      const top = Math.min(
        window.innerHeight - subRect.height - 10,
        Math.max(8, trigRect.top - 5)
      );
      sub.style.left = `${Math.round(left)}px`;
      sub.style.top = `${Math.round(top)}px`;
    }

    function openAllProjectsContextMenu(mouseEvent) {
      mouseEvent.preventDefault();
      mouseEvent.stopPropagation();
      if (isBlockingModalOpen()) {
        closeAllFloatingPopovers();
        return;
      }
      hideRailTooltip();
      closeNotifPopover();
      closeExportPopover();
      closeFavPopover();
      closeWorkflowQuickHubFromRail();
      closeRailSubmenu();

      const menu = ensureRailContextMenu();
      menu.innerHTML = '';

      const titleBar = document.createElement('div');
      titleBar.className = 't3-rcm-header';
      titleBar.textContent = '所有项目 · 收藏夹';
      menu.appendChild(titleBar);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 't3-rcm-item';
      btn.setAttribute('role', 'menuitem');
      btn.innerHTML = `<span class="t3-rcm-icon" style="color:var(--primary)">${svgIcon('plus', 14)}</span><span class="t3-rcm-label">新建收藏夹…</span>`;
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        closeRailContextMenu();
        openFavoriteEditorDialog(null, []);
      });
      menu.appendChild(btn);

      menu.style.left = '-9999px';
      menu.style.top = '-9999px';
      lastResizeWidth = window.innerWidth;
      setFloatingOpenState(menu, true);
      const mRect = menu.getBoundingClientRect();
      const x = Math.min(window.innerWidth - Math.max(176, mRect.width) - 8, Math.max(8, mouseEvent.clientX + 6));
      const y = Math.min(window.innerHeight - Math.max(96, mRect.height) - 10, Math.max(8, mouseEvent.clientY - 6));
      menu.style.left = `${Math.round(x)}px`;
      menu.style.top = `${Math.round(y)}px`;
    }

    function openFavoriteContextMenu(mouseEvent, fav, anchorBtn, favIndex, totalFavs) {
      mouseEvent.preventDefault();
      mouseEvent.stopPropagation();
      if (isBlockingModalOpen()) {
        closeAllFloatingPopovers();
        return;
      }
      hideRailTooltip();
      closeNotifPopover();
      closeExportPopover();
      closeFavPopover();
      closeWorkflowQuickHubFromRail();
      closeRailSubmenu();

      const linkedItems = resolveFavoriteLinkedItems(fav);
      const menu = ensureRailContextMenu();
      menu.innerHTML = '';

      const titleBar = document.createElement('div');
      titleBar.className = 't3-rcm-header';
      titleBar.textContent = `${fav.name}（${linkedItems.length} 个链接）`;
      menu.appendChild(titleBar);

      const entries = [
        {
          icon: 'folder-heart',
          label: '打开快捷项目清单',
          disabled: false,
          onRun: () => {
            if (anchorBtn) toggleFavPopover(fav.id, anchorBtn);
          },
        },
        ...(linkedItems.length >= 2
          ? [
              {
                icon: 'list-checks',
                label: `合并查看全部 (${linkedItems.length})`,
                disabled: false,
                onRun: () => selectMultipleProjectsFromFavorite(linkedItems.map((x) => x.value)),
              },
            ]
          : []),
        {
          icon: 'pen-line',
          label: '编辑收藏夹…',
          disabled: false,
          onRun: () => openFavoriteEditorDialog(fav),
        },
        {
          icon: 'plus',
          label: '新建收藏夹…',
          disabled: false,
          onRun: () => openFavoriteEditorDialog(null, []),
        },
        { sep: true },
        {
          icon: 'arrow-up',
          label: '向上移动',
          disabled: favIndex <= 0,
          onRun: () => moveFavoriteItem(fav.id, -1),
        },
        {
          icon: 'arrow-down',
          label: '向下移动',
          disabled: favIndex < 0 || favIndex >= totalFavs - 1,
          onRun: () => moveFavoriteItem(fav.id, 1),
        },
        { sep: true },
        {
          icon: 'trash-2',
          label: '删除此收藏夹',
          destructive: true,
          disabled: false,
          onRun: () => deleteFavoriteById(fav.id),
        },
      ];

      for (const act of entries) {
        if (act.sep) {
          const sep = document.createElement('div');
          sep.className = 't3-rcm-sep';
          menu.appendChild(sep);
          continue;
        }
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 't3-rcm-item';
        if (act.destructive) btn.style.color = 'var(--destructive, #ef4444)';
        btn.setAttribute('role', 'menuitem');
        if (act.disabled) btn.disabled = true;
        btn.innerHTML = `<span class="t3-rcm-icon" ${act.destructive ? 'style="color:var(--destructive, #ef4444)"' : ''}>${svgIcon(act.icon, 14)}</span><span class="t3-rcm-label"></span>`;
        btn.querySelector('.t3-rcm-label').textContent = act.label;
        btn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          closeRailContextMenu();
          if (!act.disabled) act.onRun();
        });
        menu.appendChild(btn);
      }

      menu.style.left = '-9999px';
      menu.style.top = '-9999px';
      lastResizeWidth = window.innerWidth;
      setFloatingOpenState(menu, true);
      const mRect = menu.getBoundingClientRect();
      const x = Math.min(window.innerWidth - Math.max(190, mRect.width) - 8, Math.max(8, mouseEvent.clientX + 6));
      const y = Math.min(window.innerHeight - Math.max(210, mRect.height) - 10, Math.max(8, mouseEvent.clientY - 6));
      menu.style.left = `${Math.round(x)}px`;
      menu.style.top = `${Math.round(y)}px`;
    }

    function closeFavoriteEditorDialog() {
      const backdrop = document.getElementById('t3-fav-dialog-backdrop');
      if (backdrop) {
        setFloatingOpenState(backdrop, false);
        backdrop.innerHTML = '';
      }
    }

    function openFavoriteEditorDialog(existingFav = null, preselectedProjectKeys = []) {
      closeAllFloatingPopovers();
      let backdrop = document.getElementById('t3-fav-dialog-backdrop');
      if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.id = 't3-fav-dialog-backdrop';
        backdrop.setAttribute('data-quota-ui-managed', 'true');
        backdrop.setAttribute('data-open', '0');
        backdrop.addEventListener('pointerdown', (ev) => {
          if (ev.target === backdrop) closeFavoriteEditorDialog();
        });
        document.body.appendChild(backdrop);
      }

      const curFavs = loadRailFavorites();
      const isEdit = Boolean(existingFav && existingFav.id);
      const defaultName = isEdit
        ? existingFav.name
        : preselectedProjectKeys.length === 1
          ? latestEnrichedProjects.find((p) => p.value === preselectedProjectKeys[0])?.label ||
            `收藏夹 ${curFavs.length + 1}`
          : `收藏夹 ${curFavs.length + 1}`;
      let chosenIcon =
        isEdit && LUCIDE_SVGS[existingFav.icon]
          ? existingFav.icon
          : FAVORITE_ICON_CHOICES[curFavs.length % FAVORITE_ICON_CHOICES.length];
      let chosenColor =
        isEdit && COLOR_MAP[existingFav.color]
          ? existingFav.color
          : FAVORITE_COLOR_CHOICES[curFavs.length % FAVORITE_COLOR_CHOICES.length];
      const selectedKeys = new Set(
        isEdit ? existingFav.projectKeys : uniqueStringList(preselectedProjectKeys)
      );
      let filterText = '';

      backdrop.innerHTML = `
        <div id="t3-fav-dialog" role="dialog" aria-modal="true" aria-label="${isEdit ? '编辑收藏夹' : '新建收藏夹'}">
          <div class="t3-fd-header">
            <div class="t3-fd-title-row">
              <span class="t3-fd-preview-icon"></span>
              <div>
                <div class="t3-fd-title">${isEdit ? '编辑收藏夹' : '新建收藏夹'}</div>
                <div class="t3-fd-subtitle">类似 Mac 访达收藏夹 · 仅保存项目快捷链接，不改变下方原项目顺序</div>
              </div>
            </div>
            <button type="button" class="t3-fd-close" aria-label="关闭">${svgIcon('x', 15)}</button>
          </div>
          <div class="t3-fd-body">
            <label class="t3-fd-field">
              <span class="t3-fd-label">收藏夹名称</span>
              <input type="text" class="t3-fd-input" maxlength="28" placeholder="例如：常用主力 / 自媒体 / 云端运维" />
            </label>
            <div class="t3-fd-row-split">
              <div class="t3-fd-field">
                <span class="t3-fd-label">图标</span>
                <div class="t3-fd-icons"></div>
              </div>
              <div class="t3-fd-field">
                <span class="t3-fd-label">强调色</span>
                <div class="t3-fd-colors"></div>
              </div>
            </div>
            <div class="t3-fd-field">
              <div class="t3-fd-proj-head">
                <span class="t3-fd-label">勾选要链接的项目 <span class="t3-fd-sel-count"></span></span>
                <div class="t3-fd-proj-tools">
                  <button type="button" class="t3-fd-mini-link" data-act="clear-sel">清空已选</button>
                </div>
              </div>
              <div class="t3-fd-search-wrap">
                <span class="t3-fd-search-ic">${svgIcon('search', 13)}</span>
                <input type="search" class="t3-fd-search" placeholder="筛选项目文件夹…" />
              </div>
              <div class="t3-fd-proj-list"></div>
            </div>
          </div>
          <div class="t3-fd-footer">
            <div class="t3-fd-footer-left">
              ${isEdit ? `<button type="button" class="t3-fd-btn t3-fd-btn--danger" data-act="delete">${svgIcon('trash-2', 13)}<span>删除收藏夹</span></button>` : ''}
            </div>
            <div class="t3-fd-footer-right">
              <button type="button" class="t3-fd-btn" data-act="cancel">取消</button>
              <button type="button" class="t3-fd-btn t3-fd-btn--primary" data-act="save">${isEdit ? '保存修改' : '创建收藏夹'}</button>
            </div>
          </div>
        </div>
      `;

      const dialog = backdrop.querySelector('#t3-fav-dialog');
      const previewIcon = dialog.querySelector('.t3-fd-preview-icon');
      const nameInput = dialog.querySelector('.t3-fd-input');
      const iconsWrap = dialog.querySelector('.t3-fd-icons');
      const colorsWrap = dialog.querySelector('.t3-fd-colors');
      const selCountEl = dialog.querySelector('.t3-fd-sel-count');
      const searchInput = dialog.querySelector('.t3-fd-search');
      const projListEl = dialog.querySelector('.t3-fd-proj-list');

      nameInput.value = defaultName;

      const syncPreviewAndPickers = () => {
        const hex = COLOR_MAP[chosenColor] || COLOR_MAP.amber;
        previewIcon.style.setProperty('--item-color', hex);
        previewIcon.innerHTML = svgIcon(chosenIcon, 17);
        iconsWrap.querySelectorAll('button').forEach((b) => {
          b.setAttribute('data-active', b.dataset.icon === chosenIcon ? '1' : '0');
          if (b.dataset.icon === chosenIcon) b.style.color = hex;
          else b.style.removeProperty('color');
        });
        colorsWrap.querySelectorAll('button').forEach((b) => {
          b.setAttribute('data-active', b.dataset.color === chosenColor ? '1' : '0');
        });
        selCountEl.textContent = `（已选 ${selectedKeys.size} 个）`;
      };

      for (const ic of FAVORITE_ICON_CHOICES) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 't3-fd-icon-choice';
        b.dataset.icon = ic;
        b.innerHTML = svgIcon(ic, 14);
        b.addEventListener('click', () => {
          chosenIcon = ic;
          syncPreviewAndPickers();
        });
        iconsWrap.appendChild(b);
      }

      for (const col of FAVORITE_COLOR_CHOICES) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 't3-fd-color-choice';
        b.dataset.color = col;
        b.style.setProperty('--swatch-color', COLOR_MAP[col]);
        b.setAttribute('aria-label', col);
        b.addEventListener('click', () => {
          chosenColor = col;
          syncPreviewAndPickers();
        });
        colorsWrap.appendChild(b);
      }

      const renderProjectChecklist = () => {
        projListEl.innerHTML = '';
        const q = filterText.trim().toLowerCase();
        const pool = latestEnrichedProjects.filter((p) => !q || p.label.toLowerCase().includes(q));
        if (pool.length === 0) {
          const emp = document.createElement('div');
          emp.className = 't3-fp-empty-text';
          emp.style.padding = '16px 8px';
          emp.textContent = '没有匹配的项目文件夹';
          projListEl.appendChild(emp);
          return;
        }
        for (const p of pool) {
          const checked = selectedKeys.has(p.value);
          const itemBtn = document.createElement('button');
          itemBtn.type = 'button';
          itemBtn.className = 't3-fd-proj-item';
          itemBtn.setAttribute('data-checked', checked ? '1' : '0');

          const box = document.createElement('span');
          box.className = 't3-fd-checkbox';
          if (checked) box.innerHTML = svgIcon('check', 11);

          const ic = document.createElement('span');
          ic.className = 't3-fp-row-icon';
          ic.style.setProperty('--item-color', p.colorHex || 'var(--primary)');
          if (p.iconSvg) ic.innerHTML = p.iconSvg;
          else {
            const m = document.createElement('span');
            m.className = 't3-rail-monogram';
            m.textContent = p.monogram || 'P';
            ic.appendChild(m);
          }

          const nm = document.createElement('span');
          nm.className = 't3-fp-row-name';
          nm.textContent = p.label;

          itemBtn.appendChild(box);
          itemBtn.appendChild(ic);
          itemBtn.appendChild(nm);

          if (p.activeCount > 0) {
            const cnt = document.createElement('span');
            cnt.className = 't3-fp-row-badge';
            cnt.textContent = `${p.activeCount} 活跃`;
            itemBtn.appendChild(cnt);
          }

          itemBtn.addEventListener('click', () => {
            if (selectedKeys.has(p.value)) selectedKeys.delete(p.value);
            else selectedKeys.add(p.value);
            syncPreviewAndPickers();
            renderProjectChecklist();
          });
          projListEl.appendChild(itemBtn);
        }
      };

      const commitSave = () => {
        const finalName = nameInput.value.trim() || defaultName || '收藏夹';
        const orderedSelected = [
          ...(isEdit
            ? existingFav.projectKeys.filter((k) => selectedKeys.has(k))
            : []),
          ...[...selectedKeys].filter(
            (k) => !(isEdit && existingFav.projectKeys.includes(k))
          ),
        ];
        const list = [...loadRailFavorites()];
        if (isEdit) {
          const idx = list.findIndex((f) => f.id === existingFav.id);
          const updated = {
            id: existingFav.id,
            name: finalName,
            icon: chosenIcon,
            color: chosenColor,
            projectKeys: orderedSelected,
          };
          if (idx >= 0) list[idx] = updated;
          else list.push(updated);
        } else {
          list.push({
            id: `fav_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: finalName,
            icon: chosenIcon,
            color: chosenColor,
            projectKeys: orderedSelected,
          });
        }
        closeFavoriteEditorDialog();
        saveRailFavorites(list);
      };

      dialog.querySelector('.t3-fd-close').addEventListener('click', closeFavoriteEditorDialog);
      dialog.querySelector('[data-act="cancel"]').addEventListener('click', closeFavoriteEditorDialog);
      dialog.querySelector('[data-act="save"]').addEventListener('click', commitSave);
      dialog.querySelector('[data-act="clear-sel"]').addEventListener('click', () => {
        selectedKeys.clear();
        syncPreviewAndPickers();
        renderProjectChecklist();
      });
      const delBtn = dialog.querySelector('[data-act="delete"]');
      if (delBtn && isEdit) {
        delBtn.addEventListener('click', () => {
          closeFavoriteEditorDialog();
          deleteFavoriteById(existingFav.id);
        });
      }
      searchInput.addEventListener('input', () => {
        filterText = searchInput.value;
        renderProjectChecklist();
      });
      nameInput.addEventListener('keydown', (ev) => {
        if (ev.isComposing || ev.keyCode === 229) return;
        if (ev.key === 'Enter') {
          ev.preventDefault();
          commitSave();
        }
      });

      syncPreviewAndPickers();
      renderProjectChecklist();
      setFloatingOpenState(backdrop, true);
      requestAnimationFrame(() => {
        nameInput.focus();
        nameInput.select();
      });
    }

    // ==================== Left Rail Export Secondary Menu (#t3-export-popover) ====================
    function ensureExportPopover() {
      let pop = document.getElementById('t3-export-popover');
      if (!pop) {
        pop = document.createElement('div');
        pop.id = 't3-export-popover';
        pop.setAttribute('data-quota-ui-managed', 'true');
        pop.setAttribute('role', 'dialog');
        pop.setAttribute('aria-label', '会话导出中心');
        pop.setAttribute('data-open', '0');
        document.body.appendChild(pop);
      }
      return pop;
    }

    function syncExportButtonOpenAttr(isOpen) {
      document
        .querySelectorAll('#t3-project-rail button[data-rail-value="__export__"]')
        .forEach((btn) => {
          if (isOpen) btn.setAttribute('data-popover-open', '1');
          else btn.removeAttribute('data-popover-open');
        });
    }

    function closeExportPopover() {
      const pop = document.getElementById('t3-export-popover');
      if (pop && pop.getAttribute('data-open') === '1') {
        setFloatingOpenState(pop, false);
        syncExportButtonOpenAttr(false);
      }
    }

    function renderExportPopoverContent() {
      const pop = ensureExportPopover();
      pop.innerHTML = '';

      const bridge = getExportBridge();
      const activeInfo =
        bridge && typeof bridge.getActiveThreadInfo === 'function'
          ? bridge.getActiveThreadInfo()
          : null;
      const prefs = readExportPrefsFromRail();
      const uiEnabled = isThreadExportEnabled();

      // Header
      const header = document.createElement('div');
      header.className = 't3-ep-header';
      header.innerHTML = `
        <span class="t3-ep-title">
          <span class="t3-ep-title-icon">${svgIcon('download', 14)}</span>
          <span>会话导出中心</span>
        </span>
        <span class="t3-ep-tag"></span>
      `;
      header.querySelector('.t3-ep-tag').textContent = activeInfo
        ? `当前：${activeInfo.title}`
        : '未打开会话';
      pop.appendChild(header);

      // Quick active thread section
      const cap1 = document.createElement('div');
      cap1.className = 't3-ep-caption';
      cap1.textContent = activeInfo ? '当前打开会话快捷导出' : '当前打开会话（请先打开一条对话）';
      pop.appendChild(cap1);

      const grid = document.createElement('div');
      grid.className = 't3-ep-grid';

      const makeQuickCard = (format, title, sub, iconName, colorCss) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 't3-ep-card';
        if (!activeInfo) card.disabled = true;
        card.innerHTML = `
          <span class="t3-ep-card-icon" style="color:${colorCss}">${svgIcon(iconName, 16)}</span>
          <span class="t3-ep-card-main">
            <span class="t3-ep-card-title"></span>
            <span class="t3-ep-card-sub"></span>
          </span>
        `;
        card.querySelector('.t3-ep-card-title').textContent = title;
        card.querySelector('.t3-ep-card-sub').textContent = sub;
        card.addEventListener('click', () => {
          closeExportPopover();
          if (bridge && typeof bridge.exportActiveThread === 'function') {
            void bridge.exportActiveThread(format);
          }
        });
        return card;
      };

      grid.appendChild(makeQuickCard('html', '独立网页', '单文件 .html', 'globe-2', 'var(--primary)'));
      grid.appendChild(
        makeQuickCard('md', 'Markdown', '笔记归档 .md', 'file-text', 'var(--success-foreground, var(--success, #10b981))')
      );
      pop.appendChild(grid);

      const actionList = document.createElement('div');
      actionList.className = 't3-ep-list';

      if (activeInfo) {
        const customActiveBtn = document.createElement('button');
        customActiveBtn.type = 'button';
        customActiveBtn.className = 't3-ep-row';
        customActiveBtn.innerHTML = `
          <span class="t3-ep-row-left">
            <span class="t3-ep-row-icon">${svgIcon('sliders-horizontal', 14)}</span>
            <span>当前会话高级导出选项…</span>
          </span>
        `;
        customActiveBtn.addEventListener('click', () => {
          closeExportPopover();
          bridge?.openActiveThreadCustomDialog?.();
        });
        actionList.appendChild(customActiveBtn);
      }

      const batchBtn = document.createElement('button');
      batchBtn.type = 'button';
      batchBtn.className = 't3-ep-row';
      batchBtn.innerHTML = `
        <span class="t3-ep-row-left">
          <span class="t3-ep-row-icon">${svgIcon('folder-down', 14)}</span>
          <span>按项目 / 勾选会话批量导出…</span>
        </span>
        <span class="t3-ep-hint">.zip 文件夹</span>
      `;
      batchBtn.addEventListener('click', () => {
        closeExportPopover();
        bridge?.openBatchPickerDialog?.();
      });
      actionList.appendChild(batchBtn);
      pop.appendChild(actionList);

      const sep1 = document.createElement('div');
      sep1.className = 't3-rcm-sep';
      pop.appendChild(sep1);

      const cap2 = document.createElement('div');
      cap2.className = 't3-ep-caption';
      cap2.textContent = '默认导出内容（点击即时生效）';
      pop.appendChild(cap2);

      const prefList = document.createElement('div');
      prefList.className = 't3-ep-list';
      const prefDefs = [
        { key: 'includeReasoning', label: '附带模型思考过程（默认折叠）' },
        { key: 'includeToolSummary', label: '附带工具执行与命令摘要' },
        { key: 'inlineImagesBase64', label: '图片内嵌 Base64（离线单文件可看）' },
      ];
      for (const def of prefDefs) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 't3-ep-row';
        row.setAttribute('role', 'checkbox');
        const initialChecked = Boolean(prefs[def.key]);
        row.setAttribute('aria-checked', initialChecked ? 'true' : 'false');
        row.setAttribute('data-checked', initialChecked ? '1' : '0');
        row.innerHTML = `
          <span class="t3-ep-row-left">
            <span class="t3-ep-check">${svgIcon('check', 10)}</span>
            <span></span>
          </span>
        `;
        row.querySelector('.t3-ep-row-left > span:last-child').textContent = def.label;
        row.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const cur = row.getAttribute('data-checked') === '1';
          const nextVal = !cur;
          row.setAttribute('data-checked', nextVal ? '1' : '0');
          row.setAttribute('aria-checked', nextVal ? 'true' : 'false');
          updateExportPrefsFromRail({ [def.key]: nextVal });
        });
        prefList.appendChild(row);
      }
      pop.appendChild(prefList);

      const sep2 = document.createElement('div');
      sep2.className = 't3-rcm-sep';
      pop.appendChild(sep2);

      const uiToggleRow = document.createElement('button');
      uiToggleRow.type = 'button';
      uiToggleRow.className = 't3-ep-row';
      uiToggleRow.setAttribute('role', 'switch');
      uiToggleRow.setAttribute('aria-checked', uiEnabled ? 'true' : 'false');
      uiToggleRow.setAttribute('data-switch', uiEnabled ? '1' : '0');
      uiToggleRow.innerHTML = `
        <span class="t3-ep-row-left">
          <span class="t3-ep-row-icon">${svgIcon('panel-top', 14)}</span>
          <span>在聊天顶栏与会话右键显示导出</span>
        </span>
        <span class="t3-ep-switch" aria-hidden="true"></span>
      `;
      uiToggleRow.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const cur = uiToggleRow.getAttribute('data-switch') === '1';
        const nextVal = !cur;
        uiToggleRow.setAttribute('data-switch', nextVal ? '1' : '0');
        uiToggleRow.setAttribute('aria-checked', nextVal ? 'true' : 'false');
        setThreadExportUiEnabledFromRail(nextVal);
      });
      pop.appendChild(uiToggleRow);
    }

    function toggleExportPopover(anchorBtn) {
      if (isBlockingModalOpen()) {
        closeAllFloatingPopovers();
        return;
      }
      closeNotifPopover();
      closeWorkflowQuickHubFromRail();
      closeRailContextMenu();
      const pop = ensureExportPopover();
      if (pop.getAttribute('data-open') === '1') {
        closeExportPopover();
        return;
      }
      renderExportPopoverContent();
      pop.style.left = '-9999px';
      pop.style.top = '-9999px';
      pop.style.bottom = 'auto';
      lastResizeWidth = window.innerWidth;
      setFloatingOpenState(pop, true);
      syncExportButtonOpenAttr(true);
      positionRailPopoverAtAnchor(pop, anchorBtn, false);
    }

    // ==================== Turn Usage Helpers ====================
    function aggregateRunUsage(projection, runId) {
      if (!projection || !runId) return null;
      const baseRunId = runId.includes(':steer:') ? runId.split(':steer:')[0] : runId;
      const attempts = Array.isArray(projection.attempts) ? projection.attempts : [];
      const attemptIds = new Set(attempts.filter((a) => a.runId === baseRunId).map((a) => a.id));

      const turns = Array.isArray(projection.providerTurns) ? projection.providerTurns : [];
      const matched = turns.filter((pt) => {
        if (!pt?.turnTokenUsage || pt.turnTokenUsage.usageStatus === 'unavailable') return false;
        if (pt.runAttemptId && attemptIds.has(pt.runAttemptId)) return true;
        if (typeof pt.runAttemptId === 'string' && pt.runAttemptId.includes(encodeURIComponent(baseRunId))) return true;
        return false;
      });

      if (!matched.length) return null;

      let inputTokens = 0;
      let cachedInputTokens = 0;
      let outputTokens = 0;
      let reasoningTokens = 0;
      let hasIn = false;
      let hasOut = false;

      for (const pt of matched) {
        const u = pt.turnTokenUsage;
        if (typeof u.inputTokens === 'number') {
          inputTokens += u.inputTokens;
          hasIn = true;
        }
        if (typeof u.cachedInputTokens === 'number') {
          cachedInputTokens += u.cachedInputTokens;
        }
        if (typeof u.outputTokens === 'number') {
          outputTokens += u.outputTokens;
          hasOut = true;
        }
        if (typeof u.reasoningTokens === 'number') {
          reasoningTokens += u.reasoningTokens;
        }
      }

      return {
        inputTokens: hasIn ? inputTokens : null,
        cachedInputTokens: hasIn ? cachedInputTokens : null,
        outputTokens: hasOut ? outputTokens : null,
        reasoningTokens: reasoningTokens > 0 ? reasoningTokens : null,
      };
    }

    function buildTurnFoldBadge(projection, rawRunId) {
      if (!projection || !rawRunId) return null;
      const baseRunId = rawRunId.includes(':steer:') ? rawRunId.split(':steer:')[0] : rawRunId;
      const runs = Array.isArray(projection.runs) ? projection.runs : [];
      const run = runs.find((r) => r.id === baseRunId) || null;
      const usage = aggregateRunUsage(projection, baseRunId);

      const parts = [];
      const modelLabel = formatModelLabel(run);
      if (modelLabel) parts.push(modelLabel);

      if (usage) {
        if (usage.inputTokens != null) {
          const pct =
            usage.inputTokens > 0 && usage.cachedInputTokens != null
              ? Math.round(Math.min(1, usage.cachedInputTokens / usage.inputTokens) * 100)
              : null;
          parts.push(`入 ${fmtTok(usage.inputTokens)}${pct !== null ? ` (${pct}%缓存)` : ''}`);
        }
        if (usage.outputTokens != null) {
          parts.push(`出 ${fmtTok(usage.outputTokens)}`);
        }
        if (usage.reasoningTokens != null) {
          parts.push(`思 ${fmtTok(usage.reasoningTokens)}`);
        }
      }

      return parts.length ? { short: parts.join(' · '), run, usage } : null;
    }

    function buildWorkingBadge(projection, latestRunId) {
      if (!projection) return null;
      const runs = Array.isArray(projection.runs) ? projection.runs : [];
      const run =
        (latestRunId && runs.find((r) => r.id === latestRunId)) ||
        [...runs].reverse().find((r) => r.status === 'running' || r.status === 'starting') ||
        runs.at(-1) ||
        null;

      const parts = [];
      const modelLabel = formatModelLabel(run);
      if (modelLabel) parts.push(modelLabel);

      const pThreads = Array.isArray(projection.providerThreads) ? projection.providerThreads : [];
      const pThread =
        (run?.providerThreadId && pThreads.find((t) => t.id === run.providerThreadId)) ||
        pThreads.at(-1) ||
        null;

      const ctx = pThread?.contextUsage;
      if (ctx && typeof ctx.usedTokens === 'number') {
        const pct =
          typeof ctx.maxTokens === 'number' && ctx.maxTokens > 0
            ? ` (${Math.round((ctx.usedTokens / ctx.maxTokens) * 100)}%)`
            : '';
        const maxStr = typeof ctx.maxTokens === 'number' && ctx.maxTokens > 0 ? ` / ${fmtTok(ctx.maxTokens)}` : '';
        parts.push(`上下文 ${fmtTok(ctx.usedTokens)}${maxStr}${pct}`);
      }

      return parts.length ? parts.join(' · ') : null;
    }

    // ==================== Styles ====================
    function ensureStyles() {
      for (const ver of ['v400', 'v401', 'v402', 'v403', 'v404', 'v405', 'v406']) {
        const oldStyle = document.getElementById('t3-stardust-enhancer-' + ver + '-style');
        if (oldStyle) oldStyle.remove();
      }
      if (document.getElementById('t3-stardust-enhancer-v410-style')) return;
      const style = document.createElement('style');
      style.id = 't3-stardust-enhancer-v410-style';
      style.textContent = `
        :root {
          --t3-rail-width: ${RAIL_WIDTH}px;
          --t3-rail-bg: color-mix(in srgb, var(--sidebar) 94%, var(--contrast-sidebar-foreground, var(--sidebar-foreground, var(--foreground))) 3%);
          --t3-rail-border: color-mix(in srgb, var(--contrast-sidebar-border, var(--sidebar-border, var(--border))) 80%, transparent);
          --t3-rail-hover: var(--sidebar-row-hover, color-mix(in srgb, var(--sidebar-foreground, var(--foreground)) 7%, transparent));
          --t3-rail-active-bg: var(--sidebar-row-active, color-mix(in srgb, var(--primary) 14%, transparent));
          --t3-rail-badge-muted-bg: color-mix(in srgb, var(--contrast-sidebar-foreground, var(--sidebar-foreground, var(--foreground))) 14%, var(--sidebar));
          --t3-rail-badge-muted-fg: var(--contrast-sidebar-foreground, var(--sidebar-foreground, var(--foreground)));
          --t3-float-bg: color-mix(in srgb, var(--popover) 18%, color-mix(in srgb, var(--popover) var(--glass-opacity, 84%), var(--background)));
          --t3-float-border: color-mix(in srgb, var(--contrast-popover-foreground, var(--popover-foreground, var(--foreground))) 10%, var(--contrast-border, var(--border)));
          --t3-float-fg: var(--contrast-popover-foreground, var(--popover-foreground, var(--foreground)));
          --t3-float-shadow: 0 20px 48px -16px rgba(15, 23, 42, 0.24);
        }
        :root:not(.dark) {
          --t3-rail-active-bg: color-mix(in srgb, var(--primary) 16%, var(--sidebar-row-active, rgba(15, 23, 42, 0.09)));
          --t3-rail-active-border: color-mix(in srgb, var(--primary) 38%, var(--contrast-sidebar-border, rgba(15, 23, 42, 0.18)));
        }
        .dark {
          --t3-rail-bg: color-mix(in srgb, var(--sidebar) 92%, var(--background) 8%);
          --t3-rail-border: color-mix(in srgb, var(--contrast-sidebar-border, var(--sidebar-border, var(--border))) 80%, transparent);
          --t3-float-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 24px 56px -16px rgba(0, 0, 0, 0.72);
        }
        @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
          #t3-notif-popover,
          #t3-export-popover,
          #t3-fav-popover,
          #t3-fav-dialog,
          #t3-rail-ctx-menu,
          #t3-rail-ctx-submenu,
          #t3-rail-tooltip {
            background: var(--popover) !important;
          }
        }

        /* Project Scope Modal inner scroll sizing (backdrop & transition handled natively by ComboboxPopup) */
        [data-project-scope-popup="true"] [data-slot="scroll-area"] {
          flex: 1 1 auto !important;
          min-height: 0 !important;
        }
        [data-project-scope-popup="true"] [data-slot="scroll-area-viewport"] {
          max-height: min(22rem, 56vh) !important;
          overflow-y: auto !important;
        }

        @media (min-width: 768px) {
          [data-slot="sidebar"][data-rail-mounted="1"][data-state="expanded"] > [data-slot="sidebar-gap"] {
            width: calc(var(--sidebar-width) + var(--t3-rail-width)) !important;
          }
          [data-slot="sidebar"][data-rail-mounted="1"][data-state="expanded"] > [data-slot="sidebar-container"] {
            width: calc(var(--sidebar-width) + var(--t3-rail-width)) !important;
          }
          [data-slot="sidebar"][data-rail-mounted="1"][data-state="collapsed"][data-collapsible="offcanvas"] > [data-slot="sidebar-container"] {
            width: calc(var(--sidebar-width) + var(--t3-rail-width)) !important;
            left: calc((var(--sidebar-width) + var(--t3-rail-width)) * -1) !important;
          }
          [data-slot="sidebar"][data-rail-mounted="1"] [data-slot="sidebar-inner"] {
            flex: 1 1 0% !important;
            min-width: 0 !important;
          }
          [data-slot="sidebar"][data-rail-mounted="1"] [data-slot="sidebar-inner"] > div > div:first-child > div:first-child:empty {
            width: 10px !important;
            min-width: 10px !important;
            flex-basis: 10px !important;
          }
        }

        @media (max-width: 767px) {
          [data-slot="sidebar"][data-mobile="true"][data-rail-mounted="1"] {
            --t3-rail-width: 58px;
          }
          [data-slot="sidebar"][data-mobile="true"][data-rail-mounted="1"] #t3-project-rail {
            padding-top: env(safe-area-inset-top, 0px);
            padding-bottom: env(safe-area-inset-bottom, 0px);
          }
          [data-slot="sidebar"][data-mobile="true"][data-rail-mounted="1"] .t3-rail-btn {
            width: 52px;
          }
        }

        /* Telegram-style Vertical Project Folder Rail */
        #t3-project-rail {
          position: relative;
          width: var(--t3-rail-width);
          min-width: var(--t3-rail-width);
          max-width: var(--t3-rail-width);
          height: 100%;
          display: flex;
          flex-direction: column;
          align-items: stretch;
          background: var(--t3-rail-bg);
          border-right: 1px solid var(--t3-rail-border);
          user-select: none;
          -webkit-app-region: no-drag;
          z-index: 12;
          box-sizing: border-box;
        }

        .t3-rail-drag-cap {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: var(--workspace-topbar-height, 48px);
          -webkit-app-region: drag;
          pointer-events: none;
        }

        .t3-rail-top {
          padding: ${IS_ELECTRON ? 'calc(var(--workspace-topbar-height, 48px) + 2px)' : '8px'} 4px 1px;
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .t3-rail-favs {
          flex-shrink: 0;
          max-height: min(32vh, 248px);
          overflow-y: auto;
          overflow-x: hidden;
          padding: 1px 4px 2px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 2px;
          scrollbar-width: none;
          overscroll-behavior: contain;
        }
        .t3-rail-favs::-webkit-scrollbar {
          display: none;
        }

        .t3-rail-btn.t3-rail-btn--fav {
          min-height: 48px;
          padding: 5px 2px 4px;
        }
        .t3-rail-btn.t3-rail-btn--fav .t3-rail-icon-wrap {
          width: 25px;
          height: 25px;
          border-radius: 7.5px;
        }
        .t3-rail-btn.t3-rail-btn--fav[data-fav-linked-active="1"]:not([aria-selected="true"]) {
          background: color-mix(in srgb, var(--item-color, var(--primary)) 8%, transparent);
          color: var(--sidebar-foreground, var(--foreground));
        }
        .t3-rail-btn.t3-rail-btn--fav-plus {
          min-height: 22px;
          height: 22px;
          width: 44px;
          padding: 0;
          border-radius: 7px;
          justify-content: center;
          opacity: 0.52;
        }
        .t3-rail-btn.t3-rail-btn--fav-plus:hover {
          opacity: 1;
        }
        .t3-rail-btn.t3-rail-btn--fav-plus .t3-rail-label {
          display: none;
        }
        .t3-rail-btn[data-fav-drop-target="1"] {
          background: color-mix(in srgb, var(--primary) 18%, transparent) !important;
          box-shadow: inset 0 0 0 1.5px var(--primary) !important;
          color: var(--sidebar-foreground, var(--foreground)) !important;
          transform: scale(1.03);
        }
        .t3-rail-btn[data-rail-located="1"] {
          box-shadow: inset 0 0 0 1.5px var(--primary), 0 0 0 2px color-mix(in srgb, var(--primary) 24%, transparent);
          transition: box-shadow 180ms ease, background-color 140ms ease;
        }

        /* Favorites Quick Popover (#t3-fav-popover) */
        #t3-fav-popover {
          position: fixed;
          z-index: 48;
          width: 288px;
          max-width: calc(100vw - 24px);
          max-height: calc(100dvh - 24px);
          overflow-y: auto;
          display: none;
          flex-direction: column;
          gap: 6px;
          padding: 9px;
          border-radius: 14px;
          background: var(--t3-float-bg);
          border: 1px solid var(--t3-float-border);
          box-shadow: var(--t3-float-shadow);
          -webkit-backdrop-filter: blur(var(--glass-blur, 16px)) saturate(var(--glass-saturation, 1.12));
          backdrop-filter: blur(var(--glass-blur, 16px)) saturate(var(--glass-saturation, 1.12));
          color: var(--t3-float-fg);
          user-select: none;
          -webkit-app-region: no-drag;
        }
        #t3-fav-popover[data-open="1"] {
          display: flex;
        }
        .t3-fp-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          padding: 2px 3px 7px;
          border-bottom: 1px solid color-mix(in srgb, var(--border) 72%, transparent);
        }
        .t3-fp-title-wrap {
          display: flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
          flex: 1 1 auto;
        }
        .t3-fp-title-icon {
          display: inline-flex;
          flex-shrink: 0;
        }
        .t3-fp-title {
          font-size: 12.5px;
          font-weight: 650;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .t3-fp-count {
          font-size: 10.5px;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
          padding: 1px 5.5px;
          border-radius: 999px;
          color: var(--muted-foreground);
          background: color-mix(in srgb, var(--foreground) 7%, transparent);
          flex-shrink: 0;
        }
        .t3-fp-header-actions {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          flex-shrink: 0;
        }
        .t3-fp-merge-btn {
          height: 24px;
          padding: 0 8px;
          border-radius: 6px;
          border: 1px solid color-mix(in srgb, var(--border) 85%, transparent);
          background: color-mix(in srgb, var(--foreground) 4%, transparent);
          color: var(--foreground);
          font-size: 11px;
          font-weight: 550;
          cursor: pointer;
          transition: background-color 130ms ease, border-color 130ms ease;
        }
        .t3-fp-merge-btn:hover {
          background: color-mix(in srgb, var(--primary) 13%, transparent);
          border-color: color-mix(in srgb, var(--primary) 42%, transparent);
        }
        .t3-fp-icon-btn {
          width: 24px;
          height: 24px;
          border-radius: 6px;
          border: 0;
          background: transparent;
          color: var(--muted-foreground);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background-color 120ms ease, color 120ms ease;
        }
        .t3-fp-icon-btn:hover {
          background: color-mix(in srgb, var(--foreground) 8%, transparent);
          color: var(--foreground);
        }
        .t3-fp-list {
          display: flex;
          flex-direction: column;
          gap: 2px;
          max-height: 280px;
          overflow-y: auto;
        }
        .t3-fp-row {
          display: flex;
          align-items: center;
          gap: 2px;
          border-radius: 8px;
          padding-right: 3px;
          transition: background-color 120ms ease;
        }
        .t3-fp-row:hover {
          background: color-mix(in srgb, var(--foreground) 7%, transparent);
        }
        .t3-fp-row[data-selected="1"] {
          background: color-mix(in srgb, var(--primary) 12%, transparent);
        }
        .t3-fp-row-jump {
          flex: 1 1 auto;
          min-width: 0;
          border: 0;
          background: transparent;
          color: var(--foreground);
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 5.5px 7px;
          border-radius: 8px;
          cursor: pointer;
          text-align: left;
        }
        .t3-fp-row-icon {
          width: 22px;
          height: 22px;
          border-radius: 6px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          color: var(--item-color, var(--primary));
          background: color-mix(in srgb, var(--item-color, var(--primary)) 14%, transparent);
          box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--item-color, var(--primary)) 22%, transparent);
        }
        .t3-fp-row-icon > svg {
          width: 13px;
          height: 13px;
        }
        .t3-fp-row-name {
          flex: 1 1 auto;
          min-width: 0;
          font-size: 12.5px;
          font-weight: 500;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .t3-fp-row-badge {
          font-size: 10.5px;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
          padding: 1px 5.5px;
          border-radius: 999px;
          color: var(--muted-foreground);
          background: color-mix(in srgb, var(--foreground) 7%, transparent);
          flex-shrink: 0;
        }
        .t3-fp-row-badge--run {
          color: var(--primary);
          background: color-mix(in srgb, var(--primary) 15%, transparent);
        }
        .t3-fp-row-unlink {
          width: 22px;
          height: 22px;
          border: 0;
          border-radius: 6px;
          background: transparent;
          color: var(--muted-foreground);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          opacity: 0;
          cursor: pointer;
          flex-shrink: 0;
          transition: opacity 120ms ease, background-color 120ms ease, color 120ms ease;
        }
        .t3-fp-row:hover .t3-fp-row-unlink,
        .t3-fp-row-unlink:focus-visible {
          opacity: 0.78;
        }
        .t3-fp-row-unlink:hover {
          opacity: 1 !important;
          background: color-mix(in srgb, var(--destructive, #ef4444) 14%, transparent);
          color: var(--destructive, #ef4444);
        }
        .t3-fp-empty {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          padding: 12px 8px;
          text-align: center;
        }
        .t3-fp-empty-text {
          font-size: 11.5px;
          line-height: 1.45;
          color: var(--muted-foreground);
        }
        .t3-fp-empty-btn,
        .t3-fp-footer-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          width: 100%;
          height: 28px;
          border-radius: 8px;
          border: 1px dashed color-mix(in srgb, var(--border) 88%, transparent);
          background: transparent;
          color: var(--muted-foreground);
          font-size: 11.5px;
          font-weight: 500;
          cursor: pointer;
          transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
        }
        .t3-fp-empty-btn:hover,
        .t3-fp-footer-btn:hover {
          background: color-mix(in srgb, var(--foreground) 5%, transparent);
          color: var(--foreground);
          border-color: color-mix(in srgb, var(--primary) 45%, var(--border));
        }

        /* Favorite Editor Modal (#t3-fav-dialog-backdrop) */
        #t3-fav-dialog-backdrop {
          position: fixed;
          inset: 0;
          z-index: 60;
          background: rgba(15, 23, 42, 0.42);
          -webkit-backdrop-filter: blur(4px);
          backdrop-filter: blur(4px);
          display: none;
          align-items: center;
          justify-content: center;
          padding: 16px;
          -webkit-app-region: no-drag;
        }
        #t3-fav-dialog-backdrop[data-open="1"] {
          display: flex;
        }
        #t3-fav-dialog {
          width: 420px;
          max-width: 100%;
          max-height: min(620px, calc(100dvh - 32px));
          display: flex;
          flex-direction: column;
          border-radius: 16px;
          background: var(--t3-float-bg);
          border: 1px solid var(--t3-float-border);
          box-shadow: var(--t3-float-shadow);
          -webkit-backdrop-filter: blur(var(--glass-blur, 18px)) saturate(1.14);
          backdrop-filter: blur(var(--glass-blur, 18px)) saturate(1.14);
          color: var(--t3-float-fg);
          overflow: hidden;
        }
        .t3-fd-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 10px;
          padding: 14px 15px 11px;
          border-bottom: 1px solid color-mix(in srgb, var(--border) 72%, transparent);
        }
        .t3-fd-title-row {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .t3-fd-preview-icon {
          width: 34px;
          height: 34px;
          border-radius: 10px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          color: var(--item-color, var(--primary));
          background: color-mix(in srgb, var(--item-color, var(--primary)) 15%, transparent);
          box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--item-color, var(--primary)) 28%, transparent);
        }
        .t3-fd-title {
          font-size: 14px;
          font-weight: 650;
          line-height: 1.25;
        }
        .t3-fd-subtitle {
          margin-top: 2px;
          font-size: 11px;
          color: var(--muted-foreground);
        }
        .t3-fd-close {
          width: 26px;
          height: 26px;
          border: 0;
          border-radius: 7px;
          background: transparent;
          color: var(--muted-foreground);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
        .t3-fd-close:hover {
          background: color-mix(in srgb, var(--foreground) 8%, transparent);
          color: var(--foreground);
        }
        .t3-fd-body {
          padding: 12px 15px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          overflow-y: auto;
          min-height: 0;
        }
        .t3-fd-field {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }
        .t3-fd-label {
          font-size: 11.5px;
          font-weight: 600;
          color: var(--muted-foreground);
        }
        .t3-fd-sel-count {
          font-weight: 500;
          font-variant-numeric: tabular-nums;
        }
        .t3-fd-input,
        .t3-fd-search {
          width: 100%;
          height: 32px;
          padding: 0 10px;
          border-radius: 8px;
          border: 1px solid color-mix(in srgb, var(--border) 88%, transparent);
          background: color-mix(in srgb, var(--background) 65%, transparent);
          color: var(--foreground);
          font-size: 12.5px;
          outline: none;
          box-sizing: border-box;
        }
        .t3-fd-input:focus,
        .t3-fd-search:focus {
          border-color: var(--primary);
          box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary) 20%, transparent);
        }
        .t3-fd-row-split {
          display: grid;
          grid-template-columns: 1fr auto;
          gap: 12px;
          align-items: start;
        }
        .t3-fd-icons {
          display: grid;
          grid-template-columns: repeat(6, 28px);
          gap: 4px;
        }
        .t3-fd-icon-choice {
          width: 28px;
          height: 28px;
          border-radius: 7px;
          border: 1px solid color-mix(in srgb, var(--border) 75%, transparent);
          background: color-mix(in srgb, var(--foreground) 3%, transparent);
          color: var(--muted-foreground);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background-color 110ms ease, border-color 110ms ease;
        }
        .t3-fd-icon-choice[data-active="1"] {
          border-color: currentColor;
          background: color-mix(in srgb, currentColor 14%, transparent);
        }
        .t3-fd-colors {
          display: grid;
          grid-template-columns: repeat(4, 22px);
          gap: 6px;
          padding-top: 3px;
        }
        .t3-fd-color-choice {
          width: 20px;
          height: 20px;
          border-radius: 999px;
          border: 2px solid transparent;
          background: var(--swatch-color);
          cursor: pointer;
          transition: transform 110ms ease, box-shadow 110ms ease;
        }
        .t3-fd-color-choice[data-active="1"] {
          transform: scale(1.12);
          border-color: var(--background);
          box-shadow: 0 0 0 2px var(--swatch-color);
        }
        .t3-fd-proj-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .t3-fd-mini-link {
          border: 0;
          background: transparent;
          color: var(--muted-foreground);
          font-size: 11px;
          cursor: pointer;
          padding: 0 2px;
        }
        .t3-fd-mini-link:hover {
          color: var(--foreground);
          text-decoration: underline;
        }
        .t3-fd-search-wrap {
          position: relative;
        }
        .t3-fd-search-ic {
          position: absolute;
          left: 9px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--muted-foreground);
          display: inline-flex;
          pointer-events: none;
        }
        .t3-fd-search {
          height: 29px;
          padding-left: 28px;
          font-size: 12px;
        }
        .t3-fd-proj-list {
          display: flex;
          flex-direction: column;
          gap: 2px;
          max-height: 196px;
          overflow-y: auto;
          padding: 4px;
          border-radius: 9px;
          border: 1px solid color-mix(in srgb, var(--border) 75%, transparent);
          background: color-mix(in srgb, var(--background) 42%, transparent);
        }
        .t3-fd-proj-item {
          display: flex;
          align-items: center;
          gap: 8px;
          width: 100%;
          padding: 5px 7px;
          border: 0;
          border-radius: 7px;
          background: transparent;
          color: var(--foreground);
          cursor: pointer;
          text-align: left;
          transition: background-color 110ms ease;
        }
        .t3-fd-proj-item:hover {
          background: color-mix(in srgb, var(--foreground) 6%, transparent);
        }
        .t3-fd-proj-item[data-checked="1"] {
          background: color-mix(in srgb, var(--primary) 10%, transparent);
        }
        .t3-fd-checkbox {
          width: 15px;
          height: 15px;
          border-radius: 4px;
          border: 1.5px solid color-mix(in srgb, var(--muted-foreground) 55%, transparent);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          color: var(--primary-foreground, #fff);
        }
        .t3-fd-proj-item[data-checked="1"] .t3-fd-checkbox {
          background: var(--primary);
          border-color: var(--primary);
        }
        .t3-fd-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 10px 15px 13px;
          border-top: 1px solid color-mix(in srgb, var(--border) 72%, transparent);
        }
        .t3-fd-footer-right {
          display: flex;
          align-items: center;
          gap: 7px;
        }
        .t3-fd-btn {
          height: 30px;
          padding: 0 12px;
          border-radius: 8px;
          border: 1px solid color-mix(in srgb, var(--border) 85%, transparent);
          background: color-mix(in srgb, var(--foreground) 4%, transparent);
          color: var(--foreground);
          font-size: 12px;
          font-weight: 550;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          cursor: pointer;
          transition: background-color 120ms ease, border-color 120ms ease;
        }
        .t3-fd-btn:hover {
          background: color-mix(in srgb, var(--foreground) 9%, transparent);
        }
        .t3-fd-btn--primary {
          background: var(--primary);
          border-color: var(--primary);
          color: var(--primary-foreground, #fff);
        }
        .t3-fd-btn--primary:hover {
          background: color-mix(in srgb, var(--primary) 88%, #000 12%);
        }
        .t3-fd-btn--danger {
          color: var(--destructive, #ef4444);
          border-color: color-mix(in srgb, var(--destructive, #ef4444) 35%, transparent);
          background: color-mix(in srgb, var(--destructive, #ef4444) 8%, transparent);
        }
        .t3-fd-btn--danger:hover {
          background: color-mix(in srgb, var(--destructive, #ef4444) 16%, transparent);
        }

        .t3-rail-scroll {
          flex: 1 1 0%;
          min-height: 0;
          overflow-y: auto;
          overflow-x: hidden;
          padding: 6px 4px 10px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 2px;
          scrollbar-width: none;
          overscroll-behavior: contain;
          -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 6px, #000 calc(100% - 10px), transparent 100%);
          mask-image: linear-gradient(to bottom, transparent 0, #000 6px, #000 calc(100% - 10px), transparent 100%);
        }
        .t3-rail-scroll::-webkit-scrollbar {
          display: none;
        }

        .t3-rail-bottom {
          padding: 4px 4px 7px;
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 1px;
          border-top: 1px solid color-mix(in srgb, var(--t3-rail-border) 70%, transparent);
          background: var(--t3-rail-bg);
        }

        .t3-rail-divider {
          width: 28px;
          height: 1px;
          margin: 4px auto;
          flex-shrink: 0;
          background: color-mix(in srgb, var(--sidebar-foreground, var(--foreground)) 11%, transparent);
          border-radius: 1px;
        }

        .t3-rail-divider--tight {
          margin: 3px auto;
        }

        .t3-rail-btn {
          position: relative;
          flex-shrink: 0;
          width: 62px;
          min-height: 54px;
          padding: 6px 2px 5px;
          border: 0;
          border-radius: 11px;
          background: transparent;
          color: var(--sidebar-muted-foreground, var(--muted-foreground));
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-start;
          gap: 3px;
          cursor: pointer;
          outline: none;
          box-sizing: border-box;
          -webkit-app-region: no-drag;
          transition: background-color 140ms ease, color 140ms ease, transform 90ms cubic-bezier(0.23, 1, 0.32, 1);
        }

        .t3-rail-btn > * {
          pointer-events: none;
        }

        .t3-rail-btn.t3-rail-btn--compact {
          min-height: 38px;
          padding: 3px 2px 3px;
          gap: 2px;
        }

        .t3-rail-btn:hover {
          background: var(--t3-rail-hover);
          color: var(--sidebar-foreground, var(--foreground));
        }

        .t3-rail-btn:active {
          transform: scale(0.95);
        }

        .t3-rail-btn[data-dragging="1"] {
          opacity: 0.32 !important;
          transform: scale(0.93) !important;
        }

        #t3-rail-drag-ghost {
          position: fixed;
          z-index: 49;
          width: 62px;
          pointer-events: none !important;
          opacity: 0.94;
          border-radius: 11px;
          background: color-mix(in srgb, var(--t3-float-bg) 88%, var(--primary) 12%);
          border: 1px solid color-mix(in srgb, var(--primary) 45%, var(--t3-float-border));
          box-shadow: var(--t3-float-shadow);
          transform: scale(1.03);
          user-select: none;
        }

        #t3-rail-drop-line {
          position: fixed;
          z-index: 48;
          height: 2.5px;
          border-radius: 999px;
          background: var(--primary);
          box-shadow: 0 0 8px color-mix(in srgb, var(--primary) 80%, transparent);
          pointer-events: none !important;
          display: none;
        }
        #t3-rail-drop-line[data-visible="1"] {
          display: block;
        }

        .t3-rail-btn:focus-visible {
          box-shadow: 0 0 0 2px var(--focus, var(--primary));
        }

        :root:not(.dark) .t3-rail-btn {
          color: color-mix(in srgb, var(--contrast-sidebar-foreground, var(--foreground)) 76%, var(--sidebar-muted-foreground, var(--muted-foreground)) 24%);
        }

        .t3-rail-btn[aria-selected="true"],
        .t3-rail-btn[data-popover-open="1"] {
          background: var(--t3-rail-active-bg);
          color: var(--sidebar-foreground, var(--foreground));
        }

        :root:not(.dark) .t3-rail-btn[aria-selected="true"],
        :root:not(.dark) .t3-rail-btn[data-popover-open="1"] {
          background: var(--t3-rail-active-bg);
          box-shadow: inset 0 0 0 1px var(--t3-rail-active-border), 0 1px 2px rgba(15, 23, 42, 0.06);
          color: var(--contrast-sidebar-foreground, var(--sidebar-foreground, var(--foreground)));
        }

        .t3-rail-btn[aria-selected="true"]::before,
        .t3-rail-btn[data-popover-open="1"]::before {
          content: "";
          position: absolute;
          left: -3px;
          top: 50%;
          transform: translateY(-50%);
          width: 3px;
          height: 22px;
          border-radius: 0 3px 3px 0;
          background: var(--primary);
        }

        .t3-rail-icon-wrap {
          position: relative;
          width: 27px;
          height: 27px;
          border-radius: 8px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          background: color-mix(in srgb, var(--item-color, currentColor) 13%, transparent);
          color: var(--item-color, currentColor);
          box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--item-color, currentColor) 20%, transparent);
          transition: background-color 140ms ease, box-shadow 140ms ease;
        }

        :root:not(.dark) .t3-rail-icon-wrap {
          color: color-mix(in srgb, var(--item-color, currentColor) 74%, #0f172a 26%);
          background: color-mix(in srgb, var(--item-color, currentColor) 15%, rgba(255, 255, 255, 0.76));
          box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--item-color, currentColor) 32%, rgba(15, 23, 42, 0.08));
        }

        .t3-rail-icon-wrap > svg {
          width: 16px;
          height: 16px;
          display: block;
          flex-shrink: 0;
          overflow: visible;
        }

        .t3-rail-btn--utility .t3-rail-icon-wrap,
        :root:not(.dark) .t3-rail-btn--utility .t3-rail-icon-wrap {
          width: 20px;
          height: 20px;
          background: transparent;
          box-shadow: none;
          color: inherit;
        }

        .t3-rail-btn[data-notif-active="1"] {
          color: var(--sidebar-foreground, var(--foreground));
        }

        .t3-rail-btn[data-export-on="1"] {
          color: var(--sidebar-foreground, var(--foreground));
        }
        .t3-rail-btn[data-export-on="0"] {
          opacity: 0.46;
        }
        .t3-rail-btn[data-export-on="0"]:hover {
          opacity: 0.88;
        }
        .t3-rail-switch-dot {
          position: absolute;
          top: -2px;
          right: -3px;
          width: 7px;
          height: 7px;
          border-radius: 999px;
          border: 1.5px solid var(--t3-rail-bg);
          box-sizing: border-box;
          pointer-events: none;
          transition: background-color 150ms ease, opacity 150ms ease;
        }
        .t3-rail-switch-dot--on {
          background: var(--success, #10b981);
        }
        .t3-rail-switch-dot--off {
          background: color-mix(in srgb, var(--sidebar-foreground, var(--muted-foreground)) 42%, transparent);
        }

        .t3-rail-btn[aria-selected="true"] .t3-rail-icon-wrap {
          background: color-mix(in srgb, var(--item-color, var(--primary)) 22%, transparent);
          box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--item-color, var(--primary)) 36%, transparent);
        }

        :root:not(.dark) .t3-rail-btn[aria-selected="true"] .t3-rail-icon-wrap {
          color: color-mix(in srgb, var(--item-color, var(--primary)) 70%, #0f172a 30%);
          background: color-mix(in srgb, var(--item-color, var(--primary)) 24%, #ffffff);
          box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--item-color, var(--primary)) 46%, rgba(15, 23, 42, 0.12));
        }

        .t3-rail-monogram {
          font-family: var(--font-sans, system-ui, -apple-system, sans-serif);
          font-size: 12.5px;
          font-weight: 650;
          line-height: 1;
          letter-spacing: -0.02em;
        }

        /* Prevent horizontal clipping on mixed English/Chinese labels like Summary... */
        .t3-rail-label {
          display: block;
          flex-shrink: 0;
          width: 72px;
          max-width: 72px;
          padding: 0 3px 1px;
          box-sizing: border-box;
          font-size: 12px;
          line-height: 1.42;
          font-weight: 500;
          letter-spacing: -0.01em;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          text-align: center;
          transform: scale(0.80);
          transform-origin: center top;
          margin-bottom: -3px;
        }

        .t3-rail-btn[aria-selected="true"] .t3-rail-label {
          font-weight: 600;
          color: var(--sidebar-foreground, var(--foreground));
        }

        .t3-rail-badge {
          position: absolute;
          top: -5px;
          right: -7px;
          min-width: 19px;
          height: 19px;
          padding: 0 5px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 650;
          line-height: 1;
          font-variant-numeric: tabular-nums;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: var(--t3-rail-badge-muted-bg);
          color: var(--t3-rail-badge-muted-fg);
          border: 1.5px solid var(--t3-rail-bg);
          box-sizing: border-box;
          pointer-events: none;
          transform: scale(0.78);
          transform-origin: top right;
        }

        .t3-rail-badge--running {
          background: var(--primary);
          color: var(--primary-foreground, #ffffff);
        }

        .t3-rail-badge--done {
          background: var(--success, #10b981);
          color: #ffffff;
        }
        :root:not(.dark) .t3-rail-badge--done {
          background: #047857;
          color: #ffffff;
        }

        #t3-rail-tooltip {
          position: fixed;
          z-index: 49;
          padding: 5px 10px;
          border-radius: 8px;
          font-size: 12px;
          line-height: 1.35;
          font-weight: 500;
          color: var(--t3-float-fg);
          background: var(--t3-float-bg);
          border: 1px solid var(--t3-float-border);
          box-shadow: var(--t3-float-shadow);
          -webkit-backdrop-filter: blur(var(--glass-blur, 16px)) saturate(var(--glass-saturation, 1.12));
          backdrop-filter: blur(var(--glass-blur, 16px)) saturate(var(--glass-saturation, 1.12));
          pointer-events: none;
          opacity: 0;
          transform: translateX(-4px);
          transition: opacity 110ms ease-out, transform 110ms cubic-bezier(0.23, 1, 0.32, 1);
          white-space: nowrap;
        }
        #t3-rail-tooltip[data-visible="1"] {
          opacity: 1;
          transform: translateX(0);
        }
        #t3-rail-tooltip .t3-rail-tip-sub {
          margin-left: 6px;
          font-size: 11px;
          font-weight: 400;
          color: var(--muted-foreground);
        }

        #t3-notif-popover {
          position: fixed;
          z-index: 48;
          width: 320px;
          max-width: calc(100vw - 24px);
          max-height: min(440px, calc(100dvh - 32px));
          display: none;
          flex-direction: column;
          border-radius: 15px;
          background: var(--t3-float-bg);
          border: 1px solid var(--t3-float-border);
          box-shadow: var(--t3-float-shadow);
          -webkit-backdrop-filter: blur(var(--glass-blur, 16px)) saturate(var(--glass-saturation, 1.12));
          backdrop-filter: blur(var(--glass-blur, 16px)) saturate(var(--glass-saturation, 1.12));
          color: var(--t3-float-fg);
          overflow: hidden;
          -webkit-app-region: no-drag;
        }
        #t3-notif-popover[data-open="1"] {
          display: flex;
        }

        .t3-np-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 11px 13px 9px;
          border-bottom: 1px solid color-mix(in srgb, var(--border) 75%, transparent);
        }
        .t3-np-title-wrap {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .t3-np-title {
          font-size: 13px;
          font-weight: 650;
        }
        .t3-np-pwa-tag {
          font-size: 10.5px;
          font-weight: 650;
          font-variant-numeric: tabular-nums;
          padding: 1px 6px;
          border-radius: 999px;
          color: var(--success-foreground, var(--success, #10b981));
          background: color-mix(in srgb, var(--success, #10b981) 15%, transparent);
        }
        .t3-np-actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .t3-np-link-btn {
          border: 0;
          background: transparent;
          padding: 2px 6px;
          border-radius: 5px;
          font-size: 11.5px;
          font-weight: 500;
          color: var(--muted-foreground);
          cursor: pointer;
          transition: background-color 120ms ease, color 120ms ease;
        }
        .t3-np-link-btn:hover {
          color: var(--foreground);
          background: color-mix(in srgb, var(--foreground) 8%, transparent);
        }

        .t3-np-list {
          flex: 1 1 0%;
          min-height: 0;
          overflow-y: auto;
          padding: 6px;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .t3-np-empty {
          padding: 22px 14px;
          text-align: center;
          font-size: 11.5px;
          line-height: 1.5;
          color: var(--muted-foreground);
        }
        .t3-np-item {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 4px;
          padding: 4px 6px 4px 8px;
          border-radius: 10px;
          transition: background-color 120ms ease;
        }
        .t3-np-item:hover {
          background: color-mix(in srgb, var(--foreground) 7%, transparent);
        }
        .t3-np-item-jump {
          flex: 1 1 0%;
          min-width: 0;
          display: flex;
          align-items: center;
          gap: 9px;
          padding: 4px 2px;
          border: 0;
          background: transparent;
          color: var(--t3-float-fg);
          text-align: left;
          cursor: pointer;
        }
        .t3-np-item-dot {
          width: 7px;
          height: 7px;
          border-radius: 999px;
          flex-shrink: 0;
          background: var(--dot-color, var(--success, #10b981));
        }
        .t3-np-item-main {
          flex: 1 1 0%;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .t3-np-item-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          font-size: 10.5px;
          color: var(--muted-foreground);
        }
        .t3-np-item-proj {
          font-weight: 600;
          color: var(--foreground);
          opacity: 0.85;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .t3-np-item-time {
          flex-shrink: 0;
          font-variant-numeric: tabular-nums;
        }
        .t3-np-item-title {
          font-size: 12px;
          line-height: 1.35;
          font-weight: 500;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .t3-np-item-remove {
          width: 24px;
          height: 24px;
          border: 0;
          border-radius: 6px;
          background: transparent;
          color: var(--muted-foreground);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          cursor: pointer;
          opacity: 0.65;
          transition: opacity 120ms ease, background-color 120ms ease, color 120ms ease;
        }
        .t3-np-item:hover .t3-np-item-remove {
          opacity: 1;
        }
        .t3-np-item-remove:hover {
          background: color-mix(in srgb, var(--foreground) 12%, transparent);
          color: var(--foreground);
        }

        /* Project Rail Right-Click Context Menu */
        #t3-rail-ctx-menu {
          position: fixed;
          z-index: 48;
          min-width: 144px;
          padding: 5px;
          border-radius: 11px;
          background: var(--t3-float-bg);
          border: 1px solid var(--t3-float-border);
          box-shadow: var(--t3-float-shadow);
          -webkit-backdrop-filter: blur(var(--glass-blur, 16px)) saturate(var(--glass-saturation, 1.12));
          backdrop-filter: blur(var(--glass-blur, 16px)) saturate(var(--glass-saturation, 1.12));
          color: var(--t3-float-fg);
          display: flex;
          flex-direction: column;
          gap: 2px;
          opacity: 0;
          pointer-events: none;
          transform: scale(0.96);
          transform-origin: top left;
          transition: opacity 120ms ease, transform 120ms cubic-bezier(0.2, 0.9, 0.3, 1);
          user-select: none;
          -webkit-app-region: no-drag;
        }
        #t3-rail-ctx-menu[data-open="1"] {
          opacity: 1;
          pointer-events: auto;
          transform: scale(1);
        }
        .t3-rcm-header {
          padding: 4px 8px 5px;
          margin-bottom: 2px;
          font-size: 11px;
          font-weight: 600;
          color: var(--muted-foreground);
          border-bottom: 1px solid color-mix(in srgb, var(--foreground) 9%, transparent);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 168px;
        }
        .t3-rcm-item {
          display: flex;
          align-items: center;
          gap: 8px;
          width: 100%;
          height: 29px;
          padding: 0 8px;
          border: 0;
          border-radius: 7px;
          background: transparent;
          color: var(--foreground);
          font-size: 12.5px;
          font-weight: 500;
          text-align: left;
          cursor: pointer;
          transition: background-color 110ms ease, color 110ms ease;
        }
        .t3-rcm-item:hover:not(:disabled) {
          background: color-mix(in srgb, var(--foreground) 9%, transparent);
        }
        .t3-rcm-item:active:not(:disabled) {
          transform: scale(0.985);
        }
        .t3-rcm-item:disabled {
          opacity: 0.38;
          cursor: not-allowed;
        }
        .t3-rcm-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          color: var(--muted-foreground);
          flex-shrink: 0;
        }
        .t3-rcm-item:hover:not(:disabled) .t3-rcm-icon,
        .t3-rcm-item[data-sub-open="1"] .t3-rcm-icon {
          color: var(--foreground);
        }
        .t3-rcm-item[data-sub-open="1"] {
          background: color-mix(in srgb, var(--foreground) 9%, transparent);
        }
        .t3-rcm-label {
          flex: 1 1 auto;
          min-width: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .t3-rcm-arrow {
          display: inline-flex;
          align-items: center;
          color: var(--muted-foreground);
          margin-left: 6px;
          flex-shrink: 0;
        }
        .t3-rcm-hint {
          font-size: 11px;
          color: var(--muted-foreground);
          margin-left: 8px;
          flex-shrink: 0;
          font-variant-numeric: tabular-nums;
        }
        .t3-rcm-sep {
          height: 1px;
          margin: 3px 5px;
          background: color-mix(in srgb, var(--foreground) 10%, transparent);
        }

        #t3-rail-ctx-submenu {
          position: fixed;
          z-index: 48;
          min-width: 242px;
          padding: 5px;
          border-radius: 11px;
          background: var(--t3-float-bg);
          border: 1px solid var(--t3-float-border);
          box-shadow: var(--t3-float-shadow);
          -webkit-backdrop-filter: blur(var(--glass-blur, 16px)) saturate(var(--glass-saturation, 1.12));
          backdrop-filter: blur(var(--glass-blur, 16px)) saturate(var(--glass-saturation, 1.12));
          color: var(--t3-float-fg);
          display: flex;
          flex-direction: column;
          gap: 2px;
          opacity: 0;
          pointer-events: none;
          transform: scale(0.96);
          transform-origin: top left;
          transition: opacity 110ms ease, transform 110ms cubic-bezier(0.2, 0.9, 0.3, 1);
          user-select: none;
          -webkit-app-region: no-drag;
        }
        #t3-rail-ctx-submenu[data-open="1"] {
          opacity: 1;
          pointer-events: auto;
          transform: scale(1);
        }

        .t3-rail-bottom[data-empty="1"] {
          min-height: 10px;
          padding: 0;
          border-top-color: transparent;
        }

        .t3-rail-btn[data-popover-open="1"] {
          background: var(--t3-rail-active-bg);
          color: var(--sidebar-foreground, var(--foreground));
        }

        /* Left Rail Export Secondary Menu (#t3-export-popover) */
        #t3-export-popover {
          position: fixed;
          z-index: 48;
          width: 304px;
          max-width: calc(100vw - 24px);
          max-height: calc(100dvh - 24px);
          overflow-y: auto;
          display: none;
          flex-direction: column;
          gap: 7px;
          padding: 10px;
          border-radius: 14px;
          background: var(--t3-float-bg);
          border: 1px solid var(--t3-float-border);
          box-shadow: var(--t3-float-shadow);
          -webkit-backdrop-filter: blur(var(--glass-blur, 16px)) saturate(var(--glass-saturation, 1.12));
          backdrop-filter: blur(var(--glass-blur, 16px)) saturate(var(--glass-saturation, 1.12));
          color: var(--t3-float-fg);
          user-select: none;
          -webkit-app-region: no-drag;
        }
        #t3-export-popover[data-open="1"] {
          display: flex;
        }
        .t3-ep-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          padding: 2px 4px 7px;
          border-bottom: 1px solid color-mix(in srgb, var(--border) 72%, transparent);
        }
        .t3-ep-title {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 12.5px;
          font-weight: 650;
          color: var(--t3-float-fg);
        }
        .t3-ep-title-icon {
          display: inline-flex;
          color: var(--primary);
        }
        .t3-ep-tag {
          max-width: 150px;
          padding: 2px 6px;
          border-radius: 5px;
          font-size: 10.5px;
          color: var(--muted-foreground);
          background: color-mix(in srgb, var(--foreground) 6.5%, transparent);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .t3-ep-caption {
          padding: 0 4px;
          font-size: 10.5px;
          font-weight: 600;
          color: var(--muted-foreground);
        }
        .t3-ep-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 6px;
        }
        .t3-ep-card {
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 8px 9px;
          border-radius: 9px;
          border: 1px solid color-mix(in srgb, var(--border) 82%, transparent);
          background: color-mix(in srgb, var(--foreground) 3.5%, transparent);
          color: var(--foreground);
          text-align: left;
          cursor: pointer;
          transition: background-color 130ms ease, border-color 130ms ease, transform 90ms ease;
        }
        .t3-ep-card:hover:not(:disabled) {
          background: color-mix(in srgb, var(--primary) 12%, transparent);
          border-color: color-mix(in srgb, var(--primary) 42%, transparent);
        }
        .t3-ep-card:active:not(:disabled) {
          transform: scale(0.97);
        }
        .t3-ep-card:disabled {
          opacity: 0.42;
          cursor: not-allowed;
        }
        .t3-ep-card-icon {
          display: inline-flex;
          flex-shrink: 0;
        }
        .t3-ep-card-main {
          display: flex;
          flex-direction: column;
          gap: 1px;
          min-width: 0;
        }
        .t3-ep-card-title {
          font-size: 12px;
          font-weight: 600;
          line-height: 1.25;
        }
        .t3-ep-card-sub {
          font-size: 10px;
          color: var(--muted-foreground);
        }
        .t3-ep-list {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .t3-ep-row {
          width: 100%;
          border: 0;
          border-radius: 7px;
          padding: 6px 8px;
          background: transparent;
          color: var(--foreground);
          font-size: 12px;
          font-weight: 500;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          text-align: left;
          cursor: pointer;
          transition: background-color 110ms ease;
        }
        .t3-ep-row:hover {
          background: color-mix(in srgb, var(--foreground) 8%, transparent);
        }
        .t3-ep-row-left {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
        }
        .t3-ep-row-icon {
          display: inline-flex;
          color: var(--muted-foreground);
          flex-shrink: 0;
        }
        .t3-ep-row:hover .t3-ep-row-icon {
          color: var(--primary);
        }
        .t3-ep-hint {
          font-size: 10.5px;
          color: var(--muted-foreground);
          flex-shrink: 0;
        }
        .t3-ep-check {
          width: 15px;
          height: 15px;
          border-radius: 4px;
          border: 1px solid color-mix(in srgb, var(--foreground) 32%, transparent);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          background: transparent;
          color: transparent;
          transition: background-color 120ms ease, border-color 120ms ease;
        }
        .t3-ep-check svg {
          opacity: 0;
          transition: opacity 100ms ease;
        }
        .t3-ep-row[data-checked="1"] .t3-ep-check {
          background: var(--primary);
          border-color: var(--primary);
          color: var(--primary-foreground);
        }
        .t3-ep-row[data-checked="1"] .t3-ep-check svg {
          opacity: 1;
        }
        .t3-ep-switch {
          width: 28px;
          height: 16px;
          border-radius: 999px;
          background: color-mix(in srgb, var(--muted-foreground) 38%, transparent);
          position: relative;
          flex-shrink: 0;
          transition: background-color 140ms ease;
        }
        .t3-ep-switch::after {
          content: "";
          position: absolute;
          top: 2px;
          left: 2px;
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: #ffffff;
          transition: transform 140ms cubic-bezier(0.23, 1, 0.32, 1);
        }
        .t3-ep-row[data-switch="1"] .t3-ep-switch {
          background: var(--success, #10b981);
        }
        .t3-ep-row[data-switch="1"] .t3-ep-switch::after {
          transform: translateX(12px);
        }

        @media (prefers-reduced-motion: reduce) {
          .t3-rail-btn,
          .t3-rail-icon-wrap,
          #t3-rail-tooltip,
          #t3-notif-popover,
          #t3-export-popover,
          #t3-rail-ctx-submenu {
            transition: none !important;
            animation: none !important;
          }
        }

        /* Turn-fold & Working usage pills */
        .t3-turn-usage-pill {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          margin-left: 6px;
          padding: 1px 8px;
          border-radius: 999px;
          font-size: 11px;
          line-height: 1.45;
          font-variant-numeric: tabular-nums;
          color: var(--muted-foreground);
          background: color-mix(in srgb, var(--foreground) 5.5%, transparent);
          border: 1px solid color-mix(in srgb, var(--foreground) 9%, transparent);
          white-space: nowrap;
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
          transition: color 150ms ease, background 150ms ease;
        }
        .t3-turn-usage-pill:hover {
          color: var(--foreground);
          background: color-mix(in srgb, var(--foreground) 9%, transparent);
        }

        /* Stardust Hi-Res Audio Preview Vinyl Glass Deck */
        html:root div:has(> audio[controls][preload="metadata"]) {
          display: flex !important;
          flex-direction: column !important;
          align-items: center !important;
          justify-content: center !important;
          gap: 0 !important;
          padding: 14px !important;
          position: relative;
          isolation: isolate;
          overflow: hidden;
          background-image: radial-gradient(
            circle at 50% 42%,
            color-mix(in srgb, var(--primary) 15%, transparent) 0%,
            color-mix(in srgb, var(--primary) 4%, transparent) 38%,
            transparent 68%
          );
        }
        html:root div:has(> audio[controls][preload="metadata"])::before {
          content: "";
          box-sizing: border-box !important;
          order: 1;
          width: min(100%, 540px);
          height: 196px;
          border-radius: 22px 22px 0 0;
          background-color: color-mix(in srgb, var(--card) 92%, transparent);
          border: 1px solid color-mix(in srgb, var(--foreground) 10%, transparent);
          border-bottom: 0;
          box-shadow: inset 0 1px 0 color-mix(in srgb, #ffffff 45%, transparent);
          -webkit-backdrop-filter: blur(28px) saturate(1.6);
          backdrop-filter: blur(28px) saturate(1.6);
          background-repeat: no-repeat;
          background-position: center 54%, center 54%, center 54%;
          background-size: 240px 190px, 240px 190px, 100% 100%;
          background-image:
            url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 190' fill='none'%3E%3Cdefs%3E%3ClinearGradient id='vs' x1='44' y1='22' x2='176' y2='168' gradientUnits='userSpaceOnUse'%3E%3Cstop offset='0' stop-color='%23ffffff' stop-opacity='0.17'/%3E%3Cstop offset='0.44' stop-color='%23ffffff' stop-opacity='0.01'/%3E%3Cstop offset='0.56' stop-color='%23ffffff' stop-opacity='0.01'/%3E%3Cstop offset='1' stop-color='%23ffffff' stop-opacity='0.13'/%3E%3C/linearGradient%3E%3ClinearGradient id='arm' x1='190' y1='26' x2='158' y2='136' gradientUnits='userSpaceOnUse'%3E%3Cstop offset='0' stop-color='%23f1f5f9'/%3E%3Cstop offset='0.5' stop-color='%2394a3b8'/%3E%3Cstop offset='1' stop-color='%23e2e8f0'/%3E%3C/linearGradient%3E%3C/defs%3E%3Ccircle cx='112' cy='96' r='76' fill='%2305070b' fill-opacity='0.36'/%3E%3Ccircle cx='112' cy='96' r='73.5' stroke='%2394a3b8' stroke-opacity='0.32' stroke-width='1.2'/%3E%3Cpath fill-rule='evenodd' clip-rule='evenodd' d='M112 168A72 72 0 1 0 112 24a72 72 0 0 0 0 144Zm0-48a24 24 0 1 0 0-48 24 24 0 0 0 0 48Z' fill='%230c0f17'/%3E%3Cpath fill-rule='evenodd' clip-rule='evenodd' d='M112 168A72 72 0 1 0 112 24a72 72 0 0 0 0 144Zm0-48a24 24 0 1 0 0-48 24 24 0 0 0 0 48Z' fill='url(%23vs)'/%3E%3Ccircle cx='112' cy='96' r='64' stroke='%23ffffff' stroke-opacity='0.06' stroke-width='0.75'/%3E%3Ccircle cx='112' cy='96' r='56' stroke='%23ffffff' stroke-opacity='0.045' stroke-width='0.75'/%3E%3Ccircle cx='112' cy='96' r='48' stroke='%23ffffff' stroke-opacity='0.065' stroke-width='0.75'/%3E%3Ccircle cx='112' cy='96' r='40' stroke='%23ffffff' stroke-opacity='0.045' stroke-width='0.75'/%3E%3Ccircle cx='112' cy='96' r='32' stroke='%23ffffff' stroke-opacity='0.065' stroke-width='0.75'/%3E%3Ccircle cx='112' cy='96' r='24.5' stroke='%23080a10' stroke-width='2.2'/%3E%3Ccircle cx='112' cy='96' r='18.5' stroke='%23080a10' stroke-opacity='0.3' stroke-width='0.85' stroke-dasharray='2 2'/%3E%3Ccircle cx='112' cy='96' r='4' fill='%230b0e14' stroke='%23ffffff' stroke-opacity='0.7' stroke-width='1.1'/%3E%3Ccircle cx='194' cy='36' r='12.5' fill='%231e293b' fill-opacity='0.72' stroke='%2394a3b8' stroke-opacity='0.42' stroke-width='1.2'/%3E%3Ccircle cx='194' cy='36' r='5' fill='%23e2e8f0'/%3E%3Cpath d='M194 36 L186 104 Q185 114 176 121 L162 131' stroke='url(%23arm)' stroke-width='3' stroke-linecap='round'/%3E%3Crect x='154' y='127' width='11.5' height='6.5' rx='1.8' transform='rotate(-34 159.7 130.2)' fill='%23f1f5f9'/%3E%3Ccircle cx='42' cy='158' r='2.8' fill='%2334d399'/%3E%3Ccircle cx='42' cy='158' r='6' fill='%2334d399' fill-opacity='0.22'/%3E%3C/svg%3E"),
            radial-gradient(circle at 112px 96px, #0b0e14 0 3.5px, var(--primary) 4px 24.5px, transparent 25px),
            radial-gradient(circle at 47% 52%, color-mix(in srgb, var(--primary) 22%, transparent) 0%, transparent 64%);
        }
        html:root.dark div:has(> audio[controls][preload="metadata"])::before {
          background-color: color-mix(in srgb, var(--card) 86%, transparent);
          border-color: color-mix(in srgb, var(--foreground) 11%, transparent);
          box-shadow: inset 0 1px 0 color-mix(in srgb, #ffffff 14%, transparent);
        }
        html:root div:has(> audio[controls][preload="metadata"])::after {
          content: "HI-RES LOSSLESS  ·  STUDIO DECK";
          box-sizing: border-box !important;
          order: 2;
          width: min(100%, 540px);
          padding: 2px 14px 8px;
          text-align: center;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.15em;
          color: var(--muted-foreground);
          background-color: color-mix(in srgb, var(--card) 92%, transparent);
          border-left: 1px solid color-mix(in srgb, var(--foreground) 10%, transparent);
          border-right: 1px solid color-mix(in srgb, var(--foreground) 10%, transparent);
          -webkit-backdrop-filter: blur(28px) saturate(1.6);
          backdrop-filter: blur(28px) saturate(1.6);
        }
        html:root.dark div:has(> audio[controls][preload="metadata"])::after {
          background-color: color-mix(in srgb, var(--card) 86%, transparent);
          border-color: color-mix(in srgb, var(--foreground) 11%, transparent);
        }
        html:root div > audio[controls][preload="metadata"] {
          box-sizing: border-box !important;
          order: 3;
          width: min(100%, 540px) !important;
          max-width: 540px !important;
          height: 76px !important;
          padding: 2px 12px 12px !important;
          margin: 0 !important;
          border-radius: 0 0 22px 22px !important;
          background-color: color-mix(in srgb, var(--card) 92%, transparent) !important;
          border: 1px solid color-mix(in srgb, var(--foreground) 10%, transparent) !important;
          border-top: 0 !important;
          box-shadow: 0 20px 36px -18px rgba(15, 23, 42, 0.16) !important;
          -webkit-backdrop-filter: blur(28px) saturate(1.6);
          backdrop-filter: blur(28px) saturate(1.6);
          color-scheme: light;
          outline: none !important;
        }
        html:root.dark div > audio[controls][preload="metadata"] {
          background-color: color-mix(in srgb, var(--card) 86%, transparent) !important;
          border-color: color-mix(in srgb, var(--foreground) 11%, transparent) !important;
          box-shadow: 0 24px 38px -18px rgba(0, 0, 0, 0.58) !important;
          color-scheme: dark;
        }
        html:root div > audio[controls][preload="metadata"]::-webkit-media-controls-enclosure {
          border-radius: 14px !important;
          background: color-mix(in srgb, var(--foreground) 5.5%, transparent) !important;
          border: 1px solid color-mix(in srgb, var(--foreground) 8%, transparent) !important;
          max-height: 62px !important;
          height: 62px !important;
        }
        html:root.dark div > audio[controls][preload="metadata"]::-webkit-media-controls-enclosure {
          background: color-mix(in srgb, var(--foreground) 6.5%, transparent) !important;
          border-color: color-mix(in srgb, var(--foreground) 9%, transparent) !important;
        }
        html:root div > audio[controls][preload="metadata"]::-webkit-media-controls-panel {
          box-sizing: border-box !important;
          display: flex !important;
          flex-direction: row !important;
          flex-wrap: wrap !important;
          align-items: center !important;
          align-content: center !important;
          height: 62px !important;
          padding: 6px 8px 2px !important;
          background: transparent !important;
        }
        html:root div > audio[controls][preload="metadata"]::-webkit-media-controls-timeline {
          box-sizing: border-box !important;
          order: -1 !important;
          flex: 1 0 calc(100% - 16px) !important;
          width: calc(100% - 16px) !important;
          min-width: calc(100% - 16px) !important;
          margin: 0 8px !important;
          padding: 0 !important;
        }
        html:root div > audio[controls][preload="metadata"]::-webkit-media-controls-time-remaining-display {
          margin-right: auto !important;
        }
        html:root div > audio[controls][preload="metadata"]::-webkit-media-controls-current-time-display,
        html:root div > audio[controls][preload="metadata"]::-webkit-media-controls-time-remaining-display {
          font-variant-numeric: tabular-nums !important;
          font-size: 12px !important;
          font-weight: 500 !important;
          text-shadow: none !important;
        }
      `;
      (document.head || document.documentElement).appendChild(style);
    }

    let latestSidebarCtx = null;
    let lastRailSignature = '';
    let lastRawRailInputSig = '';
    let lastVisitedMapObjRef = null;
    let lastVisitedMapObjSig = '';
    let lastResizeWidth = typeof window !== 'undefined' ? window.innerWidth : 0;
    let activeRailDrag = null;
    let pendingRailRenderAfterDrag = false;
    let suppressRailClickUntil = 0;
    let activeTooltipBtn = null;

    function invalidateRailSignatures() {
      lastRailSignature = '';
      lastRawRailInputSig = '';
    }

    function ensureDragOverlays() {
      let line = document.getElementById('t3-rail-drop-line');
      if (!line) {
        line = document.createElement('div');
        line.id = 't3-rail-drop-line';
        line.setAttribute('data-quota-ui-managed', 'true');
        document.body.appendChild(line);
      }
      return line;
    }

    function clearFavDropHighlights() {
      document.querySelectorAll('.t3-rail-btn[data-fav-drop-target="1"]').forEach((el) => {
        el.removeAttribute('data-fav-drop-target');
      });
    }

    function cleanupRailDragVisuals() {
      const ghost = document.getElementById('t3-rail-drag-ghost');
      if (ghost) ghost.remove();
      const line = document.getElementById('t3-rail-drop-line');
      if (line) line.setAttribute('data-visible', '0');
      clearFavDropHighlights();
      document.querySelectorAll('.t3-rail-btn[data-dragging="1"]').forEach((el) => {
        el.removeAttribute('data-dragging');
      });
      if (activeRailDrag?.scrollRaf) {
        cancelAnimationFrame(activeRailDrag.scrollRaf);
      }
      activeRailDrag = null;
    }

    function computeRailDropTarget(drag, rawClientY) {
      const rail = document.getElementById('t3-project-rail');
      if (!rail) return null;
      clearFavDropHighlights();
      const railRect = rail.getBoundingClientRect();
      const dragHeight = Number(drag.height) > 0 ? Number(drag.height) : 54;
      const dragOffsetY = Number.isFinite(drag.offsetY) ? drag.offsetY : dragHeight / 2;
      const probeY = rawClientY - dragOffsetY + dragHeight / 2;

      if (drag.kind === 'favorite') {
        const favBox = rail.querySelector('.t3-rail-favs');
        if (!favBox) return null;
        const favRect = favBox.getBoundingClientRect();
        const favBtns = [...favBox.querySelectorAll('button.t3-rail-btn[data-rail-kind="favorite"]')];
        if (favBtns.length <= 1) return null;
        const origIdx = favBtns.findIndex((b) => b.getAttribute('data-fav-id') === drag.favId);
        const otherBtns = favBtns.filter((b) => b.getAttribute('data-fav-id') !== drag.favId);
        let insertIndex = otherBtns.length;
        for (let i = 0; i < otherBtns.length; i++) {
          const r = otherBtns[i].getBoundingClientRect();
          if (probeY < r.top + r.height / 2) {
            insertIndex = i;
            break;
          }
        }
        const isNoOp = origIdx >= 0 && insertIndex === origIdx;
        let indicatorY = favRect.top + 3;
        if (insertIndex <= 0) {
          indicatorY = otherBtns[0].getBoundingClientRect().top - 2;
        } else if (insertIndex >= otherBtns.length) {
          indicatorY = otherBtns[otherBtns.length - 1].getBoundingClientRect().bottom + 1;
        } else {
          const prevRect = otherBtns[insertIndex - 1].getBoundingClientRect();
          const nextRect = otherBtns[insertIndex].getBoundingClientRect();
          indicatorY = (prevRect.bottom + nextRect.top) / 2;
        }
        indicatorY = Math.max(favRect.top + 2, Math.min(favRect.bottom - 2, indicatorY));
        return {
          kind: 'favorite',
          insertIndex,
          isNoOp,
          indicatorLeft: railRect.left + 10,
          indicatorWidth: railRect.width - 20,
          indicatorY,
        };
      }

      if (drag.kind === 'project') {
        const favBox = rail.querySelector('.t3-rail-favs');
        if (favBox) {
          const favRect = favBox.getBoundingClientRect();
          if (probeY >= favRect.top - 4 && probeY <= favRect.bottom + 2) {
            const favTargets = [
              ...favBox.querySelectorAll(
                'button.t3-rail-btn[data-rail-kind="favorite"], button.t3-rail-btn[data-rail-value="__fav_add__"]'
              ),
            ];
            for (const fBtn of favTargets) {
              const r = fBtn.getBoundingClientRect();
              if (probeY >= r.top - 3 && probeY <= r.bottom + 3) {
                fBtn.setAttribute('data-fav-drop-target', '1');
                if (fBtn.getAttribute('data-rail-value') === '__fav_add__') {
                  return {
                    kind: 'create-favorite-from-drop',
                    isNoOp: false,
                    hideLine: true,
                  };
                }
                return {
                  kind: 'link-to-favorite',
                  favId: fBtn.getAttribute('data-fav-id'),
                  isNoOp: false,
                  hideLine: true,
                };
              }
            }
          }
        }

        const scrollBox = rail.querySelector('.t3-rail-scroll');
        if (!scrollBox) return null;
        const scRect = scrollBox.getBoundingClientRect();
        const divider = scrollBox.querySelector('.t3-rail-divider');
        const allBtns = [
          ...scrollBox.querySelectorAll('button.t3-rail-btn[data-rail-kind="project"]'),
        ];
        if (!allBtns.length) return null;

        let targetPinned = Boolean(drag.pinned);
        if (divider && drag.canPin !== false) {
          const divRect = divider.getBoundingClientRect();
          const clampedProbeY = Math.max(scRect.top + 1, Math.min(scRect.bottom - 1, probeY));
          targetPinned = clampedProbeY < divRect.top + divRect.height / 2;
        }

        const sameTierBtns = divider
          ? allBtns.filter((b) => (b.getAttribute('data-rail-pinned') === '1') === targetPinned)
          : allBtns;
        const origIdxInTier = sameTierBtns.findIndex(
          (b) => b.getAttribute('data-rail-value') === drag.value
        );
        const otherBtns = sameTierBtns.filter(
          (b) => b.getAttribute('data-rail-value') !== drag.value
        );

        let insertIndex = otherBtns.length;
        for (let i = 0; i < otherBtns.length; i++) {
          const r = otherBtns[i].getBoundingClientRect();
          if (probeY < r.top + r.height / 2) {
            insertIndex = i;
            break;
          }
        }

        const isNoOp =
          targetPinned === Boolean(drag.pinned) &&
          origIdxInTier >= 0 &&
          insertIndex === origIdxInTier;

        let indicatorY = scRect.top + 4;
        if (otherBtns.length === 0) {
          if (divider) {
            const divRect = divider.getBoundingClientRect();
            indicatorY = targetPinned ? divRect.top - 3 : divRect.bottom + 3;
          }
        } else if (insertIndex <= 0) {
          indicatorY = otherBtns[0].getBoundingClientRect().top - 2;
        } else if (insertIndex >= otherBtns.length) {
          indicatorY = otherBtns[otherBtns.length - 1].getBoundingClientRect().bottom + 1;
        } else {
          const prevRect = otherBtns[insertIndex - 1].getBoundingClientRect();
          const nextRect = otherBtns[insertIndex].getBoundingClientRect();
          indicatorY = (prevRect.bottom + nextRect.top) / 2;
        }

        indicatorY = Math.max(scRect.top + 2, Math.min(scRect.bottom - 2, indicatorY));

        return {
          kind: 'project',
          targetPinned,
          insertIndex,
          isNoOp,
          indicatorLeft: railRect.left + 8,
          indicatorWidth: railRect.width - 16,
          indicatorY,
        };
      }

      if (drag.kind === 'utility') {
        const topBox = rail.querySelector('.t3-rail-top');
        const bottomBox = rail.querySelector('.t3-rail-bottom');
        const topRect = topBox?.getBoundingClientRect();
        const bottomRect = bottomBox?.getBoundingClientRect();

        let targetTop = Boolean(drag.isAtTop);
        if (drag.isAtTop) {
          if (!topRect) {
            targetTop = false;
          } else {
            const leaveTopThreshold = bottomRect
              ? Math.min(bottomRect.top - 8, topRect.bottom + 42)
              : topRect.bottom + 42;
            if (probeY > leaveTopThreshold) targetTop = false;
          }
        } else if (topRect && probeY <= topRect.bottom + 24) {
          targetTop = true;
        }

        const zoneEl = targetTop ? topBox : bottomBox;
        const sameZoneBtns = zoneEl
          ? [...zoneEl.querySelectorAll('button.t3-rail-btn[data-rail-kind="utility"]')]
          : [];
        const origIdxInZone = sameZoneBtns.findIndex(
          (b) => b.getAttribute('data-rail-value') === drag.value
        );
        const otherBtns = sameZoneBtns.filter(
          (b) => b.getAttribute('data-rail-value') !== drag.value
        );

        let insertIndex = otherBtns.length;
        for (let i = 0; i < otherBtns.length; i++) {
          const r = otherBtns[i].getBoundingClientRect();
          if (probeY < r.top + r.height / 2) {
            insertIndex = i;
            break;
          }
        }

        const isNoOp =
          targetTop === Boolean(drag.isAtTop) &&
          origIdxInZone >= 0 &&
          insertIndex === origIdxInZone;

        let indicatorY = zoneEl
          ? targetTop
            ? zoneEl.getBoundingClientRect().bottom - 4
            : zoneEl.getBoundingClientRect().top + 3
          : probeY;
        if (otherBtns.length > 0) {
          if (insertIndex <= 0) {
            indicatorY = otherBtns[0].getBoundingClientRect().top - 2;
          } else if (insertIndex >= otherBtns.length) {
            indicatorY = otherBtns[otherBtns.length - 1].getBoundingClientRect().bottom + 1;
          } else {
            const prevRect = otherBtns[insertIndex - 1].getBoundingClientRect();
            const nextRect = otherBtns[insertIndex].getBoundingClientRect();
            indicatorY = (prevRect.bottom + nextRect.top) / 2;
          }
        }

        return {
          kind: 'utility',
          targetTop,
          insertIndex,
          isNoOp,
          indicatorLeft: railRect.left + 10,
          indicatorWidth: railRect.width - 20,
          indicatorY,
        };
      }

      return null;
    }

    function commitRailDrop(drag, dropTarget) {
      if (!dropTarget || dropTarget.isNoOp) {
        if (pendingRailRenderAfterDrag) {
          pendingRailRenderAfterDrag = false;
          renderProjectRail();
        }
        return;
      }

      if (drag.kind === 'project' && dropTarget.kind === 'link-to-favorite') {
        pendingRailRenderAfterDrag = false;
        addProjectToFavorite(dropTarget.favId, drag.value);
        return;
      }

      if (drag.kind === 'project' && dropTarget.kind === 'create-favorite-from-drop') {
        pendingRailRenderAfterDrag = false;
        invalidateRailSignatures();
        renderProjectRail();
        openFavoriteEditorDialog(null, [drag.value]);
        return;
      }

      if (drag.kind === 'favorite' && dropTarget.kind === 'favorite') {
        const curFavs = [...loadRailFavorites()];
        const moving = curFavs.find((f) => f.id === drag.favId);
        if (!moving) return;
        const others = curFavs.filter((f) => f.id !== drag.favId);
        const clamped = Math.max(0, Math.min(others.length, dropTarget.insertIndex));
        others.splice(clamped, 0, moving);
        pendingRailRenderAfterDrag = false;
        saveRailFavorites(others);
        return;
      }

      if (drag.kind === 'project' && dropTarget.kind === 'project') {
        const nextPinned = Boolean(dropTarget.targetPinned);
        if (nextPinned !== Boolean(drag.pinned)) {
          if (!setOptimisticProjectPinned(drag.value, nextPinned)) {
            if (pendingRailRenderAfterDrag) {
              pendingRailRenderAfterDrag = false;
              renderProjectRail();
            }
            return;
          }
        }

        const live = readCurrentRailTierValues();
        const pinnedValues = (live ? live.pinned : drag.pinnedTierValues || []).filter(
          (v) => v !== drag.value
        );
        const unpinnedValues = (live ? live.unpinned : drag.unpinnedTierValues || []).filter(
          (v) => v !== drag.value
        );
        const targetArr = nextPinned ? pinnedValues : unpinnedValues;
        const clampedIdx = Math.max(0, Math.min(targetArr.length, dropTarget.insertIndex));
        targetArr.splice(clampedIdx, 0, drag.value);

        persistCanonicalProjectOrder(pinnedValues, unpinnedValues);
        pendingRailRenderAfterDrag = false;
        invalidateRailSignatures();
        renderProjectRail();

        const scrollBox = document.querySelector('#t3-project-rail .t3-rail-scroll');
        if (scrollBox) {
          const landedBtn = [
            ...scrollBox.querySelectorAll('button.t3-rail-btn[data-rail-kind="project"]'),
          ].find((b) => b.getAttribute('data-rail-value') === drag.value);
          if (landedBtn) {
            const bRect = landedBtn.getBoundingClientRect();
            const sRect = scrollBox.getBoundingClientRect();
            if (bRect.top < sRect.top + 2) {
              scrollBox.scrollTop = Math.max(0, scrollBox.scrollTop - Math.ceil(sRect.top + 4 - bRect.top));
            } else if (bRect.bottom > sRect.bottom - 2) {
              scrollBox.scrollTop += Math.ceil(bRect.bottom - (sRect.bottom - 4));
            }
          }
        }
        return;
      }

      if (drag.kind === 'utility' && dropTarget.kind === 'utility') {
        const curTopSet = loadUtilityTopSet();
        const curOrder = loadUtilityOrder();
        const topVals = curOrder.filter((v) => curTopSet.has(v) && v !== drag.value);
        const botVals = curOrder.filter((v) => !curTopSet.has(v) && v !== drag.value);
        const targetArr = dropTarget.targetTop ? topVals : botVals;
        const clampedIdx = Math.max(0, Math.min(targetArr.length, dropTarget.insertIndex));
        targetArr.splice(clampedIdx, 0, drag.value);

        if (dropTarget.targetTop) curTopSet.add(drag.value);
        else curTopSet.delete(drag.value);

        saveUtilityTopSet(curTopSet);
        saveUtilityOrder([...topVals, ...botVals]);
        pendingRailRenderAfterDrag = false;
        invalidateRailSignatures();
        renderProjectRail();
      }
    }

    function updateRailDragOverlay(drag) {
      if (!drag || !drag.started) return null;
      const ghost = document.getElementById('t3-rail-drag-ghost');
      if (ghost) {
        ghost.style.top = `${Math.round(drag.lastY - drag.offsetY)}px`;
      }
      const target = computeRailDropTarget(drag, drag.lastY);
      drag.dropTarget = target;
      const line = ensureDragOverlays();
      if (target && !target.isNoOp && !target.hideLine) {
        line.style.left = `${Math.round(target.indicatorLeft)}px`;
        line.style.width = `${Math.round(target.indicatorWidth)}px`;
        line.style.top = `${Math.round(target.indicatorY)}px`;
        line.setAttribute('data-visible', '1');
      } else {
        line.setAttribute('data-visible', '0');
      }
      return target;
    }

    function attachRailDragBehavior(btn) {
      if (btn.__t3DragBound) return;
      btn.__t3DragBound = true;

      btn.addEventListener('pointerdown', (e) => {
        const dragMeta = btn.__t3Cfg?.dragMeta;
        if (
          !dragMeta ||
          isBlockingModalOpen() ||
          e.pointerType === 'touch' ||
          e.button !== 0 ||
          e.ctrlKey ||
          e.metaKey ||
          e.shiftKey ||
          e.altKey
        ) {
          return;
        }
        const rect = btn.getBoundingClientRect();
        const drag = {
          ...dragMeta,
          btn,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastY: e.clientY,
          height: rect.height || 54,
          offsetY: e.clientY - rect.top,
          railLeft: rect.left,
          started: false,
          dropTarget: null,
          scrollRaf: 0,
        };
        activeRailDrag = drag;

        const tickAutoScroll = () => {
          if (!activeRailDrag || activeRailDrag !== drag || !drag.started) return;
          if (drag.kind === 'project') {
            const scrollBox = document.querySelector('#t3-project-rail .t3-rail-scroll');
            if (scrollBox) {
              const sr = scrollBox.getBoundingClientRect();
              const edge = 28;
              const prevTop = scrollBox.scrollTop;
              if (drag.lastY < sr.top + edge && scrollBox.scrollTop > 0) {
                scrollBox.scrollTop = Math.max(
                  0,
                  scrollBox.scrollTop - Math.ceil(((sr.top + edge - drag.lastY) / edge) * 7)
                );
              } else if (
                drag.lastY > sr.bottom - edge &&
                scrollBox.scrollTop < scrollBox.scrollHeight - scrollBox.clientHeight
              ) {
                scrollBox.scrollTop = Math.min(
                  scrollBox.scrollHeight - scrollBox.clientHeight,
                  scrollBox.scrollTop + Math.ceil(((drag.lastY - (sr.bottom - edge)) / edge) * 7)
                );
              }
              if (scrollBox.scrollTop !== prevTop) {
                updateRailDragOverlay(drag);
              }
            }
          }
          drag.scrollRaf = requestAnimationFrame(tickAutoScroll);
        };

        const onScrollWhileDragging = () => {
          if (activeRailDrag === drag && drag.started) {
            updateRailDragOverlay(drag);
          }
        };

        const onMove = (ev) => {
          if (activeRailDrag !== drag || ev.pointerId !== drag.pointerId) return;
          drag.lastY = ev.clientY;
          if (!drag.started) {
            if (Math.abs(ev.clientY - drag.startY) < 14) return;
            drag.started = true;
            hideRailTooltip();
            closeRailContextMenu();
            closeNotifPopover();
            closeExportPopover();
            closeFavPopover();
            closeWorkflowQuickHubFromRail();
            btn.setAttribute('data-dragging', '1');
            try {
              btn.setPointerCapture(ev.pointerId);
            } catch {}

            const ghost = btn.cloneNode(true);
            ghost.id = 't3-rail-drag-ghost';
            ghost.setAttribute('data-quota-ui-managed', 'true');
            ghost.removeAttribute('data-dragging');
            ghost.style.left = `${Math.round(drag.railLeft)}px`;
            ghost.style.top = `${Math.round(ev.clientY - drag.offsetY)}px`;
            document.body.appendChild(ghost);
            drag.scrollRaf = requestAnimationFrame(tickAutoScroll);
          }

          ev.preventDefault();
          updateRailDragOverlay(drag);
        };

        const detachListeners = () => {
          window.removeEventListener('pointermove', onMove, true);
          window.removeEventListener('pointerup', onEnd, true);
          window.removeEventListener('pointercancel', onEnd, true);
          window.removeEventListener('scroll', onScrollWhileDragging, true);
          window.removeEventListener('blur', onWindowBlur);
        };

        const cancelDrag = (reRender = false) => {
          if (activeRailDrag !== drag) return;
          detachListeners();
          const wasStarted = drag.started;
          try {
            if (btn.hasPointerCapture?.(drag.pointerId)) {
              btn.releasePointerCapture(drag.pointerId);
            }
          } catch {}
          cleanupRailDragVisuals();
          if (wasStarted || pendingRailRenderAfterDrag) {
            pendingRailRenderAfterDrag = false;
            invalidateRailSignatures();
            if (reRender) renderProjectRail();
          }
        };
        drag.cancel = cancelDrag;

        const onWindowBlur = () => {
          cancelDrag(true);
        };

        const onEnd = (ev) => {
          if (ev.pointerId !== drag.pointerId) return;
          detachListeners();
          if (Number.isFinite(ev.clientY)) {
            drag.lastY = ev.clientY;
          }
          try {
            if (btn.hasPointerCapture?.(ev.pointerId)) {
              btn.releasePointerCapture(ev.pointerId);
            }
          } catch {}

          const wasStarted = drag.started;
          const finalTarget =
            wasStarted && ev.type === 'pointerup'
              ? computeRailDropTarget(drag, drag.lastY)
              : null;
          cleanupRailDragVisuals();

          if (wasStarted) {
            suppressRailClickUntil = Date.now() + 240;
            if (ev.type === 'pointerup' && finalTarget) {
              commitRailDrop(drag, finalTarget);
            } else {
              pendingRailRenderAfterDrag = false;
              invalidateRailSignatures();
              renderProjectRail();
            }
          } else if (pendingRailRenderAfterDrag) {
            pendingRailRenderAfterDrag = false;
            renderProjectRail();
          }
        };

        window.addEventListener('pointermove', onMove, true);
        window.addEventListener('pointerup', onEnd, true);
        window.addEventListener('pointercancel', onEnd, true);
        window.addEventListener('scroll', onScrollWhileDragging, true);
        window.addEventListener('blur', onWindowBlur);
      });
    }

    function ensureTooltipEl() {
      let tip = document.getElementById('t3-rail-tooltip');
      if (!tip) {
        tip = document.createElement('div');
        tip.id = 't3-rail-tooltip';
        tip.setAttribute('data-quota-ui-managed', 'true');
        tip.setAttribute('role', 'tooltip');
        document.body.appendChild(tip);
      }
      return tip;
    }

    function showRailTooltip(btn) {
      if (isBlockingModalOpen()) {
        hideRailTooltip();
        return;
      }
      const title = btn.getAttribute('data-tip-title');
      if (!title) return;
      activeTooltipBtn = btn;
      const sub = btn.getAttribute('data-tip-sub') || '';
      const tip = ensureTooltipEl();
      let mainSpan = tip.querySelector(':scope > .t3-rail-tip-main');
      if (!mainSpan) {
        tip.innerHTML = '';
        mainSpan = document.createElement('span');
        mainSpan.className = 't3-rail-tip-main';
        tip.appendChild(mainSpan);
      }
      if (mainSpan.textContent !== title) {
        mainSpan.textContent = title;
      }
      let subSpan = tip.querySelector(':scope > .t3-rail-tip-sub');
      if (sub) {
        if (!subSpan) {
          subSpan = document.createElement('span');
          subSpan.className = 't3-rail-tip-sub';
          tip.appendChild(subSpan);
        }
        if (subSpan.textContent !== sub) {
          subSpan.textContent = sub;
        }
      } else if (subSpan) {
        subSpan.remove();
      }
      const rect = btn.getBoundingClientRect();
      const nextLeft = `${Math.round(rect.right + 8)}px`;
      const nextTop = `${Math.round(rect.top + rect.height / 2 - 14)}px`;
      if (tip.style.left !== nextLeft) tip.style.left = nextLeft;
      if (tip.style.top !== nextTop) tip.style.top = nextTop;
      if (tip.getAttribute('data-visible') !== '1') {
        tip.setAttribute('data-visible', '1');
      }
    }

    function hideRailTooltip() {
      activeTooltipBtn = null;
      const tip = document.getElementById('t3-rail-tooltip');
      if (tip && tip.getAttribute('data-visible') !== '0') {
        tip.setAttribute('data-visible', '0');
      }
    }

    function invokeProjectSelection(targetValue, mouseEvent, options) {
      const shiftKey = Boolean(mouseEvent?.shiftKey);
      const revealInRail = Boolean(options?.revealInRail);
      const bridge = window.__t3mProjectRailBridge;
      if (bridge && typeof bridge.selectProjectScope === 'function') {
        const handled = bridge.selectProjectScope(targetValue, shiftKey, { revealInRail });
        if (handled) {
          renderProjectRail();
          return;
        }
      }

      const ctx = findSidebarState() || latestSidebarCtx;
      if (!ctx?.cbProps || typeof ctx.cbProps.onValueChange !== 'function') return;
      const { cbProps } = ctx;
      const items = Array.isArray(cbProps.items) ? cbProps.items : [];
      const item = items.find((it) => it && it.value === targetValue);
      if (!item) return;

      const router = findTanStackRouter();
      const curPath = router?.state?.location?.pathname || getEffectiveRoutePath();
      const leaveNonChat = () => {
        if (
          router &&
          (curPath === '/workflows' ||
            curPath === '/pull-requests' ||
            curPath === '/issues' ||
            curPath === '/usage' ||
            curPath.startsWith('/settings') ||
            curPath.startsWith('/projects/'))
        ) {
          void router.navigate({ to: '/' });
        }
      };

      const currentVal = cbProps.value;
      const isSingleSelected =
        !Array.isArray(currentVal) &&
        currentVal?.value === targetValue &&
        targetValue !== 'all' &&
        targetValue !== 'add-project' &&
        !shiftKey;

      if (isSingleSelected) {
        if (revealInRail) requestAnimationFrame(() => revealRailProjectButton(targetValue));
        leaveNonChat();
        return;
      }

      const syntheticEvent =
        mouseEvent instanceof MouseEvent
          ? mouseEvent
          : new MouseEvent('click', { shiftKey });

      cbProps.onValueChange(item, {
        event: syntheticEvent,
        reason: 'item-press',
        cancel: () => {},
        allowPropagation: () => {},
      });
      if (revealInRail) requestAnimationFrame(() => revealRailProjectButton(targetValue));
      leaveNonChat();
    }

    function syncElementAttr(el, name, val) {
      if (val == null || val === '') {
        if (el.hasAttribute(name)) el.removeAttribute(name);
      } else {
        const str = String(val);
        if (el.getAttribute(name) !== str) el.setAttribute(name, str);
      }
    }

    function buildIconGraphicNode(cfg) {
      if (cfg.iconSvg) {
        const tpl = document.createElement('template');
        tpl.innerHTML = cfg.iconSvg.trim();
        const svgEl = tpl.content.firstElementChild;
        if (svgEl) return svgEl;
      }
      const mono = document.createElement('span');
      mono.className = 't3-rail-monogram';
      mono.setAttribute('aria-hidden', 'true');
      mono.textContent = cfg.monogram || 'P';
      return mono;
    }

    function updateRailButton(btn, cfg) {
      btn.__t3Cfg = cfg;
      const nextClassName = `t3-rail-btn${cfg.compact ? ' t3-rail-btn--compact' : ''}${cfg.utility ? ' t3-rail-btn--utility' : ''}${cfg.extraClass ? ` ${cfg.extraClass}` : ''}`;
      if (btn.className !== nextClassName) {
        btn.className = nextClassName;
      }

      syncElementAttr(btn, 'role', cfg.role || null);
      syncElementAttr(btn, 'aria-selected', cfg.selected != null ? (cfg.selected ? 'true' : 'false') : null);
      syncElementAttr(btn, 'aria-pressed', cfg.pressed != null ? (cfg.pressed ? 'true' : 'false') : null);
      syncElementAttr(btn, 'data-notif-active', cfg.notifActive ? '1' : null);
      syncElementAttr(btn, 'data-export-on', cfg.exportState != null ? (cfg.exportState ? '1' : '0') : null);
      syncElementAttr(btn, 'data-popover-open', cfg.popoverOpen ? '1' : null);
      syncElementAttr(btn, 'data-fav-id', cfg.favId || null);
      syncElementAttr(btn, 'data-fav-linked-active', cfg.favLinkedActive ? '1' : null);
      syncElementAttr(btn, 'aria-label', cfg.ariaLabel || cfg.label);
      syncElementAttr(btn, 'data-rail-value', cfg.value);

      const prevTipTitle = btn.getAttribute('data-tip-title') || '';
      const prevTipSub = btn.getAttribute('data-tip-sub') || '';
      const nextTipTitle = cfg.tipTitle || cfg.label || '';
      const nextTipSub = cfg.tipSub || '';
      syncElementAttr(btn, 'data-tip-title', nextTipTitle);
      syncElementAttr(btn, 'data-tip-sub', nextTipSub || null);

      const nextColor = cfg.colorHex || '';
      if (btn.__t3ColorHex !== nextColor) {
        btn.__t3ColorHex = nextColor;
        if (nextColor) btn.style.setProperty('--item-color', nextColor);
        else btn.style.removeProperty('--item-color');
      }

      if (cfg.dragMeta) {
        syncElementAttr(btn, 'data-rail-kind', cfg.dragMeta.kind);
        syncElementAttr(
          btn,
          'data-rail-pinned',
          cfg.dragMeta.kind === 'project' ? (cfg.dragMeta.pinned ? '1' : '0') : null
        );
        attachRailDragBehavior(btn);
      } else {
        syncElementAttr(btn, 'data-rail-kind', null);
        syncElementAttr(btn, 'data-rail-pinned', null);
      }

      const iconWrap = btn.__t3IconWrap || btn.querySelector(':scope > .t3-rail-icon-wrap');
      if (iconWrap) {
        const nextIconKey =
          cfg.iconKey || (cfg.iconSvg ? `svg:${cfg.iconSvg}` : `mono:${cfg.monogram || 'P'}`);
        if (iconWrap.dataset.iconKey !== nextIconKey) {
          const nextGraphic = buildIconGraphicNode(cfg);
          const curGraphic = iconWrap.querySelector(':scope > svg, :scope > .t3-rail-monogram');
          if (curGraphic) curGraphic.replaceWith(nextGraphic);
          else iconWrap.prepend(nextGraphic);
          iconWrap.dataset.iconKey = nextIconKey;
        }

        const curDot = iconWrap.querySelector(':scope > .t3-rail-switch-dot');
        const curBadge = iconWrap.querySelector(':scope > .t3-rail-badge');
        if (cfg.exportState != null) {
          if (curBadge) curBadge.remove();
          const nextDotCls = `t3-rail-switch-dot ${cfg.exportState ? 't3-rail-switch-dot--on' : 't3-rail-switch-dot--off'}`;
          if (curDot) {
            if (curDot.className !== nextDotCls) curDot.className = nextDotCls;
          } else {
            const dot = document.createElement('span');
            dot.className = nextDotCls;
            dot.setAttribute('aria-hidden', 'true');
            iconWrap.appendChild(dot);
          }
        } else if (cfg.badgeCount > 0) {
          if (curDot) curDot.remove();
          const variantCls = cfg.badgeVariant
            ? ` t3-rail-badge--${cfg.badgeVariant}`
            : cfg.badgeRunning
              ? ' t3-rail-badge--running'
              : '';
          const nextBadgeCls = `t3-rail-badge${variantCls}`;
          const nextBadgeText = cfg.badgeCount > 99 ? '99+' : String(cfg.badgeCount);
          if (curBadge) {
            if (curBadge.className !== nextBadgeCls) curBadge.className = nextBadgeCls;
            if (curBadge.textContent !== nextBadgeText) curBadge.textContent = nextBadgeText;
          } else {
            const badge = document.createElement('span');
            badge.className = nextBadgeCls;
            badge.setAttribute('aria-hidden', 'true');
            badge.textContent = nextBadgeText;
            iconWrap.appendChild(badge);
          }
        } else {
          if (curDot) curDot.remove();
          if (curBadge) curBadge.remove();
        }
      }

      const labelEl = btn.__t3LabelEl || btn.querySelector(':scope > .t3-rail-label');
      const nextLabel = cfg.shortLabel || cfg.label;
      if (labelEl && labelEl.textContent !== nextLabel) {
        labelEl.textContent = nextLabel;
      }

      if (
        activeTooltipBtn === btn &&
        (prevTipTitle !== nextTipTitle || prevTipSub !== nextTipSub) &&
        document.getElementById('t3-rail-tooltip')?.getAttribute('data-visible') === '1'
      ) {
        showRailTooltip(btn);
      }
    }

    function createRailButton(cfg) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-rail-key', `btn:${cfg.value}`);

      const iconWrap = document.createElement('span');
      iconWrap.className = 't3-rail-icon-wrap';
      const labelEl = document.createElement('span');
      labelEl.className = 't3-rail-label';

      btn.__t3IconWrap = iconWrap;
      btn.__t3LabelEl = labelEl;
      btn.appendChild(iconWrap);
      btn.appendChild(labelEl);

      btn.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse' && e.buttons === 0) showRailTooltip(btn);
      });
      btn.addEventListener('pointerleave', () => {
        if (activeTooltipBtn === btn) hideRailTooltip();
      });
      btn.addEventListener('pointerdown', () => {
        if (activeTooltipBtn === btn) hideRailTooltip();
      });
      btn.addEventListener('focus', () => {
        try {
          if (btn.matches(':focus-visible')) showRailTooltip(btn);
        } catch {}
      });
      btn.addEventListener('blur', () => {
        if (activeTooltipBtn === btn) hideRailTooltip();
      });
      btn.addEventListener('click', (e) => {
        if (Date.now() < suppressRailClickUntil) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        hideRailTooltip();
        closeRailContextMenu();
        const curCfg = btn.__t3Cfg;
        if (curCfg && typeof curCfg.onClick === 'function') {
          curCfg.onClick(e, btn);
        }
      });
      btn.addEventListener('contextmenu', (e) => {
        const curCfg = btn.__t3Cfg;
        if (curCfg && typeof curCfg.onContextMenu === 'function') {
          curCfg.onContextMenu(e, btn);
        }
      });

      updateRailButton(btn, cfg);
      return btn;
    }

    function patchRailZone(zoneEl, specs) {
      const existingByKey = new Map();
      for (let i = 0; i < zoneEl.children.length; i++) {
        const ch = zoneEl.children[i];
        const k = ch.getAttribute('data-rail-key');
        if (k && !existingByKey.has(k)) {
          existingByKey.set(k, ch);
        }
      }

      for (let i = 0; i < specs.length; i++) {
        const spec = specs[i];
        let node = existingByKey.get(spec.railKey);
        if (node) {
          existingByKey.delete(spec.railKey);
        }

        if (spec.kind === 'divider') {
          if (!node || node.tagName !== 'DIV') {
            node = document.createElement('div');
            node.setAttribute('data-rail-key', spec.railKey);
            node.setAttribute('aria-hidden', 'true');
          }
          if (node.className !== spec.className) {
            node.className = spec.className;
          }
        } else {
          if (!node || node.tagName !== 'BUTTON') {
            node = createRailButton(spec.cfg);
          } else {
            updateRailButton(node, spec.cfg);
          }
        }

        if (zoneEl.children[i] !== node) {
          zoneEl.insertBefore(node, zoneEl.children[i] || null);
        }
      }

      while (zoneEl.children.length > specs.length) {
        const stale = zoneEl.lastElementChild;
        if (!stale) break;
        if (stale === activeTooltipBtn) hideRailTooltip();
        stale.remove();
      }
    }

    function anyFloatingPopoverOpen() {
      return Boolean(
        document.getElementById('t3-notif-popover')?.getAttribute('data-open') === '1' ||
          document.getElementById('t3-export-popover')?.getAttribute('data-open') === '1' ||
          document.getElementById('t3-fav-popover')?.getAttribute('data-open') === '1' ||
          document.getElementById('t3-fav-dialog-backdrop')?.getAttribute('data-open') === '1' ||
          document.getElementById('t3-rail-ctx-menu')?.getAttribute('data-open') === '1' ||
          document.getElementById('t3-rail-ctx-submenu')?.getAttribute('data-open') === '1' ||
          document.getElementById('t3-rail-tooltip')?.getAttribute('data-visible') === '1' ||
          readWorkflowHubSummary().open
      );
    }

    function closeRailOnlyFloatingPopovers() {
      hideRailTooltip();
      closeRailContextMenu();
      closeNotifPopover();
      closeExportPopover();
      closeFavPopover();
      closeFavoriteEditorDialog();
    }

    function closeAllFloatingPopovers() {
      closeRailOnlyFloatingPopovers();
      closeWorkflowQuickHubFromRail();
    }

    function unmountRailCleanly() {
      const existing = document.getElementById('t3-project-rail');
      if (existing) existing.remove();
      document.querySelectorAll('[data-slot="sidebar"][data-rail-mounted="1"]').forEach((el) => {
        el.removeAttribute('data-rail-mounted');
      });
      closeAllFloatingPopovers();
      invalidateRailSignatures();
    }

    function computeLocalVisitedMapSig(bridge) {
      if (!bridge || typeof bridge.getLocalVisitedMap !== 'function') return '';
      const mapObj = bridge.getLocalVisitedMap();
      if (!mapObj || typeof mapObj !== 'object') return '';
      if (mapObj === lastVisitedMapObjRef) return lastVisitedMapObjSig;
      const entries = Object.entries(mapObj);
      let hash = 2166136261;
      for (let i = 0; i < entries.length; i++) {
        const pair = entries[i][0] + '=' + entries[i][1] + ';';
        for (let j = 0; j < pair.length; j++) {
          hash ^= pair.charCodeAt(j);
          hash = Math.imul(hash, 16777619);
        }
      }
      lastVisitedMapObjRef = mapObj;
      lastVisitedMapObjSig = `${entries.length}:${hash >>> 0}`;
      return lastVisitedMapObjSig;
    }

    function buildRawRailInputSignature({
      selectedSet,
      projectItems,
      projects,
      threads,
      bridge,
      utilityOrder,
      utilityTopSet,
      wfSummary,
      exportPopOpen,
      notifPopOpen,
      exportEnabled,
    }) {
      const scopeSig = [...selectedSet].join(',');
      const railOrdSig = loadRailOrder().join(',');
      const utilOrdSig = utilityOrder.join(',') + '#' + [...utilityTopSet].sort().join(',');
      const visitedSig = computeLocalVisitedMapSig(bridge);
      const optPinSig =
        optimisticPinMap.size > 0
          ? [...optimisticPinMap.entries()]
              .map(([k, v]) => `${k}:${v.pinned ? 1 : 0}:${v.seq}`)
              .join(',')
          : '';

      let itemsSig = '';
      for (let i = 0; i < projectItems.length; i++) {
        const it = projectItems[i];
        if (!it) continue;
        itemsSig += `${it.value}:${it.label || ''}:${it.pinned ? 1 : 0};`;
      }

      let projSig = '';
      if (Array.isArray(projects)) {
        for (let i = 0; i < projects.length; i++) {
          const p = projects[i];
          if (!p) continue;
          const ic = p.projectIcon;
          projSig += `${p.environmentId || ''}:${p.id || ''}:${p.title || ''}:${p.repositoryIdentity?.canonicalKey || ''}:${p.workspaceRoot || ''}:${p.archivedAt || ''}:${p.deletedAt || ''}:${p.pinned ? 1 : 0}:${p.pinnedAt || ''}:${ic?.kind || ''}:${ic?.name || ic?.text || ic?.emoji || ''}:${ic?.color || ''};`;
        }
      }

      let threadsSig = '';
      if (Array.isArray(threads)) {
        for (let i = 0; i < threads.length; i++) {
          const t = threads[i];
          if (!t) continue;
          threadsSig += `${t.environmentId || ''}:${t.id || ''}:${t.projectId || ''}:${t.lineage?.parentThreadId || ''}:${t.archivedAt || ''}:${t.deletedAt || ''}:${t.settledAt || ''}:${t.settledOverride || ''}:${t.updatedAt || ''}:${t.latestRun?.status || ''}:${t.latestRun?.completedAt || ''}:${t.runtime?.status || ''}:${t.runtime?.activeRunId || ''}:${t.hasPendingApprovals ? 1 : 0}:${t.hasPendingUserInput ? 1 : 0};`;
        }
      }

      return (
        scopeSig +
        '|' +
        railOrdSig +
        '|' +
        utilOrdSig +
        '|' +
        visitedSig +
        '|' +
        dismissedCacheVer +
        ':' +
        ackCacheVer +
        ':' +
        completedListVer +
        ':' +
        completedHistory.length +
        '|' +
        optPinSig +
        '|' +
        (wfSummary.open ? '1' : '0') +
        ':' +
        wfSummary.activeCount +
        ':' +
        wfSummary.attentionCount +
        ':' +
        (exportPopOpen ? '1' : '0') +
        ':' +
        (notifPopOpen ? '1' : '0') +
        ':' +
        (exportEnabled ? '1' : '0') +
        '|' +
        itemsSig +
        '|' +
        projSig +
        '|' +
        threadsSig
      );
    }

    function renderProjectRail() {
      if (activeRailDrag) {
        if (isBlockingModalOpen()) {
          if (typeof activeRailDrag.cancel === 'function') activeRailDrag.cancel(false);
          else cleanupRailDragVisuals();
        } else {
          pendingRailRenderAfterDrag = true;
          return;
        }
      }
      const effectiveRoutePath = getEffectiveRoutePath();
      if (isModalRoutePath(effectiveRoutePath) && anyFloatingPopoverOpen()) {
        // Usage and Settings render inside AppRouteModal over the still-visible sidebar;
        // close floating rail popovers, but keep #t3-project-rail mounted to avoid layout jump/flash.
        closeAllFloatingPopovers();
      }
      const ctx = findSidebarState();
      if (!ctx) {
        unmountRailCleanly();
        return;
      }
      latestSidebarCtx = ctx;

      const { sidebar, triggerBtn, cbProps, projects, threads } = ctx;
      const isMobileSidebar = sidebar.getAttribute('data-mobile') === 'true';
      if (IS_ELECTRON && isMobileSidebar) {
        unmountRailCleanly();
        return;
      }
      if (
        ((isMobileSidebar && !sidebar.hasAttribute('data-open')) ||
          (!isMobileSidebar && sidebar.getAttribute('data-state') === 'collapsed')) &&
        anyFloatingPopoverOpen()
      ) {
        closeAllFloatingPopovers();
      }
      const container = sidebar.querySelector('[data-slot="sidebar-container"]');
      if (!container) return;

      const items = Array.isArray(cbProps.items) ? cbProps.items : [];
      const projectItems = items.filter((it) => it && it.value !== 'all' && it.value !== 'add-project');
      if (!projectItems.length) {
        unmountRailCleanly();
        return;
      }

      const selectedSet = new Set();
      if (Array.isArray(cbProps.selectedKeys)) {
        for (const k of cbProps.selectedKeys) {
          if (typeof k === 'string' && k) selectedSet.add(k);
        }
      } else if (Array.isArray(cbProps.value)) {
        for (const v of cbProps.value) {
          if (v && typeof v === 'object' && v.value) selectedSet.add(v.value);
          else if (typeof v === 'string') selectedSet.add(v);
        }
      } else if (cbProps.value?.value) {
        selectedSet.add(cbProps.value.value);
      }
      if (selectedSet.size === 0) selectedSet.add('all');

      const bridge = window.__t3mProjectRailBridge;
      const utilityOrder = loadUtilityOrder();
      const utilityTopSet = loadUtilityTopSet();
      const wfSummary = readWorkflowHubSummary();
      const exportPopOpen =
        document.getElementById('t3-export-popover')?.getAttribute('data-open') === '1';
      const notifPopOpen =
        document.getElementById('t3-notif-popover')?.getAttribute('data-open') === '1';
      const exportEnabled = isThreadExportEnabled();

      const favPopOpen =
        document.getElementById('t3-fav-popover')?.getAttribute('data-open') === '1'
          ? activeFavPopoverId || '1'
          : '0';
      const favs = loadRailFavorites();
      const favsSig =
        railFavoritesVer +
        ':' +
        favPopOpen +
        ':' +
        favs.map((f) => `${f.id}:${f.name}:${f.icon}:${f.color}:${f.projectKeys.join(',')}`).join(';');

      const rawRailInputSig =
        buildRawRailInputSignature({
          selectedSet,
          projectItems,
          projects,
          threads,
          bridge,
          utilityOrder,
          utilityTopSet,
          wfSummary,
          exportPopOpen,
          notifPopOpen,
          exportEnabled,
        }) +
        '|' +
        favsSig;

      const existingRail = document.getElementById('t3-project-rail');
      if (
        existingRail &&
        existingRail.parentElement === container &&
        container.firstElementChild === existingRail &&
        sidebar.getAttribute('data-rail-mounted') === '1' &&
        rawRailInputSig === lastRawRailInputSig
      ) {
        return;
      }
      lastRawRailInputSig = rawRailInputSig;

      const stats = computeProjectStats(projects, threads);
      const completedCount = completedHistory.length;
      const unreadCompletedCount = completedHistory.filter((x) => x.unread !== false).length;

      const rawEnriched = projectItems.map((it) => {
        const rec = matchProjectRecord(it, projects);
        const matchedRecs = matchAllProjectRecords(it, projects);
        let activeSum = 0;
        let runningSum = 0;
        if (matchedRecs.length > 0) {
          const seenIds = new Set();
          for (const mr of matchedRecs) {
            if (!mr?.id || seenIds.has(mr.id)) continue;
            seenIds.add(mr.id);
            const s = stats.byProjectId.get(mr.id);
            if (s) {
              activeSum += s.active;
              runningSum += s.running;
            }
          }
        } else if (rec?.id) {
          const s = stats.byProjectId.get(rec.id);
          if (s) {
            activeSum = s.active;
            runningSum = s.running;
          }
        }
        const rawPinned = Boolean(it.pinned ?? rec?.pinned ?? rec?.pinnedAt);
        const pinned = isItemEffectivelyPinned(it.value, rawPinned);
        const canPin =
          bridge && typeof bridge.canPinProject === 'function'
            ? Boolean(bridge.canPinProject(it.value))
            : true;
        const iconObj = rec?.projectIcon || null;
        const sem = resolveSemanticProjectIcon(it.label);
        const explicitLucide = iconObj?.kind === 'lucide' && iconObj.name ? iconObj.name : null;
        const keepAsciiMonogram =
          iconObj?.kind === 'monogram' &&
          typeof iconObj.text === 'string' &&
          /^[A-Za-z0-9]{1,2}$/.test(iconObj.text.trim())
            ? iconObj.text.trim().toUpperCase()
            : null;
        const chosenIconName = explicitLucide || (!keepAsciiMonogram ? sem.name : null);
        const colorKey =
          (iconObj?.color && COLOR_MAP[iconObj.color] ? iconObj.color : null) ||
          sem.color ||
          FALLBACK_PALETTE[hashString(rec?.id || it.value) % FALLBACK_PALETTE.length];
        const colorHex = COLOR_MAP[colorKey] || COLOR_MAP.sky;
        const iconSvg = chosenIconName ? svgIcon(chosenIconName, 16) : null;
        const monogram = !iconSvg ? keepAsciiMonogram || pickMonogramGlyph(it.label) : null;

        return {
          value: it.value,
          label: it.label,
          shortLabel: shortRailLabel(it.label),
          pinned,
          canPin,
          colorHex,
          iconKey: chosenIconName ? `svg:${chosenIconName}` : `mono:${monogram}`,
          iconSvg,
          monogram,
          activeCount: activeSum,
          runningCount: runningSum,
          selected: selectedSet.has(it.value),
        };
      });

      const { pinnedTier, unpinnedTier, combined: enriched } = sortRailItemsWithOrder(rawEnriched);
      latestEnrichedProjects = enriched;
      const allCombinedValues = enriched.map((e) => e.value);

      const railSignature =
        favsSig +
        '|' +
        [...selectedSet].sort().join(',') +
        '|' +
        loadRailOrder().join(',') +
        '|' +
        utilityOrder.join(',') +
        '|' +
        [...utilityTopSet].sort().join(',') +
        '|' +
        (wfSummary.open ? '1' : '0') +
        ':' +
        wfSummary.activeCount +
        ':' +
        wfSummary.attentionCount +
        '|' +
        (exportPopOpen ? '1' : '0') +
        ':' +
        (notifPopOpen ? '1' : '0') +
        ':' +
        (exportEnabled ? '1' : '0') +
        '|' +
        unreadCompletedCount +
        '/' +
        completedCount +
        '|' +
        stats.totalActive +
        '/' +
        stats.totalRunning +
        '|' +
        enriched
          .map(
            (e) =>
              e.value +
              ':' +
              e.label +
              ':' +
              (e.pinned ? '1' : '0') +
              ':' +
              (e.canPin ? '1' : '0') +
              ':' +
              e.iconKey +
              ':' +
              e.colorHex +
              ':' +
              e.activeCount +
              ':' +
              e.runningCount +
              ':' +
              (e.selected ? '1' : '0')
          )
          .join(';');

      let rail = document.getElementById('t3-project-rail');
      if (
        railSignature === lastRailSignature &&
        rail &&
        rail.parentElement === container &&
        container.firstElementChild === rail &&
        sidebar.getAttribute('data-rail-mounted') === '1'
      ) {
        return;
      }
      lastRailSignature = railSignature;

      if (!rail) {
        rail = document.createElement('nav');
        rail.id = 't3-project-rail';
        rail.setAttribute('data-quota-ui-managed', 'true');
        rail.setAttribute('aria-label', '项目垂直导航栏');
        rail.addEventListener('keydown', (e) => {
          if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
          const btns = [...rail.querySelectorAll('button.t3-rail-btn')];
          const idx = btns.indexOf(document.activeElement);
          if (idx < 0) return;
          e.preventDefault();
          let nextIdx = idx;
          if (e.key === 'ArrowDown') nextIdx = (idx + 1) % btns.length;
          else if (e.key === 'ArrowUp') nextIdx = (idx - 1 + btns.length) % btns.length;
          else if (e.key === 'Home') nextIdx = 0;
          else if (e.key === 'End') nextIdx = btns.length - 1;
          btns[nextIdx]?.focus();
        });
      }

      if (rail.parentElement !== container || container.firstElementChild !== rail) {
        container.prepend(rail);
      }
      if (sidebar.getAttribute('data-rail-mounted') !== '1') {
        sidebar.setAttribute('data-rail-mounted', '1');
      }

      let dragCap = rail.querySelector(':scope > .t3-rail-drag-cap');
      let topBox = rail.querySelector(':scope > .t3-rail-top');
      let favBox = rail.querySelector(':scope > .t3-rail-favs');
      let scrollBox = rail.querySelector(':scope > .t3-rail-scroll');
      let bottomBox = rail.querySelector(':scope > .t3-rail-bottom');

      if (!topBox || !favBox || !scrollBox || !bottomBox) {
        rail.innerHTML = '';
        if (IS_ELECTRON) {
          dragCap = document.createElement('div');
          dragCap.className = 't3-rail-drag-cap';
          dragCap.setAttribute('aria-hidden', 'true');
          rail.appendChild(dragCap);
        }
        topBox = document.createElement('div');
        topBox.className = 't3-rail-top';
        favBox = document.createElement('div');
        favBox.className = 't3-rail-favs';
        favBox.setAttribute('aria-label', '项目收藏夹');
        scrollBox = document.createElement('div');
        scrollBox.className = 't3-rail-scroll';
        scrollBox.setAttribute('role', 'tablist');
        scrollBox.setAttribute('aria-orientation', 'vertical');
        bottomBox = document.createElement('div');
        bottomBox.className = 't3-rail-bottom';
        rail.appendChild(topBox);
        rail.appendChild(favBox);
        rail.appendChild(scrollBox);
        rail.appendChild(bottomBox);
      } else if (IS_ELECTRON && !dragCap) {
        dragCap = document.createElement('div');
        dragCap.className = 't3-rail-drag-cap';
        dragCap.setAttribute('aria-hidden', 'true');
        rail.prepend(dragCap);
      }

      const utilitySpecs = {
        __notify__: {
          value: '__notify__',
          label: '提醒',
          shortLabel: '提醒',
          ariaLabel: `已完成对话列表${completedCount > 0 ? `，共 ${completedCount} 条` : ''}`,
          tipTitle: '已完成对话列表',
          tipSub:
            (completedCount > 0
              ? `${unreadCompletedCount > 0 ? `${unreadCompletedCount} 未读 / ` : ''}共 ${completedCount} 条记录 · 点击跳转（保留记录直至手动移除）`
              : '汇总工作流与对话完成记录，可点击直达或手动移除') + ' · 支持拖动 · 右键置顶/移动',
          compact: true,
          utility: true,
          notifActive: unreadCompletedCount > 0,
          iconKey: 'svg:bell',
          iconSvg: svgIcon('bell', 16),
          badgeCount: unreadCompletedCount > 0 ? unreadCompletedCount : completedCount,
          badgeVariant: unreadCompletedCount > 0 ? 'done' : undefined,
          onClick: (_e, btnEl) => toggleNotifPopover(btnEl),
        },
        __export__: {
          value: '__export__',
          label: '导出',
          shortLabel: '导出',
          ariaLabel: '会话与项目导出中心',
          tipTitle: '会话与项目导出中心',
          tipSub: '点击打开导出次级菜单 · 支持直接拖动排序 · 右键可上下移动/置顶',
          compact: true,
          utility: true,
          popoverOpen: exportPopOpen,
          iconKey: 'svg:download',
          iconSvg: svgIcon('download', 16),
          badgeCount: 0,
          onClick: (_e, btnEl) => toggleExportPopover(btnEl),
        },
      };

      const topUtilityValues = utilityOrder.filter((id) => utilityTopSet.has(id));
      const bottomUtilityValues = utilityOrder.filter((id) => !utilityTopSet.has(id));

      // 1. Top sticky "所有项目" (+ any top-pinned utility actions)
      const topSpecs = [];
      const allSelected = selectedSet.has('all');
      const allStatusText =
        stats.totalRunning > 0
          ? `${stats.totalActive} 个活跃 · ${stats.totalRunning} 个运行中`
          : stats.totalActive > 0
            ? `${stats.totalActive} 个活跃会话`
            : '全部项目';
      topSpecs.push({
        kind: 'button',
        railKey: 'btn:all',
        cfg: {
          value: 'all',
          label: '所有项目',
          shortLabel: '所有项目',
          ariaLabel: `所有项目，${allStatusText}`,
          tipTitle: '所有项目',
          tipSub: `${allStatusText} · 右键可新建收藏夹`,
          role: 'tab',
          selected: allSelected,
          colorHex: 'var(--primary)',
          iconKey: 'svg:all',
          iconSvg: svgIcon('all', 16),
          badgeCount: stats.totalActive,
          badgeRunning: stats.totalRunning > 0,
          onClick: (e) => invokeProjectSelection('all', e),
          onContextMenu: (e) => openAllProjectsContextMenu(e),
        },
      });
      const pinnedTierValues = pinnedTier.map((e) => e.value);
      const unpinnedTierValues = unpinnedTier.map((e) => e.value);

      for (const id of topUtilityValues) {
        const spec = utilitySpecs[id];
        if (!spec) continue;
        topSpecs.push({
          kind: 'button',
          railKey: `btn:${spec.value}`,
          cfg: {
            ...spec,
            dragMeta: { kind: 'utility', value: spec.value, isAtTop: true },
            onContextMenu: (e) => openUtilityContextMenu(e, spec, topUtilityValues, true),
          },
        });
      }

      // 1.5 macOS Finder-style Multi-Favorites Links directly below "所有项目"
      const favSpecs = [];
      for (let fIdx = 0; fIdx < favs.length; fIdx++) {
        const fav = favs[fIdx];
        const linkedItems = resolveFavoriteLinkedItems(fav, enriched);
        const linkedKeys = linkedItems.map((x) => x.value);
        let favActiveCount = 0;
        let favRunningCount = 0;
        for (const li of linkedItems) {
          favActiveCount += li.activeCount || 0;
          favRunningCount += li.runningCount || 0;
        }
        const isMergedScopeMatch =
          linkedKeys.length >= 2 &&
          selectedSet.size === linkedKeys.length &&
          linkedKeys.every((k) => selectedSet.has(k));
        const containsCurrentProject =
          !selectedSet.has('all') && linkedKeys.some((k) => selectedSet.has(k));
        const isPopOpen = favPopOpen === fav.id;
        const cHex = COLOR_MAP[fav.color] || COLOR_MAP.amber;
        const subDesc =
          linkedItems.length === 0
            ? '空收藏夹 · 点击或将项目拖入此处添加快捷链接'
            : linkedItems.length === 1
              ? `快捷直达：${linkedItems[0].label} · 右键管理或添加更多项目`
              : `${linkedItems.length} 个项目快捷链接 · 点击展开清单 · 右键合并查看或编辑`;

        favSpecs.push({
          kind: 'button',
          railKey: `btn:fav:${fav.id}`,
          cfg: {
            value: `fav:${fav.id}`,
            favId: fav.id,
            extraClass: 't3-rail-btn--fav',
            label: fav.name,
            shortLabel: shortRailLabel(fav.name),
            ariaLabel: `收藏夹 ${fav.name}，${linkedItems.length} 个项目`,
            tipTitle: `收藏夹 · ${fav.name}`,
            tipSub: subDesc,
            role: 'tab',
            selected: isMergedScopeMatch,
            favLinkedActive: containsCurrentProject,
            popoverOpen: isPopOpen,
            colorHex: cHex,
            iconKey: `svg:${fav.icon || 'folder-heart'}`,
            iconSvg: svgIcon(fav.icon || 'folder-heart', 15),
            badgeCount: favActiveCount,
            badgeRunning: favRunningCount > 0,
            dragMeta: { kind: 'favorite', favId: fav.id, value: `fav:${fav.id}` },
            onClick: (e, btnEl) => {
              if (linkedItems.length === 1) {
                closeFavPopover();
                invokeProjectSelection(linkedItems[0].value, e, { revealInRail: true });
              } else {
                toggleFavPopover(fav.id, btnEl);
              }
            },
            onContextMenu: (e, btnEl) =>
              openFavoriteContextMenu(e, fav, btnEl, fIdx, favs.length),
          },
        });
      }

      favSpecs.push({
        kind: 'button',
        railKey: 'btn:__fav_add__',
        cfg: {
          value: '__fav_add__',
          extraClass: favs.length > 0 ? 't3-rail-btn--fav-plus' : 't3-rail-btn--fav-empty',
          label: '收藏夹',
          shortLabel: '收藏夹',
          ariaLabel: '新建项目收藏夹',
          tipTitle: '新建收藏夹',
          tipSub: '类似 Mac 访达收藏夹 · 仅保存快捷链接，不打乱原项目位置 · 支持将项目直接拖入此处',
          compact: true,
          utility: true,
          iconKey: favs.length > 0 ? 'svg:plus' : 'svg:folder-heart',
          iconSvg: svgIcon(favs.length > 0 ? 'plus' : 'folder-heart', favs.length > 0 ? 13 : 15),
          badgeCount: 0,
          onClick: () => openFavoriteEditorDialog(null, []),
          onContextMenu: (e) => openAllProjectsContextMenu(e),
        },
      });
      favSpecs.push({
        kind: 'divider',
        railKey: 'div:fav',
        className: 't3-rail-divider',
      });

      // 2. Scrollable project list
      const scrollSpecs = [];
      let sawPinned = false;
      let insertedUnpinnedDivider = false;

      for (const item of enriched) {
        if (item.pinned) {
          sawPinned = true;
        } else if (sawPinned && !insertedUnpinnedDivider) {
          insertedUnpinnedDivider = true;
          scrollSpecs.push({
            kind: 'divider',
            railKey: 'div:unpinned',
            className: 't3-rail-divider',
          });
        }

        const subParts = [];
        if (item.pinned) subParts.push('已置顶');
        if (item.runningCount > 0) subParts.push(`${item.runningCount} 运行中`);
        else if (item.activeCount > 0) subParts.push(`${item.activeCount} 活跃`);
        subParts.push('支持拖动排序或拖入上方收藏夹 · 右键可加入收藏夹 / 置顶 / 导出');

        const tierForItem = item.pinned ? pinnedTier : unpinnedTier;
        scrollSpecs.push({
          kind: 'button',
          railKey: `btn:${item.value}`,
          cfg: {
            value: item.value,
            label: item.label,
            shortLabel: item.shortLabel,
            ariaLabel: `${item.label}${item.activeCount > 0 ? `，${item.activeCount} 个活跃会话` : ''}`,
            tipTitle: item.label,
            tipSub: subParts.join(' · '),
            role: 'tab',
            selected: item.selected,
            colorHex: item.colorHex,
            iconKey: item.iconKey,
            iconSvg: item.iconSvg,
            monogram: item.monogram,
            badgeCount: item.activeCount,
            badgeRunning: item.runningCount > 0,
            dragMeta: {
              kind: 'project',
              value: item.value,
              pinned: item.pinned,
              canPin: item.canPin,
              pinnedTierValues,
              unpinnedTierValues,
            },
            onClick: (e) => invokeProjectSelection(item.value, e),
            onContextMenu: (e) => openRailContextMenu(e, item, tierForItem, allCombinedValues),
          },
        });
      }

      // 3. Bottom sticky utility actions + compact locked bottommost 工作流 quick hub
      const bottomSpecs = [];
      for (const id of bottomUtilityValues) {
        const spec = utilitySpecs[id];
        if (!spec) continue;
        bottomSpecs.push({
          kind: 'button',
          railKey: `btn:${spec.value}`,
          cfg: {
            ...spec,
            dragMeta: { kind: 'utility', value: spec.value, isAtTop: false },
            onContextMenu: (e) => openUtilityContextMenu(e, spec, bottomUtilityValues, false),
          },
        });
      }
      if (bottomUtilityValues.length > 0) {
        bottomSpecs.push({
          kind: 'divider',
          railKey: 'div:wf',
          className: 't3-rail-divider t3-rail-divider--tight',
        });
      }
      const wfTipSub =
        wfSummary.activeCount > 0
          ? `${wfSummary.activeCount} 个运行或待处理 · 点击查看定时任务结果与工作流（固定最底端）`
          : '浏览定时任务历次结果、工作流运行与模板定义（固定最底端）';
      bottomSpecs.push({
        kind: 'button',
        railKey: 'btn:__workflow_fixed__',
        cfg: {
          value: '__workflow_fixed__',
          label: '工作流',
          shortLabel: '工作流',
          ariaLabel: `工作流快捷总览${wfSummary.activeCount > 0 ? `，${wfSummary.activeCount} 个活跃` : ''}`,
          tipTitle: '工作流快捷总览',
          tipSub: wfTipSub,
          compact: true,
          utility: true,
          popoverOpen: wfSummary.open,
          iconKey: 'svg:workflow',
          iconSvg: svgIcon('workflow', 16),
          badgeCount: wfSummary.activeCount,
          badgeRunning: wfSummary.activeCount > 0,
          onClick: (_e, btnEl) => {
            if (isBlockingModalOpen()) {
              closeAllFloatingPopovers();
              return;
            }
            closeNotifPopover();
            closeExportPopover();
            closeFavPopover();
            closeRailContextMenu();
            const hub = window.__t3mWorkflowHub;
            if (hub && typeof hub.toggle === 'function') {
              hub.toggle(btnEl);
            } else {
              const mobileCloseTrigger = document.querySelector(
                '[data-slot="sidebar"][data-mobile="true"][data-open] [data-sidebar="trigger"]'
              );
              mobileCloseTrigger?.click();
              const router = findTanStackRouter();
              if (router) void router.navigate({ to: '/workflows' });
            }
          },
          onContextMenu: (e) => {
            e.preventDefault();
            e.stopPropagation();
          },
        },
      });

      patchRailZone(topBox, topSpecs);
      patchRailZone(favBox, favSpecs);
      patchRailZone(bottomBox, bottomSpecs);
      patchRailZone(scrollBox, scrollSpecs);
      if (activeFavPopoverId && document.getElementById('t3-fav-popover')?.getAttribute('data-open') === '1') {
        renderFavPopoverContent(activeFavPopoverId);
      }
    }

    function dismissPopoversIfModalOrRouteCovered() {
      if (activeRailDrag && isBlockingModalOpen()) {
        if (typeof activeRailDrag.cancel === 'function') activeRailDrag.cancel(false);
        else cleanupRailDragVisuals();
      }
      if (!anyFloatingPopoverOpen()) return;
      const path = getEffectiveRoutePath();
      if (isModalRoutePath(path) || document.querySelector(MODAL_AUTO_CLOSE_SELECTOR)) {
        closeAllFloatingPopovers();
      }
    }

    function resolveTimelineContainer(row) {
      return (
        row.closest('[data-assistant-citation-viewport="true"]') ||
        row.closest('[data-slot="scroll-area-viewport"]') ||
        row.closest('[data-slot="right-panel"]') ||
        row.parentElement ||
        document.body
      );
    }

    let lastStreamingBadgeRefreshAt = 0;
    let streamingBadgeTimer = 0;

    function renderTimelineBadges(fromThrottleTimer = false) {
      if (fromThrottleTimer) {
        streamingBadgeTimer = 0;
      }
      const allRows = document.querySelectorAll(
        '[data-timeline-row-kind="turn-fold"], [data-timeline-row-kind="working"]'
      );
      if (!allRows.length) return;

      const byContainer = new Map();
      for (let i = 0; i < allRows.length; i++) {
        const row = allRows[i];
        const container = resolveTimelineContainer(row);
        let list = byContainer.get(container);
        if (!list) {
          list = [];
          byContainer.set(container, list);
        }
        list.push(row);
      }

      const now = Date.now();
      for (const [container, rows] of byContainer.entries()) {
        let needsInitialMount = false;
        let needsStreamingRefresh = false;
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const hasPill = Boolean(row.querySelector('.t3-turn-usage-pill'));
          if (row.getAttribute('data-timeline-row-kind') === 'working') {
            if (!hasPill) needsInitialMount = true;
            else needsStreamingRefresh = true;
            continue;
          }
          const rawAttr = row.getAttribute('data-timeline-row-id') || '';
          const runId = rawAttr.startsWith('turn-fold:') ? rawAttr.slice('turn-fold:'.length) : '';
          if (!runId) continue;
          if (!hasPill || row.getAttribute('data-t3-badge-sig') !== runId) {
            needsInitialMount = true;
          } else if (row.getAttribute('data-t3-badge-done') !== '1') {
            needsStreamingRefresh = true;
          }
        }

        if (!needsInitialMount && !needsStreamingRefresh) continue;
        if (!needsInitialMount && needsStreamingRefresh) {
          const elapsed = now - lastStreamingBadgeRefreshAt;
          if (elapsed < 200) {
            if (!streamingBadgeTimer) {
              streamingBadgeTimer = window.setTimeout(
                () => renderTimelineBadges(true),
                Math.max(16, 200 - elapsed)
              );
            }
            continue;
          }
          lastStreamingBadgeRefreshAt = now;
        }

        const found = findProjectionFromAnchor(rows[0], container);
        if (!found) continue;
        const { projection, latestRunId } = found;

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const kind = row.getAttribute('data-timeline-row-kind');
          if (kind === 'turn-fold') {
            const rawAttr = row.getAttribute('data-timeline-row-id') || '';
            const runId = rawAttr.startsWith('turn-fold:') ? rawAttr.slice('turn-fold:'.length) : null;
            if (!runId) continue;
            let pill = row.querySelector('.t3-turn-usage-pill');
            if (
              pill &&
              row.getAttribute('data-t3-badge-sig') === runId &&
              row.getAttribute('data-t3-badge-done') === '1'
            ) {
              continue;
            }
            const info = buildTurnFoldBadge(projection, runId);
            if (!info) continue;
            const btn = row.querySelector('button');
            if (!btn || !btn.parentElement) continue;
            if (!pill) {
              pill = document.createElement('span');
              pill.className = 't3-turn-usage-pill';
              pill.setAttribute('data-quota-ui-managed', 'true');
              btn.insertAdjacentElement('afterend', pill);
            }
            if (pill.textContent !== info.short) {
              pill.textContent = info.short;
              if (info.usage) {
                const detail = [
                  info.usage.inputTokens != null
                    ? '总输入: ' + info.usage.inputTokens.toLocaleString() + ' tok'
                    : null,
                  info.usage.cachedInputTokens != null
                    ? '缓存命中: ' + info.usage.cachedInputTokens.toLocaleString() + ' tok'
                    : null,
                  info.usage.outputTokens != null
                    ? '总输出: ' + info.usage.outputTokens.toLocaleString() + ' tok'
                    : null,
                  info.usage.reasoningTokens != null
                    ? '思考消耗: ' + info.usage.reasoningTokens.toLocaleString() + ' tok'
                    : null,
                ]
                  .filter(Boolean)
                  .join(' | ');
                if (detail) pill.title = detail;
              }
            }
            row.setAttribute('data-t3-badge-sig', runId);
            if (info.run?.status === 'completed' && info.usage?.outputTokens != null) {
              row.setAttribute('data-t3-badge-done', '1');
            } else {
              row.removeAttribute('data-t3-badge-done');
            }
          } else if (kind === 'working') {
            const text = buildWorkingBadge(projection, latestRunId);
            if (!text) continue;
            const host = row.querySelector('.flex.items-baseline') || row.firstElementChild;
            if (!host) continue;
            let pill = row.querySelector('.t3-turn-usage-pill');
            if (!pill) {
              pill = document.createElement('span');
              pill.className = 't3-turn-usage-pill';
              pill.setAttribute('data-quota-ui-managed', 'true');
              host.appendChild(pill);
            }
            if (pill.textContent !== text) pill.textContent = text;
          }
        }
      }
    }

    function renderAll() {
      ensureStyles();
      dismissPopoversIfModalOrRouteCovered();
      renderProjectRail();
      checkTaskTransitions();

      // Reorder Web Context Menu ("按 xx 筛选" -> DOM #1)
      document.querySelectorAll('[data-context-menu="true"] > div').forEach((menuInner) => {
        if (menuInner.dataset.filterPinned === '1') return;
        const filterBtn = [...menuInner.querySelectorAll(':scope > button[role="menuitem"]')].find(
          (btn) =>
            btn.querySelector('svg path[d^="M20 10a1 1 0 0 0 1-1V6"]') &&
            !btn.textContent?.includes('归入分类')
        );
        if (filterBtn && menuInner.firstElementChild !== filterBtn) {
          menuInner.dataset.filterPinned = '1';
          const sep = document.createElement('div');
          sep.setAttribute('role', 'separator');
          sep.style.cssText = 'height:1px;margin:0.25rem 0.5rem;background:var(--contrast-border, var(--border));';
          menuInner.prepend(sep);
          menuInner.prepend(filterBtn);
        }
      });

      renderTimelineBadges();
    }

    let rafId = 0;
    let pendingFullRender = false;
    const schedule = (full = true) => {
      if (full) pendingFullRender = true;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const doFull = pendingFullRender;
        pendingFullRender = false;
        if (doFull) {
          renderAll();
        } else {
          renderTimelineBadges();
        }
      });
    };

    const isManagedMutationTarget = (node) => {
      if (!node) return false;
      const el = node.nodeType === 1 ? node : node.parentElement;
      return Boolean(el && typeof el.closest === 'function' && el.closest('[data-quota-ui-managed="true"]'));
    };

    const isPureTimelineMutationTarget = (node) => {
      if (!node) return false;
      const el = node.nodeType === 1 ? node : node.parentElement;
      return Boolean(
        el &&
          typeof el.closest === 'function' &&
          (el.closest('[data-timeline-root="true"]') ||
            el.closest('[data-assistant-citation-viewport="true"]'))
      );
    };

    const obs = new MutationObserver((records) => {
      let sawNonManaged = false;
      let needsFull = false;
      for (let i = 0; i < records.length; i++) {
        const rec = records[i];
        const target = rec.target;
        if (rec.type === 'attributes') {
          if (target && target.nodeType === 1) {
            const slot = target.getAttribute('data-slot') || '';
            if (slot === 'sidebar') {
              const isMob = target.getAttribute('data-mobile') === 'true';
              if (
                (isMob && !target.hasAttribute('data-open')) ||
                (!isMob && target.getAttribute('data-state') === 'collapsed')
              ) {
                closeAllFloatingPopovers();
              }
              sawNonManaged = true;
              needsFull = true;
            } else if (
              target.hasAttribute('data-project-scope-popup') ||
              slot === 'dialog-popup' ||
              slot === 'alert-dialog-popup' ||
              slot === 'command-dialog-popup' ||
              slot === 'combobox-popup'
            ) {
              dismissPopoversIfModalOrRouteCovered();
            }
          }
          continue;
        }
        if (isManagedMutationTarget(target)) continue;
        sawNonManaged = true;
        if (!isPureTimelineMutationTarget(target)) {
          needsFull = true;
        }
      }
      if (sawNonManaged) {
        schedule(needsFull);
      }
    });
    obs.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-state', 'data-collapsible', 'data-open'],
    });
    renderAll();
    const initTimer = setTimeout(() => {
      checkTaskTransitions();
      renderAll();
    }, 500);
    const pollTimer = setInterval(() => {
      checkTaskTransitions();
      if (document.visibilityState === 'visible') {
        renderAll();
      }
    }, 1200);

    const onVisChange = () => {
      if (document.visibilityState === 'visible') {
        checkTaskTransitions();
        renderAll();
      }
    };
    const onRouteChange = () => {
      dismissPopoversIfModalOrRouteCovered();
      renderProjectRail();
      checkTaskTransitions();
    };
    const onWindowResize = () => {
      const curWidth = window.innerWidth;
      if (Math.abs(curWidth - lastResizeWidth) < 2) {
        repositionOpenRailPopovers();
        return;
      }
      const crossedMobileBreakpoint = (lastResizeWidth < 768) !== (curWidth < 768);
      const widthDelta = Math.abs(curWidth - lastResizeWidth);
      const activeEl = document.activeElement;
      const focusInFloatingInput = Boolean(
        activeEl &&
          (activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.isContentEditable) &&
          activeEl.closest?.(
            '#t3-notif-popover, #t3-export-popover, #t3-fav-popover, #t3-fav-dialog, #t3-rail-ctx-menu, #t3-rail-ctx-submenu, [aria-label="工作流快捷总览"], [data-project-scope-popup="true"]'
          )
      );
      if (crossedMobileBreakpoint || (widthDelta >= 24 && !focusInFloatingInput)) {
        lastResizeWidth = curWidth;
        closeRailOnlyFloatingPopovers();
        return;
      }
      if (widthDelta >= 24 && focusInFloatingInput) {
        lastResizeWidth = curWidth;
      }
      repositionOpenRailPopovers();
    };
    const onAckAttentionSync = () => {
      cachedAckAttentionMap = null;
      ackCacheVer++;
      checkTaskTransitions();
    };
    const onExportChanged = () => {
      cachedExportEnabled = null;
      invalidateRailSignatures();
      renderProjectRail();
      if (document.getElementById('t3-export-popover')?.getAttribute('data-open') === '1') {
        renderExportPopoverContent();
      }
    };
    const onWorkflowHubState = () => {
      const s = readWorkflowHubSummary();
      syncWorkflowButtonOpenAttr(s.open);
      renderProjectRail();
    };
    const onSidebarBridgeSync = () => {
      schedule(true);
    };
    const onStorageSync = (ev) => {
      if (!ev || !ev.key || ev.key === DISMISSED_COMPLETED_KEY) {
        cachedDismissedCompletedMap = null;
        dismissedCacheVer++;
      }
      if (
        !ev ||
        !ev.key ||
        ev.key === THREAD_EXPORT_ENABLED_KEY ||
        ev.key === THREAD_EXPORT_PREFS_KEY
      ) {
        cachedExportEnabled = null;
        onExportChanged();
      }
      if (!ev || !ev.key || ev.key === 't3m:ack-attention:v1') {
        cachedAckAttentionMap = null;
        ackCacheVer++;
        checkTaskTransitions();
      }
      if (
        !ev ||
        !ev.key ||
        ev.key === RAIL_ORDER_KEY ||
        ev.key === RAIL_FAVORITES_KEY ||
        ev.key === RAIL_UTILITY_ORDER_KEY ||
        ev.key === RAIL_UTILITY_TOP_SET_KEY
      ) {
        if (!ev || !ev.key || ev.key === RAIL_ORDER_KEY) cachedRailOrder = null;
        if (!ev || !ev.key || ev.key === RAIL_FAVORITES_KEY) {
          cachedRailFavorites = null;
          railFavoritesVer++;
        }
        if (!ev || !ev.key || ev.key === RAIL_UTILITY_ORDER_KEY) cachedUtilityOrder = null;
        if (!ev || !ev.key || ev.key === RAIL_UTILITY_TOP_SET_KEY) cachedUtilityTopSet = null;
        invalidateRailSignatures();
        renderProjectRail();
      }
    };
    const onRevealRailProject = (ev) => {
      const targetKey = ev?.detail?.projectKey;
      if (typeof targetKey === 'string' && targetKey) {
        requestAnimationFrame(() => revealRailProjectButton(targetKey));
      }
    };
    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('resize', onWindowResize);
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener('popstate', onRouteChange);
    window.addEventListener('t3m:ack-attention-sync', onAckAttentionSync);
    window.addEventListener('t3m:thread-export-changed', onExportChanged);
    window.addEventListener('t3m:thread-export-prefs-changed', onExportChanged);
    window.addEventListener('t3m:workflow-hub-state', onWorkflowHubState);
    window.addEventListener('t3m:sidebar-bridge-sync', onSidebarBridgeSync);
    window.addEventListener('t3m:reveal-rail-project', onRevealRailProject);
    window.addEventListener('storage', onStorageSync);

    window.__T3_WEB_ENHANCER_CLEANUP__ = () => {
      obs.disconnect();
      clearTimeout(initTimer);
      clearInterval(pollTimer);
      if (streamingBadgeTimer) clearTimeout(streamingBadgeTimer);
      if (railLocateTimer) clearTimeout(railLocateTimer);
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('resize', onWindowResize);
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('popstate', onRouteChange);
      window.removeEventListener('t3m:ack-attention-sync', onAckAttentionSync);
      window.removeEventListener('t3m:thread-export-changed', onExportChanged);
      window.removeEventListener('t3m:thread-export-prefs-changed', onExportChanged);
      window.removeEventListener('t3m:workflow-hub-state', onWorkflowHubState);
      window.removeEventListener('t3m:sidebar-bridge-sync', onSidebarBridgeSync);
      window.removeEventListener('t3m:reveal-rail-project', onRevealRailProject);
      window.removeEventListener('storage', onStorageSync);
      document.removeEventListener('pointerdown', onDocPointerDown);
      document.removeEventListener('keydown', onDocKeyDown);
      if (rafId) cancelAnimationFrame(rafId);
      closeAllFloatingPopovers();
      if (typeof activeRailDrag?.cancel === 'function') activeRailDrag.cancel(false);
      else cleanupRailDragVisuals();
    };
  };

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initEnhancer, { once: true });
  } else {
    initEnhancer();
  }
})();
