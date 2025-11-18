import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertTriangle, ExternalLink } from "lucide-react";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";

export default function DuplicateWarningModal({ open, onClose, onProceed, duplicates }) {
  if (!duplicates || duplicates.length === 0) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-amber-600">
            <AlertTriangle className="w-5 h-5" />
            Possible Duplicate Receipts Found
          </DialogTitle>
          <DialogDescription>
            We found {duplicates.length} potential duplicate{duplicates.length > 1 ? 's' : ''} already in the system. Review them before proceeding.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {duplicates.map((dup, index) => (
            <div key={index} className="border-2 border-amber-200 rounded-xl p-4 bg-amber-50/50">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h4 className="font-semibold text-slate-900">{dup.newReceipt.vendor}</h4>
                  <p className="text-sm text-slate-600">
                    {format(new Date(dup.newReceipt.date), "MMM d, yyyy")} • ${dup.newReceipt.total_amount.toFixed(2)}
                  </p>
                </div>
                <Badge variant="outline" className="text-amber-700 border-amber-300">
                  New Upload
                </Badge>
              </div>

              <div className="mt-3 pt-3 border-t border-amber-200">
                <p className="text-xs text-slate-500 mb-2">Similar receipt already exists:</p>
                <div className="flex items-start justify-between bg-white rounded-lg p-3 border border-amber-200">
                  <div>
                    <p className="font-medium text-slate-900">{dup.existingReceipt.vendor}</p>
                    <p className="text-sm text-slate-600">
                      {format(new Date(dup.existingReceipt.date), "MMM d, yyyy")} • ${dup.existingReceipt.total_amount.toFixed(2)}
                    </p>
                    {dup.existingReceipt.created_by && (
                      <p className="text-xs text-slate-500 mt-1">
                        Uploaded by {dup.existingReceipt.created_by}
                      </p>
                    )}
                  </div>
                  {dup.existingReceipt.file_url && (
                    <a
                      href={dup.existingReceipt.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-700"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        <DialogFooter className="flex gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel Upload
          </Button>
          <Button onClick={onProceed} className="bg-amber-600 hover:bg-amber-700">
            Upload Anyway
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}