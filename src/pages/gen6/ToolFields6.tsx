import type { ReactNode } from 'react';
import { fieldClass, labelClass } from './fields';

export function Select6({label,value,options,change}: {label:string;value:string|number;options:readonly (readonly [string|number,string])[];change:(v:string)=>void}) {
  return <label className={labelClass}>{label}<select className={fieldClass} value={value} onChange={e=>change(e.target.value)}>
    {options.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>;
}
export function Check6({label,value,change}:{label:string;value:boolean;change:(v:boolean)=>void}) {
  return <label className="inline-flex w-fit min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-control)] bg-[var(--bg-base)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] has-checked:border-[var(--accent-border)] has-checked:bg-[var(--accent-soft)] has-checked:text-[var(--accent-text)]">
    <input type="checkbox" className="size-4 shrink-0 accent-[var(--accent)]" checked={value}
      onChange={event => change(event.target.checked)} />
    {label}
  </label>;
}
export function Text6({label,value,change,limit}:{label:string;value:string;change:(v:string)=>void;limit?:number}) {
  return <label className={labelClass}>{label}<input className={fieldClass} value={value} maxLength={limit} onChange={e=>change(e.target.value)}/></label>;
}
export function Pair6({children}:{children:ReactNode}) {
  return <div className="grid grid-cols-2 gap-2">{children}</div>;
}
