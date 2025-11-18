import React from 'react';
import { Card } from "@/components/ui/card";
import { TrendingUp, TrendingDown } from "lucide-react";

export default function StatsCard({ title, value, subtitle, icon: Icon, trend, trendUp }) {
  return (
    <Card className="p-4 md:p-6 border-slate-200/60 bg-white/50 backdrop-blur-sm hover:shadow-xl hover:shadow-slate-200/50 transition-all duration-300 group">
      <div className="flex justify-between items-start mb-3 md:mb-4">
        <div className="p-2 md:p-3 rounded-xl bg-gradient-to-br from-slate-100 to-slate-50 group-hover:from-slate-800 group-hover:to-slate-700 transition-all duration-300">
          <Icon className="w-4 h-4 md:w-5 md:h-5 text-slate-700 group-hover:text-emerald-300 transition-colors duration-300" />
        </div>
        {trend && (
          <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
            trendUp ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
          }`}>
            {trendUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {trend}
          </div>
        )}
      </div>
      <div>
        <p className="text-xs md:text-sm font-medium text-slate-600 mb-1">{title}</p>
        <p className="text-xl md:text-2xl lg:text-3xl font-bold text-slate-900 mb-1 tracking-tight break-words">{value}</p>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>
    </Card>
  );
}