/**
 * 純 Web Audio API 程式化環境音景合成器 (100% 零外部音訊檔)
 * 合成內容：
 * 1. 溫柔海岸淺浪呼吸聲 (雙頻帶濾波粉紅雜訊 + 慢速潮汐 LFO)
 * 2. 輕拂海風與櫻花樹葉沙沙聲 (高通空氣感濾波)
 * 3. 日式玻璃風鈴 (Furin) — 依風勢隨機觸發空靈的五聲音階泛音 (D5 / E5 / G5 / A5 / B5 / D6)
 * 4. 電車涉水軌道滑行聲與進離站清脆鐘聲
 * 5. 微雨海岸時的細雨白噪音層
 */
export class OceanSoundscape {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.isMuted = false;
    this.isInitialized = false;

    this.waveGain = null;
    this.rainGain = null;
    this.trainFilter = null;
    this.trainGain = null;

    this._furinTimer = 2.5;
    this._lastDoorChimeState = '';
  }

  init() {
    if (this.isInitialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    this.masterGain.connect(this.ctx.destination);

    // 建立 4 秒平滑粉紅雜訊緩衝
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 4;
    const noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
    const out = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
      // 緩衝首尾交叉淡化避免循環爆音
      const edge = Math.min(i, length - 1 - i) / (sampleRate * 0.15);
      if (edge < 1.0) out[i] *= edge;
    }

    // 1. 溫柔海浪潮汐層
    const waveSrc = this.ctx.createBufferSource();
    waveSrc.buffer = noiseBuffer;
    waveSrc.loop = true;

    const waveFilter = this.ctx.createBiquadFilter();
    waveFilter.type = 'lowpass';
    waveFilter.frequency.value = 380;
    waveFilter.Q.value = 0.7;

    this.waveGain = this.ctx.createGain();
    this.waveGain.gain.value = 0.28;

    // 潮汐呼吸 LFO (約 7.5 秒一波輕柔淺浪)
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.14;
    lfo.connect(lfoGain);
    lfoGain.connect(this.waveGain.gain);

    const lfoFreqGain = this.ctx.createGain();
    lfoFreqGain.gain.value = 180;
    lfo.connect(lfoFreqGain);
    lfoFreqGain.connect(waveFilter.frequency);

    waveSrc.connect(waveFilter);
    waveFilter.connect(this.waveGain);
    this.waveGain.connect(this.masterGain);
    waveSrc.start();
    lfo.start();

    // 2. 清新海風空氣層
    const breezeSrc = this.ctx.createBufferSource();
    breezeSrc.buffer = noiseBuffer;
    breezeSrc.loop = true;
    breezeSrc.playbackRate.value = 0.85;
    const breezeFilter = this.ctx.createBiquadFilter();
    breezeFilter.type = 'bandpass';
    breezeFilter.frequency.value = 920;
    breezeFilter.Q.value = 0.8;
    const breezeGain = this.ctx.createGain();
    breezeGain.gain.value = 0.055;
    breezeSrc.connect(breezeFilter);
    breezeFilter.connect(breezeGain);
    breezeGain.connect(this.masterGain);
    breezeSrc.start();

    // 3. 微雨環境層 (隨雨量參數動態開關)
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = noiseBuffer;
    rainSrc.loop = true;
    rainSrc.playbackRate.value = 1.35;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 2100;
    rainFilter.Q.value = 0.5;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();

    // 4. 電車破水與軌道滑行層
    const trainSrc = this.ctx.createBufferSource();
    trainSrc.buffer = noiseBuffer;
    trainSrc.loop = true;
    trainSrc.playbackRate.value = 1.1;
    this.trainFilter = this.ctx.createBiquadFilter();
    this.trainFilter.type = 'bandpass';
    this.trainFilter.frequency.value = 540;
    this.trainFilter.Q.value = 1.1;
    this.trainGain = this.ctx.createGain();
    this.trainGain.gain.value = 0.0;
    trainSrc.connect(this.trainFilter);
    this.trainFilter.connect(this.trainGain);
    this.trainGain.connect(this.masterGain);
    trainSrc.start();

    this.isInitialized = true;
    if (!this.isMuted) {
      this.masterGain.gain.exponentialRampToValueAtTime(0.42, this.ctx.currentTime + 1.6);
    }
  }

  toggleMute() {
    if (!this.isInitialized) {
      this.isMuted = false;
      this.init();
      return false;
    }
    this.isMuted = !this.isMuted;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.isMuted ? 0.0001 : 0.42, now, 0.25);
    return this.isMuted;
  }

  // 敲響清脆空靈的日式玻璃風鈴 (Furin)
  playFurinChime() {
    if (!this.isInitialized || this.isMuted || this.ctx.state !== 'running') return;
    const notes = [1174.66, 1318.51, 1567.98, 1760.0, 1975.53, 2349.32]; // D6 五聲音階高音區
    const baseFreq = notes[Math.floor(Math.random() * notes.length)];
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(baseFreq, now);
    osc2.frequency.setValueAtTime(baseFreq * 2.756, now); // 玻璃非整數清脆泛音

    const g1 = this.ctx.createGain();
    const g2 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(0.055, now + 0.008);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);

    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(0.018, now + 0.005);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(this.masterGain);
    g2.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 2.2);
    osc2.stop(now + 0.7);
  }

  // 列車到站/發車柔和雙音鈴聲
  playStationBell(isDeparture = false) {
    if (!this.isInitialized || this.isMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const seq = isDeparture ? [659.25, 880.0] : [880.0, 659.25]; // E5 <-> A5 溫柔車站提示音
    seq.forEach((freq, idx) => {
      const t = now + idx * 0.36;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.045, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.25);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 1.3);
    });
  }

  update(dt, { rainIntensity = 0, trainSpeed = 0, trainDistance = 30, trainPhase = '' }) {
    if (!this.isInitialized || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // 更新微雨聲
    this.rainGain.gain.setTargetAtTime(rainIntensity * 0.16, now, 0.3);

    // 更新列車破水滑行音量（依車速與離鏡頭距離衰減）
    const distAtten = Math.max(0, 1 - trainDistance / 110);
    const speedNorm = Math.min(1, Math.abs(trainSpeed) / 9.0);
    this.trainGain.gain.setTargetAtTime(speedNorm * distAtten * 0.14, now, 0.15);
    this.trainFilter.frequency.setTargetAtTime(360 + speedNorm * 580, now, 0.15);

    // 車門開啟與關閉發車提示音觸發
    if (trainPhase !== this._lastDoorChimeState) {
      if (trainPhase === 'OPENING') this.playStationBell(false);
      if (trainPhase === 'CLOSING') this.playStationBell(true);
      this._lastDoorChimeState = trainPhase;
    }

    // 隨機微風吹響玻璃風鈴
    this._furinTimer -= dt;
    if (this._furinTimer <= 0) {
      this.playFurinChime();
      // 有時連響兩聲，營造真實海風吹拂感
      this._furinTimer = Math.random() < 0.35 ? 0.35 + Math.random() * 0.4 : 4.2 + Math.random() * 6.5;
    }
  }
}
