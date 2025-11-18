import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, AlertCircle, CheckCircle2, FileText, Clock, Send } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { format, differenceInDays } from "date-fns";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

export default function MissingReceiptsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [note, setNote] = useState("");
  const [showNoteDialog, setShowNoteDialog] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [sendingReminders, setSendingReminders] = useState(false);

  React.useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const { data: missingReceipts = [], isLoading } = useQuery({
    queryKey: ['missingReceipts'],
    queryFn: () => base44.entities.MissingReceipt.list('-transaction_date'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.MissingReceipt.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['missingReceipts'] });
      toast.success("Updated successfully");
    },
  });

  const isAdmin = currentUser?.role === 'admin';
  const filteredReceipts = isAdmin 
    ? missingReceipts 
    : missingReceipts.filter(r => r.user_email === currentUser?.email);

  const pendingReceipts = filteredReceipts.filter(r => r.status === 'pending');
  const resolvedReceipts = filteredReceipts.filter(r => r.status === 'resolved');
  const noReceiptNeeded = filteredReceipts.filter(r => r.status === 'no_receipt_needed');

  const totalPendingAmount = pendingReceipts.reduce((sum, r) => sum + (r.amount || 0), 0);

  const handleAddNote = (receipt) => {
    setSelectedReceipt(receipt);
    setNote(receipt.note || "");
    setShowNoteDialog(true);
  };

  const handleSaveNote = async () => {
    if (!note.trim()) {
      toast.error("Please enter a note");
      return;
    }

    updateMutation.mutate({
      id: selectedReceipt.id,
      data: { note, status: "no_receipt_needed" }
    });

    setShowNoteDialog(false);
    setSelectedReceipt(null);
    setNote("");
  };

  const handleMarkResolved = (receipt) => {
    updateMutation.mutate({
      id: receipt.id,
      data: { status: "resolved", resolved_date: format(new Date(), 'yyyy-MM-dd') }
    });
  };

  const sendWeeklyReminders = async () => {
    setSendingReminders(true);
    
    try {
      const now = new Date();
      const receiptsToRemind = pendingReceipts.filter(receipt => {
        if (!receipt.last_reminder_sent) return true;
        const daysSinceReminder = differenceInDays(now, new Date(receipt.last_reminder_sent));
        return daysSinceReminder >= 7;
      });

      if (receiptsToRemind.length === 0) {
        toast.info("No receipts need reminders yet");
        setSendingReminders(false);
        return;
      }

      const userGroups = receiptsToRemind.reduce((acc, receipt) => {
        if (!acc[receipt.user_email]) {
          acc[receipt.user_email] = [];
        }
        acc[receipt.user_email].push(receipt);
        return acc;
      }, {});

      let remindersSent = 0;

      for (const [email, receipts] of Object.entries(userGroups)) {
        const transactionsList = receipts.map(r => 
          `- ${format(new Date(r.transaction_date), "MMM d, yyyy")}: ${r.merchant} - $${r.amount.toFixed(2)}`
        ).join('\n');

        const totalAmount = receipts.reduce((sum, r) => sum + r.amount, 0);

        await base44.integrations.Core.SendEmail({
          to: email,
          subject: "Weekly Reminder: Missing Receipts",
          body: `Hi,

This is a weekly reminder about missing receipts that still need to be uploaded:

${transactionsList}

Total amount: $${totalAmount.toFixed(2)}

Please upload these receipts or add a note explaining why they're not available.

You can manage missing receipts at: ${window.location.origin}${createPageUrl("MissingReceipts")}

Thank you,
Masse Builders Team`
        });

        await base44.entities.Notification.create({
          user_email: email,
          title: "Weekly Reminder: Missing Receipts",
          message: `You have ${receipts.length} pending receipt${receipts.length !== 1 ? 's' : ''} waiting to be uploaded. Total: $${totalAmount.toFixed(2)}`,
          type: "warning",
          action_url: createPageUrl("MissingReceipts")
        });

        for (const receipt of receipts) {
          await base44.entities.MissingReceipt.update(receipt.id, {
            last_reminder_sent: format(new Date(), 'yyyy-MM-dd')
          });
        }

        remindersSent++;
      }

      queryClient.invalidateQueries({ queryKey: ['missingReceipts'] });
      toast.success(`Sent reminders to ${remindersSent} user${remindersSent !== 1 ? 's' : ''}`);
    } catch (err) {
      toast.error(`Error sending reminders: ${err.message}`);
    }
    
    setSendingReminders(false);
  };

  return (
    <div className="min-h-screen p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-8">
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
          <div className="flex-1">
            <h1 className="text-4xl font-bold text-slate-900 mb-1 tracking-tight">
              Missing Receipts
            </h1>
            <p className="text-slate-600">
              {isAdmin ? 'Track and manage all missing receipts' : 'Track and manage your missing receipts'}
            </p>
          </div>
          {isAdmin && pendingReceipts.length > 0 && (
            <Button
              onClick={sendWeeklyReminders}
              disabled={sendingReminders}
              className="gap-2 bg-orange-600 hover:bg-orange-700"
            >
              {sendingReminders ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Send Weekly Reminders
                </>
              )}
            </Button>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="border-2 border-red-200">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-red-100">
                  <Clock className="w-5 h-5 text-red-700" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Pending</p>
                  <p className="text-2xl font-bold text-red-700">{pendingReceipts.length}</p>
                  <p className="text-xs text-slate-500">${totalPendingAmount.toFixed(2)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-green-200">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-green-100">
                  <CheckCircle2 className="w-5 h-5 text-green-700" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Resolved</p>
                  <p className="text-2xl font-bold text-green-700">{resolvedReceipts.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-blue-200">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-blue-100">
                  <FileText className="w-5 h-5 text-blue-700" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">With Notes</p>
                  <p className="text-2xl font-bold text-blue-700">{noReceiptNeeded.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Pending Receipts */}
        {pendingReceipts.length > 0 && (
          <Card className="border-2 border-red-200 shadow-xl">
            <CardHeader className="border-b border-red-200 bg-red-50">
              <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-red-600" />
                Pending Receipts ({pendingReceipts.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-3">
                {pendingReceipts.map((receipt) => {
                  const daysSinceTransaction = differenceInDays(new Date(), new Date(receipt.transaction_date));
                  const daysSinceReminder = receipt.last_reminder_sent 
                    ? differenceInDays(new Date(), new Date(receipt.last_reminder_sent))
                    : null;
                  
                  return (
                    <div key={receipt.id} className="p-4 rounded-xl border-2 border-red-100 bg-white">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-semibold text-slate-900">{receipt.merchant}</h4>
                            <Badge variant="outline" className="text-xs">
                              ••{receipt.card_last_four}
                            </Badge>
                            {daysSinceTransaction > 14 && (
                              <Badge variant="destructive" className="text-xs">
                                Overdue
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-slate-600 mb-1">{receipt.description}</p>
                          <div className="flex items-center gap-3 text-xs text-slate-500">
                            <span>{format(new Date(receipt.transaction_date), "MMM d, yyyy")}</span>
                            <span>•</span>
                            <span>{daysSinceTransaction} days ago</span>
                            {daysSinceReminder !== null && (
                              <>
                                <span>•</span>
                                <span>Last reminder: {daysSinceReminder} days ago</span>
                              </>
                            )}
                          </div>
                          {isAdmin && (
                            <p className="text-xs text-slate-500 mt-1">User: {receipt.user_email}</p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-xl font-bold text-slate-900">${receipt.amount.toFixed(2)}</p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleAddNote(receipt)}
                          className="gap-2"
                        >
                          <FileText className="w-3 h-3" />
                          Add Note
                        </Button>
                        {!isAdmin && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleMarkResolved(receipt)}
                            className="gap-2"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Mark Resolved
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* With Notes */}
        {noReceiptNeeded.length > 0 && (
          <Card className="border-2 border-blue-200 shadow-xl">
            <CardHeader className="border-b border-blue-200 bg-blue-50">
              <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600" />
                With Explanation Notes ({noReceiptNeeded.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-3">
                {noReceiptNeeded.map((receipt) => (
                  <div key={receipt.id} className="p-4 rounded-xl border-2 border-blue-100 bg-white">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-semibold text-slate-900">{receipt.merchant}</h4>
                          <Badge variant="outline" className="text-xs">
                            ••{receipt.card_last_four}
                          </Badge>
                        </div>
                        <p className="text-sm text-slate-600 mb-1">{receipt.description}</p>
                        <p className="text-xs text-slate-500">
                          {format(new Date(receipt.transaction_date), "MMM d, yyyy")}
                        </p>
                        {isAdmin && (
                          <p className="text-xs text-slate-500 mt-1">User: {receipt.user_email}</p>
                        )}
                      </div>
                      <p className="text-xl font-bold text-slate-900">${receipt.amount.toFixed(2)}</p>
                    </div>
                    <div className="mt-3 p-3 rounded-lg bg-blue-50 border border-blue-200">
                      <p className="text-sm text-slate-700">
                        <strong>Note:</strong> {receipt.note}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Resolved */}
        {resolvedReceipts.length > 0 && (
          <Card className="border-2 border-green-200 shadow-xl">
            <CardHeader className="border-b border-green-200 bg-green-50">
              <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-green-600" />
                Resolved ({resolvedReceipts.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-3">
                {resolvedReceipts.map((receipt) => (
                  <div key={receipt.id} className="p-4 rounded-xl border-2 border-green-100 bg-white">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-semibold text-slate-900">{receipt.merchant}</h4>
                          <Badge variant="outline" className="text-xs text-green-700 border-green-300">
                            Resolved
                          </Badge>
                        </div>
                        <p className="text-sm text-slate-600 mb-1">{receipt.description}</p>
                        <p className="text-xs text-slate-500">
                          {format(new Date(receipt.transaction_date), "MMM d, yyyy")}
                          {receipt.resolved_date && ` • Resolved ${format(new Date(receipt.resolved_date), "MMM d, yyyy")}`}
                        </p>
                        {isAdmin && (
                          <p className="text-xs text-slate-500 mt-1">User: {receipt.user_email}</p>
                        )}
                      </div>
                      <p className="text-xl font-bold text-slate-900">${receipt.amount.toFixed(2)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Empty State */}
        {filteredReceipts.length === 0 && !isLoading && (
          <Card className="border-2 border-slate-200">
            <CardContent className="p-12 text-center">
              <CheckCircle2 className="w-16 h-16 text-slate-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-slate-900 mb-2">
                All Caught Up!
              </h3>
              <p className="text-slate-600">
                No missing receipts to track
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Note Dialog */}
      <Dialog open={showNoteDialog} onOpenChange={setShowNoteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Explanation Note</DialogTitle>
            <DialogDescription>
              Explain why a receipt is not available for this transaction
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {selectedReceipt && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <p className="font-semibold text-slate-900">{selectedReceipt.merchant}</p>
                <p className="text-sm text-slate-600">{format(new Date(selectedReceipt.transaction_date), "MMM d, yyyy")}</p>
                <p className="text-sm text-slate-600">${selectedReceipt.amount.toFixed(2)}</p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="note">Explanation</Label>
              <Textarea
                id="note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Receipt was lost, vendor doesn't provide receipts, personal expense..."
                rows={4}
                className="resize-none"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNoteDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveNote} disabled={!note.trim()}>
              Save Note
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}