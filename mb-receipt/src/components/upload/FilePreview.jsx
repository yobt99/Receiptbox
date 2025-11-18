import React from 'react';
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { FileText, Image as ImageIcon, X, Check, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function FilePreview({ files, processing, progress, onRemove }) {
  return (
    <div className="space-y-3">
      {files.map((file, index) => (
        <motion.div
          key={index}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className={`
            flex items-center justify-between p-4 rounded-xl border transition-all
            ${processing[index] 
              ? 'border-emerald-300 bg-emerald-50/50' 
              : 'border-slate-200 bg-white/50'
            }
          `}
        >
          <div className="flex items-center gap-4 flex-1 min-w-0">
            <div className={`
              p-3 rounded-lg 
              ${file.type === "application/pdf" 
                ? 'bg-red-100' 
                : 'bg-blue-100'
              }
            `}>
              {file.type === "application/pdf" ? (
                <FileText className="w-6 h-6 text-red-600" />
              ) : (
                <ImageIcon className="w-6 h-6 text-blue-600" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-slate-900 truncate">{file.name}</p>
              <p className="text-sm text-slate-500">
                {(file.size / 1024 / 1024).toFixed(2)} MB
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            {processing[index] ? (
              <div className="w-32">
                <div className="flex items-center gap-2 mb-1">
                  <Loader2 className="w-3 h-3 animate-spin text-emerald-600" />
                  <span className="text-xs text-slate-600">Processing...</span>
                </div>
                <Progress value={progress[index]} className="h-1.5 bg-slate-200" />
              </div>
            ) : progress[index] === 100 ? (
              <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200">
                <Check className="w-3 h-3 mr-1" /> Done
              </Badge>
            ) : null}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onRemove(index)}
              className="hover:bg-red-50 hover:text-red-600"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </motion.div>
      ))}
    </div>
  );
}