import type { VoiceSignalMessage } from '../shared/types';

export type VoiceScope = 'none' | 'lobby' | 'match';
export type VoiceChannel = 'team' | 'all';
export type VoiceMicStatus = 'idle' | 'connecting' | 'live' | 'denied' | 'unavailable';

interface PeerEntry {
  peerId: string;
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  stream: MediaStream | null;
  makingOffer: boolean;
  ignoreOffer: boolean;
  polite: boolean;
  iceQueue: RTCIceCandidateInit[];
  analyser: AnalyserNode | null;
  analyserData: Uint8Array<ArrayBuffer> | null;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export interface VoiceChatCallbacks {
  sendSignal: (msg: Omit<VoiceSignalMessage, 'fromId' | 'fromName'>) => void;
  onStatusChange?: (status: VoiceMicStatus, message?: string) => void;
  onSpeakingChange?: (speakingPeerIds: string[]) => void;
}

export class VoiceChatManager {
  private callbacks: VoiceChatCallbacks;
  private localId = '';
  private scope: VoiceScope = 'none';
  private channel: VoiceChannel = 'team';
  private micEnabled = false;
  private speakerMuted = false;
  private volume = 0.85;
  private micStatus: VoiceMicStatus = 'idle';
  private localStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private localAnalyserData: Uint8Array<ArrayBuffer> | null = null;
  private peers = new Map<string, PeerEntry>();
  private desiredPeerIds = new Set<string>();
  private speakTimer: number | null = null;
  private audioHost: HTMLDivElement | null = null;
  private unlocked = false;
  private lastSpeakingKey = '';

  constructor(callbacks: VoiceChatCallbacks) {
    this.callbacks = callbacks;
    this.ensureAudioHost();
    this.speakTimer = window.setInterval(() => this.sampleSpeakingLevels(), 180);
  }

  private ensureAudioHost(): HTMLDivElement | null {
    if (typeof document === 'undefined') return null;
    if (this.audioHost && document.body.contains(this.audioHost)) return this.audioHost;
    const host = document.createElement('div');
    host.id = 'hr-voice-audio-pool';
    host.style.position = 'fixed';
    host.style.width = '0px';
    host.style.height = '0px';
    host.style.overflow = 'hidden';
    host.style.pointerEvents = 'none';
    host.style.opacity = '0';
    host.setAttribute('aria-hidden', 'true');
    document.body.appendChild(host);
    this.audioHost = host;
    return host;
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.audioCtx) return this.audioCtx;
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.audioCtx = new Ctor();
    } catch {
      this.audioCtx = null;
    }
    return this.audioCtx;
  }

  public unlockAudio(): void {
    this.unlocked = true;
    const ctx = this.ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    for (const peer of this.peers.values()) {
      peer.audioEl.muted = this.speakerMuted;
      peer.audioEl.volume = this.speakerMuted ? 0 : this.volume;
      if (peer.stream && peer.audioEl.paused) {
        void peer.audioEl.play().catch(() => undefined);
      }
    }
  }

  public setCallbacks(callbacks: VoiceChatCallbacks): void {
    this.callbacks = callbacks;
  }

  public setLocalId(id: string): void {
    if (this.localId === id) return;
    this.localId = id;
    if (id && this.scope !== 'none') {
      this.syncPeers(Array.from(this.desiredPeerIds));
    }
  }

  public setScopeAndChannel(scope: VoiceScope, channel: VoiceChannel): void {
    const scopeChanged = this.scope !== scope;
    const channelChanged = this.channel !== channel;
    this.scope = scope;
    this.channel = channel;

    if (scope === 'none') {
      this.teardownPeers();
      this.releaseMicStream();
      this.setStatus('idle');
      return;
    }

    if (scopeChanged || channelChanged) {
      this.teardownPeers();
      if (this.desiredPeerIds.size > 0 && this.localId) {
        this.connectMissingPeers();
      }
      if (this.micEnabled && !this.localStream) {
        void this.ensureMicStream();
      }
      const activeScope = scope;
      this.callbacks.sendSignal({
        type: 'voice:signal',
        scope: activeScope,
        channel: this.channel,
        signalKind: 'join',
      });
    }
  }

  public setMicEnabled(enabled: boolean): void {
    this.micEnabled = enabled;
    if (enabled) {
      this.unlockAudio();
      if (this.localStream) {
        for (const track of this.localStream.getAudioTracks()) {
          track.enabled = true;
        }
        this.setStatus('live', 'Mic live');
      } else if (this.scope !== 'none') {
        void this.ensureMicStream();
      }
    } else {
      if (this.localStream) {
        for (const track of this.localStream.getAudioTracks()) {
          track.enabled = false;
        }
      }
      this.setStatus('idle');
    }
  }

  public setSpeaker(muted: boolean, volumePct: number): void {
    this.speakerMuted = muted;
    this.volume = Math.max(0, Math.min(1, volumePct / 100));
    if (!muted) {
      this.unlockAudio();
    }
    for (const peer of this.peers.values()) {
      peer.audioEl.muted = this.speakerMuted;
      peer.audioEl.volume = this.speakerMuted ? 0 : this.volume;
      if (!this.speakerMuted && peer.stream && peer.audioEl.paused) {
        void peer.audioEl.play().catch(() => undefined);
      }
    }
  }

  public syncPeers(peerIds: string[]): void {
    const clean = new Set(peerIds.filter((id) => id && id !== this.localId));
    this.desiredPeerIds = clean;

    for (const existingId of Array.from(this.peers.keys())) {
      if (!clean.has(existingId)) {
        this.closePeer(existingId);
      }
    }

    if (this.scope !== 'none' && this.localId) {
      this.connectMissingPeers();
    }
  }

  public playFallbackAudio(senderId: string, mimeType: string, audioB64: string): void {
    if (this.speakerMuted || !audioB64) return;
    if (this.peers.has(senderId) && this.peers.get(senderId)?.pc.connectionState === 'connected') {
      return;
    }
    try {
      const host = this.ensureAudioHost();
      const el = document.createElement('audio');
      el.autoplay = true;
      el.setAttribute('playsinline', 'true');
      el.muted = this.speakerMuted;
      el.volume = this.volume;
      el.src = `data:${mimeType || 'audio/webm'};base64,${audioB64}`;
      host?.appendChild(el);
      const cleanup = () => el.remove();
      el.onended = cleanup;
      el.onerror = cleanup;
      void el.play().catch(() => cleanup());
    } catch {
      // Ignore blocked autoplay on unsupported codecs
    }
  }

  public async handleSignal(msg: VoiceSignalMessage): Promise<void> {
    if (!msg || msg.fromId === this.localId || this.scope === 'none') return;
    if (msg.scope !== this.scope) return;
    if (msg.scope === 'match' && msg.channel !== this.channel) return;

    const peerId = msg.fromId;
    if (msg.signalKind === 'leave') {
      this.closePeer(peerId);
      return;
    }
    if (msg.signalKind === 'join') {
      this.desiredPeerIds.add(peerId);
      const entry = this.getOrCreatePeer(peerId);
      if (!entry.polite && this.localId) {
        await this.sendOffer(entry);
      }
      return;
    }

    const entry = this.getOrCreatePeer(peerId);
    try {
      if (msg.signalKind === 'offer' && msg.sdp?.sdp) {
        const offerCollision = entry.makingOffer || entry.pc.signalingState !== 'stable';
        entry.ignoreOffer = !entry.polite && offerCollision;
        if (entry.ignoreOffer) return;
        await entry.pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: msg.sdp.sdp }));
        await this.flushIceQueue(entry);
        const answer = await entry.pc.createAnswer();
        await entry.pc.setLocalDescription(answer);
        if (entry.pc.localDescription) {
          this.callbacks.sendSignal({
            type: 'voice:signal',
            scope: this.scope,
            channel: this.channel,
            toId: peerId,
            signalKind: 'answer',
            sdp: { type: 'answer', sdp: entry.pc.localDescription.sdp },
          });
        }
      } else if (msg.signalKind === 'answer' && msg.sdp?.sdp) {
        if (entry.pc.signalingState === 'have-local-offer') {
          await entry.pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: msg.sdp.sdp }));
          await this.flushIceQueue(entry);
        }
      } else if (msg.signalKind === 'ice' && msg.candidate?.candidate) {
        if (entry.pc.remoteDescription) {
          await entry.pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => undefined);
        } else {
          entry.iceQueue.push(msg.candidate);
        }
      }
    } catch {
      // Ignore transient negotiation race errors
    }
  }

  public dispose(): void {
    if (this.speakTimer !== null) {
      window.clearInterval(this.speakTimer);
      this.speakTimer = null;
    }
    this.teardownPeers();
    this.releaseMicStream();
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => undefined);
      this.audioCtx = null;
    }
    this.audioHost?.remove();
    this.audioHost = null;
  }

  private setStatus(status: VoiceMicStatus, message?: string): void {
    if (this.micStatus === status && !message) return;
    this.micStatus = status;
    this.callbacks.onStatusChange?.(status, message);
  }

  private async ensureMicStream(): Promise<MediaStream | null> {
    if (this.localStream) return this.localStream;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.setStatus('unavailable', 'Microphone is not supported on this browser.');
      return null;
    }
    this.setStatus('connecting', 'Enabling microphone...');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      if (!this.micEnabled || this.scope === 'none') {
        stream.getTracks().forEach((t) => t.stop());
        return null;
      }
      this.localStream = stream;
      for (const track of stream.getAudioTracks()) {
        track.enabled = this.micEnabled;
      }
      this.attachLocalAnalyser(stream);
      // Attach local audio track to all existing peers and renegotiate cleanly
      for (const entry of this.peers.values()) {
        this.attachLocalTracks(entry);
        void this.sendOffer(entry);
      }
      this.setStatus('live', 'Voice chat live');
      return stream;
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        this.setStatus('denied', 'Allow microphone permission in browser settings.');
      } else {
        this.setStatus('unavailable', 'Could not access microphone device.');
      }
      this.micEnabled = false;
      return null;
    }
  }

  private releaseMicStream(): void {
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    this.localAnalyser = null;
    this.localAnalyserData = null;
  }

  private attachLocalAnalyser(stream: MediaStream): void {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    try {
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      this.localAnalyser = analyser;
      this.localAnalyserData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    } catch {
      this.localAnalyser = null;
    }
  }

  private attachRemoteAnalyser(entry: PeerEntry, stream: MediaStream): void {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    try {
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      entry.analyser = analyser;
      entry.analyserData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    } catch {
      entry.analyser = null;
    }
  }

  private connectMissingPeers(): void {
    for (const peerId of this.desiredPeerIds) {
      if (!this.peers.has(peerId)) {
        const entry = this.getOrCreatePeer(peerId);
        if (!entry.polite) {
          void this.sendOffer(entry);
        }
      }
    }
  }

  private getOrCreatePeer(peerId: string): PeerEntry {
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.setAttribute('playsinline', 'true');
    audioEl.muted = this.speakerMuted;
    audioEl.volume = this.speakerMuted ? 0 : this.volume;
    this.ensureAudioHost()?.appendChild(audioEl);

    const polite = this.localId.localeCompare(peerId) > 0;
    const entry: PeerEntry = {
      peerId,
      pc,
      audioEl,
      stream: null,
      makingOffer: false,
      ignoreOffer: false,
      polite,
      iceQueue: [],
      analyser: null,
      analyserData: null,
    };
    this.peers.set(peerId, entry);

    // Ensure peer always negotiates audio receive even before local mic is turned on
    try {
      pc.addTransceiver('audio', { direction: 'sendrecv' });
    } catch {
      // Fallback for older WebViews
    }
    this.attachLocalTracks(entry);

    pc.onicecandidate = (ev) => {
      if (ev.candidate && this.scope !== 'none') {
        this.callbacks.sendSignal({
          type: 'voice:signal',
          scope: this.scope,
          channel: this.channel,
          toId: peerId,
          signalKind: 'ice',
          candidate: ev.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (ev) => {
      const remoteStream = ev.streams[0] ?? new MediaStream([ev.track]);
      entry.stream = remoteStream;
      entry.audioEl.srcObject = remoteStream;
      entry.audioEl.muted = this.speakerMuted;
      entry.audioEl.volume = this.speakerMuted ? 0 : this.volume;
      this.attachRemoteAnalyser(entry, remoteStream);
      if (this.unlocked || !this.speakerMuted) {
        void entry.audioEl.play().catch(() => undefined);
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        if (!entry.polite && this.scope !== 'none') {
          void this.sendOffer(entry, true);
        }
      }
    };

    return entry;
  }

  private attachLocalTracks(entry: PeerEntry): void {
    if (!this.localStream) return;
    const audioTrack = this.localStream.getAudioTracks()[0];
    if (!audioTrack) return;
    const senders = entry.pc.getSenders();
    const audioSender = senders.find((s) => s.track?.kind === 'audio' || !s.track);
    if (audioSender) {
      void audioSender.replaceTrack(audioTrack).catch(() => undefined);
    } else {
      entry.pc.addTrack(audioTrack, this.localStream);
    }
  }

  private async sendOffer(entry: PeerEntry, iceRestart = false): Promise<void> {
    if (this.scope === 'none' || entry.makingOffer) return;
    try {
      entry.makingOffer = true;
      const offer = await entry.pc.createOffer({ offerToReceiveAudio: true, iceRestart });
      if (entry.pc.signalingState !== 'stable') return;
      await entry.pc.setLocalDescription(offer);
      if (entry.pc.localDescription) {
        this.callbacks.sendSignal({
          type: 'voice:signal',
          scope: this.scope,
          channel: this.channel,
          toId: entry.peerId,
          signalKind: 'offer',
          sdp: { type: 'offer', sdp: entry.pc.localDescription.sdp },
        });
      }
    } catch {
      // Ignore offer race
    } finally {
      entry.makingOffer = false;
    }
  }

  private async flushIceQueue(entry: PeerEntry): Promise<void> {
    while (entry.iceQueue.length > 0) {
      const next = entry.iceQueue.shift();
      if (next) {
        await entry.pc.addIceCandidate(new RTCIceCandidate(next)).catch(() => undefined);
      }
    }
  }

  private closePeer(peerId: string): void {
    const entry = this.peers.get(peerId);
    if (!entry) return;
    try {
      entry.pc.close();
    } catch {
      // Ignore
    }
    entry.audioEl.srcObject = null;
    entry.audioEl.remove();
    this.peers.delete(peerId);
  }

  private teardownPeers(): void {
    for (const id of Array.from(this.peers.keys())) {
      this.closePeer(id);
    }
  }

  private sampleSpeakingLevels(): void {
    const speaking: string[] = [];
    if (this.micEnabled && this.localAnalyser && this.localAnalyserData && this.localId) {
      this.localAnalyser.getByteFrequencyData(this.localAnalyserData);
      let sum = 0;
      for (let i = 0; i < this.localAnalyserData.length; i++) sum += this.localAnalyserData[i];
      if (sum / this.localAnalyserData.length > 18) {
        speaking.push(this.localId);
      }
    }
    for (const entry of this.peers.values()) {
      if (entry.analyser && entry.analyserData) {
        entry.analyser.getByteFrequencyData(entry.analyserData);
        let sum = 0;
        for (let i = 0; i < entry.analyserData.length; i++) sum += entry.analyserData[i];
        if (sum / entry.analyserData.length > 16) {
          speaking.push(entry.peerId);
        }
      }
    }
    const key = speaking.sort().join(',');
    if (key !== this.lastSpeakingKey) {
      this.lastSpeakingKey = key;
      this.callbacks.onSpeakingChange?.(speaking);
    }
  }
}
