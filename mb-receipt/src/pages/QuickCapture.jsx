import React, { useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Camera, Check, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function QuickCapture() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [capturing, setCapturing] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [success, setSuccess] = useState(false);
  const fileInputRef = useRef(null);

  const createReceiptMutation = useMutation({
    mutationFn: (receiptData) => base44.entities.Receipt.create(receiptData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      setSuccess(true);
      setTimeout(() => {
        navigate(createPageUrl("Dashboard"));
      }, 1500);
    },
  });

  const handleCapture = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setCapturing(false);
    setProcessing(true);

    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });

      const extractionSchema = {
        type: "object",
        properties: {
          vendor: { type: "string" },
          date: { type: "string", format: "date" },
          subtotal: { type: "number" },
          tax_amount: { type: "number" },
          tip_amount: { type: "number" },
          total_amount: { type: "number" },
          currency: { type: "string" },
          payment_method: { type: "string", enum: ["cash", "credit_card", "debit_card", "digital_wallet", "other"] },
          card_last_four: { type: "string" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                description: { type: "string" },
                quantity: { type: "number" },
                unit_price: { type: "number" },
                total: { type: "number" }
              }
            }
          },
          document_type: { type: "string", enum: ["receipt", "invoice"] }
        }
      };

      const result = await base44.integrations.Core.InvokeLLM({
        prompt: "Extract all information from this receipt/invoice image.",
        file_urls: [file_url],
        response_json_schema: extractionSchema
      });

      const suggestedCategory = await base44.integrations.Core.InvokeLLM({
        prompt: `Based on vendor "${result.vendor || ''}", suggest the most appropriate construction category from: ["01-00 General Requirements", "01-51 Temporary Utilities", "02-00 Existing Conditions", "02-41 Demolition", "03-00 Concrete", "03-80 Concrete Cutting and Boring"]. Respond with ONLY the category name.`
      });

      await createReceiptMutation.mutateAsync({
        ...result,
        category: suggestedCategory.trim(),
        file_url
      });
    } catch (err) {
      console.error(err);
      setProcessing(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-emerald-50 p-6">
        <div className="text-center">
          <div className="w-24 h-24 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-6 animate-bounce">
            <Check className="w-12 h-12 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Receipt Saved!</h1>
          <p className="text-slate-600">Redirecting to dashboard...</p>
        </div>
      </div>
    );
  }

  if (processing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 p-6">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-slate-900 mx-auto mb-6" />
          <h1 className="text-2xl font-bold text-slate-900 mb-2">Processing Receipt...</h1>
          <p className="text-slate-600">AI is extracting the details</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-white to-slate-50 p-6">
      <div className="text-center max-w-md">
        <div className="w-20 h-20 bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-slate-900/20">
          <Camera className="w-10 h-10 text-amber-300" />
        </div>
        
        <h1 className="text-3xl font-bold text-slate-900 mb-3 tracking-tight">
          Quick Capture
        </h1>
        <p className="text-slate-600 mb-8 flex items-center justify-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-500" />
          Instant receipt upload with AI
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleCapture}
          className="hidden"
        />

        <Button
          onClick={() => fileInputRef.current?.click()}
          size="lg"
          className="w-full h-16 text-lg bg-slate-900 hover:bg-slate-800 shadow-xl shadow-slate-900/20"
        >
          <Camera className="w-6 h-6 mr-2" />
          Take Photo of Receipt
        </Button>

        <p className="text-xs text-slate-500 mt-6">
          Add this page to iOS Shortcuts for quick access from Control Center
        </p>
      </div>
    </div>
  );
}