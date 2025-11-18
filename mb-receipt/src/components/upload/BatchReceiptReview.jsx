import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Save, X, ChevronDown, ChevronUp, Sparkles, CheckCircle } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import ReceiptReview from "./ReceiptReview";

export default function BatchReceiptReview({ receipts, onSaveAll, onCancel, isSaving }) {
  const [expandedIndex, setExpandedIndex] = useState(0);
  const [receiptData, setReceiptData] = useState(receipts);

  const { data: folders = [] } = useQuery({
    queryKey: ['folders'],
    queryFn: () => base44.entities.Folder.list('-created_date'),
  });

  const updateReceipt = (index, data) => {
    setReceiptData(prev => {
      const newData = [...prev];
      newData[index] = data;
      return newData;
    });
  };

  const handleSaveAll = () => {
    onSaveAll(receiptData);
  };

  const totalAmount = receiptData.reduce((sum, r) => sum + (r.total_amount || 0), 0);

  return (
    <Card className="border-2 border-slate-200 shadow-xl">
      <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              Review All Receipts
              <Badge className="bg-emerald-100 text-emerald-700 gap-1">
                <Sparkles className="w-3 h-3" />
                {receiptData.length} receipts
              </Badge>
            </CardTitle>
            <p className="text-sm text-slate-600 mt-1">
              Expand each receipt to review and edit, then save all at once
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-slate-600">Total Amount</p>
            <p className="text-2xl font-bold text-slate-900">${totalAmount.toFixed(2)}</p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-6 space-y-4">
        {receiptData.map((receipt, index) => (
          <Collapsible
            key={index}
            open={expandedIndex === index}
            onOpenChange={(open) => setExpandedIndex(open ? index : -1)}
          >
            <Card className="border-2 border-slate-200">
              <CollapsibleTrigger asChild>
                <CardHeader className="cursor-pointer hover:bg-slate-50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center text-sm font-semibold">
                        {index + 1}
                      </div>
                      <div>
                        <h4 className="font-semibold text-slate-900">{receipt.vendor}</h4>
                        <p className="text-sm text-slate-500">
                          {receipt.date} • ${receipt.total_amount?.toFixed(2) || '0.00'}
                        </p>
                      </div>
                      {receipt.suggested_category && (
                        <Badge variant="outline" className="gap-1 text-xs">
                          <Sparkles className="w-3 h-3" />
                          {receipt.category}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {expandedIndex === index ? (
                        <>
                          <CheckCircle className="w-4 h-4 text-emerald-600" />
                          <ChevronUp className="w-5 h-5 text-slate-400" />
                        </>
                      ) : (
                        <ChevronDown className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                  </div>
                </CardHeader>
              </CollapsibleTrigger>

              <CollapsibleContent>
                <CardContent className="pt-0">
                  <ReceiptReview
                    extractedData={receipt}
                    onSave={(data) => updateReceipt(index, data)}
                    onCancel={() => {}}
                    isSaving={false}
                    compact={true}
                  />
                </CardContent>
              </CollapsibleContent>
            </Card>
          </Collapsible>
        ))}
      </CardContent>

      <CardFooter className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 p-6">
        <Button
          variant="outline"
          onClick={onCancel}
          disabled={isSaving}
          className="gap-2"
        >
          <X className="w-4 h-4" /> Cancel
        </Button>
        <Button
          onClick={handleSaveAll}
          disabled={isSaving}
          className="bg-emerald-600 hover:bg-emerald-700 gap-2"
        >
          {isSaving ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
              Saving {receiptData.length} receipts...
            </>
          ) : (
            <>
              <Save className="w-4 h-4" /> Save All {receiptData.length} Receipts
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}