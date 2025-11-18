import React, { useState, useEffect } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { format } from "date-fns";
import { Calendar, CreditCard, FileText, ExternalLink, Tag, Folder, Save, Receipt as ReceiptIcon, Trash2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

const categoryStyles = {
  "01-00 General Requirements": "bg-slate-50 text-slate-700 border-slate-200",
  "01-51 Temporary Utilities": "bg-blue-50 text-blue-700 border-blue-200",
  "02-00 Existing Conditions": "bg-amber-50 text-amber-700 border-amber-200",
  "02-41 Demolition": "bg-red-50 text-red-700 border-red-200",
  "03-00 Concrete": "bg-stone-50 text-stone-700 border-stone-200",
  "03-80 Concrete Cutting and Boring": "bg-gray-50 text-gray-700 border-gray-200"
};

export default function ReceiptDetailsModal({ receipt, open, onClose }) {
  const [isEditing, setIsEditing] = useState(false);
  const [folderId, setFolderId] = useState('');
  const [category, setCategory] = useState('');
  const queryClient = useQueryClient();

  const { data: folders = [] } = useQuery({
    queryKey: ['folders'],
    queryFn: () => base44.entities.Folder.list('-created_date'),
    enabled: open,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => base44.entities.Category.list('name'),
    enabled: open,
  });

  useEffect(() => {
    if (receipt) {
      setFolderId(receipt.folder_id || '');
      setCategory(receipt.category || '');
    }
  }, [receipt]);

  const updateMutation = useMutation({
    mutationFn: (data) => base44.entities.Receipt.update(receipt.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      setIsEditing(false);
      toast.success('Receipt updated successfully');
    },
    onError: (error) => {
      toast.error(`Error updating receipt: ${error.message}`);
      console.error('Update error:', error);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Receipt.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      toast.success('Receipt deleted successfully');
      onClose();
    },
    onError: (error) => {
      toast.error(`Error deleting receipt: ${error.message}`);
    }
  });

  const handleSave = () => {
    const updateData = {};
    
    if (folderId !== (receipt.folder_id || '')) {
      updateData.folder_id = folderId || null;
    }
    
    if (category !== (receipt.category || '')) {
      updateData.category = category || null;
    }

    if (Object.keys(updateData).length > 0) {
      updateMutation.mutate(updateData);
    } else {
      setIsEditing(false);
    }
  };

  const handleDelete = () => {
    if (window.confirm(`Delete receipt from ${receipt.vendor}?`)) {
      deleteMutation.mutate(receipt.id);
    }
  };

  if (!receipt) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-3">
              {receipt.document_type === 'invoice' ? (
                <FileText className="w-6 h-6 text-slate-700" />
              ) : (
                <ReceiptIcon className="w-6 h-6 text-slate-700" />
              )}
              {receipt.document_type === 'invoice' ? 'Invoice' : 'Receipt'} Details
            </DialogTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
              className="text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
          </div>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* Header Info */}
          <div className="p-6 rounded-xl bg-gradient-to-br from-slate-50 to-slate-100/50 border border-slate-200">
            <h3 className="text-2xl font-bold text-slate-900 mb-4">{receipt.vendor}</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2 text-slate-600">
                <Calendar className="w-4 h-4" />
                <span className="text-sm">{format(new Date(receipt.date), "MMMM d, yyyy")}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <CreditCard className="w-4 h-4" />
                <span className="text-sm">{receipt.payment_method?.replace('_', ' ')}</span>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 flex-wrap">
              {receipt.category && !isEditing && (
                <Badge className={`${categoryStyles[receipt.category] || 'bg-slate-50 text-slate-700 border-slate-200'} border font-medium`}>
                  <Tag className="w-3 h-3 mr-1" />
                  {receipt.category}
                </Badge>
              )}
              {receipt.document_type && (
                <Badge variant="outline">
                  {receipt.document_type === 'invoice' ? 'Invoice' : 'Receipt'}
                </Badge>
              )}
            </div>
          </div>

          {/* Organization & Category Section */}
          <div className="p-6 rounded-xl border-2 border-slate-200 bg-white space-y-4">
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-semibold text-slate-900 flex items-center gap-2">
                <Folder className="w-4 h-4" />
                Organization
              </h4>
              {!isEditing ? (
                <Button size="sm" variant="outline" onClick={() => setIsEditing(true)}>
                  Edit
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => {
                    setIsEditing(false);
                    setFolderId(receipt.folder_id || '');
                    setCategory(receipt.category || '');
                  }}>
                    Cancel
                  </Button>
                  <Button 
                    size="sm" 
                    onClick={handleSave}
                    disabled={updateMutation.isPending}
                    className="gap-1"
                  >
                    {updateMutation.isPending ? (
                      <>
                        <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-3 h-3" />
                        Save
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="folder" className="flex items-center gap-1.5">
                  <Folder className="w-3.5 h-3.5" />
                  Job Folder
                </Label>
                {isEditing ? (
                  <Select value={folderId} onValueChange={setFolderId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select folder" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={null}>None (Unfiled)</SelectItem>
                      {folders.map((folder) => (
                        <SelectItem key={folder.id} value={folder.id}>
                          {folder.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <div className="p-2 rounded bg-slate-50 border border-slate-200">
                    {receipt.folder_id ? (
                      <span className="text-sm">
                        {folders.find(f => f.id === receipt.folder_id)?.name || 'Unknown Folder'}
                      </span>
                    ) : (
                      <span className="text-sm text-slate-400">Unfiled</span>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="category" className="flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5" />
                  Cost Code
                </Label>
                {isEditing ? (
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={null}>None</SelectItem>
                      {categories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.name}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <div className="p-2 rounded bg-slate-50 border border-slate-200">
                    {receipt.category ? (
                      <span className="text-sm">{receipt.category}</span>
                    ) : (
                      <span className="text-sm text-slate-400">No category</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Items */}
          {receipt.items && receipt.items.length > 0 && (
            <div>
              <h4 className="font-semibold text-slate-900 mb-3">Items</h4>
              <div className="space-y-2">
                {receipt.items.map((item, index) => (
                  <div key={index} className="flex justify-between items-start p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="flex-1">
                      <p className="font-medium text-slate-900 whitespace-pre-wrap">{item.description}</p>
                      <p className="text-sm text-slate-500 mt-1">
                        Qty: {item.quantity} × ${item.unit_price?.toFixed(2)}
                      </p>
                    </div>
                    <p className="font-semibold text-slate-900">${item.total?.toFixed(2)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Summary */}
          <div className="border-t border-slate-200 pt-4">
            <div className="space-y-2">
              {receipt.subtotal > 0 && (
                <div className="flex justify-between text-sm text-slate-600">
                  <span>Subtotal</span>
                  <span>${receipt.subtotal.toFixed(2)}</span>
                </div>
              )}
              {receipt.tax_amount > 0 && (
                <div className="flex justify-between text-sm text-slate-600">
                  <span>Tax</span>
                  <span>${receipt.tax_amount.toFixed(2)}</span>
                </div>
              )}
              {receipt.tip_amount > 0 && (
                <div className="flex justify-between text-sm text-slate-600">
                  <span>Tip</span>
                  <span>${receipt.tip_amount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between items-center pt-2 border-t border-slate-200">
                <span className="font-semibold text-slate-900">Total</span>
                <span className="text-2xl font-bold text-slate-900">${receipt.total_amount.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Notes */}
          {receipt.notes && (
            <div>
              <h4 className="font-semibold text-slate-900 mb-2">Notes</h4>
              <p className="text-sm text-slate-600 p-3 rounded-lg bg-slate-50 border border-slate-200">
                {receipt.notes}
              </p>
            </div>
          )}

          {/* View Original */}
          {receipt.file_url && (
            <Button
              variant="outline"
              className="w-full"
              asChild
            >
              <a href={receipt.file_url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2">
                <ExternalLink className="w-4 h-4" />
                View Original {receipt.document_type === 'invoice' ? 'Invoice' : 'Receipt'}
              </a>
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}