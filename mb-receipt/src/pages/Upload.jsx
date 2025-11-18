import React, { useState, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ArrowLeft, AlertCircle, CheckCircle, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

import UploadZone from "../components/upload/UploadZone";
import FilePreview from "../components/upload/FilePreview";
import BatchReceiptReview from "../components/upload/BatchReceiptReview";
import DuplicateWarningModal from "../components/upload/DuplicateWarningModal";

export default function UploadPage() {
  const navigate = useNavigate();
  const [files, setFiles] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [processing, setProcessing] = useState([]);
  const [progress, setProgress] = useState([]);
  const [extractedReceipts, setExtractedReceipts] = useState([]);
  const [isSaving, setIsSaving] = useState(false);
  const [duplicates, setDuplicates] = useState([]);
  const [showDuplicateWarning, setShowDuplicateWarning] = useState(false);
  const [pendingSaveData, setPendingSaveData] = useState(null);

  const { data: fetchedCategories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => base44.entities.Category.list('name'),
  });

  const { data: existingReceipts = [] } = useQuery({
    queryKey: ['receipts'],
    queryFn: () => base44.entities.Receipt.list('-date'),
  });

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const droppedFiles = Array.from(e.dataTransfer.files).filter(
      file => file.type.startsWith("image/") || file.type === "application/pdf"
    );

    if (droppedFiles.length === 0) {
      setError("Please upload image or PDF files only");
      return;
    }

    addFiles(droppedFiles);
  }, []);

  const handleFileInput = (e) => {
    const selectedFiles = Array.from(e.target.files).filter(
      file => file.type.startsWith("image/") || file.type === "application/pdf"
    );

    if (selectedFiles.length === 0) {
      setError("Please upload image or PDF files only");
      return;
    }

    addFiles(selectedFiles);
  };

  const addFiles = (newFiles) => {
    setFiles(prev => [...prev, ...newFiles]);
    setProcessing(prev => [...prev, ...Array(newFiles.length).fill(false)]);
    setProgress(prev => [...prev, ...Array(newFiles.length).fill(0)]);
    setError(null);
    setSuccess(null);
  };

  const removeFile = (indexToRemove) => {
    setFiles(prev => prev.filter((_, index) => index !== indexToRemove));
    setProcessing(prev => prev.filter((_, index) => index !== indexToRemove));
    setProgress(prev => prev.filter((_, index) => index !== indexToRemove));
  };

  const enhancedExtractionSchema = {
    type: "object",
    properties: {
      vendor: { type: "string", description: "The business/merchant name - extract from logo or header" },
      date: { type: "string", format: "date", description: "Transaction date in YYYY-MM-DD format" },
      subtotal: { type: "number", description: "Subtotal amount before tax and tip" },
      tax_amount: { type: "number", description: "Tax amount - look for 'tax', 'HST', 'GST', 'VAT', 'sales tax' labels" },
      tip_amount: { type: "number", description: "Tip/gratuity amount if present" },
      total_amount: { type: "number", description: "Final total amount - usually the largest or last amount on the receipt" },
      currency: { type: "string", description: "Currency code (USD, CAD, EUR, etc.)" },
      payment_method: { type: "string", enum: ["cash", "credit_card", "debit_card", "digital_wallet", "other"], description: "Payment method used" },
      card_last_four: { type: "string", description: "Last 4 digits of the card number if visible on receipt - look for patterns like 'Card ending in 1234' or '**** 1234'" },
      items: {
        type: "array",
        description: "Extract ALL line items with their details. Each item should have description, quantity, unit_price, and total",
        items: {
          type: "object",
          properties: {
            description: { type: "string", description: "Item name/description - include full text even if multi-line" },
            quantity: { type: "number", description: "Quantity purchased (default to 1 if not shown)" },
            unit_price: { type: "number", description: "Price per unit" },
            total: { type: "number", description: "Total price for this line item (quantity × unit_price)" }
          }
        }
      },
      document_type: { type: "string", enum: ["receipt", "invoice"], description: "Identify if this is a receipt (short-form) or invoice (detailed with terms/PO numbers)" }
    }
  };

  const suggestCategory = async (vendor, items) => {
    const itemDescriptions = items?.map(i => i.description).join(", ") || "";
    const categoryList = fetchedCategories.map(c => c.name);
    
    if (categoryList.length === 0) {
      return "01-00 General Requirements";
    }
    
    const prompt = `Based on the following information, suggest the most appropriate construction category from this list:
${JSON.stringify(categoryList)}

Vendor: ${vendor}
Items: ${itemDescriptions}

Analyze the vendor name and items to determine the best match from the available categories.
Respond with ONLY the exact category name from the list, nothing else.`;

    const result = await base44.integrations.Core.InvokeLLM({
      prompt: prompt
    });

    const category = result.trim();
    return categoryList.includes(category) ? category : categoryList[0];
  };

  const processAllFiles = async () => {
    setError(null);
    const results = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      
      setProcessing(prev => {
        const newProcessing = [...prev];
        newProcessing[i] = true;
        return newProcessing;
      });

      try {
        setProgress(prev => {
          const newProgress = [...prev];
          newProgress[i] = 10;
          return newProgress;
        });

        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        
        setProgress(prev => {
          const newProgress = [...prev];
          newProgress[i] = 30;
          return newProgress;
        });

        const extractionPrompt = `Extract all information from this ${file.type === 'application/pdf' ? 'document' : 'receipt/invoice image'}.

CRITICAL INSTRUCTIONS:
1. Extract ALL line items, including multi-line descriptions
2. For taxes: look for keywords like "tax", "HST", "GST", "VAT", "sales tax", "state tax"
3. For tips: look for "tip", "gratuity", "service charge"
4. For card last 4 digits: look for patterns like "Card ending in 1234", "**** 1234", "xxxx 1234", or any 4-digit number near payment info
5. Calculate totals accurately: verify that subtotal + tax + tip = total_amount
6. For quantities: if not explicitly shown, default to 1
7. For multi-line items: combine all lines into one description
8. Document type: "receipt" for simple receipts, "invoice" for detailed invoices with PO numbers/terms

Be thorough and accurate. Double-check all numbers.`;

        const result = await base44.integrations.Core.InvokeLLM({
          prompt: extractionPrompt,
          file_urls: [file_url],
          response_json_schema: enhancedExtractionSchema
        });

        setProgress(prev => {
          const newProgress = [...prev];
          newProgress[i] = 70;
          return newProgress;
        });

        if (result) {
          const suggestedCategory = await suggestCategory(
            result.vendor || '',
            result.items || []
          );

          setProgress(prev => {
            const newProgress = [...prev];
            newProgress[i] = 100;
            return newProgress;
          });

          results.push({
            ...result,
            category: suggestedCategory,
            suggested_category: suggestedCategory,
            file_url,
            file_name: file.name
          });
        }
      } catch (err) {
        setError(`Error processing ${file.name}: ${err.message}`);
      }

      setProcessing(prev => {
        const newProcessing = [...prev];
        newProcessing[i] = false;
        return newProcessing;
      });
    }

    if (results.length > 0) {
      setExtractedReceipts(results);
    }
  };

  const checkForDuplicates = (receiptsData) => {
    const found = [];

    receiptsData.forEach(newReceipt => {
      const duplicate = existingReceipts.find(existing => {
        const vendorMatch = 
          existing.vendor.toLowerCase() === newReceipt.vendor.toLowerCase() ||
          existing.vendor.toLowerCase().includes(newReceipt.vendor.toLowerCase()) ||
          newReceipt.vendor.toLowerCase().includes(existing.vendor.toLowerCase());
        
        const amountMatch = Math.abs(existing.total_amount - newReceipt.total_amount) < 0.02;
        
        const dateMatch = Math.abs(
          new Date(existing.date).getTime() - new Date(newReceipt.date).getTime()
        ) < 3 * 24 * 60 * 60 * 1000; // Within 3 days

        return vendorMatch && amountMatch && dateMatch;
      });

      if (duplicate) {
        found.push({
          newReceipt,
          existingReceipt: duplicate
        });
      }
    });

    return found;
  };

  const handleSaveAll = async (receiptsData) => {
    const duplicateList = checkForDuplicates(receiptsData);

    if (duplicateList.length > 0) {
      setDuplicates(duplicateList);
      setPendingSaveData(receiptsData);
      setShowDuplicateWarning(true);
      return;
    }

    await saveBatch(receiptsData);
  };

  const saveBatch = async (receiptsData) => {
    setIsSaving(true);
    setError(null);
    
    try {
      await base44.entities.Receipt.bulkCreate(receiptsData);
      setSuccess(`Successfully saved ${receiptsData.length} receipt${receiptsData.length !== 1 ? 's' : ''}!`);
      
      setTimeout(() => {
        navigate(createPageUrl("Dashboard"));
      }, 1500);
    } catch (err) {
      setError(`Error saving receipts: ${err.message}`);
    }
    
    setIsSaving(false);
  };

  const handleProceedWithDuplicates = async () => {
    setShowDuplicateWarning(false);
    await saveBatch(pendingSaveData);
    setPendingSaveData(null);
    setDuplicates([]);
  };

  const handleCancelDuplicates = () => {
    setShowDuplicateWarning(false);
    setPendingSaveData(null);
    setDuplicates([]);
  };

  const handleCancelBatch = () => {
    setExtractedReceipts([]);
    setFiles([]);
    setProcessing([]);
    setProgress([]);
  };

  const dragHandlers = {
    onDragEnter: handleDrag,
    onDragLeave: handleDrag,
    onDragOver: handleDrag,
    onDrop: handleDrop,
  };

  return (
    <div className="min-h-screen p-6 md:p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate(createPageUrl("Dashboard"))}
            className="rounded-xl border-2"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-4xl font-bold text-slate-900 mb-1 tracking-tight">
              Upload Documents
            </h1>
            <p className="text-slate-600 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-500" />
              AI-powered batch extraction for receipts and invoices
            </p>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <Alert variant="destructive" className="border-2">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {success && (
          <Alert className="border-2 border-emerald-200 bg-emerald-50 text-emerald-900">
            <CheckCircle className="h-4 w-4" />
            <AlertDescription>{success}</AlertDescription>
          </Alert>
        )}

        {/* AI Enhancement Notice */}
        {extractedReceipts.length === 0 && files.length === 0 && (
          <Card className="border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 to-cyan-50">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-xl bg-emerald-100">
                  <Sparkles className="w-6 h-6 text-emerald-600" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-slate-900 mb-2">Batch Processing</h3>
                  <ul className="text-sm text-slate-600 space-y-1">
                    <li>• Upload multiple receipts at once</li>
                    <li>• AI extracts all data automatically</li>
                    <li>• Duplicate detection prevents errors</li>
                    <li>• Review and edit before saving</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Content */}
        {extractedReceipts.length === 0 ? (
          <>
            <Card className="border-2 border-slate-200 shadow-xl overflow-hidden">
              <CardContent className="p-8">
                <UploadZone
                  onFileSelect={handleFileInput}
                  onCameraCapture={(file) => addFiles([file])}
                  dragActive={dragActive}
                  onDragHandlers={dragHandlers}
                />
              </CardContent>
            </Card>

            {files.length > 0 && (
              <Card className="border-2 border-slate-200 shadow-xl">
                <CardHeader className="border-b border-slate-200 bg-slate-50">
                  <h3 className="font-semibold text-slate-900 text-lg">
                    Uploaded Files ({files.length})
                  </h3>
                </CardHeader>
                <CardContent className="p-6">
                  <FilePreview
                    files={files}
                    processing={processing}
                    progress={progress}
                    onRemove={removeFile}
                  />
                  
                  <Button
                    className="w-full mt-6 bg-slate-900 hover:bg-slate-800 h-12 text-base shadow-lg shadow-slate-900/20 gap-2"
                    onClick={processAllFiles}
                    disabled={files.length === 0 || processing.some(p => p)}
                  >
                    <Sparkles className="w-4 h-4" />
                    Process All with AI
                  </Button>
                </CardContent>
              </Card>
            )}
          </>
        ) : (
          <BatchReceiptReview
            receipts={extractedReceipts}
            onSaveAll={handleSaveAll}
            onCancel={handleCancelBatch}
            isSaving={isSaving}
          />
        )}

        <DuplicateWarningModal
          open={showDuplicateWarning}
          onClose={handleCancelDuplicates}
          onProceed={handleProceedWithDuplicates}
          duplicates={duplicates}
        />
      </div>
    </div>
  );
}