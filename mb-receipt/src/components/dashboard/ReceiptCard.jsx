import React from 'react';
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, Calendar, CreditCard, User } from "lucide-react";
import { format } from "date-fns";

const categoryStyles = {
  "01-00 General Requirements": "bg-slate-50 text-slate-700 border-slate-200",
  "01-51 Temporary Utilities": "bg-blue-50 text-blue-700 border-blue-200",
  "02-00 Existing Conditions": "bg-amber-50 text-amber-700 border-amber-200",
  "02-41 Demolition": "bg-red-50 text-red-700 border-red-200",
  "03-00 Concrete": "bg-stone-50 text-stone-700 border-stone-200",
  "03-80 Concrete Cutting and Boring": "bg-gray-50 text-gray-700 border-gray-200"
};

export default function ReceiptCard({ receipt, onClick, showUploader = false }) {
  return (
    <Card 
      className="p-5 border-slate-200/60 bg-white/50 backdrop-blur-sm hover:shadow-xl hover:shadow-slate-200/50 transition-all duration-300 cursor-pointer group"
      onClick={onClick}
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-slate-900 text-lg mb-1 truncate group-hover:text-slate-700 transition-colors">
            {receipt.vendor}
          </h3>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Calendar className="w-3 h-3" />
            {format(new Date(receipt.date), "MMM d, yyyy")}
          </div>
          {showUploader && receipt.created_by && (
            <div className="flex items-center gap-1 text-xs text-slate-500 mt-1">
              <User className="w-3 h-3" />
              {receipt.created_by}
            </div>
          )}
        </div>
        {receipt.file_url && (
          <a
            href={receipt.file_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <ExternalLink className="w-4 h-4 text-slate-400" />
          </a>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          {receipt.category && (
            <Badge className={`${categoryStyles[receipt.category] || 'bg-slate-50 text-slate-700 border-slate-200'} border font-medium text-xs`}>
              {receipt.category}
            </Badge>
          )}
          {receipt.payment_method && (
            <div className="flex items-center gap-1 text-xs text-slate-500">
              <CreditCard className="w-3 h-3" />
              {receipt.payment_method.replace('_', ' ')}
            </div>
          )}
        </div>

        <div className="flex justify-between items-end pt-2 border-t border-slate-100">
          <div>
            {receipt.items && receipt.items.length > 0 && (
              <p className="text-xs text-slate-500">
                {receipt.items.length} item{receipt.items.length !== 1 ? 's' : ''}
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-slate-900 tracking-tight">
              ${receipt.total_amount.toFixed(2)}
            </p>
            {receipt.currency && receipt.currency !== 'USD' && (
              <p className="text-xs text-slate-500">{receipt.currency}</p>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}