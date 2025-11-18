import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Upload, AlertCircle, CheckCircle2, XCircle, Sparkles, FileText, Send, Download, Users, Save, ExternalLink } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { format } from "date-fns";
import { toast } from "sonner";

export default function ReconciliationPage() {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [transactions, setTransactions] = useState([]);
  const [error, setError] = useState(null);
  const [sendingNotifications, setSendingNotifications] = useState(false);
  const [savingMissing, setSavingMissing] = useState(false);

  const { data: receipts = [] } = useQuery({
    queryKey: ['receipts'],
    queryFn: () => base44.entities.Receipt.list('-date'),
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list(),
  });

  const handleFileUpload = async (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setProcessing(true);
    setError(null);
    setTransactions([]);

    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file: selectedFile });
      
      const isCSV = selectedFile.name.toLowerCase().endsWith('.csv');
      let result;

      if (isCSV) {
        const extractionSchema = {
          type: "array",
          items: {
            type: "object",
            properties: {
              date: { type: "string", format: "date" },
              description: { type: "string" },
              amount: { type: "number" },
              merchant: { type: "string" }
            }
          }
        };

        const extractResult = await base44.integrations.Core.ExtractDataFromUploadedFile({
          file_url: file_url,
          json_schema: extractionSchema
        });

        if (extractResult.status === 'success' && extractResult.output) {
          result = { transactions: extractResult.output };
        } else {
          throw new Error(extractResult.details || "Could not extract data from CSV");
        }
      } else {
        const extractionSchema = {
          type: "object",
          properties: {
            transactions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  date: { type: "string", format: "date" },
                  description: { type: "string" },
                  amount: { type: "number" },
                  merchant: { type: "string" }
                }
              }
            }
          }
        };

        const extractionPrompt = `Extract ALL transactions from this credit card statement.

For each transaction, extract:
- date: transaction date in YYYY-MM-DD format
- description: the transaction description as shown
- amount: the transaction amount (positive number)
- merchant: the merchant/vendor name (extract the business name from the description, removing extra codes/numbers)

Only include purchase transactions, exclude payments, credits, and fees.
Be thorough and extract every single transaction.`;

        result = await base44.integrations.Core.InvokeLLM({
          prompt: extractionPrompt,
          file_urls: [file_url],
          response_json_schema: extractionSchema
        });
      }

      if (result?.transactions) {
        const matched = matchTransactionsWithReceipts(result.transactions, receipts);
        setTransactions(matched);
      } else {
        setError("Could not extract transactions from statement");
      }
    } catch (err) {
      setError(`Error processing statement: ${err.message}`);
    }

    setProcessing(false);
  };

  const matchTransactionsWithReceipts = (transactions, receipts) => {
    return transactions.map(transaction => {
      const matchedReceipt = receipts.find(receipt => {
        const amountMatch = Math.abs(receipt.total_amount - transaction.amount) < 0.02;
        const dateMatch = Math.abs(
          new Date(receipt.date).getTime() - new Date(transaction.date).getTime()
        ) < 7 * 24 * 60 * 60 * 1000;
        
        const vendorSimilar = 
          receipt.vendor.toLowerCase().includes(transaction.merchant.toLowerCase()) ||
          transaction.merchant.toLowerCase().includes(receipt.vendor.toLowerCase()) ||
          transaction.description.toLowerCase().includes(receipt.vendor.toLowerCase());

        return amountMatch && dateMatch && vendorSimilar;
      });

      return {
        ...transaction,
        matched: !!matchedReceipt,
        receipt: matchedReceipt
      };
    });
  };

  const getStatementDateRange = () => {
    if (transactions.length === 0) return { start: null, end: null };
    
    const dates = transactions.map(t => new Date(t.date).getTime());
    return {
      start: new Date(Math.min(...dates)),
      end: new Date(Math.max(...dates))
    };
  };

  const getCardNumbersFromDateRange = () => {
    const { start, end } = getStatementDateRange();
    if (!start || !end) return [];
    
    const cardNumbers = new Set();
    receipts.forEach(receipt => {
      const receiptDate = new Date(receipt.date).getTime();
      if (receiptDate >= start.getTime() && receiptDate <= end.getTime() && receipt.card_last_four) {
        cardNumbers.add(receipt.card_last_four);
      }
    });
    
    return Array.from(cardNumbers);
  };

  const getUsersToNotify = () => {
    const cardNumbers = getCardNumbersFromDateRange();
    return users.filter(u => 
      u.card_numbers?.some(card => cardNumbers.includes(card))
    );
  };

  const saveMissingReceipts = async () => {
    setSavingMissing(true);
    
    try {
      const missingTransactions = transactions.filter(t => !t.matched);
      
      if (missingTransactions.length === 0) {
        toast.info("No missing receipts to save");
        setSavingMissing(false);
        return;
      }

      const usersToNotify = getUsersToNotify();
      
      if (usersToNotify.length === 0) {
        toast.error("No users found with card numbers from this statement period");
        setSavingMissing(false);
        return;
      }

      const missingReceipts = [];
      
      for (const user of usersToNotify) {
        const userCards = user.card_numbers || [];
        const matchedCards = getCardNumbersFromDateRange().filter(card => userCards.includes(card));
        
        for (const card of matchedCards) {
          for (const transaction of missingTransactions) {
            missingReceipts.push({
              user_email: user.email,
              statement_date: format(new Date(), 'yyyy-MM-dd'),
              transaction_date: transaction.date,
              merchant: transaction.merchant,
              description: transaction.description,
              amount: transaction.amount,
              card_last_four: card,
              status: "pending"
            });
          }
        }
      }
      
      if (missingReceipts.length > 0) {
        await base44.entities.MissingReceipt.bulkCreate(missingReceipts);
        toast.success(`Saved ${missingReceipts.length} missing receipt record${missingReceipts.length !== 1 ? 's' : ''} for tracking`);
      }
    } catch (err) {
      toast.error(`Error saving missing receipts: ${err.message}`);
    }
    
    setSavingMissing(false);
  };

  const exportToCSV = () => {
    const headers = ['Date', 'Merchant', 'Description', 'Amount', 'Card Last 4', 'Status', 'Matched Receipt'];
    const rows = transactions.map(t => [
      format(new Date(t.date), 'yyyy-MM-dd'),
      t.merchant,
      t.description,
      t.amount.toFixed(2),
      t.matched && t.receipt?.card_last_four ? t.receipt.card_last_four : '',
      t.matched ? 'Matched' : 'Missing',
      t.matched ? t.receipt?.vendor || '' : ''
    ]);
    
    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reconciliation-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    toast.success('Reconciliation report exported');
  };

  const sendNotifications = async () => {
    setSendingNotifications(true);
    
    try {
      const usersToNotify = getUsersToNotify();
      
      if (usersToNotify.length === 0) {
        toast.error("No users found with card numbers from this statement period");
        setSendingNotifications(false);
        return;
      }

      const missingTransactions = transactions.filter(t => !t.matched);
      
      if (missingTransactions.length === 0) {
        toast.info("No missing receipts to notify about");
        setSendingNotifications(false);
        return;
      }

      let notificationsSent = 0;

      for (const user of usersToNotify) {
        const userCards = user.card_numbers || [];
        const cardNumbers = getCardNumbersFromDateRange().filter(card => userCards.includes(card));
        
        if (cardNumbers.length === 0) continue;

        const transactionsList = missingTransactions.map(t => 
          `- ${format(new Date(t.date), "MMM d, yyyy")}: ${t.merchant} - $${t.amount.toFixed(2)}`
        ).join('\n');

        const totalMissing = missingTransactions.reduce((sum, t) => sum + t.amount, 0);
        const cardList = cardNumbers.map(c => `ending in ${c}`).join(', ');

        await base44.integrations.Core.SendEmail({
          to: user.email,
          subject: "Missing Receipts - Action Required",
          body: `Hi ${user.full_name},

We've completed a reconciliation of the credit card statement for card(s) ${cardList}, and the following transactions are missing receipts:

${transactionsList}

Total missing amount: $${totalMissing.toFixed(2)}

Please upload the missing receipts as soon as possible to ensure accurate expense tracking.

You can upload receipts at: ${window.location.origin}${createPageUrl("Upload")}

Thank you,
Masse Builders Team`
        });

        await base44.entities.Notification.create({
          user_email: user.email,
          title: "Missing Receipts Found",
          message: `You have ${missingTransactions.length} missing receipt${missingTransactions.length !== 1 ? 's' : ''} for card(s) ${cardList}. Total amount: $${totalMissing.toFixed(2)}. Please upload them soon.`,
          type: "warning",
          action_url: createPageUrl("Upload")
        });

        notificationsSent++;
      }

      toast.success(`Notifications sent to ${notificationsSent} user${notificationsSent !== 1 ? 's' : ''}`);
    } catch (err) {
      toast.error(`Error sending notifications: ${err.message}`);
    }
    
    setSendingNotifications(false);
  };

  const matchedCount = transactions.filter(t => t.matched).length;
  const missingCount = transactions.filter(t => !t.matched).length;
  const totalAmount = transactions.reduce((sum, t) => sum + t.amount, 0);
  const missingAmount = transactions.filter(t => !t.matched).reduce((sum, t) => sum + t.amount, 0);
  const usersToNotify = getUsersToNotify();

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
              Reconcile Statement
            </h1>
            <p className="text-slate-600 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-500" />
              Match credit card transactions with receipts
            </p>
          </div>
          {transactions.length > 0 && (
            <Button
              variant="outline"
              onClick={() => navigate(createPageUrl("MissingReceipts"))}
              className="gap-2"
            >
              <AlertCircle className="w-4 h-4" />
              View Missing Receipts
            </Button>
          )}
        </div>

        {/* Upload Card */}
        {transactions.length === 0 && (
          <Card className="border-2 border-slate-200 shadow-xl">
            <CardHeader className="border-b border-slate-200 bg-slate-50">
              <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Upload Credit Card Statement
              </CardTitle>
            </CardHeader>
            <CardContent className="p-8">
              <div className="space-y-6">
                <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center hover:border-slate-400 transition-colors">
                  <Upload className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-slate-900 mb-2">
                    Upload Statement (PDF or CSV)
                  </h3>
                  <p className="text-slate-600 mb-4">
                    Upload your credit card statement to identify missing receipts
                  </p>
                  <Input
                    type="file"
                    accept=".pdf,.csv"
                    onChange={handleFileUpload}
                    disabled={processing}
                    className="max-w-xs mx-auto"
                  />
                </div>

                {processing && (
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900 mx-auto mb-2" />
                    <p className="text-slate-600">Processing statement...</p>
                  </div>
                )}

                {error && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-cyan-50">
                  <CardContent className="p-6">
                    <div className="flex items-start gap-4">
                      <div className="p-3 rounded-xl bg-blue-100">
                        <Sparkles className="w-6 h-6 text-blue-600" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-slate-900 mb-2">How it works</h3>
                        <ul className="text-sm text-slate-600 space-y-1">
                          <li>• AI extracts all transactions from your statement</li>
                          <li>• Matches transactions with existing receipts by vendor, amount, and date</li>
                          <li>• Shows which transactions are missing receipts</li>
                          <li>• Saves missing receipts for tracking and weekly reminders</li>
                        </ul>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Results */}
        {transactions.length > 0 && (
          <>
            {/* Summary Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <Card className="border-2 border-slate-200">
                <CardContent className="p-6">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-slate-100">
                      <FileText className="w-5 h-5 text-slate-700" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-600">Total Transactions</p>
                      <p className="text-2xl font-bold text-slate-900">{transactions.length}</p>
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
                      <p className="text-sm text-slate-600">Matched</p>
                      <p className="text-2xl font-bold text-green-700">{matchedCount}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-2 border-red-200">
                <CardContent className="p-6">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-red-100">
                      <XCircle className="w-5 h-5 text-red-700" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-600">Missing Receipts</p>
                      <p className="text-2xl font-bold text-red-700">{missingCount}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-2 border-amber-200">
                <CardContent className="p-6">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-amber-100">
                      <AlertCircle className="w-5 h-5 text-amber-700" />
                    </div>
                    <div>
                      <p className="text-sm text-slate-600">Missing Amount</p>
                      <p className="text-2xl font-bold text-amber-700">${missingAmount.toFixed(2)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Users to Notify Card */}
            {usersToNotify.length > 0 && (
              <Card className="border-2 border-purple-200 shadow-xl">
                <CardHeader className="border-b border-purple-200 bg-purple-50">
                  <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <Users className="w-5 h-5 text-purple-600" />
                    Users to Notify ({usersToNotify.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-3">
                    {usersToNotify.map(user => {
                      const userCards = user.card_numbers || [];
                      const matchedCards = getCardNumbersFromDateRange().filter(card => userCards.includes(card));
                      return (
                        <div key={user.id} className="flex items-center justify-between p-4 rounded-xl bg-purple-50 border border-purple-200">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-purple-200 rounded-full flex items-center justify-center">
                              <span className="text-purple-700 font-semibold">
                                {user.full_name?.charAt(0)?.toUpperCase() || 'U'}
                              </span>
                            </div>
                            <div>
                              <p className="font-semibold text-slate-900">{user.full_name}</p>
                              <p className="text-sm text-slate-600">{user.email}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-sm text-slate-600">Card{matchedCards.length > 1 ? 's' : ''}</p>
                            <div className="flex gap-1">
                              {matchedCards.map(card => (
                                <Badge key={card} variant="outline" className="text-xs">
                                  ••{card}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Action Cards */}
            {missingCount > 0 && (
              <>
                <Card className="border-2 border-orange-200 shadow-xl">
                  <CardHeader className="border-b border-orange-200 bg-orange-50">
                    <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
                      <Save className="w-5 h-5 text-orange-600" />
                      Track Missing Receipts
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="space-y-4">
                      <Alert>
                        <AlertDescription className="text-sm">
                          Save these {missingCount} missing receipt{missingCount !== 1 ? 's' : ''} to track them and send weekly reminders until uploaded
                        </AlertDescription>
                      </Alert>
                      <Button
                        onClick={saveMissingReceipts}
                        disabled={savingMissing}
                        className="w-full bg-orange-600 hover:bg-orange-700 gap-2"
                      >
                        {savingMissing ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Save className="w-4 h-4" />
                            Save Missing Receipts for Tracking
                          </>
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2 border-blue-200 shadow-xl">
                  <CardHeader className="border-b border-blue-200 bg-blue-50">
                    <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
                      <Send className="w-5 h-5 text-blue-600" />
                      Send Immediate Notifications
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="space-y-4">
                      {usersToNotify.length > 0 ? (
                        <>
                          <Alert>
                            <AlertDescription className="text-sm">
                              Send immediate notification to <strong>{usersToNotify.length} user{usersToNotify.length !== 1 ? 's' : ''}</strong> about {missingCount} missing receipt{missingCount !== 1 ? 's' : ''}
                            </AlertDescription>
                          </Alert>
                          <Button
                            onClick={sendNotifications}
                            disabled={sendingNotifications}
                            className="w-full bg-blue-600 hover:bg-blue-700 gap-2"
                          >
                            {sendingNotifications ? (
                              <>
                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                                Sending...
                              </>
                            ) : (
                              <>
                                <Send className="w-4 h-4" />
                                Send Notifications Now
                              </>
                            )}
                          </Button>
                        </>
                      ) : (
                        <Alert variant="destructive">
                          <AlertDescription className="text-sm">
                            No users found with card numbers matching receipts in this statement period
                          </AlertDescription>
                        </Alert>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </>
            )}

            {/* Action Buttons */}
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={exportToCSV}
                className="gap-2"
              >
                <Download className="w-4 h-4" />
                Export Results
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setTransactions([]);
                  setFile(null);
                }}
                className="gap-2"
              >
                <Upload className="w-4 h-4" />
                Upload New Statement
              </Button>
            </div>

            {/* Missing Receipts */}
            {missingCount > 0 && (
              <Card className="border-2 border-red-200 shadow-xl">
                <CardHeader className="border-b border-red-200 bg-red-50">
                  <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <XCircle className="w-5 h-5 text-red-600" />
                    Missing Receipts ({missingCount})
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-3">
                    {transactions.filter(t => !t.matched).map((transaction, index) => (
                      <div key={index} className="p-4 rounded-xl border-2 border-red-100 bg-red-50/50 hover:bg-red-50 transition-colors">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-semibold text-slate-900">{transaction.merchant}</h4>
                              <Badge variant="outline" className="text-xs text-red-700 border-red-300">
                                Missing
                              </Badge>
                            </div>
                            <p className="text-sm text-slate-600 mb-2">{transaction.description}</p>
                            <p className="text-xs text-slate-500">
                              {format(new Date(transaction.date), "MMM d, yyyy")}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xl font-bold text-slate-900">${transaction.amount.toFixed(2)}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Matched Receipts */}
            {matchedCount > 0 && (
              <Card className="border-2 border-green-200 shadow-xl">
                <CardHeader className="border-b border-green-200 bg-green-50">
                  <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-green-600" />
                    Matched Receipts ({matchedCount})
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-3">
                    {transactions.filter(t => t.matched).map((transaction, index) => (
                      <div key={index} className="p-4 rounded-xl border-2 border-green-100 bg-green-50/50">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-semibold text-slate-900">{transaction.merchant}</h4>
                              <Badge variant="outline" className="text-xs text-green-700 border-green-300">
                                Matched
                              </Badge>
                              {transaction.receipt?.file_url && (
                                <a
                                  href={transaction.receipt.file_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 hover:underline"
                                >
                                  View Receipt
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                            <p className="text-sm text-slate-600 mb-1">
                              Receipt: {transaction.receipt?.vendor}
                            </p>
                            <p className="text-xs text-slate-500">
                              {format(new Date(transaction.date), "MMM d, yyyy")}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xl font-bold text-slate-900">${transaction.amount.toFixed(2)}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}