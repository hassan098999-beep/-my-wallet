import React from 'react';
import { useAppContext } from '../store/AppContext';
import { formatTunisianAmount } from '../utils';

export const Debts: React.FC = () => {
  const { debts } = useAppContext();

  return (
    <div className="space-y-6 font-tajawal">
      <div className="bg-white dark:bg-[#0c121e] rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <h2 className="text-xl font-black text-slate-900 dark:text-white mb-4">الديون والقروض</h2>
        {debts.length === 0 ? (
          <p className="text-sm text-slate-400">لا توجد ديون مسجلة.</p>
        ) : (
          <div className="space-y-3">
            {debts.map(d => (
              <div key={d.id} className="p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{d.personName}</p>
                  <p className="text-xs text-slate-400">{d.direction === 'owed_to_me' ? 'له (لي فلوس)' : 'عليه (عليا فلوس)'}</p>
                </div>
                <span className="text-sm font-black">{formatTunisianAmount(Number(d.remainingAmount || d.totalAmount || 0))}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
export default Debts;
