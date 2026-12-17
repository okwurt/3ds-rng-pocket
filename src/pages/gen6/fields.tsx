import { NumberStepper } from '../../components/common/NumberStepper';
import { MAX_FRAME } from '../../engine/core/pokemonMath';

export const cardClass = 'tool-section space-y-3';
export const fieldClass = 'ui-input w-full min-w-0 h-11 rounded-lg px-2.5 text-xs font-medium';
export const labelClass = 'block min-w-0 space-y-1 text-xs font-medium text-[var(--text-secondary)]';
export const buttonClass = 'ui-btn-secondary inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold disabled:opacity-50';
export const primaryClass = 'ui-btn-primary inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-xs font-bold disabled:opacity-50';

export function NumberField({ label, value, onChange, controls, min = 0, max = MAX_FRAME }: {
  controls?: boolean;
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}) {
  return <NumberStepper {...{ label, value, onChange, controls, min, max }} />;
}
