import React, { useState, useEffect } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2, Save, X, Sparkles, FileText, Receipt as ReceiptIcon, Folder, CreditCard } from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

// Removed DEFAULT_CATEGORIES constant as it's now fetched from API

const PAYMENT_METHODS = ["cash", "credit_card", "debit_card", "digital_wallet", "other"];

const DOCUMENT_TYPES = [
  { value: "receipt", label: "Receipt", icon: ReceiptIcon },
  { value: "invoice", label: "Invoice", icon: FileText }
];

export default function ReceiptReview({ extractedData, onSave, onCancel, isSaving, compact = false }) {
  const [data, setData] = useState(extractedData);
  const [open, setOpen] = useState(false);
  const [customCategories, setCustomCategories] = useState([]);

  const { data: folders = [] } = useQuery({
    queryKey: ['folders'],
    queryFn: () => base44.entities.Folder.list('-created_date'),
  });

  const { data: fetchedCategories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => base44.entities.Category.list('name'),
  });

  // Update local state when extractedData changes (for batch editing)
  useEffect(() => {
    setData(extractedData);
  }, [extractedData]);

  const defaultCategories = fetchedCategories.map(c => c.name);
  const allCategories = [...defaultCategories, ...customCategories];

  const updateField = (field, value) => {
    const newData = { ...data, [field]: value };
    setData(newData);
    if (compact) {
      onSave(newData);
    }
  };

  const handleCategorySelect = (value) => {
    updateField('category', value);
    setOpen(false);
  };

  const handleAddCustomCategory = (value) => {
    if (value && !allCategories.includes(value)) {
      setCustomCategories(prev => [...prev, value]);
      updateField('category', value);
      setOpen(false);
    }
  };

  const updateItem = (index, field, value) => {
    const newItems = [...(data.items || [])];
    newItems[index] = { ...newItems[index], [field]: value };
    
    if (field === 'quantity' || field === 'unit_price') {
      newItems[index].total = (newItems[index].quantity || 0) * (newItems[index].unit_price || 0);
    }
    
    const newData = { ...data, items: newItems };
    setData(newData);
    if (compact) {
      onSave(newData);
    }
  };

  const addItem = () => {
    const newData = {
      ...data,
      items: [...(data.items || []), { description: '', quantity: 1, unit_price: 0, total: 0 }]
    };
    setData(newData);
    if (compact) {
      onSave(newData);
    }
  };

  const removeItem = (index) => {
    const newData = {
      ...data,
      items: data.items.filter((_, i) => i !== index)
    };
    setData(newData);
    if (compact) {
      onSave(newData);
    }
  };

  const calculateItemsTotal = () => {
    return data.items?.reduce((sum, item) => sum + (item.total || 0), 0) || 0;
  };

  const calculateTotal = () => {
    const subtotal = data.subtotal || calculateItemsTotal();
    const tax = data.tax_amount || 0;
    const tip = data.tip_amount || 0;
    return subtotal + tax + tip;
  };

  const recalculateSubtotal = () => {
    const itemsTotal = calculateItemsTotal();
    const newData = { ...data, subtotal: itemsTotal };
    setData(newData);
    if (compact) {
      onSave(newData);
    }
  };

  const handleSave = () => {
    if (!compact) {
      onSave(data);
    }
  };

  // For compact mode, hide the save/cancel buttons and make it auto-save on change
  const showFooter = !compact;

  return (
    <Card className={compact ? "border-0 shadow-none" : "border-slate-200 shadow-xl"}>
      {!compact && (
        <CardHeader className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-white">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                Review & Edit Details
                {data.suggested_category && (
                  <Badge className="bg-emerald-100 text-emerald-700 gap-1 text-xs">
                    <Sparkles className="w-3 h-3" />
                    AI Suggested
                  </Badge>
                )}
              </CardTitle>
              <p className="text-sm text-slate-600 mt-1">
                Verify the extracted information and make any necessary changes
              </p>
            </div>
            {data.document_type && (
              <Badge variant="outline" className="gap-2">
                {data.document_type === 'invoice' ? (
                  <FileText className="w-4 h-4" />
                ) : (
                  <ReceiptIcon className="w-4 h-4" />
                )}
                {data.document_type.charAt(0).toUpperCase() + data.document_type.slice(1)}
              </Badge>
            )}
          </div>
        </CardHeader>
      )}
      
      <CardContent className={compact ? "space-y-4 p-4" : "space-y-6 p-6"}>
        {/* Basic Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label htmlFor="vendor">Vendor *</Label>
            <Input
              id="vendor"
              value={data.vendor || ''}
              onChange={(e) => updateField('vendor', e.target.value)}
              placeholder="Store or merchant name"
              className="border-slate-300"
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="date">Date *</Label>
            <Input
              id="date"
              type="date"
              value={data.date || ''}
              onChange={(e) => updateField('date', e.target.value)}
              className="border-slate-300"
            />
          </div>

          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="folder" className="flex items-center gap-1.5">
              <Folder className="w-3.5 h-3.5" />
              Job / Folder
            </Label>
            <Select
              value={data.folder_id || 'none'}
              onValueChange={(value) => updateField('folder_id', value === 'none' ? null : value)}
            >
              <SelectTrigger className="border-slate-300">
                <SelectValue placeholder="Select a job" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None (Unfiled)</SelectItem>
                {folders.map((folder) => (
                  <SelectItem key={folder.id} value={folder.id}>
                    {folder.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-slate-500">
              Organize this receipt under a specific job
            </p>
          </div>
          
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="category">
              Cost Code Category *
              {data.suggested_category && (
                <Badge variant="outline" className="ml-2 text-xs gap-1">
                  <Sparkles className="w-3 h-3" />
                  Suggested
                </Badge>
              )}
            </Label>
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={open}
                  className="w-full justify-between border-slate-300"
                >
                  {data.category || "Select or type a category..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-full p-0" align="start">
                <Command>
                  <CommandInput 
                    placeholder="Search or type new category..." 
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomCategory(e.target.value);
                      }
                    }}
                  />
                  <CommandEmpty>
                    <div className="p-2 text-sm text-slate-600">
                      Press Enter to add as custom category
                    </div>
                  </CommandEmpty>
                  {defaultCategories.length > 0 && (
                    <CommandGroup heading="Default Categories">
                      {defaultCategories.map((category) => (
                        <CommandItem
                          key={category}
                          value={category}
                          onSelect={() => handleCategorySelect(category)}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              data.category === category ? "opacity-100" : "opacity-0"
                            )}
                          />
                          {category}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  )}
                  {customCategories.length > 0 && (
                    <CommandGroup heading="Custom Categories">
                      {customCategories.map((category) => (
                        <CommandItem
                          key={category}
                          value={category}
                          onSelect={() => handleCategorySelect(category)}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              data.category === category ? "opacity-100" : "opacity-0"
                            )}
                          />
                          {category}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  )}
                </Command>
              </PopoverContent>
            </Popover>
            <p className="text-xs text-slate-500">
              Select from list or type to add a custom category
            </p>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="payment_method">Payment Method</Label>
            <Select
              value={data.payment_method || 'credit_card'}
              onValueChange={(value) => updateField('payment_method', value)}
            >
              <SelectTrigger className="border-slate-300">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((method) => (
                  <SelectItem key={method} value={method}>
                    {method.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="card_last_four" className="flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5" />
              Card Last 4 Digits *
            </Label>
            <Input
              id="card_last_four"
              value={data.card_last_four || ''}
              onChange={(e) => updateField('card_last_four', e.target.value)}
              placeholder="1234"
              maxLength={4}
              required
              className="border-slate-300"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="document_type">Document Type</Label>
            <Select
              value={data.document_type || 'receipt'}
              onValueChange={(value) => updateField('document_type', value)}
            >
              <SelectTrigger className="border-slate-300">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DOCUMENT_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="currency">Currency</Label>
            <Input
              id="currency"
              value={data.currency || 'USD'}
              onChange={(e) => updateField('currency', e.target.value)}
              placeholder="USD"
              className="border-slate-300"
            />
          </div>
        </div>

        {/* Line Items */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Label className="text-base font-semibold">Line Items</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={recalculateSubtotal}
                className="gap-2 text-xs"
              >
                <Sparkles className="w-3 h-3" />
                Recalc Subtotal
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addItem}
                className="gap-2"
              >
                <Plus className="w-4 h-4" /> Add Item
              </Button>
            </div>
          </div>
          
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead className="font-semibold">Description</TableHead>
                  <TableHead className="font-semibold w-24">Qty</TableHead>
                  <TableHead className="font-semibold w-28">Unit Price</TableHead>
                  <TableHead className="font-semibold w-28">Total</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items?.map((item, index) => (
                  <TableRow key={index}>
                    <TableCell>
                      <Textarea
                        value={item.description || ''}
                        onChange={(e) => updateItem(index, 'description', e.target.value)}
                        placeholder="Item name"
                        className="border-slate-300 min-h-[60px]"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        value={item.quantity || ''}
                        onChange={(e) => updateItem(index, 'quantity', parseFloat(e.target.value) || 0)}
                        className="border-slate-300"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.unit_price || ''}
                        onChange={(e) => updateItem(index, 'unit_price', parseFloat(e.target.value) || 0)}
                        className="border-slate-300"
                      />
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold text-slate-900 px-2">
                        ${(item.total || 0).toFixed(2)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeItem(index)}
                        className="hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {(!data.items || data.items.length === 0) && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-slate-500 py-8">
                      No items added. Click "Add Item" to get started.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Totals Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="subtotal">Subtotal</Label>
            <Input
              id="subtotal"
              type="number"
              step="0.01"
              value={data.subtotal || ''}
              onChange={(e) => updateField('subtotal', parseFloat(e.target.value) || 0)}
              placeholder="0.00"
              className="border-slate-300"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="tax_amount">Tax Amount</Label>
            <Input
              id="tax_amount"
              type="number"
              step="0.01"
              value={data.tax_amount || ''}
              onChange={(e) => updateField('tax_amount', parseFloat(e.target.value) || 0)}
              placeholder="0.00"
              className="border-slate-300"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="tip_amount">Tip Amount</Label>
            <Input
              id="tip_amount"
              type="number"
              step="0.01"
              value={data.tip_amount || ''}
              onChange={(e) => updateField('tip_amount', parseFloat(e.target.value) || 0)}
              placeholder="0.00"
              className="border-slate-300"
            />
          </div>
        </div>

        {/* Total Display */}
        <div className="flex justify-between items-center p-6 bg-gradient-to-r from-slate-50 to-slate-100 rounded-xl border-2 border-slate-200">
          <div>
            <span className="text-lg font-semibold text-slate-700">Total Amount</span>
            <p className="text-xs text-slate-500 mt-1">
              Calculated: ${calculateTotal().toFixed(2)}
            </p>
          </div>
          <div className="text-right">
            <Input
              type="number"
              step="0.01"
              value={data.total_amount || ''}
              onChange={(e) => updateField('total_amount', parseFloat(e.target.value) || 0)}
              className="text-3xl font-bold h-auto py-2 px-4 text-right border-2 w-48"
            />
            <p className="text-xs text-slate-500 mt-1">
              {Math.abs(calculateTotal() - (data.total_amount || 0)) > 0.01 && (
                <span className="text-amber-600">⚠ Totals don't match</span>
              )}
            </p>
          </div>
        </div>

        {/* Notes */}
        <div className="space-y-2">
          <Label htmlFor="notes">Notes (Optional)</Label>
          <Textarea
            id="notes"
            value={data.notes || ''}
            onChange={(e) => updateField('notes', e.target.value)}
            placeholder="Add any additional notes about this receipt..."
            className="border-slate-300 min-h-[80px]"
          />
        </div>
      </CardContent>

      {showFooter && (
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
            onClick={handleSave}
            disabled={isSaving}
            className="bg-emerald-600 hover:bg-emerald-700 gap-2"
          >
            {isSaving ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" /> Save {data.document_type === 'invoice' ? 'Invoice' : 'Receipt'}
              </>
            )}
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}