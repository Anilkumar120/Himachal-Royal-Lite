import { WEAPON_SPECS, type WeaponId } from '../shared/types.ts';

class TacticalAudio {
  private ctx: AudioContext | null = null;
  public muted = false;
  public volume = 0.85;
  public sfxScale = 1;
  public uiScale = 0.85;
  public voiceScale = 1;

  private ensureContext(): AudioContext | null {
    if (this.muted || this.volume <= 0.01) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private get sfxVol(): number {
    return this.volume * this.sfxScale;
  }

  private get uiVol(): number {
    return this.volume * this.uiScale;
  }

  public playGunshot(weapon: WeaponId | string, suppressed = false): void {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxVol <= 0.01) return;
    const now = ctx.currentTime;
    const v = this.sfxVol;

    const spec = WEAPON_SPECS[weapon as WeaponId];
    const cat = spec?.category ?? 'AR';
    const isSuppressed = suppressed || Boolean(spec?.suppressedByDefault);

    if (weapon === 'crossbow' || weapon === 'tactical_crossbow') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(310, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.11);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18 * v, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
      return;
    }

    if (cat === 'Melee') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(weapon === 'pan' ? 420 : 280, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.09);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.16 * v, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
      return;
    }

    const isSniper = cat === 'SR' || cat === 'DMR';
    const isSg = cat === 'SG' || weapon === 'sawed_off';
    const isSmg = cat === 'SMG' || weapon === 'dual_mp7';
    const is762 = spec?.caliber === '7.62mm' || spec?.caliber === '.50 BMG' || spec?.caliber === '.300 Mag';

    const dur = isSuppressed ? 0.08 : isSniper ? 0.25 : isSg ? 0.2 : is762 ? 0.14 : isSmg ? 0.08 : 0.11;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.26));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = isSuppressed ? 'lowpass' : 'bandpass';
    const baseFreq = isSuppressed ? 760 : isSniper ? 900 : isSg ? 680 : is762 ? 1180 : isSmg ? 1950 : 1620;
    filter.frequency.setValueAtTime(baseFreq, now);
    filter.Q.value = isSuppressed ? 1.2 : 0.8;

    const gain = ctx.createGain();
    const volScale = isSuppressed ? 0.13 : isSniper ? 0.46 : isSg ? 0.42 : isSmg ? 0.2 : 0.27;
    gain.gain.setValueAtTime(volScale * v, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isSniper ? 132 : isSg ? 110 : isSmg ? 220 : 175, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.09);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime((isSuppressed ? 0.11 : 0.26) * v, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playHitmarker(headshot: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(headshot ? 1480 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 2100 : 520, now + 0.06);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22 * this.sfxVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.setValueAtTime(780, now + 0.05);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.15 * this.sfxVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playReload(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.setValueAtTime(420, now + 0.1);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08 * this.sfxVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playDoorToggle(open: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(open ? 190 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(open ? 320 : 120, now + 0.18);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2 * this.sfxVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playExplosion(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.65;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.25));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(550, now);
    lp.frequency.exponentialRampToValueAtTime(90, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.55 * this.sfxVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playSmoke(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.55;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.45));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1400;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24 * this.sfxVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(hp);
    hp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playMolotov(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.72;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.38));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, now);
    bp.frequency.exponentialRampToValueAtTime(380, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32 * this.sfxVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playEmote(emoteId?: string): void {
    const v = this.uiVol;
    const ctx = this.ensureContext();
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const playTone = (freqStart: number, freqEnd: number, delay: number, dur: number, type: OscillatorType, peak: number) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + delay + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(peak * v, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    if (emoteId === 'fire_attitude') {
      playTone(130, 58, 0, 0.28, 'sawtooth', 0.14);
      playTone(880, 1320, 0.16, 0.08, 'triangle', 0.11);
      playTone(180, 72, 0.45, 0.24, 'sawtooth', 0.13);
      playTone(540, 820, 0.72, 0.18, 'triangle', 0.12);
    } else if (emoteId === 'disco_groove' || emoteId === 'victory_dance') {
      const notes = [261.6, 329.6, 392.0, 523.2, 392.0, 659.2];
      notes.forEach((n, idx) => {
        playTone(n, n * 1.03, idx * 0.14, 0.12, idx % 2 === 0 ? 'triangle' : 'sine', 0.11);
      });
      playTone(110, 65, 0, 0.16, 'sine', 0.15);
      playTone(110, 65, 0.28, 0.16, 'sine', 0.15);
      playTone(110, 65, 0.56, 0.16, 'sine', 0.15);
    } else if (emoteId === 'backflip_gun') {
      playTone(280, 740, 0, 0.24, 'triangle', 0.13);
      playTone(1080, 1420, 0.26, 0.08, 'square', 0.08);
      playTone(620, 980, 0.42, 0.16, 'sine', 0.11);
    } else if (emoteId === 'frost_crown' || emoteId === 'penguin_glide') {
      playTone(880, 1320, 0, 0.14, 'sine', 0.11);
      playTone(1174, 1568, 0.09, 0.22, 'triangle', 0.09);
    } else if (emoteId === 'blade_katana') {
      playTone(1240, 420, 0, 0.16, 'sawtooth', 0.07);
      playTone(1580, 720, 0.12, 0.14, 'triangle', 0.08);
    } else if (emoteId === 'blizzard_howl') {
      playTone(190, 95, 0, 0.34, 'sawtooth', 0.12);
      playTone(320, 140, 0.06, 0.28, 'triangle', 0.09);
    } else if (emoteId === 'champion_mvp') {
      playTone(523.25, 523.25, 0, 0.12, 'triangle', 0.12);
      playTone(659.25, 659.25, 0.09, 0.12, 'triangle', 0.12);
      playTone(783.99, 1046.5, 0.18, 0.28, 'triangle', 0.13);
    } else if (emoteId === 'snowboard_shred') {
      playTone(360, 760, 0, 0.2, 'sine', 0.1);
      playTone(640, 960, 0.12, 0.18, 'triangle', 0.09);
    } else {
      playTone(480, 640, 0, 0.22, 'triangle', 0.12);
    }
  }

  public playRevive(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(660, now + 0.12);
    osc.frequency.setValueAtTime(880, now + 0.24);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22 * this.sfxVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  public playFootstep(volumeScale: number, pan: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.085;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(380 + Math.random() * 140, now);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.02, Math.min(0.45, volumeScale)) * this.sfxVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
      gain.connect(panner);
      panner.connect(ctx.destination);
    } else {
      gain.connect(ctx.destination);
    }
    noise.start(now);
  }

  public playKillConfirm(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.setValueAtTime(1120, now + 0.06);
    osc.frequency.setValueAtTime(1480, now + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24 * this.sfxVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  public playHitReceive(): void {
    this.playPlayerHitGrunt();
  }

  public playPlayerHitGrunt(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.16);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.3 * this.sfxVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playPlayerDeathScream(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.48);
    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(480, now);
    formant.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.36 * this.sfxVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(formant);
    formant.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  public playEnemyHitCry(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(200, now + 0.11);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920, now);
    filter.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22 * this.sfxVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playEnemyDeathCry(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.34);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28 * this.sfxVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playArtilleryShell(distScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.72;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.24));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    lp.frequency.exponentialRampToValueAtTime(60, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.08, Math.min(0.6, distScale)) * this.sfxVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playVoicePack(text: string): void {
    const voiceVol = this.volume * this.voiceScale;
    const ctx = this.ensureContext();
    if (ctx && voiceVol > 0.01) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1050, now);
      osc.frequency.setValueAtTime(1320, now + 0.06);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12 * voiceVol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    if (!this.muted && voiceVol > 0.05 && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 1.08;
        utter.pitch = 1.0;
        utter.volume = Math.min(1, voiceVol);
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore speech synthesis restrictions
      }
    }
  }

  public playUiClick(): void {
    const v = this.volume * this.uiScale;
    const ctx = this.ensureContext();
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.04);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08 * v, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playMarkPing(): void {
    const v = this.volume * this.uiScale;
    const ctx = this.ensureContext();
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1320, now);
    osc.frequency.setValueAtTime(1760, now + 0.05);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16 * v, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playHorn(): void {
    const v = this.sfxVol;
    const ctx = this.ensureContext();
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    for (const freq of [320, 405]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12 * v, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  public playTyrePop(): void {
    const v = this.sfxVol;
    const ctx = this.ensureContext();
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.22);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28 * v, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playRepair(): void {
    const v = this.sfxVol;
    const ctx = this.ensureContext();
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.09;
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(420 + i * 160, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.09 * v, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    }
  }

  public playFuelRefill(): void {
    const v = this.sfxVol;
    const ctx = this.ensureContext();
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.linearRampToValueAtTime(520, now + 0.28);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14 * v, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  public playThunder(intensity = 0.7): void {
    const v = this.sfxVol * Math.max(0.2, Math.min(1, intensity));
    const ctx = this.ensureContext();
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const dur = 1.65;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const t = i / ctx.sampleRate;
      const crack = t < 0.14 ? Math.exp(-t * 14) : 0;
      const rumble = Math.exp(-t * 1.6) * (0.65 + 0.35 * Math.sin(t * 17));
      data[i] = (Math.random() * 2 - 1) * Math.min(1, crack * 0.8 + rumble * 0.7);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(65, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32 * v, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playLandingThud(heavy = false): void {
    const v = this.sfxVol;
    const ctx = this.ensureContext();
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 115 : 95, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + (heavy ? 0.22 : 0.14));
    const gain = ctx.createGain();
    gain.gain.setValueAtTime((heavy ? 0.34 : 0.22) * v, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.24 : 0.16));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);

    const dur = heavy ? 0.2 : 0.12;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-(i / bufSize) * 4.5);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = heavy ? 780 : 620;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime((heavy ? 0.24 : 0.16) * v, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(ng);
    ng.connect(ctx.destination);
    noise.start(now);
  }

  public playParachuteDeploy(): void {
    const v = this.sfxVol;
    const ctx = this.ensureContext();
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const dur = 0.42;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const t = i / bufSize;
      const snap = t < 0.16 ? 1.0 : Math.exp(-(t - 0.16) * 4.5);
      data[i] = (Math.random() * 2 - 1) * snap;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(640, now);
    bp.frequency.exponentialRampToValueAtTime(220, now + dur);
    bp.Q.value = 0.85;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.02 * v, now);
    gain.gain.linearRampToValueAtTime(0.32 * v, now + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playPlaneTakeoffAndEngine(): void {
    const v = this.sfxVol;
    const ctx = this.ensureContext();
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const dur = 4.4;

    // Twin harmonic C-130J turboprop rumble spooling up in pitch and thrust
    for (const [startFreq, endFreq, amp] of [
      [56, 118, 0.14],
      [112, 232, 0.08],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur * 0.75);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340, now);
      lp.frequency.linearRampToValueAtTime(860, now + dur * 0.8);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(amp * v, now + 0.8);
      gain.gain.setValueAtTime(amp * v, now + dur - 0.9);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    }

    // Filtered prop-wash rush
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (0.65 + 0.35 * Math.sin((i / ctx.sampleRate) * 28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(220, now);
    bp.frequency.linearRampToValueAtTime(520, now + dur * 0.8);
    bp.Q.value = 0.7;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.16 * v, now + 0.7);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(ctx.destination);
    noise.start(now);
  }

  public playPilotAnnouncement(
    stage: 'boarding' | 'takeoff' | 'jump_zone',
    districtName?: string
  ): void {
    const v = this.sfxVol;
    if (v <= 0.01) return;
    const ctx = this.ensureContext();
    if (ctx) {
      const now = ctx.currentTime;
      // Aviation cockpit PA chime (two clean cabin tones)
      for (const [idx, freq] of [660, 880].entries()) {
        const t = now + idx * 0.14;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.13 * v, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.24);
      }
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const text =
        stage === 'boarding'
          ? 'Attention squads. C 130 Hercules stair-lift boarding is now open on Sujanpur runway. Step aboard for takeoff in ten seconds.'
          : stage === 'takeoff'
          ? 'Cabin ramp secured. All four turboprops at full power. Preparing for takeoff across Himachal airspace.'
          : `Approaching ${districtName ?? 'Himachal'} jump zone. Green jump light is active. Good luck, survivors.`;
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.98;
      utter.pitch = 0.92;
      utter.volume = Math.min(1, Math.max(0.2, v));
      const voices = synth.getVoices();
      const preferred = voices.find((vo) => /en/i.test(vo.lang));
      if (preferred) utter.voice = preferred;
      window.setTimeout(() => {
        try {
          synth.speak(utter);
        } catch {
          // ignore autoplay block
        }
      }, 260);
    } catch {
      // ignore unavailable speech synthesis
    }
  }

  public playCoinClaim(): void {
    const v = this.uiVol;
    const ctx = this.ensureContext();
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const notes = [1046.5, 1318.5, 1568, 2093];
    notes.forEach((freq, i) => {
      const t = now + i * 0.048;
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14 * v, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playCrateRumble(durationSec = 1.05): void {
    const v = this.uiVol;
    const ctx = this.ensureContext();
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const dur = Math.max(0.4, Math.min(2.0, durationSec));
    // Rising suspense sub-bass + rattle pulses
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(48, now);
    osc.frequency.exponentialRampToValueAtTime(148, now + dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(180, now);
    lp.frequency.exponentialRampToValueAtTime(920, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.02 * v, now);
    g.gain.exponentialRampToValueAtTime(0.24 * v, now + dur * 0.92);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);

    // Metallic rising shimmer ticks
    const ticks = 9;
    for (let i = 0; i < ticks; i++) {
      const p = i / (ticks - 1);
      const t = now + Math.pow(p, 1.35) * (dur * 0.9);
      const to = ctx.createOscillator();
      to.type = 'triangle';
      to.frequency.setValueAtTime(340 + p * 680, t);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime((0.04 + p * 0.09) * v, t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      to.connect(tg);
      tg.connect(ctx.destination);
      to.start(t);
      to.stop(t + 0.06);
    }
  }

  public playRewardReveal(rarity: 'Common' | 'Rare' | 'Epic' | 'Mythic' | 'Conqueror'): void {
    const v = this.uiVol;
    const ctx = this.ensureContext();
    if (!ctx || v <= 0.01) return;
    const now = ctx.currentTime;
    const isHigh = rarity === 'Mythic' || rarity === 'Conqueror';
    const isEpic = rarity === 'Epic';

    // Impact drop
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isHigh ? 145 : isEpic ? 125 : 105, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + (isHigh ? 0.52 : 0.28));
    const sg = ctx.createGain();
    sg.gain.setValueAtTime((isHigh ? 0.34 : isEpic ? 0.24 : 0.16) * v, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + (isHigh ? 0.56 : 0.3));
    sub.connect(sg);
    sg.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.6);

    // Filtered burst whoosh
    const dur = isHigh ? 0.62 : 0.32;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isHigh ? 1600 : 1100, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + dur);
    bp.Q.value = 0.7;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime((isHigh ? 0.24 : 0.14) * v, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(ctx.destination);
    noise.start(now);

    // Harmonic rarity fanfare chord
    const chords: Record<string, number[]> = {
      Common: [392, 493.88, 587.33],
      Rare: [440, 554.37, 659.25, 880],
      Epic: [392, 493.88, 587.33, 783.99, 987.77],
      Mythic: [293.66, 440, 554.37, 659.25, 880, 1174.66],
      Conqueror: [261.63, 392, 523.25, 659.25, 783.99, 1046.5, 1318.5],
    };
    const notes = chords[rarity] ?? chords.Common;
    notes.forEach((freq, idx) => {
      const t = now + 0.03 + idx * (isHigh ? 0.055 : 0.04);
      const osc = ctx.createOscillator();
      osc.type = isHigh && idx >= notes.length - 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isHigh ? 2800 : 1900, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime((isHigh ? 0.11 : 0.09) * v, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + (isHigh ? 0.85 : 0.45));
      osc.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }

  public playPassUpgrade(isPlus = false): void {
    this.playRewardReveal(isPlus ? 'Conqueror' : 'Mythic');
  }
}

export const gameAudio = new TacticalAudio();
