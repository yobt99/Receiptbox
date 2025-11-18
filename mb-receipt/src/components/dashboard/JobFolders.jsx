import React, { useState } from 'react';
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Folder, Plus, MoreVertical, Pencil, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import CreateFolderDialog from "../folders/CreateFolderDialog";
import EditFolderDialog from "../folders/EditFolderDialog";
import { toast } from "sonner";

const colorMap = {
  slate: 'bg-slate-500',
  red: 'bg-red-500',
  orange: 'bg-orange-500',
  amber: 'bg-amber-500',
  yellow: 'bg-yellow-500',
  lime: 'bg-lime-500',
  green: 'bg-green-500',
  emerald: 'bg-emerald-500',
  teal: 'bg-teal-500',
  cyan: 'bg-cyan-500',
  sky: 'bg-sky-500',
  blue: 'bg-blue-500',
  indigo: 'bg-indigo-500',
  violet: 'bg-violet-500',
  purple: 'bg-purple-500',
  fuchsia: 'bg-fuchsia-500',
  pink: 'bg-pink-500',
  rose: 'bg-rose-500',
};

export default function JobFolders({ receipts, onSelectFolder }) {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingFolder, setEditingFolder] = useState(null);
  const queryClient = useQueryClient();

  const { data: folders = [] } = useQuery({
    queryKey: ['folders'],
    queryFn: () => base44.entities.Folder.list('-created_date'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Folder.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folders'] });
      toast.success('Folder deleted successfully');
    },
    onError: (error) => {
      toast.error(`Error deleting folder: ${error.message}`);
    }
  });

  const getFolderReceiptCount = (folderId) => {
    return receipts.filter(r => r.folder_id === folderId).length;
  };

  const getFolderTotal = (folderId) => {
    return receipts
      .filter(r => r.folder_id === folderId)
      .reduce((sum, r) => sum + (r.total_amount || 0), 0);
  };

  const handleDelete = (folder, e) => {
    e.stopPropagation();
    const receiptCount = getFolderReceiptCount(folder.id);
    const message = receiptCount > 0 
      ? `Delete "${folder.name}"? ${receiptCount} receipt(s) will be unfiled.`
      : `Delete "${folder.name}"?`;
    
    if (window.confirm(message)) {
      deleteMutation.mutate(folder.id);
    }
  };

  const handleEdit = (folder, e) => {
    e.stopPropagation();
    setEditingFolder(folder);
  };

  return (
    <>
      <Card className="border-2 border-slate-200 shadow-xl">
        <CardHeader className="border-b border-slate-200 bg-slate-50">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Folder className="w-5 h-5" />
              Job Folders
            </CardTitle>
            <Button
              size="sm"
              onClick={() => setShowCreateDialog(true)}
              className="bg-slate-900 hover:bg-slate-800 gap-2"
            >
              <Plus className="w-4 h-4" />
              New Folder
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {folders.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {folders.map((folder) => {
                const receiptCount = getFolderReceiptCount(folder.id);
                const total = getFolderTotal(folder.id);
                return (
                  <div
                    key={folder.id}
                    className="relative p-4 rounded-xl border-2 border-slate-200 hover:border-slate-400 bg-white hover:shadow-lg transition-all group cursor-pointer"
                    onClick={() => onSelectFolder(folder.id)}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`p-2 rounded-lg ${colorMap[folder.color] || 'bg-blue-500'} flex-shrink-0`}>
                        <Folder className="w-5 h-5 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-slate-900 mb-1 truncate group-hover:text-slate-700">
                          {folder.name}
                        </h3>
                        {folder.description && (
                          <p className="text-sm text-slate-600 mb-2 line-clamp-2">
                            {folder.description}
                          </p>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="outline" className="text-xs">
                            {receiptCount} {receiptCount === 1 ? 'receipt' : 'receipts'}
                          </Badge>
                          {total > 0 && (
                            <span className="text-sm font-semibold text-slate-900">
                              ${total.toFixed(2)}
                            </span>
                          )}
                        </div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={(e) => handleEdit(folder, e)}>
                            <Pencil className="h-4 w-4 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={(e) => handleDelete(folder, e)}
                            className="text-red-600 focus:text-red-600"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-slate-100 mb-4">
                <Folder className="w-8 h-8 text-slate-400" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mb-2">
                No job folders yet
              </h3>
              <p className="text-slate-600 mb-6">
                Create folders to organize receipts by job or project
              </p>
              <Button
                onClick={() => setShowCreateDialog(true)}
                className="bg-slate-900 hover:bg-slate-800 gap-2"
              >
                <Plus className="w-4 h-4" />
                Create Your First Folder
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <CreateFolderDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
      />

      <EditFolderDialog
        folder={editingFolder}
        open={!!editingFolder}
        onOpenChange={(open) => !open && setEditingFolder(null)}
      />
    </>
  );
}