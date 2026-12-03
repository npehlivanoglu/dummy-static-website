/**
 * Retro NES 2A03-inspired Web Audio API Synthesizer
 * Synthesizes Super Mario Bros. Stage Clear fanfare and classic 8-bit SFX
 * with zero external audio assets required.
 */
(function () {
  const NOTE_FREQ = {
    C2: 65.41, D2: 73.42, Eb2: 77.78, E2: 82.41, F2: 87.31, G2: 98.0, Ab2: 103.83, Bb2: 116.54,
    C3: 130.81, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, G3: 196.0, Ab3: 207.65, Bb3: 233.08,
    C4: 261.63, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, G4: 392.0, Ab4: 415.3, Bb4: 466.16,
    C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, G5: 783.99, Ab5: 830.61, Bb5: 932.33,
    C6: 1046.5,
  };

  class RetroAudio {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.muted = false;
      this.activeNodes = new Set();
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.35;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return true;
    }

    isUnlocked() {
      return Boolean(this.ctx && this.ctx.state === 'running');
    }

    setMuted(muted) {
      this.muted = muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.35, this.ctx.currentTime, 0.015);
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    stopAll() {
      this.activeNodes.forEach((node) => {
        try {
          if (typeof node.stop === 'function') node.stop();
          node.disconnect();
        } catch (_) {
          // Ignore already stopped nodes
        }
      });
      this.activeNodes.clear();
    }

    _register(node) {
      this.activeNodes.add(node);
      node.onended = () => {
        this.activeNodes.delete(node);
      };
    }

    _playTone(freq, startTime, duration, type = 'square', volume = 0.25) {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);

      // Crisp NES envelope
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(volume, startTime + 0.008);
      gain.gain.setValueAtTime(volume * 0.9, startTime + Math.max(0.01, duration - 0.02));
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(this.masterGain);

      this._register(osc);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    }

    playJump() {
      if (!this.init()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.16);

      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

      osc.connect(gain);
      gain.connect(this.masterGain);
      this._register(osc);
      osc.start(now);
      osc.stop(now + 0.19);
    }

    playFlagpoleSlide(durationSec = 1.05) {
      if (!this.init()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      // Classic descending flagpole slide tone
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + durationSec);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.setValueAtTime(0.18, now + durationSec - 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      osc.connect(gain);
      gain.connect(this.masterGain);
      this._register(osc);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    }

    /**
     * Super Mario Bros. Stage Clear / Course Clear Fanfare
     * Returns total duration in milliseconds.
     */
    playStageClear() {
      if (!this.init()) return 0;
      const now = this.ctx.currentTime + 0.03;
      const t = 0.115; // Triplet eighth-note base (~174 BPM feel)

      // Lead Melody (NES Pulse 1)
      const lead = [
        // Phrase 1: C Major
        ['G3', 0, 1], ['C4', 1, 1], ['E4', 2, 1],
        ['G4', 3, 1], ['C5', 4, 1], ['E5', 5, 1],
        ['G5', 6, 3], ['E5', 9, 3],

        // Phrase 2: Ab Major
        ['Ab3', 12, 1], ['C4', 13, 1], ['Eb4', 14, 1],
        ['Ab4', 15, 1], ['C5', 16, 1], ['Eb5', 17, 1],
        ['Ab5', 18, 3], ['Eb5', 21, 3],

        // Phrase 3: Bb Major -> C Major Finale
        ['Bb3', 24, 1], ['D4', 25, 1], ['F4', 26, 1],
        ['Bb4', 27, 1], ['D5', 28, 1], ['F5', 29, 1],
        ['Bb5', 30, 3],
        ['Bb5', 33, 0.85], ['Bb5', 34, 0.85], ['Bb5', 35, 0.85],
        ['C6', 36, 9],
      ];

      // Harmony (NES Pulse 2)
      const harmony = [
        ['E3', 0, 1], ['G3', 1, 1], ['C4', 2, 1],
        ['E4', 3, 1], ['G4', 4, 1], ['C5', 5, 1],
        ['E5', 6, 3], ['C5', 9, 3],

        ['Eb3', 12, 1], ['Ab3', 13, 1], ['C4', 14, 1],
        ['Eb4', 15, 1], ['Ab4', 16, 1], ['C5', 17, 1],
        ['Eb5', 18, 3], ['C5', 21, 3],

        ['F3', 24, 1], ['Bb3', 25, 1], ['D4', 26, 1],
        ['F4', 27, 1], ['Bb4', 28, 1], ['D5', 29, 1],
        ['F5', 30, 3],
        ['F5', 33, 0.85], ['F5', 34, 0.85], ['F5', 35, 0.85],
        ['E5', 36, 9],
      ];

      // Bassline (NES Triangle)
      const bass = [
        ['C3', 0, 3], ['G2', 3, 3], ['C3', 6, 3], ['G2', 9, 3],
        ['Ab2', 12, 3], ['Eb3', 15, 3], ['Ab2', 18, 3], ['Eb3', 21, 3],
        ['Bb2', 24, 3], ['F3', 27, 3], ['Bb2', 30, 3],
        ['Bb2', 33, 0.85], ['Bb2', 34, 0.85], ['Bb2', 35, 0.85],
        ['C3', 36, 9],
      ];

      lead.forEach(([note, beat, len]) => {
        const freq = NOTE_FREQ[note];
        if (freq) this._playTone(freq, now + beat * t, len * t * 0.94, 'square', 0.24);
      });

      harmony.forEach(([note, beat, len]) => {
        const freq = NOTE_FREQ[note];
        if (freq) this._playTone(freq, now + beat * t, len * t * 0.9, 'square', 0.12);
      });

      bass.forEach(([note, beat, len]) => {
        const freq = NOTE_FREQ[note];
        if (freq) this._playTone(freq, now + beat * t, len * t * 0.96, 'triangle', 0.34);
      });

      return Math.round(45 * t * 1000);
    }

    playTick() {
      if (!this.init()) return;
      const now = this.ctx.currentTime;
      this._playTone(1318.5, now, 0.045, 'square', 0.12);
    }

    playFirework() {
      if (!this.init()) return;
      const now = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.22);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.22);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      this._register(noise);
      noise.start(now);
    }
  }

  window.RetroAudio = new RetroAudio();
})();
