import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Headphones,
  LogOut,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Play,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Users,
  Vote,
  X,
} from 'lucide-react';
import { GENERATED_ASSETS } from '../../data/assets';
import { SPY_PACKS } from '../../data/spyLocations';
import { useSocket } from '../../hooks/useSocket';
import { playChatPing, playPoint, playTap, playWin } from '../../utils/soundFx';
import { triggerHaptic } from '../../utils/eitaa';

interface PublicRoom {
  code: string;
  title: string;
  playerCount: number;
  phase: 'lobby' | 'playing' | 'voting' | 'ended';
  pack: string;
  spyCount: number;
  voiceCount: number;
}

interface SpyPlayerView {
  id: string;
  name: string;
  avatarColor: string;
  isHost: boolean;
  voiceJoined: boolean;
  isMuted: boolean;
  isSpeaking: boolean;
  hasVoted: boolean;
  isSpy?: boolean;
  role?: string;
}

interface SpyMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  timestamp: number;
  kind: 'chat' | 'system';
}

interface SpyRoomState {
  code: string;
  title: string;
  hostId: string;
  phase: 'lobby' | 'playing' | 'voting' | 'ended';
  spyCount: number;
  durationSec: number;
  pack: 'all' | 'public' | 'travel' | 'iran' | 'work';
  roundNumber: number;
  startedAt: number | null;
  endsAt: number | null;
  players: SpyPlayerView[];
  messages: SpyMessage[];
  voteCounts: Record<string, number>;
  result: {
    winner: 'spy' | 'citizens';
    reason: string;
    spyNames: string[];
    spyIds: string[];
    locationName: string;
    guessedLocationName?: string;
    accusedName?: string;
  } | null;
  self: {
    id: string;
    name: string;
    isHost: boolean;
    isSpy: boolean;
    role: string | null;
    locationId: string | null;
    locationName: string | null;
    voteTarget: string | null;
    voiceJoined: boolean;
    isMuted: boolean;
  } | null;
  packLocations: Array<{ id: string; name: string; pack: string }>;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

interface SpyOnlineAppProps {
  playerName: string;
  onChangePlayerName: (name: string) => void;
  initialRoomCode?: string;
  onVoiceStatusChange?: (active: boolean, roomCode?: string) => void;
}

export function SpyOnlineApp({
  playerName,
  onChangePlayerName,
  initialRoomCode,
  onVoiceStatusChange,
}: SpyOnlineAppProps) {
  const [rooms, setRooms] = useState<PublicRoom[]>([]);
  const [room, setRoom] = useState<SpyRoomState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState(initialRoomCode || '');
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [newPack, setNewPack] = useState<'all' | 'public' | 'travel' | 'iran' | 'work'>('iran');
  const [newDuration, setNewDuration] = useState(300);
  const [newSpyCount, setNewSpyCount] = useState(1);

  const [chatText, setChatText] = useState('');
  const [roleRevealed, setRoleRevealed] = useState(false);
  const [crossedIds, setCrossedIds] = useState<string[]>([]);
  const [showGuessModal, setShowGuessModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'game' | 'chat' | 'places'>('game');
  const [copied, setCopied] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);

  // Real WebRTC Voice Chat state
  const [voiceActive, setVoiceActive] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const vadTimerRef = useRef<number | null>(null);
  const vadCtxRef = useRef<AudioContext | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const prevMsgLenRef = useRef(0);
  const roomRef = useRef<SpyRoomState | null>(null);
  roomRef.current = room;

  const sendRef = useRef<(payload: Record<string, unknown>) => void>(() => {});

  const cleanupPeer = useCallback((peerId: string) => {
    const pc = peersRef.current.get(peerId);
    if (pc) {
      try { pc.close(); } catch {}
      peersRef.current.delete(peerId);
    }
    const audio = audioElsRef.current.get(peerId);
    if (audio) {
      audio.srcObject = null;
      audio.remove();
      audioElsRef.current.delete(peerId);
    }
  }, []);

  const stopVoice = useCallback((notifyServer = true) => {
    if (vadTimerRef.current !== null) {
      window.clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (vadCtxRef.current) {
      vadCtxRef.current.close().catch(() => {});
      vadCtxRef.current = null;
    }
    for (const peerId of Array.from(peersRef.current.keys())) {
      cleanupPeer(peerId);
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    setVoiceActive(false);
    setMicMuted(false);
    onVoiceStatusChange?.(false);
    if (notifyServer) {
      sendRef.current({ type: 'spy:voice_leave' });
    }
  }, [cleanupPeer, onVoiceStatusChange]);

  const createPeerConnection = useCallback(
    (peerId: string, initiator: boolean) => {
      let pc = peersRef.current.get(peerId);
      if (pc) return pc;
      pc = new RTCPeerConnection(RTC_CONFIG);
      peersRef.current.set(peerId, pc);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          sendRef.current({
            type: 'webrtc:ice',
            targetId: peerId,
            data: e.candidate,
          });
        }
      };

      pc.ontrack = (e) => {
        const stream = e.streams[0];
        if (!stream) return;
        let audio = audioElsRef.current.get(peerId);
        if (!audio) {
          audio = document.createElement('audio');
          audio.autoplay = true;
          document.body.appendChild(audio);
          audioElsRef.current.set(peerId, audio);
        }
        audio.srcObject = stream;
        audio.muted = deafened;
      };

      pc.onconnectionstatechange = () => {
        if (pc?.connectionState === 'failed' || pc?.connectionState === 'closed') {
          cleanupPeer(peerId);
        }
      };

      if (initiator) {
        pc.createOffer()
          .then((offer) => pc!.setLocalDescription(offer).then(() => offer))
          .then((offer) => {
            sendRef.current({ type: 'webrtc:offer', targetId: peerId, data: offer });
          })
          .catch(() => {});
      }

      return pc;
    },
    [cleanupPeer, deafened]
  );

  const { status, send } = useSocket(async (msg) => {
    switch (msg.type) {
      case 'welcome':
        if (Array.isArray(msg.rooms)) setRooms(msg.rooms);
        if (playerName) sendRef.current({ type: 'profile:update', name: playerName });
        break;
      case 'spy:rooms':
        if (Array.isArray(msg.rooms)) setRooms(msg.rooms);
        break;
      case 'spy:state': {
        const nextRoom = msg.room as SpyRoomState;
        setError(null);
        const prevPhase = roomRef.current?.phase;
        setRoom(nextRoom);
        if (prevPhase !== nextRoom.phase) {
          if (nextRoom.phase === 'playing') {
            setRoleRevealed(false);
            setCrossedIds([]);
            playPoint();
          } else if (nextRoom.phase === 'ended') {
            playWin();
            setShowGuessModal(false);
          }
        }
        if (nextRoom.messages.length > prevMsgLenRef.current) {
          const last = nextRoom.messages[nextRoom.messages.length - 1];
          if (last && last.kind === 'chat' && last.senderId !== nextRoom.self?.id) {
            playChatPing();
          }
        }
        prevMsgLenRef.current = nextRoom.messages.length;
        break;
      }
      case 'spy:left':
        stopVoice(false);
        setRoom(null);
        setCrossedIds([]);
        setRoleRevealed(false);
        break;
      case 'spy:error':
        setError(String(msg.message || 'خطا در اتصال به اتاق.'));
        break;
      case 'voice:peers': {
        const peers = (msg.peers || []) as string[];
        for (const peerId of peers) {
          createPeerConnection(peerId, true);
        }
        break;
      }
      case 'voice:peer_joined':
        // The newcomer creates offers to existing peers; we wait for offer
        break;
      case 'voice:peer_left':
        cleanupPeer(String(msg.peerId));
        break;
      case 'webrtc:offer': {
        const fromId = String(msg.fromId);
        const pc = createPeerConnection(fromId, false);
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.data));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendRef.current({ type: 'webrtc:answer', targetId: fromId, data: answer });
        } catch {}
        break;
      }
      case 'webrtc:answer': {
        const pc = peersRef.current.get(String(msg.fromId));
        if (pc && pc.signalingState !== 'stable') {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(msg.data));
          } catch {}
        }
        break;
      }
      case 'webrtc:ice': {
        const pc = peersRef.current.get(String(msg.fromId));
        if (pc && msg.data) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(msg.data));
          } catch {}
        }
        break;
      }
    }
  });
  sendRef.current = send;

  // Cleanup voice on unmount
  useEffect(() => {
    return () => {
      stopVoice(true);
    };
  }, [stopVoice]);

  // Sync deafened state to remote audio tags
  useEffect(() => {
    for (const audio of audioElsRef.current.values()) {
      audio.muted = deafened;
    }
  }, [deafened]);

  // Join initial room from Eitaa start_param if provided
  useEffect(() => {
    if (initialRoomCode) {
      send({ type: 'spy:join', code: initialRoomCode, name: playerName });
    } else {
      send({ type: 'spy:list_rooms' });
    }
  }, [initialRoomCode, playerName, send]);

  // Round countdown timer
  useEffect(() => {
    if (!room?.endsAt || (room.phase !== 'playing' && room.phase !== 'voting')) {
      setTimeLeft(0);
      return;
    }
    const update = () => {
      setTimeLeft(Math.max(0, Math.ceil((room.endsAt! - Date.now()) / 1000)));
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [room?.endsAt, room?.phase]);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room?.messages.length]);

  const startVoice = async () => {
    setVoiceError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError('مرورگر یا محیط فعلی از میکروفون زنده پشتیبانی نمی‌کند.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      localStreamRef.current = stream;
      setVoiceActive(true);
      setMicMuted(false);
      onVoiceStatusChange?.(true, room?.code);
      send({ type: 'spy:voice_join', isMuted: false });

      // Live speaking detection via Web Audio AnalyserNode
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        const ctx = new Ctx();
        vadCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const buf = new Uint8Array(analyser.frequencyBinCount);
        let lastSpeaking = false;
        vadTimerRef.current = window.setInterval(() => {
          const track = stream.getAudioTracks()[0];
          if (!track || !track.enabled) {
            if (lastSpeaking) {
              lastSpeaking = false;
              sendRef.current({ type: 'spy:voice_speaking', speaking: false });
            }
            return;
          }
          analyser.getByteFrequencyData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) sum += buf[i];
          const avg = sum / buf.length;
          const speaking = avg > 22;
          if (speaking !== lastSpeaking) {
            lastSpeaking = speaking;
            sendRef.current({ type: 'spy:voice_speaking', speaking });
          }
        }, 200);
      }
      triggerHaptic('success');
    } catch {
      setVoiceError('دسترسی به میکروفون رد شد. لطفاً مجوز میکروفون را در تنظیمات مرورگر یا ایتا فعال کنید.');
    }
  };

  const toggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => (t.enabled = !next));
    }
    send({ type: 'spy:voice_mute', isMuted: next });
    triggerHaptic('select');
  };

  const createRoom = () => {
    playTap();
    triggerHaptic('medium');
    send({
      type: 'spy:create',
      name: playerName.trim() || 'بازیکن',
      title: newRoomTitle.trim() || undefined,
      pack: newPack,
      durationSec: newDuration,
      spyCount: newSpyCount,
    });
  };

  const joinByCode = (code: string) => {
    if (!code.trim()) {
      setError('لطفاً کد اتاق را وارد کنید.');
      return;
    }
    playTap();
    send({ type: 'spy:join', code: code.trim().toUpperCase(), name: playerName.trim() || 'بازیکن' });
  };

  const sendChat = (e?: React.FormEvent) => {
    e?.preventDefault();
    const txt = chatText.trim();
    if (!txt) return;
    send({
      type: 'spy:chat',
      id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text: txt,
    });
    setChatText('');
  };

  const copyInviteLink = () => {
    if (!room) return;
    const url = `${window.location.origin}?tgWebAppStartParam=spy_${room.code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    triggerHaptic('success');
    setTimeout(() => setCopied(false), 1800);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const reasonText = useMemo(() => {
    if (!room?.result) return '';
    switch (room.result.reason) {
      case 'spy_caught':
        return `بازیکنان به‌درستی ${room.result.accusedName || 'جاسوس'} را شناسایی کردند!`;
      case 'wrong_accusal':
        return `${room.result.accusedName || 'شهروند'} بی‌گناه بود و جاسوس فرار کرد!`;
      case 'no_consensus':
        return 'رای‌گیری به نتیجه مشخصی نرسید و جاسوس پیروز شد.';
      case 'spy_guessed':
        return `جاسوس مکان واقعی (${room.result.locationName}) را درست حدس زد!`;
      case 'spy_failed_guess':
        return `جاسوس مکان را اشتباه حدس زد (${room.result.guessedLocationName}).`;
      case 'time_up':
        return 'زمان تمام شد و جاسوس ناشناس باقی ماند!';
      default:
        return '';
    }
  }, [room?.result]);

  // ---------------------------------------------------------------------------
  // VIEW 1: Lobby Browser / Create / Join
  // ---------------------------------------------------------------------------
  if (!room) {
    return (
      <div className="min-h-full bg-slate-950 text-white p-4 sm:p-6">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Key-art banner */}
          <div className="relative rounded-3xl overflow-hidden border border-amber-400/20 min-h-[200px] sm:min-h-[230px] flex items-end">
            <img
              src={GENERATED_ASSETS.spyKeyArt}
              alt="جاسوس آنلاین"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-l from-slate-950/95 via-slate-950/70 to-transparent" />
            <div className="relative p-5 sm:p-7 max-w-xl space-y-2">
              <div className="flex items-center gap-2 text-xs text-amber-300 font-medium">
                <ShieldAlert className="w-4 h-4" />
                <span>اتاق‌های آنلاین زنده</span>
                <span aria-hidden="true">·</span>
                <span>چت متنی و ویس WebRTC</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold">بازی جاسوس آنلاین</h2>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                همه بازیکنان یک مکان مخفی می‌دانند جز جاسوس. با پرسش‌های هوشمندانه، چت زنده و گفت‌وگوی صوتی جاسوس را پیدا کنید.
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-2xl bg-rose-500/15 border border-rose-500/30 px-4 py-3 text-sm text-rose-200 flex items-center justify-between">
              <span>{error}</span>
              <button onClick={() => setError(null)} aria-label="بستن خطا">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Create Room Panel */}
            <section className="lg:col-span-5 rounded-3xl bg-slate-900 border border-white/10 p-5 space-y-4">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Plus className="w-5 h-5 text-amber-400" />
                <span>ساخت اتاق جدید</span>
              </h3>

              <div className="space-y-3">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">نام نمایشی شما</label>
                  <input
                    value={playerName}
                    onChange={(e) => {
                      onChangePlayerName(e.target.value);
                      send({ type: 'profile:update', name: e.target.value });
                    }}
                    maxLength={24}
                    placeholder="مثلاً علی رضایی"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                  />
                </div>

                <div>
                  <label className="text-xs text-slate-400 block mb-1">نام اتاق (اختیاری)</label>
                  <input
                    value={newRoomTitle}
                    onChange={(e) => setNewRoomTitle(e.target.value)}
                    maxLength={30}
                    placeholder="مثلاً دورهمی شبانه"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                  />
                </div>

                <div>
                  <label className="text-xs text-slate-400 block mb-1">بسته مکان‌ها</label>
                  <select
                    value={newPack}
                    onChange={(e) => setNewPack(e.target.value as typeof newPack)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-sm focus:outline-none"
                  >
                    {SPY_PACKS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">تعداد جاسوس</label>
                    <select
                      value={newSpyCount}
                      onChange={(e) => setNewSpyCount(Number(e.target.value))}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-sm"
                    >
                      <option value={1}>۱ جاسوس</option>
                      <option value={2}>۲ جاسوس</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">زمان دور</label>
                    <select
                      value={newDuration}
                      onChange={(e) => setNewDuration(Number(e.target.value))}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-sm"
                    >
                      <option value={180}>۳ دقیقه</option>
                      <option value={300}>۵ دقیقه</option>
                      <option value={480}>۸ دقیقه</option>
                    </select>
                  </div>
                </div>

                <button
                  onClick={createRoom}
                  disabled={status !== 'open'}
                  className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-bold text-sm transition-colors"
                >
                  ساخت و ورود به اتاق
                </button>
              </div>
            </section>

            {/* Join by Code & Active Rooms */}
            <section className="lg:col-span-7 space-y-4">
              <div className="rounded-3xl bg-slate-900 border border-white/10 p-5 space-y-3">
                <h3 className="text-base font-bold">ورود با کد اتاق</h3>
                <div className="flex items-center gap-2">
                  <input
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    maxLength={6}
                    dir="ltr"
                    placeholder="ABCD"
                    className="flex-1 px-4 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-base font-mono-num uppercase tracking-widest focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                  />
                  <button
                    onClick={() => joinByCode(joinCode)}
                    className="px-5 py-2.5 rounded-xl bg-white text-slate-950 font-bold text-sm shrink-0 hover:bg-slate-200 transition-colors"
                  >
                    ورود به اتاق
                  </button>
                </div>
              </div>

              <div className="rounded-3xl bg-slate-900 border border-white/10 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold flex items-center gap-2">
                    <Users className="w-4 h-4 text-sky-400" />
                    <span>اتاق‌های فعال ({rooms.length})</span>
                  </h3>
                  <button
                    onClick={() => send({ type: 'spy:list_rooms' })}
                    aria-label="بروزرسانی اتاق‌ها"
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>

                {rooms.length === 0 ? (
                  <div className="py-10 text-center text-sm text-slate-400">
                    هنوز اتاق فعالی ساخته نشده است. اولین اتاق را بسازید و لینک دعوت را برای دوستانتان در ایتا بفرستید!
                  </div>
                ) : (
                  <div className="divide-y divide-white/10">
                    {rooms.map((r) => (
                      <div key={r.code} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm flex items-center gap-2">
                            <span className="truncate">{r.title}</span>
                            <span className="font-mono-num text-xs text-amber-300">{r.code}</span>
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {r.playerCount} بازیکن · {r.voiceCount} در ویس ·{' '}
                            {r.phase === 'lobby' ? 'در لابی' : r.phase === 'ended' ? 'پایان دور' : 'در حال بازی'}
                          </div>
                        </div>
                        <button
                          onClick={() => joinByCode(r.code)}
                          className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold shrink-0"
                        >
                          پیوستن
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // VIEW 2: Active Room (Lobby / Playing / Voting / Results) + Live Chat + Voice
  // ---------------------------------------------------------------------------
  const self = room.self;
  const isHost = Boolean(self?.isHost);
  const canGuess = Boolean(self?.isSpy && (room.phase === 'playing' || room.phase === 'voting'));

  return (
    <div className="h-full bg-slate-950 text-white flex flex-col overflow-hidden">
      {/* Top Room Header */}
      <div className="px-4 py-3 border-b border-white/10 bg-slate-900/90 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="px-3 py-1 rounded-lg bg-amber-400/15 border border-amber-400/30 font-mono-num font-bold text-amber-300 text-sm">
            {room.code}
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-sm sm:text-base truncate">{room.title}</h2>
            <div className="text-[11px] text-slate-400 flex items-center gap-2 font-num">
              <span>{room.players.length} بازیکن</span>
              <span aria-hidden="true">·</span>
              <span>
                {room.phase === 'lobby'
                  ? 'در انتظار شروع'
                  : room.phase === 'playing'
                    ? `دور ${room.roundNumber}`
                    : room.phase === 'voting'
                      ? 'رای‌گیری فعال'
                      : 'نتیجه دور'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {timeLeft > 0 && (room.phase === 'playing' || room.phase === 'voting') && (
            <div
              className={`px-3 py-1.5 rounded-xl font-mono-num font-bold text-sm flex items-center gap-1.5 ${
                timeLeft <= 30 ? 'bg-rose-500/20 text-rose-300' : 'bg-white/10 text-white'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{formatTimer(timeLeft)}</span>
            </div>
          )}
          <button
            onClick={copyInviteLink}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium inline-flex items-center gap-1.5"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'کپی شد' : 'دعوت'}</span>
          </button>
          <button
            onClick={() => send({ type: 'spy:leave' })}
            aria-label="خروج از اتاق"
            className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-medium inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">خروج</span>
          </button>
        </div>
      </div>

      {/* Live Voice Chat Bar */}
      <div className="px-4 py-2.5 border-b border-white/10 bg-slate-900/50 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {!voiceActive ? (
            <button
              onClick={startVoice}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <Mic className="w-4 h-4" />
              <span>ورود به ویس زنده</span>
            </button>
          ) : (
            <>
              <button
                onClick={toggleMic}
                className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                  micMuted ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'
                }`}
              >
                {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{micMuted ? 'میکروفون بسته' : 'میکروفون باز'}</span>
              </button>
              <button
                onClick={() => setDeafened((d) => !d)}
                aria-label="بی‌صدا کردن خروجی"
                className={`p-2 rounded-xl text-xs ${
                  deafened ? 'bg-amber-500/25 text-amber-300' : 'bg-white/10 text-slate-200'
                }`}
              >
                <Headphones className="w-4 h-4" />
              </button>
              <button
                onClick={() => stopVoice(true)}
                aria-label="خروج از ویس"
                className="p-2 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
              >
                <PhoneOff className="w-4 h-4" />
              </button>
            </>
          )}

          {/* Voice participants pills */}
          <div className="flex items-center gap-1.5 pr-1">
            {room.players
              .filter((p) => p.voiceJoined)
              .map((p) => (
                <div
                  key={p.id}
                  className={`flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-full text-[11px] bg-white/10 ${
                    p.isSpeaking ? 'ring-2 ring-emerald-400' : ''
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center font-bold text-white text-[10px]"
                    style={{ backgroundColor: p.avatarColor }}
                  >
                    {p.name.slice(0, 1)}
                  </span>
                  <span className="max-w-[70px] truncate">{p.name}</span>
                  {p.isMuted && <MicOff className="w-3 h-3 text-rose-400" />}
                </div>
              ))}
          </div>
        </div>
        {voiceError && <div className="text-[11px] text-rose-300">{voiceError}</div>}
      </div>

      {/* Mobile Tab Switcher */}
      <div className="lg:hidden grid grid-cols-3 border-b border-white/10 bg-slate-900/40 text-xs font-medium">
        <button
          onClick={() => setActiveTab('game')}
          className={`py-2.5 flex items-center justify-center gap-1.5 ${activeTab === 'game' ? 'text-amber-300 border-b-2 border-amber-400' : 'text-slate-400'}`}
        >
          <ShieldAlert className="w-4 h-4" />
          <span>بازی</span>
        </button>
        <button
          onClick={() => setActiveTab('chat')}
          className={`py-2.5 flex items-center justify-center gap-1.5 ${activeTab === 'chat' ? 'text-amber-300 border-b-2 border-amber-400' : 'text-slate-400'}`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>چت ({room.messages.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('places')}
          className={`py-2.5 flex items-center justify-center gap-1.5 ${activeTab === 'places' ? 'text-amber-300 border-b-2 border-amber-400' : 'text-slate-400'}`}
        >
          <MapPin className="w-4 h-4" />
          <span>مکان‌ها</span>
        </button>
      </div>

      {/* Main Content Split */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
        {/* Game Panel (Players + Secret Card + Voting + Results) */}
        <div
          className={`lg:col-span-7 overflow-y-auto os-scroll p-4 sm:p-5 space-y-5 ${
            activeTab !== 'game' ? 'hidden lg:block' : ''
          }`}
        >
          {/* Result Banner */}
          {room.phase === 'ended' && room.result && (
            <div
              className={`rounded-3xl p-5 border space-y-3 ${
                room.result.winner === 'citizens'
                  ? 'bg-emerald-500/15 border-emerald-400/35'
                  : 'bg-rose-500/15 border-rose-400/35'
              }`}
            >
              <div className="text-xl font-extrabold">
                {room.result.winner === 'citizens' ? 'شهروندان پیروز شدند!' : 'جاسوس پیروز شد!'}
              </div>
              <p className="text-sm text-slate-200">{reasonText}</p>
              <div className="text-xs text-slate-300 space-y-1">
                <div>مکان واقعی: <strong className="text-white">{room.result.locationName}</strong></div>
                <div>جاسوس‌ها: <strong className="text-amber-300">{room.result.spyNames.join('، ')}</strong></div>
              </div>
              {isHost && (
                <button
                  onClick={() => send({ type: 'spy:next_round' })}
                  className="px-4 py-2.5 rounded-xl bg-white text-slate-950 font-bold text-xs inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>بازگشت به لابی و دور جدید</span>
                </button>
              )}
            </div>
          )}

          {/* Secret Role Card (when playing or voting) */}
          {(room.phase === 'playing' || room.phase === 'voting') && self && (
            <button
              onClick={() => {
                triggerHaptic('light');
                setRoleRevealed((r) => !r);
              }}
              className={`w-full rounded-3xl p-6 text-center border transition-all ${
                !roleRevealed
                  ? 'bg-slate-900 border-white/15 hover:border-amber-400/40'
                  : self.isSpy
                    ? 'bg-rose-950/70 border-rose-400/50'
                    : 'bg-emerald-950/60 border-emerald-400/40'
              }`}
            >
              <div className="inline-flex items-center gap-1.5 text-xs text-slate-300 mb-2">
                {roleRevealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                <span>{roleRevealed ? 'برای مخفی‌کردن دوباره بزنید' : 'برای مشاهده مخفیانه نقش خود بزنید'}</span>
              </div>
              {roleRevealed ? (
                <div className="space-y-1.5">
                  <div className={`text-2xl sm:text-3xl font-extrabold ${self.isSpy ? 'text-rose-300' : 'text-emerald-300'}`}>
                    {self.isSpy ? 'شما جاسوس هستید!' : self.locationName}
                  </div>
                  <div className="text-sm text-slate-200">
                    {self.isSpy
                      ? 'مکان را نمی‌دانید! وانمود کنید می‌دانید و مکان واقعی را کشف کنید.'
                      : `نقش شما در این مکان: ${self.role}`}
                  </div>
                </div>
              ) : (
                <div className="text-xl font-bold text-amber-300 py-2">کارت نقش محرمانه</div>
              )}
            </button>
          )}

          {/* Phase Action Buttons */}
          {room.phase === 'lobby' && (
            <div className="rounded-3xl bg-slate-900 border border-white/10 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-semibold">تنظیمات بازی</span>
                <span className="text-xs text-slate-400">
                  {SPY_PACKS.find((p) => p.id === room.pack)?.label} · {room.spyCount} جاسوس ·{' '}
                  {Math.round(room.durationSec / 60)} دقیقه
                </span>
              </div>
              {isHost ? (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={room.pack}
                      onChange={(e) => send({ type: 'spy:update_settings', pack: e.target.value })}
                      className="px-2.5 py-2 rounded-xl bg-slate-800 text-xs"
                    >
                      {SPY_PACKS.map((p) => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                    <select
                      value={room.spyCount}
                      onChange={(e) => send({ type: 'spy:update_settings', spyCount: Number(e.target.value) })}
                      className="px-2.5 py-2 rounded-xl bg-slate-800 text-xs"
                    >
                      <option value={1}>۱ جاسوس</option>
                      <option value={2}>۲ جاسوس</option>
                    </select>
                    <select
                      value={room.durationSec}
                      onChange={(e) => send({ type: 'spy:update_settings', durationSec: Number(e.target.value) })}
                      className="px-2.5 py-2 rounded-xl bg-slate-800 text-xs"
                    >
                      <option value={180}>۳ دقیقه</option>
                      <option value={300}>۵ دقیقه</option>
                      <option value={480}>۸ دقیقه</option>
                    </select>
                  </div>
                  <button
                    onClick={() => send({ type: 'spy:start' })}
                    disabled={room.players.length < 2}
                    className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>
                      {room.players.length < 2
                        ? 'منتظر پیوستن حداقل یک بازیکن دیگر...'
                        : `شروع بازی با ${room.players.length} بازیکن`}
                    </span>
                  </button>
                </>
              ) : (
                <div className="text-xs text-slate-400">در انتظار شروع بازی توسط میزبان اتاق...</div>
              )}
              {error && <div className="text-xs text-rose-400">{error}</div>}
            </div>
          )}

          {(room.phase === 'playing' || room.phase === 'voting') && (
            <div className="flex flex-wrap items-center gap-2.5">
              {room.phase === 'playing' && (
                <button
                  onClick={() => send({ type: 'spy:start_vote' })}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  <Vote className="w-4 h-4" />
                  <span>اعلام رای‌گیری</span>
                </button>
              )}
              {canGuess && (
                <button
                  onClick={() => setShowGuessModal(true)}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  <MapPin className="w-4 h-4" />
                  <span>حدس مکان (ریسک جاسوس)</span>
                </button>
              )}
            </div>
          )}

          {/* Players Grid */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-400">بازیکنان حاضر در اتاق</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {room.players.map((p) => {
                const votesFor = room.voteCounts[p.id] || 0;
                const votedMe = self?.voteTarget === p.id;
                return (
                  <div
                    key={p.id}
                    className={`relative rounded-2xl p-3.5 bg-slate-900 border transition-all ${
                      p.isSpeaking
                        ? 'border-emerald-400 ring-2 ring-emerald-400/30'
                        : votedMe
                          ? 'border-amber-400'
                          : 'border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="relative">
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-white"
                          style={{ backgroundColor: p.avatarColor }}
                        >
                          {p.name.slice(0, 1)}
                        </div>
                        {p.isSpeaking && (
                          <span className="absolute inset-0 rounded-full border-2 border-emerald-400 animate-speaking-ring pointer-events-none" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold truncate flex items-center gap-1">
                          <span className="truncate">{p.name}</span>
                          {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {room.phase === 'ended'
                            ? p.isSpy
                              ? 'جاسوس'
                              : p.role
                            : p.voiceJoined
                              ? p.isMuted
                                ? 'ویس · بسته'
                                : 'ویس · فعال'
                              : 'در حال گفتگو'}
                        </div>
                      </div>
                    </div>

                    {room.phase === 'voting' && p.id !== self?.id && (
                      <button
                        onClick={() => send({ type: 'spy:vote', targetId: p.id })}
                        className={`mt-3 w-full py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          votedMe
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-white/10 hover:bg-white/20 text-white'
                        }`}
                      >
                        {votedMe ? 'رای شما ثبت شد' : `رای به ${p.name}`}
                      </button>
                    )}

                    {votesFor > 0 && (
                      <span className="absolute top-2 left-2 text-[11px] font-num font-bold text-amber-300">
                        {votesFor} رای
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {room.phase === 'voting' && (
              <button
                onClick={() => send({ type: 'spy:vote', targetId: 'skip' })}
                className={`px-4 py-2 rounded-xl text-xs font-medium ${
                  self?.voteTarget === 'skip'
                    ? 'bg-slate-600 text-white'
                    : 'bg-white/10 hover:bg-white/20 text-slate-300'
                }`}
              >
                رای ممتنع (عبور)
              </button>
            )}
          </div>

          {/* Desktop Locations Checklist */}
          <div className="hidden lg:block space-y-2.5 pt-2">
            <h3 className="text-xs font-semibold text-slate-400">
              دفترچه مکان‌ها (برای خط زدن مکان‌های مشکوک کلیک کنید)
            </h3>
            <div className="grid grid-cols-3 xl:grid-cols-4 gap-2">
              {room.packLocations.map((loc) => {
                const crossed = crossedIds.includes(loc.id);
                return (
                  <button
                    key={loc.id}
                    onClick={() =>
                      setCrossedIds((prev) =>
                        prev.includes(loc.id) ? prev.filter((x) => x !== loc.id) : [...prev, loc.id]
                      )
                    }
                    className={`px-3 py-2 rounded-xl text-xs text-right transition-colors border ${
                      crossed
                        ? 'bg-slate-900/40 border-white/5 text-slate-500 line-through'
                        : 'bg-slate-900 border-white/10 text-slate-200 hover:border-amber-400/40'
                    }`}
                  >
                    {loc.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Mobile Places Tab */}
        <div className={`lg:hidden overflow-y-auto p-4 ${activeTab !== 'places' ? 'hidden' : ''}`}>
          <p className="text-xs text-slate-400 mb-3">برای خط زدن مکان‌هایی که رد شده‌اند روی آن‌ها بزنید:</p>
          <div className="grid grid-cols-2 gap-2">
            {room.packLocations.map((loc) => {
              const crossed = crossedIds.includes(loc.id);
              return (
                <button
                  key={loc.id}
                  onClick={() =>
                    setCrossedIds((prev) =>
                      prev.includes(loc.id) ? prev.filter((x) => x !== loc.id) : [...prev, loc.id]
                    )
                  }
                  className={`px-3 py-2.5 rounded-xl text-xs text-right border ${
                    crossed
                      ? 'bg-slate-900/40 border-white/5 text-slate-500 line-through'
                      : 'bg-slate-900 border-white/10 text-slate-200'
                  }`}
                >
                  {loc.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Chat Column */}
        <aside
          className={`lg:col-span-5 border-t lg:border-t-0 lg:border-r border-white/10 bg-slate-900/60 flex flex-col min-h-[320px] lg:min-h-0 ${
            activeTab !== 'chat' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="px-4 py-3 border-b border-white/10 text-xs font-semibold text-slate-300 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-amber-400" />
            <span>چت زنده اتاق</span>
          </div>

          <div className="flex-1 overflow-y-auto os-scroll p-4 space-y-2.5">
            {room.messages.map((m) => {
              if (m.kind === 'system') {
                return (
                  <div key={m.id} className="text-center text-[11px] text-slate-400 py-1">
                    {m.text}
                  </div>
                );
              }
              const mine = m.senderId === self?.id;
              return (
                <div key={m.id} className={`flex flex-col ${mine ? 'items-start' : 'items-end'}`}>
                  <div className="text-[10px] text-slate-400 mb-0.5 px-1">
                    {m.senderName}
                  </div>
                  <div
                    className={`max-w-[85%] px-3.5 py-2 rounded-2xl text-sm leading-relaxed ${
                      mine
                        ? 'bg-amber-400 text-slate-950 font-medium rounded-tr-sm'
                        : 'bg-slate-800 text-slate-100 rounded-tl-sm'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={sendChat} className="p-3 border-t border-white/10 flex items-center gap-2">
            <input
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="پیام یا سوال خود را بنویسید..."
              aria-label="پیام چت بازی جاسوس"
              maxLength={260}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/40"
            />
            <button
              type="submit"
              aria-label="ارسال پیام"
              className="p-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </aside>
      </div>

      {/* Spy Guess Location Modal */}
      {showGuessModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowGuessModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-[82vh] overflow-y-auto os-scroll rounded-3xl bg-slate-900 border border-rose-400/30 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-rose-300">حدس مکان واقعی</h3>
                <p className="text-xs text-slate-400 mt-0.5">اگر درست حدس بزنید فوری برنده می‌شوید!</p>
              </div>
              <button onClick={() => setShowGuessModal(false)} aria-label="بستن">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {room.packLocations.map((loc) => (
                <button
                  key={loc.id}
                  onClick={() => send({ type: 'spy:guess', locationId: loc.id })}
                  className="p-3 rounded-xl bg-slate-800 hover:bg-rose-600 text-sm font-medium text-right transition-colors"
                >
                  {loc.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
