import React from 'react';
import { Delete } from 'lucide-react';

interface CalculatorKeypadProps {
  onKey: (key: string) => void;
}

export const CalculatorKeypad: React.FC<CalculatorKeypadProps> = ({ onKey }) => {
  const press = (key: string) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    onKey(key);
  };

  const baseCell =
    'flex items-center justify-center bg-white active:bg-[#F3F4F6] text-[#111827] select-none transition-colors duration-75 h-[54px]';
  const blushCell =
    'flex items-center justify-center bg-[#FCEFEF] active:bg-[#F7DCDE] text-[#111827] select-none transition-colors duration-75';

  return (
    <div
      className="w-full bg-[#E5E7EB] border-t border-[#E5E7EB] select-none shrink-0 pb-safe"
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="grid grid-cols-4 gap-px bg-[#E5E7EB]">
        {/* Row 1 */}
        <button
          type="button"
          onPointerDown={press('AC')}
          className={`${baseCell} text-[19px] font-normal tracking-wide`}
          aria-label="সব মুছুন"
        >
          AC
        </button>
        <button
          type="button"
          onPointerDown={press('%')}
          className={`${baseCell} text-[20px] font-normal`}
          aria-label="শতকরা"
        >
          %
        </button>
        <button
          type="button"
          onPointerDown={press('÷')}
          className={`${baseCell} text-[24px] font-normal`}
          aria-label="ভাগ"
        >
          ÷
        </button>
        <button
          type="button"
          onPointerDown={press('X')}
          className={`${baseCell} text-[19px] font-normal`}
          aria-label="গুণ"
        >
          X
        </button>

        {/* Row 2 */}
        <button
          type="button"
          onPointerDown={press('7')}
          className={`${baseCell} text-[23px] font-normal tabular-nums`}
        >
          7
        </button>
        <button
          type="button"
          onPointerDown={press('8')}
          className={`${baseCell} text-[23px] font-normal tabular-nums`}
        >
          8
        </button>
        <button
          type="button"
          onPointerDown={press('9')}
          className={`${baseCell} text-[23px] font-normal tabular-nums`}
        >
          9
        </button>
        <button
          type="button"
          onPointerDown={press('-')}
          className={`${baseCell} text-[26px] font-normal`}
          aria-label="বিয়োগ"
        >
          -
        </button>

        {/* Row 3 & Row 4 (with tall + spanning 2 rows on right, exact screenshot match) */}
        <button
          type="button"
          onPointerDown={press('4')}
          className={`${baseCell} text-[23px] font-normal tabular-nums`}
        >
          4
        </button>
        <button
          type="button"
          onPointerDown={press('5')}
          className={`${baseCell} text-[23px] font-normal tabular-nums`}
        >
          5
        </button>
        <button
          type="button"
          onPointerDown={press('6')}
          className={`${baseCell} text-[23px] font-normal tabular-nums`}
        >
          6
        </button>
        <button
          type="button"
          onPointerDown={press('+')}
          className={`${blushCell} row-span-2 text-[26px] font-normal`}
          aria-label="যোগ"
        >
          +
        </button>

        <button
          type="button"
          onPointerDown={press('1')}
          className={`${baseCell} text-[23px] font-normal tabular-nums`}
        >
          1
        </button>
        <button
          type="button"
          onPointerDown={press('2')}
          className={`${baseCell} text-[23px] font-normal tabular-nums`}
        >
          2
        </button>
        <button
          type="button"
          onPointerDown={press('3')}
          className={`${baseCell} text-[23px] font-normal tabular-nums`}
        >
          3
        </button>

        {/* Row 5 */}
        <button
          type="button"
          onPointerDown={press('BACK')}
          className={`${baseCell}`}
          aria-label="এক ঘর মুছুন"
        >
          <Delete className="w-[22px] h-[22px] text-[#111827]" strokeWidth={1.6} />
        </button>
        <button
          type="button"
          onPointerDown={press('0')}
          className={`${baseCell} text-[23px] font-normal tabular-nums`}
        >
          0
        </button>
        <button
          type="button"
          onPointerDown={press('.')}
          className={`${baseCell} text-[26px] font-normal pb-1`}
          aria-label="দশমিক"
        >
          .
        </button>
        <button
          type="button"
          onPointerDown={press('=')}
          className={`${blushCell} h-[54px] text-[24px] font-normal`}
          aria-label="সমান"
        >
          =
        </button>
      </div>
    </div>
  );
};
