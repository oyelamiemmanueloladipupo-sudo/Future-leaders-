import React, { useState } from 'react';
import { Delete, X } from 'lucide-react';

interface CalculatorModalProps {
  onClose: () => void;
}

export const CalculatorModal: React.FC<CalculatorModalProps> = ({ onClose }) => {
  const [display, setDisplay] = useState('0');
  const [prev, setPrev] = useState<number | null>(null);
  const [op, setOp] = useState<string | null>(null);
  const [resetNext, setResetNext] = useState(false);

  const inputDigit = (digit: string) => {
    if (resetNext) {
      setDisplay(digit === '.' ? '0.' : digit);
      setResetNext(false);
      return;
    }
    if (digit === '.' && display.includes('.')) return;
    setDisplay((d) => (d === '0' && digit !== '.' ? digit : d + digit));
  };

  const applyOp = (nextOp: string) => {
    const current = Number(display);
    if (prev !== null && op && !resetNext) {
      const result = compute(prev, current, op);
      setDisplay(String(Number(result.toFixed(8))));
      setPrev(result);
    } else {
      setPrev(current);
    }
    setOp(nextOp);
    setResetNext(true);
  };

  const compute = (a: number, b: number, operator: string): number => {
    switch (operator) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': return b === 0 ? 0 : a / b;
      case '^': return Math.pow(a, b);
      default: return b;
    }
  };

  const handleEquals = () => {
    if (prev === null || !op) return;
    const result = compute(prev, Number(display), op);
    setDisplay(String(Number(result.toFixed(8))));
    setPrev(null);
    setOp(null);
    setResetNext(true);
  };

  const handleSqrt = () => {
    const val = Number(display);
    setDisplay(val < 0 ? '0' : String(Number(Math.sqrt(val).toFixed(8))));
    setResetNext(true);
  };

  const handleClear = () => {
    setDisplay('0');
    setPrev(null);
    setOp(null);
    setResetNext(false);
  };

  const handleBackspace = () => {
    if (resetNext) return;
    setDisplay((d) => (d.length <= 1 ? '0' : d.slice(0, -1)));
  };

  const btnBase =
    'h-11 rounded-xl font-mono text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center active:scale-[0.97]';
  const numBtn = `${btnBase} bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-white`;
  const opBtn = `${btnBase} bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/70 dark:hover:bg-blue-900/70 text-[#0B4DBB] dark:text-blue-300`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-xs rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
            CBT Calculator
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close calculator"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4">
          <div className="rounded-xl bg-slate-900 dark:bg-slate-950 px-4 py-3 text-right">
            <div className="text-[11px] font-mono text-slate-400 h-4">
              {prev !== null && op ? `${prev} ${op}` : ''}
            </div>
            <div className="text-2xl font-mono font-bold tabular-nums text-white truncate">
              {display}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-4 gap-2">
            <button type="button" onClick={handleClear} className={`${btnBase} bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300`}>
              C
            </button>
            <button type="button" onClick={handleSqrt} className={opBtn}>
              √
            </button>
            <button type="button" onClick={() => applyOp('^')} className={opBtn}>
              xʸ
            </button>
            <button type="button" onClick={handleBackspace} className={opBtn} aria-label="Backspace">
              <Delete className="w-4 h-4" />
            </button>

            {['7', '8', '9'].map((d) => (
              <button key={d} type="button" onClick={() => inputDigit(d)} className={numBtn}>{d}</button>
            ))}
            <button type="button" onClick={() => applyOp('/')} className={opBtn}>÷</button>

            {['4', '5', '6'].map((d) => (
              <button key={d} type="button" onClick={() => inputDigit(d)} className={numBtn}>{d}</button>
            ))}
            <button type="button" onClick={() => applyOp('*')} className={opBtn}>×</button>

            {['1', '2', '3'].map((d) => (
              <button key={d} type="button" onClick={() => inputDigit(d)} className={numBtn}>{d}</button>
            ))}
            <button type="button" onClick={() => applyOp('-')} className={opBtn}>−</button>

            <button type="button" onClick={() => inputDigit('0')} className={`${numBtn} col-span-2`}>0</button>
            <button type="button" onClick={() => inputDigit('.')} className={numBtn}>.</button>
            <button type="button" onClick={() => applyOp('+')} className={opBtn}>+</button>

            <button
              type="button"
              onClick={handleEquals}
              className="col-span-4 h-11 rounded-xl bg-[#0B4DBB] hover:bg-[#093E99] text-white font-mono text-base font-bold cursor-pointer"
            >
              =
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
