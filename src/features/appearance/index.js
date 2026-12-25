export function createAppearance({ getElement, showToast }) {
  // ---------- Theme Engine ----------
  const THEME_KEY = 'taskbit_theme_v1';
  const DEFAULT_THEME = { hex: '#ff7a1a', rgb: [255, 122, 26] };
  let currentTheme = DEFAULT_THEME;
  function themeFromHex(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return null;
    return { hex, rgb: [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) };
  }
  function applyTheme(theme) {
    currentTheme = theme;
    const [r, g, b] = theme.rgb;
    const linear = [r,g,b].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    const light = .2126*linear[0] + .7152*linear[1] + .0722*linear[2];
    document.documentElement.style.setProperty('--accent-ink', light > .179 ? '#08090b' : '#ffffff');
    const picker = getElement('manualColor'); if (picker) picker.value = theme.hex;
    const mix = (c, t) => Math.round(c + (255 - c) * t);
    const shades = document.documentElement.dataset.appearance === 'light' ? [r,g,b].map(v=>Math.round(v*.63)) : [mix(r, 0.3), mix(g, 0.3), mix(b, 0.3)];
    const lighter = '#' + shades.map(x => x.toString(16).padStart(2, '0')).join('');
    const root = document.documentElement.style;
    root.setProperty('--accent', theme.hex);
    root.setProperty('--accent-2', lighter);
    root.setProperty('--accent-dim', `rgba(${r}, ${g}, ${b}, 0.12)`);
    root.setProperty('--accent-glow', `rgba(${r}, ${g}, ${b}, 0.32)`);
    root.setProperty('--hm1', `rgba(${r}, ${g}, ${b}, 0.34)`);
    root.setProperty('--hm2', `rgba(${r}, ${g}, ${b}, 0.60)`);
    root.setProperty('--hm3', `rgba(${r}, ${g}, ${b}, 0.84)`);
  }
  function initTheme() {
    try {
      const raw = localStorage.getItem(THEME_KEY);
      const saved = raw && JSON.parse(raw);
      const theme = saved && themeFromHex(saved.hex);
      if (theme) { applyTheme(theme); return; }
    } catch (e) {}
    applyTheme(DEFAULT_THEME);
  }
  function pickRandomTheme() {
    let rgb, hex, luminance;
    do {
      rgb = Array.from({length:3}, () => Math.floor(Math.random() * 256));
      hex = '#' + rgb.map(x => x.toString(16).padStart(2, '0')).join('');
      const linear = rgb.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
      luminance = .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
    } while (luminance < .18 || hex.toLowerCase() === currentTheme.hex.toLowerCase());
    const pick = { hex, rgb };
    applyTheme(pick);
    localStorage.setItem(THEME_KEY, JSON.stringify(pick));
    showToast('رنگ برنامه تغییر کرد');
  }
  function setManualColor(value) {
    const theme = themeFromHex(value); if (!theme) return;
    applyTheme(theme); localStorage.setItem(THEME_KEY, JSON.stringify(theme));
  }
  const APPEARANCE_KEY = 'todoly_appearance_v1';
  function setAppearance(mode) {
    if (!['dark','light','system'].includes(mode)) mode='dark';
    localStorage.setItem(APPEARANCE_KEY, mode);
    document.documentElement.dataset.appearance = mode === 'system' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : mode;
    document.querySelectorAll('[data-appearance-mode]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.appearanceMode===mode)));
    applyTheme(currentTheme);
  }
  function initAppearance() {
    setAppearance(localStorage.getItem(APPEARANCE_KEY) || 'dark');
    matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (localStorage.getItem(APPEARANCE_KEY) === 'system') setAppearance('system'); });
  }
  function resetThemeToOrange() {
    applyTheme(DEFAULT_THEME);
    localStorage.setItem(THEME_KEY, JSON.stringify(DEFAULT_THEME));
    showToast('رنگ پیش‌فرض اعمال شد');
  }

  // Short optional local UI feedback; timer unlocks audio on start gesture.
  const SOUND_KEY='todoly_sound_v2';
  let soundEnabled=localStorage.getItem(SOUND_KEY)!=='false', soundContext=null;
  function syncSoundToggle(){const el=getElement('soundEnabled');if(el)el.checked=soundEnabled;}
  function unlockSound(){
    if(!soundEnabled)return;
    try {const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return; soundContext ||= new Audio(); if(soundContext.state==='suspended') soundContext.resume().catch(()=>{});}catch(e){}
  }
  let lastFeedbackTime=-Infinity;
  function playFeedback(kind='check'){
    if(!soundEnabled)return;
    const nowMs=performance.now(); if(kind!=='finish' && nowMs-lastFeedbackTime<120)return; lastFeedbackTime=nowMs;
    unlockSound(); if(!soundContext)return;
    try {const c=soundContext, now=c.currentTime;
      const sounds={check:[720],save:[600],remove:[430],undo:[560],timer:[620],finish:[660,880]};
      const notes=sounds[kind]||sounds.check;
      notes.forEach((frequency,i)=>{const osc=c.createOscillator(),gain=c.createGain(),t=now+i*.15,duration=kind==='finish'?.15:.10;
        osc.type='sine';osc.frequency.setValueAtTime(frequency,t);
        gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(kind==='finish'?.07:.055,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
        osc.connect(gain);gain.connect(c.destination);osc.start(t);osc.stop(t+duration+.01);
      });
    }catch(e){}
  }
  function setSoundEnabled(on){soundEnabled=on;localStorage.setItem(SOUND_KEY,String(on));syncSoundToggle();if(on)playFeedback();}


  return { initTheme, initAppearance, pickRandomTheme, setManualColor, setAppearance, resetThemeToOrange, syncSoundToggle, unlockSound, playFeedback, setSoundEnabled };
}
