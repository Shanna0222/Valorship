import { useState } from 'react';
import PlantGrowthAnimation from './PlantGrowthAnimation';
import AnimalCycleAnimation from './animations/AnimalCycleAnimation';

/* Life-cycle lesson visual: the lesson teaches BOTH the plant cycle and
   butterfly metamorphosis, so both animations live behind obvious tabs —
   neither one replaces the other. */
export default function LifeCycleAnimation({ studentId, initial = 'plant' }: {
  studentId?: string | null;
  initial?: 'plant' | 'animal';
}) {
  const [tab, setTab] = useState<'plant' | 'animal'>(initial);
  const tabClass = (active: boolean) =>
    `min-h-[52px] flex-1 rounded-2xl px-4 py-3 text-[16px] font-extrabold transition ${
      active
        ? 'bg-navy-700 text-white ring-2 ring-gold-400'
        : 'bg-white text-navy-800 ring-2 ring-gold-300 hover:ring-gold-500'
    }`;
  return (
    <div className="w-full max-w-2xl">
      <div className="mb-3 flex gap-2" role="tablist" aria-label="Choose a life cycle to watch">
        <button type="button" role="tab" aria-selected={tab === 'plant'}
          onClick={() => setTab('plant')} className={tabClass(tab === 'plant')}>
          🌱 Plant life cycle
        </button>
        <button type="button" role="tab" aria-selected={tab === 'animal'}
          onClick={() => setTab('animal')} className={tabClass(tab === 'animal')}>
          🦋 Butterfly life cycle
        </button>
      </div>
      {tab === 'plant'
        ? <PlantGrowthAnimation key="plant" studentId={studentId} />
        : <AnimalCycleAnimation key="animal" studentId={studentId} />}
    </div>
  );
}
