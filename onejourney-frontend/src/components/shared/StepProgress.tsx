import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StepProgressProps {
  steps: string[];
  currentStep: number; // 0-indexed
}

export function StepProgress({ steps, currentStep }: StepProgressProps) {
  return (
    <div className="w-full mb-8">
      <div className="flex items-center justify-between">
        {steps.map((label, idx) => {
          const isCompleted = idx < currentStep;
          const isCurrent = idx === currentStep;
          return (
            <div key={label} className="flex-1 flex flex-col items-center relative">
              {idx > 0 && (
                <div
                  className={cn(
                    'absolute top-4 -left-1/2 right-1/2 h-0.5 transition-colors',
                    idx <= currentStep ? 'bg-accent' : 'bg-border'
                  )}
                />
              )}
              <div
                className={cn(
                  'relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all',
                  isCompleted && 'bg-accent border-accent text-white',
                  isCurrent && 'bg-white border-accent text-accent ring-4 ring-accent/15',
                  !isCompleted && !isCurrent && 'bg-white border-border text-text-secondary'
                )}
              >
                {isCompleted ? <Check className="h-4 w-4" /> : idx + 1}
              </div>
              <span
                className={cn(
                  'mt-2 text-[11px] sm:text-xs font-medium text-center hidden sm:block',
                  isCurrent ? 'text-primary font-semibold' : 'text-text-secondary'
                )}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

