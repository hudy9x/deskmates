import type { Template } from '@vo/shared';
import { isDark, onDark } from '@vo/ui';
import { useEffect, useState } from 'react';
import type { Scope } from '../store.ts';
import { people, room } from './scene.ts';

/* ảnh chụp từ chính văn phòng 3D, mỗi kiểu phòng chỉ chụp một lần rồi giữ lại */
const shots = new Map<string, string>(); let line: Promise<unknown> = Promise.resolve();
const W = 640, H = 460, MAX = 60;

/** Ảnh văn phòng: của một mẫu, hoặc của dự án với đúng những bot đang ở đó. */
export function OfficePic({ template, of, className = '' }: { template: Template; of?: Scope; className?: string }) {
  const [dark, setDark] = useState(isDark), [, again] = useState(0), agents = of ? people(of) : [], key = [template, dark, ...agents.map(a => a.shape + a.color + a.plan[0]![0])].join();
  useEffect(() => onDark(() => setDark(isDark())), []);
  useEffect(() => {
    if (shots.has(key)) return; let on = true;
    /* chụp lần lượt từng ảnh, để trang không khựng khi có nhiều dự án */
    line = line.then(async () => {
      if (!on || shots.has(key)) return; const m = await import('@vo/office3d'); await new Promise(r => setTimeout(r)); m.setDark(dark);
      if (shots.size >= MAX) shots.delete(shots.keys().next().value!);
      shots.set(key, m.officeShot({ ...room(template, agents.length), agents }, W, H));
    }).catch(() => {}).then(() => { if (on) again(n => n + 1); });
    return () => { on = false; };
  }, [key]);
  const src = shots.get(key);
  return <span className={`opic ${className}`}>{src && <img src={src} alt="" />}</span>;
}
