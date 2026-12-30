import { useState, useEffect } from 'react';
import { Copy, RotateCcw, Users, Bot, Check } from 'lucide-react';
import { checkWinnerXO, getBestMoveXO, type BoardXO } from '../../games/tictactoe';
import { useSocket } from '../../hooks/useSocket';
import { playPoint, playTap, playWin } from '../../utils/soundFx';
import { triggerHaptic } from '../../utils/eitaa';

interface XoRoomView {
  code: string;
  board: BoardXO;
  turn: 'X' | 'O';
  scores: { X: number; O: number; draw: number };
  winner: 'X' | 'O' | 'draw' | null;
  winLine: number[] | null;
  players: Array<{ id: string; name: string; mark: 'X' | 'O' }>;
}

function AnimatedMark({ mark }: { mark: 'X' | 'O' | null }) {
  if (!mark) return null;
  if (mark === 'X') {
    return (
      <svg viewBox="0 0 64 64" className="w-14 h-14">
        <line x1="16" y1="16" x2="48" y2="48" stroke="currentColor" strokeWidth="7" strokeLinecap="round" className="animate-svg-draw" />
        <line x1="48" y1="16" x2="16" y2="48" stroke="currentColor" strokeWidth="7" strokeLinecap="round" className="animate-svg-draw" style={{ animationDelay: '70ms' }} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className="w-14 h-14">
      <circle cx="32" cy="32" r="18" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" className="animate-svg-draw" />
    </svg>
  );
}

export function GameXO({ initialRoomCode }: { initialRoomCode?: string }) {
  const [mode, setMode] = useState<'bot' | 'online'>(initialRoomCode ? 'online' : 'bot');
  const [difficulty, setDifficulty] = useState<'easy' | 'pro'>('pro');
  const [board, setBoard] = useState<BoardXO>(Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [scores, setScores] = useState({ X: 0, O: 0, draw: 0 });
  const result = checkWinnerXO(board);

  const [roomInput, setRoomInput] = useState(initialRoomCode || '');
  const [onlineRoom, setOnlineRoom] = useState<XoRoomView | null>(null);
  const [selfMark, setSelfMark] = useState<'X' | 'O' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const { send } = useSocket((msg) => {
    if (msg.type === 'xo:state') {
      setOnlineRoom(msg.room);
      setSelfMark(msg.selfMark);
      setError(null);
      if (msg.room.winner) playWin();
    } else if (msg.type === 'xo:error') {
      setError(msg.message);
    } else if (msg.type === 'xo:left') {
      setOnlineRoom(null);
      setSelfMark(null);
    }
  });

  useEffect(() => {
    if (initialRoomCode) {
      send({ type: 'xo:join', code: initialRoomCode });
    }
  }, [initialRoomCode, send]);

  useEffect(() => {
    if (mode !== 'bot' || result.winner || turn !== 'O') return;
    const t = window.setTimeout(() => {
      const empties = board.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
      const move =
        difficulty === 'easy' && Math.random() < 0.65
          ? empties[Math.floor(Math.random() * empties.length)]
          : getBestMoveXO(board, 'O');
      if (move >= 0) {
        const next = [...board];
        next[move] = 'O';
        setBoard(next);
        const res = checkWinnerXO(next);
        if (res.winner) {
          setScores((s) => ({ ...s, [res.winner!]: s[res.winner!] + 1 }));
          playPoint();
        } else {
          setTurn('X');
          playTap();
        }
      }
    }, 360);
    return () => window.clearTimeout(t);
  }, [board, difficulty, mode, result.winner, turn]);

  const handleBotClick = (idx: number) => {
    if (result.winner || turn !== 'X' || board[idx] !== null) return;
    triggerHaptic('light');
    playTap();
    const next = [...board];
    next[idx] = 'X';
    setBoard(next);
    const res = checkWinnerXO(next);
    if (res.winner) {
      setScores((s) => ({ ...s, [res.winner!]: s[res.winner!] + 1 }));
      playWin();
    } else {
      setTurn('O');
    }
  };

  const resetBot = () => {
    setBoard(Array(9).fill(null));
    setTurn('X');
  };

  const copyInvite = () => {
    if (!onlineRoom) return;
    const url = `${window.location.origin}?tgWebAppStartParam=xo_${onlineRoom.code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const activeBoard = mode === 'online' ? onlineRoom?.board || Array(9).fill(null) : board;
  const activeWinLine = mode === 'online' ? onlineRoom?.winLine : result.line;
  const activeWinner = mode === 'online' ? onlineRoom?.winner : result.winner;
  const activeScores = mode === 'online' && onlineRoom ? onlineRoom.scores : scores;

  return (
    <div className="min-h-full bg-[radial-gradient(ellipse_at_top_right,_rgba(56,189,248,0.16),_transparent_48%),radial-gradient(ellipse_at_bottom_left,_rgba(244,63,94,0.14),_transparent_48%),#050811] text-white flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-5 animate-calm-fade">
        {/* Versus Arena Header */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-mono-num tracking-widest text-cyan-300/80 uppercase">VERSUS ARENA</div>
            <h2 className="text-xl font-extrabold tracking-tight">دوئل دوز (XO)</h2>
          </div>
          <div className="inline-flex p-1 rounded-full bg-white/[0.06] border border-white/10">
            <button
              onClick={() => setMode('bot')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                mode === 'bot' ? 'bg-cyan-400 text-slate-950 shadow-sm' : 'text-white/65 hover:text-white'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>با ربات</span>
            </button>
            <button
              onClick={() => setMode('online')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                mode === 'online' ? 'bg-gradient-to-l from-cyan-400 to-rose-400 text-slate-950 shadow-sm' : 'text-white/65 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>دوئل آنلاین</span>
            </button>
          </div>
        </div>

        {mode === 'bot' && (
          <div className="flex items-center justify-between text-xs px-1">
            <span className="text-white/55">سطح هوش مصنوعی حریف</span>
            <div className="inline-flex gap-1.5">
              <button
                onClick={() => setDifficulty('easy')}
                className={`px-3 py-1 rounded-full font-medium transition-all ${
                  difficulty === 'easy' ? 'bg-white/20 text-white' : 'bg-white/[0.05] text-white/55 hover:text-white'
                }`}
              >
                آسان
              </button>
              <button
                onClick={() => setDifficulty('pro')}
                className={`px-3 py-1 rounded-full font-medium transition-all ${
                  difficulty === 'pro' ? 'bg-cyan-400/25 text-cyan-200 border border-cyan-300/35' : 'bg-white/[0.05] text-white/55 hover:text-white'
                }`}
              >
                حرفه‌ای
              </button>
            </div>
          </div>
        )}

        {mode === 'online' && !onlineRoom && (
          <div className="rounded-[28px] bg-white/[0.045] backdrop-blur-xl border border-white/[0.12] p-6 space-y-5 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
            <div className="flex items-center justify-center gap-5 py-2" dir="ltr">
              <div className="w-14 h-14 rounded-2xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300 font-black text-2xl">
                X
              </div>
              <span className="text-xs font-mono-num font-bold tracking-widest text-white/40">VS</span>
              <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-400/35 flex items-center justify-center text-rose-300 font-black text-2xl">
                O
              </div>
            </div>
            <p className="text-xs text-white/65 text-center leading-relaxed">
              یک دوئل دو نفره بسازید و کد اتاق را برای حریف بفرستید، یا مستقیم وارد زمین مسابقه شوید.
            </p>
            <button
              onClick={() => send({ type: 'xo:create' })}
              className="w-full py-3 rounded-2xl bg-gradient-to-l from-cyan-400 to-sky-500 hover:brightness-110 text-slate-950 font-extrabold text-sm transition-all active:scale-[0.985] shadow-[0_10px_28px_rgba(56,189,248,0.28)]"
            >
              ایجاد زمین دوئل جدید
            </button>
            <div className="flex items-center gap-2 pt-1">
              <input
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                placeholder="کد اتاق (AB42)"
                maxLength={6}
                dir="ltr"
                className="flex-1 px-4 py-2.5 rounded-2xl bg-black/35 border border-white/12 text-sm font-mono-num uppercase text-center tracking-widest focus:outline-none focus:border-cyan-400/50"
              />
              <button
                onClick={() => send({ type: 'xo:join', code: roomInput })}
                className="px-5 py-2.5 rounded-2xl bg-white text-slate-950 text-sm font-bold hover:bg-white/90 active:scale-95 transition-all"
              >
                ورود
              </button>
            </div>
            {error && <div className="text-xs text-rose-300 text-center">{error}</div>}
          </div>
        )}

        {(mode === 'bot' || onlineRoom) && (
          <>
            {mode === 'online' && onlineRoom && (
              <div className="rounded-2xl bg-white/[0.05] border border-white/10 px-4 py-3 flex items-center justify-between gap-2 text-xs">
                <div className="text-white/80">
                  کد زمین: <strong className="font-mono-num text-cyan-300 text-sm">{onlineRoom.code}</strong> · نقش:{' '}
                  <strong className={selfMark === 'X' ? 'text-cyan-300' : 'text-rose-300'}>{selfMark}</strong> ({onlineRoom.players.length}/۲)
                </div>
                <div className="flex items-center gap-1.5">
                  <button onClick={copyInvite} className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 inline-flex items-center gap-1 transition-colors">
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>کپی لینک</span>
                  </button>
                  <button onClick={() => send({ type: 'xo:leave' })} className="px-2.5 py-1.5 rounded-xl text-rose-300 hover:bg-rose-500/15 transition-colors">
                    خروج
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5 font-num text-center text-xs">
              <div className="rounded-2xl bg-cyan-500/[0.08] border border-cyan-400/25 py-2.5">
                <div className="text-cyan-300 font-bold text-[11px]">X</div>
                <div className="text-xl font-extrabold">{activeScores.X}</div>
              </div>
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 py-2.5">
                <div className="text-white/55 font-medium text-[11px]">مساوی</div>
                <div className="text-xl font-extrabold">{activeScores.draw}</div>
              </div>
              <div className="rounded-2xl bg-rose-500/[0.08] border border-rose-400/25 py-2.5">
                <div className="text-rose-300 font-bold text-[11px]">O</div>
                <div className="text-xl font-extrabold">{activeScores.O}</div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3" dir="ltr">
              {activeBoard.map((cell, idx) => {
                const isWin = activeWinLine?.includes(idx);
                return (
                  <button
                    key={idx}
                    onClick={() =>
                      mode === 'bot' ? handleBotClick(idx) : send({ type: 'xo:move', index: idx })
                    }
                    className={`aspect-square rounded-[24px] flex items-center justify-center transition-all duration-200 active:scale-95 border ${
                      isWin
                        ? 'bg-emerald-500/20 border-emerald-400 scale-[1.03] shadow-[0_0_28px_rgba(16,185,129,0.3)]'
                        : 'bg-white/[0.045] border-white/10 hover:bg-white/[0.09] hover:border-white/25'
                    } ${cell === 'X' ? 'text-cyan-300' : 'text-rose-400'}`}
                  >
                    <AnimatedMark mark={cell} />
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="text-sm font-medium text-white/85">
                {activeWinner
                  ? activeWinner === 'draw'
                    ? 'بازی مساوی شد!'
                    : `برنده: ${activeWinner}`
                  : mode === 'online'
                    ? onlineRoom && onlineRoom.players.length < 2
                      ? 'در انتظار پیوستن حریف...'
                      : `نوبت: ${onlineRoom?.turn}`
                    : turn === 'X'
                      ? 'نوبت شما (X)'
                      : 'در حال فکر کردن ربات...'}
              </div>
              <button
                onClick={() => (mode === 'bot' ? resetBot() : send({ type: 'xo:rematch' }))}
                className="px-4 py-2 rounded-full bg-white text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-white/90 active:scale-95 transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>دور جدید</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
