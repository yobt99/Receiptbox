import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Receipt, Plus, Search, Download, TrendingUp, Calendar, CreditCard, X, Folder, Archive, FolderDown } from "lucide-react";
import { format, startOfMonth, endOfMonth, subMonths, startOfYear } from "date-fns";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import StatsCard from "../components/dashboard/StatsCard";
import ReceiptCard from "../components/dashboard/ReceiptCard";
import ReceiptDetailsModal from "../components/dashboard/ReceiptDetailsModal";
import FolderSidebar from "../components/folders/FolderSidebar";
import JobFolders from "../components/dashboard/JobFolders";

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

export default function Dashboard() {
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [selectedFolder, setSelectedFolder] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [showDownloadDialog, setShowDownloadDialog] = useState(false);
  const [dateRange, setDateRange] = useState("all");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const { data: allReceipts = [], isLoading } = useQuery({
    queryKey: ['receipts'],
    queryFn: () => base44.entities.Receipt.list('-date'),
  });

  const { data: folders = [] } = useQuery({
    queryKey: ['folders'],
    queryFn: () => base44.entities.Folder.list('-created_date'),
  });

  const isAdmin = currentUser?.role === 'admin';
  const receipts = isAdmin ? allReceipts : allReceipts.filter(r => r.created_by === currentUser?.email);

  const filteredByFolder = selectedFolder === null
    ? receipts
    : selectedFolder === 'unfiled'
    ? receipts.filter(r => !r.folder_id)
    : receipts.filter(r => r.folder_id === selectedFolder);

  const filteredReceipts = filteredByFolder.filter(receipt => 
    receipt.vendor?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    receipt.category?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const currentFolder = selectedFolder && selectedFolder !== 'unfiled' 
    ? folders.find(f => f.id === selectedFolder) 
    : null;

  const totalAmount = filteredByFolder.reduce((sum, r) => sum + (r.total_amount || 0), 0);
  const currentMonthReceipts = filteredByFolder.filter(r => {
    const date = new Date(r.date);
    return date >= startOfMonth(new Date()) && date <= endOfMonth(new Date());
  });
  const monthlyTotal = currentMonthReceipts.reduce((sum, r) => sum + (r.total_amount || 0), 0);
  const avgAmount = filteredByFolder.length > 0 ? totalAmount / filteredByFolder.length : 0;

  const getDateRangeFilter = () => {
    const now = new Date();
    
    switch (dateRange) {
      case "thisMonth":
        return { start: startOfMonth(now), end: endOfMonth(now) };
      case "lastMonth":
        return { start: startOfMonth(subMonths(now, 1)), end: endOfMonth(subMonths(now, 1)) };
      case "last3Months":
        return { start: subMonths(now, 3), end: now };
      case "last6Months":
        return { start: subMonths(now, 6), end: now };
      case "thisYear":
        return { start: startOfYear(now), end: now };
      case "custom":
        return { 
          start: customStartDate ? new Date(customStartDate) : null, 
          end: customEndDate ? new Date(customEndDate) : null 
        };
      default:
        return { start: null, end: null };
    }
  };

  const exportToCSV = () => {
    const headers = ['Date', 'Vendor', 'Job Folder', 'Category', 'Payment Method', 'Card Last 4', 'Amount', 'Currency', 'Uploaded By'];
    const rows = filteredByFolder.map(r => {
      const folderName = r.folder_id ? (folders.find(f => f.id === r.folder_id)?.name || '') : '';
      return [
        format(new Date(r.date), 'yyyy-MM-dd'),
        r.vendor,
        folderName,
        r.category || '',
        r.payment_method,
        r.card_last_four || '',
        r.total_amount,
        r.currency || 'USD',
        r.created_by || ''
      ];
    });
    
    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `receipts-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  const exportBackup = () => {
    const backup = {
      export_date: format(new Date(), 'yyyy-MM-dd HH:mm:ss'),
      receipts: receipts,
      folders: folders,
      total_receipts: receipts.length,
      total_folders: folders.length,
      total_amount: receipts.reduce((sum, r) => sum + (r.total_amount || 0), 0)
    };
    
    const json = JSON.stringify(backup, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-${format(new Date(), 'yyyy-MM-dd')}.json`;
    a.click();
  };

  const downloadAllReceipts = async () => {
    const { start, end } = getDateRangeFilter();
    
    setDownloadingAll(true);
    setShowDownloadDialog(false);
    
    try {
      const response = await base44.functions.invoke('downloadReceiptsZip', {
        folder_id: selectedFolder || '',
        start_date: start ? format(start, 'yyyy-MM-dd') : '',
        end_date: end ? format(end, 'yyyy-MM-dd') : ''
      });

      const blob = new Blob([response.data], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `receipts-${format(new Date(), 'yyyy-MM-dd')}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      
      alert('Download started!');
    } catch (err) {
      alert(`Error: ${err.message}`);
    }
    
    setDownloadingAll(false);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Sidebar */}
      <div className="w-full lg:w-64 border-b lg:border-r lg:border-b-0 border-slate-200 bg-white/50 backdrop-blur-sm p-4 lg:p-6 lg:block">
        <FolderSidebar
          selectedFolder={selectedFolder}
          onSelectFolder={setSelectedFolder}
          receipts={receipts}
        />
      </div>

      {/* Main Content */}
      <div className="flex-1 p-4 md:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto space-y-6 md:space-y-8">
          {/* Header */}
          <div className="flex flex-col gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold text-slate-900 mb-1 md:mb-2 tracking-tight">
                {isAdmin ? 'All Receipts' : 'Your Receipts'}
              </h1>
              <p className="text-sm md:text-base text-slate-600">
                {isAdmin ? 'View and manage all company receipts' : 'Track and manage your expenses'}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
              {isAdmin && (
                <Button
                  variant="outline"
                  onClick={exportBackup}
                  disabled={receipts.length === 0}
                  className="w-full sm:w-auto gap-2 border-2 justify-center"
                >
                  <Archive className="w-4 h-4" />
                  <span className="sm:inline">Backup</span>
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => setShowDownloadDialog(true)}
                disabled={filteredByFolder.filter(r => r.file_url).length === 0}
                className="w-full sm:w-auto gap-2 border-2 justify-center"
              >
                <FolderDown className="w-4 h-4" />
                <span className="sm:inline">Download All</span>
              </Button>
              <Button
                variant="outline"
                onClick={exportToCSV}
                disabled={filteredByFolder.length === 0}
                className="w-full sm:w-auto gap-2 border-2 justify-center"
              >
                <Download className="w-4 h-4" />
                <span className="sm:inline">Export</span>
              </Button>
              <Link to={createPageUrl("Upload")} className="w-full sm:w-auto">
                <Button className="w-full bg-slate-900 hover:bg-slate-800 gap-2 shadow-lg shadow-slate-900/20 justify-center">
                  <Plus className="w-4 h-4" />
                  Add Receipt
                </Button>
              </Link>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
            <StatsCard
              title="Total Receipts"
              value={filteredByFolder.length}
              subtitle={selectedFolder ? 'In folder' : 'All time'}
              icon={Receipt}
            />
            <StatsCard
              title="Total Spent"
              value={`$${totalAmount.toFixed(2)}`}
              subtitle={selectedFolder ? 'In folder' : 'All time'}
              icon={TrendingUp}
              trend="+12%"
              trendUp={true}
            />
            <StatsCard
              title="This Month"
              value={`$${monthlyTotal.toFixed(2)}`}
              subtitle={`${currentMonthReceipts.length} receipts`}
              icon={Calendar}
            />
            <StatsCard
              title="Average Amount"
              value={`$${avgAmount.toFixed(2)}`}
              subtitle="Per receipt"
              icon={CreditCard}
            />
          </div>

          {/* Job Folders - only show if no folder is selected */}
          {!selectedFolder && (
            <JobFolders receipts={receipts} onSelectFolder={setSelectedFolder} />
          )}

          {/* Active Folder Banner */}
          {currentFolder && (
            <div className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl border-2 ${colorMap[currentFolder.color] || 'bg-blue-500'} bg-opacity-10 border-opacity-30`}>
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className={`p-2 rounded-lg ${colorMap[currentFolder.color] || 'bg-blue-500'} flex-shrink-0`}>
                  <Folder className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-slate-900 truncate">{currentFolder.name}</h3>
                  {currentFolder.description && (
                    <p className="text-sm text-slate-600 truncate">{currentFolder.description}</p>
                  )}
                </div>
                <Badge variant="outline" className="flex-shrink-0">
                  {filteredByFolder.length} {filteredByFolder.length === 1 ? 'receipt' : 'receipts'}
                </Badge>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedFolder(null)}
                className="gap-2 w-full sm:w-auto"
              >
                <X className="w-4 h-4" />
                Close
              </Button>
            </div>
          )}

          {/* Unfiled Banner */}
          {selectedFolder === 'unfiled' && (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl border-2 border-slate-200 bg-slate-50">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="p-2 rounded-lg bg-slate-400 flex-shrink-0">
                  <Folder className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-slate-900">Unfiled Receipts</h3>
                  <p className="text-sm text-slate-600 hidden sm:block">Receipts not assigned to any folder</p>
                </div>
                <Badge variant="outline" className="flex-shrink-0">
                  {filteredByFolder.length} {filteredByFolder.length === 1 ? 'receipt' : 'receipts'}
                </Badge>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedFolder(null)}
                className="gap-2 w-full sm:w-auto"
              >
                <X className="w-4 h-4" />
                View All
              </Button>
            </div>
          )}

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 md:w-5 md:h-5 text-slate-400" />
            <Input
              placeholder="Search by vendor or category..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 md:pl-12 h-10 md:h-12 border-2 border-slate-200 focus:border-slate-400 bg-white/50 text-sm md:text-base"
            />
          </div>

          {/* Receipts Grid */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-48 bg-slate-100 rounded-2xl animate-pulse" />
              ))}
            </div>
          ) : filteredReceipts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6">
              {filteredReceipts.map((receipt) => (
                <ReceiptCard
                  key={receipt.id}
                  receipt={receipt}
                  onClick={() => setSelectedReceipt(receipt)}
                  showUploader={isAdmin}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 md:py-16 px-4">
              <div className="inline-flex items-center justify-center w-16 h-16 md:w-24 md:h-24 rounded-2xl bg-slate-100 mb-4 md:mb-6">
                <Receipt className="w-8 h-8 md:w-12 md:h-12 text-slate-400" />
              </div>
              <h3 className="text-lg md:text-xl font-semibold text-slate-900 mb-2">
                {searchQuery ? 'No receipts found' : 'No receipts yet'}
              </h3>
              <p className="text-sm md:text-base text-slate-600 mb-4 md:mb-6">
                {searchQuery 
                  ? 'Try adjusting your search terms' 
                  : 'Start tracking your expenses by uploading your first receipt'
                }
              </p>
              {!searchQuery && (
                <Link to={createPageUrl("Upload")}>
                  <Button className="bg-slate-900 hover:bg-slate-800 gap-2 w-full sm:w-auto">
                    <Plus className="w-4 h-4" />
                    Add Your First Receipt
                  </Button>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>

      <ReceiptDetailsModal
        receipt={selectedReceipt}
        open={!!selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      />

      {/* Download Dialog */}
      <Dialog open={showDownloadDialog} onOpenChange={setShowDownloadDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Download Receipts</DialogTitle>
            <DialogDescription>
              Select a date range to download receipt images organized in folders
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="dateRange">Date Range</Label>
              <Select value={dateRange} onValueChange={setDateRange}>
                <SelectTrigger id="dateRange">
                  <SelectValue placeholder="Select date range" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Time</SelectItem>
                  <SelectItem value="thisMonth">This Month</SelectItem>
                  <SelectItem value="lastMonth">Last Month</SelectItem>
                  <SelectItem value="last3Months">Last 3 Months</SelectItem>
                  <SelectItem value="last6Months">Last 6 Months</SelectItem>
                  <SelectItem value="thisYear">This Year</SelectItem>
                  <SelectItem value="custom">Custom Range</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {dateRange === "custom" && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startDate">Start Date</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endDate">End Date</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDownloadDialog(false)}>
              Cancel
            </Button>
            <Button onClick={downloadAllReceipts} disabled={downloadingAll}>
              {downloadingAll ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  Downloading...
                </>
              ) : (
                <>
                  <FolderDown className="w-4 h-4 mr-2" />
                  Download Zip
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}