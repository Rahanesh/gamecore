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
    <div className="min-h-full bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold">دوز آنلاین (XO)</h2>
          <div className="inline-flex p-1 rounded-xl bg-slate-200 dark:bg-slate-900">
            <button
              onClick={() => setMode('bot')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${
                mode === 'bot' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>با ربات</span>
            </button>
            <button
              onClick={() => setMode('online')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${
                mode === 'online' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>آنلاین</span>
            </button>
          </div>
        </div>

        {mode === 'bot' && (
          <div className="flex items-center justify-end gap-2 text-xs">
            <span className="text-slate-500">سطح ربات:</span>
            <button
              onClick={() => setDifficulty('easy')}
              className={`px-2.5 py-1 rounded-lg ${difficulty === 'easy' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'}`}
            >
              آسان
            </button>
            <button
              onClick={() => setDifficulty('pro')}
              className={`px-2.5 py-1 rounded-lg ${difficulty === 'pro' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'}`}
            >
              حرفه‌ای
            </button>
          </div>
        )}

        {mode === 'online' && !onlineRoom && (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              اتاق جدید بسازید و کد را برای دوست خود بفرستید، یا وارد یک اتاق شوید.
            </p>
            <button
              onClick={() => send({ type: 'xo:create' })}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm"
            >
              ساخت اتاق آنلاین
            </button>
            <div className="flex items-center gap-2">
              <input
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                placeholder="کد اتاق (مثلاً AB42)"
                maxLength={6}
                dir="ltr"
                className="flex-1 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-mono-num uppercase focus:outline-none"
              />
              <button
                onClick={() => send({ type: 'xo:join', code: roomInput })}
                className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold"
              >
                ورود
              </button>
            </div>
            {error && <div className="text-xs text-rose-500">{error}</div>}
          </div>
        )}

        {(mode === 'bot' || onlineRoom) && (
          <>
            {mode === 'online' && onlineRoom && (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  کد اتاق: <strong className="font-mono-num text-sm">{onlineRoom.code}</strong> · نقش شما:{' '}
                  <strong>{selfMark}</strong> ({onlineRoom.players.length}/۲ بازیکن)
                </div>
                <div className="flex items-center gap-1.5">
                  <button onClick={copyInvite} className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 inline-flex items-center gap-1">
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>کپی لینک</span>
                  </button>
                  <button onClick={() => send({ type: 'xo:leave' })} className="px-2.5 py-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30">
                    خروج
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 font-num text-center text-xs">
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 py-2">
                <div className="text-blue-600 dark:text-blue-400 font-bold">X</div>
                <div className="text-lg font-bold">{activeScores.X}</div>
              </div>
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 py-2">
                <div className="text-slate-500 font-medium">مساوی</div>
                <div className="text-lg font-bold">{activeScores.draw}</div>
              </div>
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 py-2">
                <div className="text-rose-500 font-bold">O</div>
                <div className="text-lg font-bold">{activeScores.O}</div>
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
                    className={`aspect-square rounded-2xl flex items-center justify-center transition-all active:scale-95 border shadow-sm ${
                      isWin
                        ? 'bg-emerald-500/20 border-emerald-500 scale-[1.03]'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                    } ${cell === 'X' ? 'text-blue-600 dark:text-blue-400' : 'text-rose-500'}`}
                  >
                    <AnimatedMark mark={cell} />
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between">
              <div className="text-sm font-medium">
                {activeWinner
                  ? activeWinner === 'draw'
                    ? 'بازی مساوی شد!'
                    : `برنده: ${activeWinner}`
                  : mode === 'online'
                    ? onlineRoom && onlineRoom.players.length < 2
                      ? 'در انتظار پیوستن بازیکن دوم...'
                      : `نوبت: ${onlineRoom?.turn}`
                    : turn === 'X'
                      ? 'نوبت شما (X)'
                      : 'در حال فکر کردن ربات...'}
              </div>
              <button
                onClick={() => (mode === 'bot' ? resetBot() : send({ type: 'xo:rematch' }))}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5"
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
