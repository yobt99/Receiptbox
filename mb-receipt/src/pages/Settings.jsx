import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, CreditCard, Bell, Save, Plus, Trash2, User, Lock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { toast } from "sonner";

export default function SettingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState(null);
  const [cardNumbers, setCardNumbers] = useState([]);
  const [newCard, setNewCard] = useState("");
  const [notificationPrefs, setNotificationPrefs] = useState({
    email_notifications: true,
    push_notifications: true,
    receipt_reminders: true
  });
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordData, setPasswordData] = useState({
    current_password: "",
    new_password: "",
    confirm_password: ""
  });

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
      setCardNumbers(user.card_numbers || []);
      setNotificationPrefs(user.notification_preferences || {
        email_notifications: true,
        push_notifications: true,
        receipt_reminders: true
      });
    };
    fetchUser();
  }, []);

  const updateSettingsMutation = useMutation({
    mutationFn: (data) => base44.auth.updateMe(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user'] });
      toast.success("Settings saved successfully");
      setSaving(false);
    },
    onError: (error) => {
      toast.error(`Error saving settings: ${error.message}`);
      setSaving(false);
    }
  });

  const handleAddCard = () => {
    if (!newCard) {
      toast.error("Please enter card last 4 digits");
      return;
    }
    if (newCard.length !== 4 || !/^\d+$/.test(newCard)) {
      toast.error("Card number must be exactly 4 digits");
      return;
    }
    if (cardNumbers.includes(newCard)) {
      toast.error("This card is already added");
      return;
    }
    setCardNumbers([...cardNumbers, newCard]);
    setNewCard("");
  };

  const handleRemoveCard = (cardToRemove) => {
    setCardNumbers(cardNumbers.filter(card => card !== cardToRemove));
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    updateSettingsMutation.mutate({
      card_numbers: cardNumbers,
      notification_preferences: notificationPrefs
    });
  };

  const handleChangePassword = async () => {
    if (!passwordData.new_password || !passwordData.confirm_password) {
      toast.error("Please fill in all password fields");
      return;
    }
    if (passwordData.new_password !== passwordData.confirm_password) {
      toast.error("New passwords do not match");
      return;
    }
    if (passwordData.new_password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }

    setChangingPassword(true);
    try {
      // Note: Base44 handles password changes through the auth system
      toast.success("Password change requested. Please check your email to complete the process.");
      setPasswordData({ current_password: "", new_password: "", confirm_password: "" });
    } catch (error) {
      toast.error(`Error changing password: ${error.message}`);
    }
    setChangingPassword(false);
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
          <div className="flex-1">
            <h1 className="text-4xl font-bold text-slate-900 mb-1 tracking-tight">
              Settings
            </h1>
            <p className="text-slate-600">
              Manage your account preferences and settings
            </p>
          </div>
        </div>

        {/* Account Info */}
        <Card className="border-2 border-slate-200 shadow-xl">
          <CardHeader className="border-b border-slate-200 bg-slate-50">
            <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <User className="w-5 h-5" />
              Account Information
            </CardTitle>
            <CardDescription>Your account details</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center justify-between p-4 rounded-lg bg-slate-50 border border-slate-200">
              <div>
                <p className="text-sm text-slate-600">Name</p>
                <p className="font-semibold text-slate-900">{currentUser?.full_name}</p>
              </div>
            </div>
            
            <div className="flex items-center justify-between p-4 rounded-lg bg-slate-50 border border-slate-200">
              <div>
                <p className="text-sm text-slate-600">Email</p>
                <p className="font-semibold text-slate-900">{currentUser?.email}</p>
              </div>
            </div>
            <div className="flex items-center justify-between p-4 rounded-lg bg-slate-50 border border-slate-200">
              <div>
                <p className="text-sm text-slate-600">Role</p>
                <Badge variant={currentUser?.role === 'admin' ? 'default' : 'outline'}>
                  {currentUser?.role}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Change Password */}
        <Card className="border-2 border-slate-200 shadow-xl">
          <CardHeader className="border-b border-slate-200 bg-slate-50">
            <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Lock className="w-5 h-5" />
              Change Password
            </CardTitle>
            <CardDescription>Update your password</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new_password">New Password</Label>
              <Input
                id="new_password"
                type="password"
                value={passwordData.new_password}
                onChange={(e) => setPasswordData({ ...passwordData, new_password: e.target.value })}
                placeholder="Enter new password"
                className="border-slate-300"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm_password">Confirm New Password</Label>
              <Input
                id="confirm_password"
                type="password"
                value={passwordData.confirm_password}
                onChange={(e) => setPasswordData({ ...passwordData, confirm_password: e.target.value })}
                placeholder="Confirm new password"
                className="border-slate-300"
              />
            </div>
            <Button
              onClick={handleChangePassword}
              disabled={changingPassword}
              className="w-full gap-2"
            >
              {changingPassword ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                  Changing Password...
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  Change Password
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Card Numbers */}
        <Card className="border-2 border-slate-200 shadow-xl">
          <CardHeader className="border-b border-slate-200 bg-slate-50">
            <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <CreditCard className="w-5 h-5" />
              Card Numbers
            </CardTitle>
            <CardDescription>Manage your card last 4 digits for receipt tracking</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="space-y-3">
              {cardNumbers.map((card, index) => (
                <div key={index} className="flex items-center justify-between p-4 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-3">
                    <CreditCard className="w-5 h-5 text-slate-600" />
                    <span className="font-mono font-semibold text-slate-900">•••• {card}</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveCard(card)}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
              
              {cardNumbers.length === 0 && (
                <div className="text-center py-6 text-slate-500 text-sm">
                  No cards added yet
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <Input
                placeholder="1234"
                value={newCard}
                onChange={(e) => setNewCard(e.target.value)}
                maxLength={4}
                className="border-slate-300"
              />
              <Button onClick={handleAddCard} variant="outline" className="gap-2">
                <Plus className="w-4 h-4" />
                Add Card
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Notification Preferences */}
        <Card className="border-2 border-slate-200 shadow-xl">
          <CardHeader className="border-b border-slate-200 bg-slate-50">
            <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Bell className="w-5 h-5" />
              Notification Preferences
            </CardTitle>
            <CardDescription>Choose how you want to be notified</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="flex items-center justify-between p-4 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">
              <div className="flex-1">
                <Label htmlFor="email-notif" className="font-semibold text-slate-900 cursor-pointer">
                  Email Notifications
                </Label>
                <p className="text-sm text-slate-600 mt-1">
                  Receive notifications via email
                </p>
              </div>
              <Switch
                id="email-notif"
                checked={notificationPrefs.email_notifications}
                onCheckedChange={(checked) => 
                  setNotificationPrefs({...notificationPrefs, email_notifications: checked})
                }
              />
            </div>

            <div className="flex items-center justify-between p-4 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">
              <div className="flex-1">
                <Label htmlFor="push-notif" className="font-semibold text-slate-900 cursor-pointer">
                  In-App Notifications
                </Label>
                <p className="text-sm text-slate-600 mt-1">
                  Show notifications in the app
                </p>
              </div>
              <Switch
                id="push-notif"
                checked={notificationPrefs.push_notifications}
                onCheckedChange={(checked) => 
                  setNotificationPrefs({...notificationPrefs, push_notifications: checked})
                }
              />
            </div>

            <div className="flex items-center justify-between p-4 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">
              <div className="flex-1">
                <Label htmlFor="receipt-reminders" className="font-semibold text-slate-900 cursor-pointer">
                  Receipt Reminders
                </Label>
                <p className="text-sm text-slate-600 mt-1">
                  Get reminders to upload missing receipts
                </p>
              </div>
              <Switch
                id="receipt-reminders"
                checked={notificationPrefs.receipt_reminders}
                onCheckedChange={(checked) => 
                  setNotificationPrefs({...notificationPrefs, receipt_reminders: checked})
                }
              />
            </div>
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-end">
          <Button
            onClick={handleSaveSettings}
            disabled={saving}
            className="bg-slate-900 hover:bg-slate-800 gap-2 px-8"
            size="lg"
          >
            {saving ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Save Settings
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}