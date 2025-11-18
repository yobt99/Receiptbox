import React, { useState } from 'react';
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Folder, Plus, MoreVertical, Edit2, Trash2, FolderOpen } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import CreateFolderDialog from "./CreateFolderDialog";
import EditFolderDialog from "./EditFolderDialog";

const colorMap = {
  slate: "bg-slate-500", red: "bg-red-500", orange: "bg-orange-500",
  amber: "bg-amber-500", yellow: "bg-yellow-500", lime: "bg-lime-500",
  green: "bg-green-500", emerald: "bg-emerald-500", teal: "bg-teal-500",
  cyan: "bg-cyan-500", sky: "bg-sky-500", blue: "bg-blue-500",
  indigo: "bg-indigo-500", violet: "bg-violet-500", purple: "bg-purple-500",
  fuchsia: "bg-fuchsia-500", pink: "bg-pink-500", rose: "bg-rose-500"
};

export default function FolderSidebar({ selectedFolder, onSelectFolder, receipts = [] }) {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingFolder, setEditingFolder] = useState(null);

  const { data: folders = [] } = useQuery({
    queryKey: ['folders'],
    queryFn: () => base44.entities.Folder.list('-created_date'),
  });

  const getReceiptCount = (folderId) => {
    return receipts.filter(r => r.folder_id === folderId).length;
  };

  const unfiledCount = receipts.filter(r => !r.folder_id).length;

  const handleDeleteFolder = async (folder) => {
    if (confirm(`Delete folder "${folder.name}"? Receipts will be moved to Unfiled.`)) {
      await base44.entities.Folder.delete(folder.id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-slate-900">Folders</h3>
        <Button
          size="icon"
          variant="ghost"
          onClick={() => setShowCreateDialog(true)}
          className="h-8 w-8"
        >
          <Plus className="w-4 h-4" />
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => onSelectFolder(null)}
          className={`
            w-24 h-24 flex flex-col items-center justify-center gap-1 p-2 rounded-xl transition-all border-2
            ${!selectedFolder 
              ? 'bg-slate-900 text-white border-slate-900 shadow-lg shadow-slate-900/20' 
              : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
            }
          `}
        >
          <FolderOpen className={`w-6 h-6 ${!selectedFolder ? 'text-emerald-300' : 'text-slate-400'}`} />
          <span className="text-[10px] font-medium text-center leading-tight">All Receipts</span>
          <Badge variant="secondary" className={`text-[10px] h-4 ${!selectedFolder ? 'bg-white/20 text-white' : 'bg-slate-100'}`}>
            {receipts.length}
          </Badge>
        </button>

        <button
          onClick={() => onSelectFolder('unfiled')}
          className={`
            w-24 h-24 flex flex-col items-center justify-center gap-1 p-2 rounded-xl transition-all border-2
            ${selectedFolder === 'unfiled'
              ? 'bg-slate-900 text-white border-slate-900 shadow-lg shadow-slate-900/20' 
              : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
            }
          `}
        >
          <Folder className={`w-6 h-6 ${selectedFolder === 'unfiled' ? 'text-emerald-300' : 'text-slate-400'}`} />
          <span className="text-[10px] font-medium text-center leading-tight">Unfiled</span>
          <Badge variant="secondary" className={`text-[10px] h-4 ${selectedFolder === 'unfiled' ? 'bg-white/20 text-white' : 'bg-slate-100'}`}>
            {unfiledCount}
          </Badge>
        </button>
      </div>

      {folders.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs text-slate-500 uppercase tracking-wider px-1">My Folders</p>
          <div className="flex flex-wrap gap-3">
            {folders.map((folder) => (
              <div
                key={folder.id}
                className="relative group"
              >
                <button
                  onClick={() => onSelectFolder(folder.id)}
                  className={`
                    w-24 h-24 flex flex-col items-center justify-center gap-2 p-2 rounded-xl transition-all border-2
                    ${selectedFolder === folder.id
                      ? 'bg-slate-900 text-white border-slate-900 shadow-lg shadow-slate-900/20' 
                      : 'bg-white hover:bg-slate-50 border-slate-200'
                    }
                  `}
                >
                  <div className={`w-10 h-10 rounded-lg ${colorMap[folder.color] || 'bg-blue-500'} flex items-center justify-center`}>
                    <Folder className="w-5 h-5 text-white" />
                  </div>
                  <span className={`text-[10px] font-medium text-center line-clamp-2 leading-tight ${selectedFolder === folder.id ? 'text-white' : 'text-slate-700'}`}>
                    {folder.name}
                  </span>
                </button>
                <div className="absolute top-1 right-1 pointer-events-none group-hover:pointer-events-auto">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className={`h-6 w-6 opacity-0 group-hover:opacity-100 ${selectedFolder === folder.id ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-white hover:bg-slate-100'}`}
                      >
                        <MoreVertical className="w-3 h-3" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setEditingFolder(folder)}>
                        <Edit2 className="w-4 h-4 mr-2" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        onClick={() => handleDeleteFolder(folder)}
                        className="text-red-600"
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <CreateFolderDialog
        open={showCreateDialog}
        onClose={() => setShowCreateDialog(false)}
      />

      {editingFolder && (
        <EditFolderDialog
          folder={editingFolder}
          open={!!editingFolder}
          onClose={() => setEditingFolder(null)}
        />
      )}
    </div>
  );
}