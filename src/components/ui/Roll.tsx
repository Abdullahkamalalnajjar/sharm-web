import clsx from 'clsx';
import { Fragment, useEffect, useState } from 'react';

/** True one frame after mounting: lets a number or a ring start from zero and animate to its value. */
export function useEntered(): boolean {
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return entered;
}

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** A number whose digits roll into place like an odometer. What is not a digit (commas, the currency) stays put. */
export function Roll({ value, className }: { value: string; className?: string }) {
  const entered = useEntered();
  // Only the runs of digits roll. The text around them stays ordinary text, so Arabic still orders itself.
  const parts = value.split(/(\d[\d,.]*)/);
  return (
    <span className={className}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">
        {parts.map((part, i) =>
          i % 2 === 0 ? (
            <Fragment key={i}>{part}</Fragment>
          ) : (
            <span key={i} dir="ltr" className="roll">
              {[...part].map((char, j) =>
                /\d/.test(char) ? (
                  <span key={j} className="roll-col">
                    <span style={{ transform: `translateY(${entered ? -Number(char) * 10 : 0}%)`, transitionDelay: `${j * 45}ms` }}>
                      {DIGITS.map((d) => (
                        <span key={d}>{d}</span>
                      ))}
                    </span>
                  </span>
                ) : (
                  <span key={j}>{char}</span>
                ),
              )}
            </span>
          ),
        )}
      </span>
    </span>
  );
}

/** A tiny line of recent values, ending in a dot. Drawn in the text color. */
export function Spark({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 3) return null;
  const top = Math.max(...values);
  const bottom = Math.min(...values);
  const span = top - bottom || 1;
  const x = (i: number) => 3 + (i / (values.length - 1)) * 90;
  const y = (v: number) => 31 - ((v - bottom) / span) * 26;
  const line = values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const last = values.length - 1;
  return (
    <svg viewBox="0 0 96 36" className={clsx('h-9 w-24 shrink-0', className)} aria-hidden="true">
      <path d={`${line} L${x(last).toFixed(1)} 36 L3 36 Z`} fill="currentColor" opacity="0.14" />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(last)} cy={y(values[last])} r="3" fill="var(--spark-dot, #fff)" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
