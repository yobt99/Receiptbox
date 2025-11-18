import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Users as UsersIcon, Shield, User, Mail, Calendar, RefreshCw, CreditCard } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";

export default function UsersPage() {
  const navigate = useNavigate();
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const queryClient = useQueryClient();

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list('-created_date'),
  });

  const { data: receipts = [] } = useQuery({
    queryKey: ['receipts'],
    queryFn: () => base44.entities.Receipt.list(),
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ userId, newRole }) => base44.entities.User.update(userId, { role: newRole }),
    onSuccess: (_, { newRole }) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(`User role updated to ${newRole}`);
    },
    onError: (error) => {
      toast.error(`Error updating role: ${error.message}`);
    }
  });

  const getUserReceiptCount = (userEmail) => {
    return receipts.filter(r => r.created_by === userEmail).length;
  };

  const getUserReceiptTotal = (userEmail) => {
    return receipts
      .filter(r => r.created_by === userEmail)
      .reduce((sum, r) => sum + (r.total_amount || 0), 0);
  };

  const getUserCardNumbers = (userEmail) => {
    const userReceipts = receipts.filter(r => r.created_by === userEmail);
    const cardNumbers = [...new Set(userReceipts
      .map(r => r.card_last_four)
      .filter(card => card))];
    return cardNumbers;
  };

  const handleToggleRole = (user) => {
    const newRole = user.role === 'admin' ? 'user' : 'admin';
    if (window.confirm(`Change ${user.full_name}'s role to ${newRole}?`)) {
      updateRoleMutation.mutate({ userId: user.id, newRole });
    }
  };

  const handleInvite = async () => {
    if (!email) {
      setError("Please enter an email address");
      return;
    }

    setSending(true);
    setError(null);

    try {
      await base44.integrations.Core.SendEmail({
        to: email,
        subject: "Invitation to Masse Builders Receipt Tracker",
        body: `You've been invited to join the Masse Builders Receipt Tracker.
        
Please click the link below to accept your invitation and create your account:
[Accept Invitation Link]

Once you've created your account, you'll be able to upload and track your receipts.

Best regards,
Masse Builders Team`
      });

      toast.success(`Invitation sent to ${email}`);
      setShowInviteDialog(false);
      setEmail("");
    } catch (err) {
      setError(`Error sending invitation: ${err.message}`);
    }

    setSending(false);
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
              Manage Users
            </h1>
            <p className="text-slate-600">
              View all users and invite new team members
            </p>
          </div>
          <Button
            onClick={() => setShowInviteDialog(true)}
            className="bg-slate-900 hover:bg-slate-800 gap-2"
          >
            <Mail className="w-4 h-4" />
            Invite User
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="border-2 border-slate-200">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-slate-100">
                  <UsersIcon className="w-5 h-5 text-slate-700" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Total Users</p>
                  <p className="text-2xl font-bold text-slate-900">{users.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-blue-200">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-blue-100">
                  <Shield className="w-5 h-5 text-blue-700" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Admins</p>
                  <p className="text-2xl font-bold text-blue-700">
                    {users.filter(u => u.role === 'admin').length}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-green-200">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-green-100">
                  <User className="w-5 h-5 text-green-700" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Regular Users</p>
                  <p className="text-2xl font-bold text-green-700">
                    {users.filter(u => u.role === 'user').length}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Users List */}
        <Card className="border-2 border-slate-200 shadow-xl">
          <CardHeader className="border-b border-slate-200 bg-slate-50">
            <CardTitle className="text-xl font-bold text-slate-900">All Users</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            {isLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-20 bg-slate-100 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : users.length > 0 ? (
              <div className="space-y-3">
                {users.map((user) => {
                  const receiptCount = getUserReceiptCount(user.email);
                  const receiptTotal = getUserReceiptTotal(user.email);
                  const cardNumbers = getUserCardNumbers(user.email);
                  return (
                    <div
                      key={user.id}
                      className="p-4 rounded-xl border-2 border-slate-200 hover:border-slate-300 bg-white transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-gradient-to-br from-slate-200 to-slate-300 rounded-full flex items-center justify-center">
                            <span className="text-slate-700 font-semibold text-lg">
                              {user.full_name?.charAt(0)?.toUpperCase() || 'U'}
                            </span>
                          </div>
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="font-semibold text-slate-900">{user.full_name}</h3>
                              <Badge
                                variant={user.role === 'admin' ? 'default' : 'outline'}
                                className={user.role === 'admin' ? 'bg-blue-600' : ''}
                              >
                                {user.role === 'admin' ? (
                                  <><Shield className="w-3 h-3 mr-1" /> Admin</>
                                ) : (
                                  <><User className="w-3 h-3 mr-1" /> User</>
                                )}
                              </Badge>
                            </div>
                            <p className="text-sm text-slate-600">{user.email}</p>
                            <div className="flex items-center gap-3 mt-1">
                              <p className="text-xs text-slate-500 flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                Joined {format(new Date(user.created_date), "MMM d, yyyy")}
                              </p>
                              {cardNumbers.length > 0 && (
                                <p className="text-xs text-slate-500 flex items-center gap-1">
                                  <CreditCard className="w-3 h-3" />
                                  Cards: {cardNumbers.map(card => `••${card}`).join(', ')}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="text-sm text-slate-600">{receiptCount} receipts</p>
                            <p className="text-lg font-bold text-slate-900">
                              ${receiptTotal.toFixed(2)}
                            </p>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleToggleRole(user)}
                            disabled={updateRoleMutation.isPending}
                            className="gap-2"
                          >
                            <RefreshCw className="w-3 h-3" />
                            {user.role === 'admin' ? 'Make User' : 'Make Admin'}
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12">
                <UsersIcon className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                <p className="text-slate-600">No users found</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Invite Dialog */}
        <Dialog open={showInviteDialog} onOpenChange={setShowInviteDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Invite New User</DialogTitle>
              <DialogDescription>
                Send an invitation email to a new team member
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="user@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={sending}
                />
              </div>

              <Alert>
                <AlertDescription className="text-sm">
                  New users will be created with regular user role. They can upload receipts and view their own data.
                </AlertDescription>
              </Alert>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setShowInviteDialog(false);
                  setEmail("");
                  setError(null);
                }}
                disabled={sending}
              >
                Cancel
              </Button>
              <Button onClick={handleInvite} disabled={sending}>
                {sending ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4 mr-2" />
                    Send Invitation
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}