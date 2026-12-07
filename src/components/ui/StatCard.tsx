import React from 'react';
import { Card, CardContent } from './Card';
import clsx from 'clsx';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ElementType;
  trend?: {
    value: string;
    positive: boolean;
  };
  color?: 'blue' | 'green' | 'purple' | 'amber' | 'red';
}

const colorMaps = {
  blue: 'bg-[#EDE9FE] text-indigo-600',
  green: 'bg-[#DCFCE7] text-emerald-600',
  purple: 'bg-[#F3E8FF] text-purple-600',
  amber: 'bg-[#FEF3C7] text-amber-700',
  red: 'bg-[#FEE2E2] text-rose-600',
};

export function StatCard({ title, value, icon: Icon, trend, color = 'blue' }: StatCardProps) {
  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-semibold text-slate-600 leading-snug">{title}</p>
          <div className={clsx('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', colorMaps[color])}>
            <Icon className="w-4 h-4" />
          </div>
        </div>
        <h4 className="text-2xl sm:text-3xl font-black text-slate-900 mt-3 tracking-tight">{value}</h4>
        {trend && (
          <div className="mt-2.5 flex items-center text-xs">
            <span className={clsx('font-semibold', trend.positive ? 'text-emerald-600' : 'text-rose-600')}>
              {trend.positive ? '+' : '-'}{trend.value}
            </span>
            <span className="text-slate-500 ml-1.5">vs last month</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
