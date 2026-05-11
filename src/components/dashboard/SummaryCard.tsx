import { LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';

interface SummaryCardProps {
  icon: LucideIcon;
  label: string;
  value: string;
  status?: 'ok' | 'attention' | 'neutral';
  colorClass?: string;
}

export function SummaryCard({ icon: Icon, label, value, status = 'neutral', colorClass }: SummaryCardProps) {
  const statusColors = {
    ok: 'bg-[#C1E1C1] text-[#2D5A27] border-[#A8D1A8]',
    attention: 'bg-[#FFB3B3] text-[#8B0000] border-[#FF9999]',
    neutral: 'bg-[#A7C7E7] text-[#1E3A5F] border-[#8FB8E3]',
  };

  return (
    <motion.div 
      whileHover={{ scale: 1.05, rotate: 1 }}
      whileTap={{ scale: 0.95 }}
      className={`p-3 sm:p-5 rounded-[24px] sm:rounded-[32px] border-2 flex flex-col gap-2 sm:gap-3 card-shadow cursor-pointer ${colorClass || statusColors[status]}`}
    >
      <div className="flex justify-between items-start">
        <div className="p-2 sm:p-3 rounded-xl sm:rounded-2xl bg-white/40 backdrop-blur-sm">
          <Icon size={24} className="sm:w-8 sm:h-8" strokeWidth={2.5} />
        </div>
        {status !== 'neutral' && (
          <div className={`px-2 py-0.5 rounded-full text-[8px] font-bold uppercase tracking-wider border border-white/50 ${status === 'ok' ? 'bg-green-500/20 text-green-700' : 'bg-red-500/20 text-red-700'}`}>
            {status === 'ok' ? 'Ideal' : 'Atenção'}
          </div>
        )}
      </div>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.1em] opacity-60 mb-0.5">{label}</p>
        <p className="text-base font-bold tracking-tight">{value}</p>
      </div>
    </motion.div>
  );
}
