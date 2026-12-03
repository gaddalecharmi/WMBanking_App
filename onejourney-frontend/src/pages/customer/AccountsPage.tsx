import { useEffect, useState } from 'react';
import api from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { downloadAccountStatementPdf } from '@/lib/pdfStatement';
import { CustomerLayout } from '@/components/layout/CustomerLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { GenericStatusBadge } from '@/components/ui/StatusBadge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/components/ui/ToastNotification';
import type { ApiResponse, BankAccountSummary } from '@/types';
import { Wallet, Download, ArrowDownLeft, ArrowUpRight } from 'lucide-react';

interface AccountDetail extends BankAccountSummary {
  balance: number;
  createdAt: string;
}

interface MockTxn {
  transactionId: string;
  description: string;
  transactionType: 'Credit' | 'Debit';
  amount: number;
  balanceAfter: number;
  referenceNumber: string;
  transactionDate: string;
}

function formatInr(amount: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount);
}

export default function AccountsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [accounts, setAccounts] = useState<AccountDetail[]>([]);
  const [selected, setSelected] = useState<AccountDetail | null>(null);
  const [txns, setTxns] = useState<MockTxn[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<ApiResponse<AccountDetail[]>>('/accounts')
      .then((res) => {
        if (res.data.success && res.data.data) {
          setAccounts(res.data.data);
          if (res.data.data.length > 0) loadTransactions(res.data.data[0]);
        }
      })
      .catch(() => addToast('error', 'Error', 'Could not load accounts.'))
      .finally(() => setLoading(false));
  }, []);

  const loadTransactions = async (acct: AccountDetail) => {
    setSelected(acct);
    const { data } = await api.get<ApiResponse<MockTxn[]>>(`/accounts/${acct.accountId}/transactions`);
    if (data.success && data.data) setTxns(data.data);
  };

  const downloadMockStatement = () => {
    if (!selected) return;
    downloadAccountStatementPdf(selected, txns, user?.fullName ?? 'OneBank Customer');
    addToast('success', 'PDF Statement Downloaded', `Saved OneBank_Statement_${selected.accountReference}.pdf`);
  };

  if (loading) {
    return (
      <CustomerLayout>
        <div className="py-24 flex justify-center"><LoadingSpinner size="lg" text="Loading accounts..." /></div>
      </CustomerLayout>
    );
  }

  return (
    <CustomerLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <Wallet className="h-6 w-6 text-accent" /> My OneBank Accounts
          </h1>
          <p className="text-xs text-text-secondary mt-1">
            View masked account details, balances, and transaction history.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {accounts.map((a) => (
            <div
              key={a.accountId}
              onClick={() => loadTransactions(a)}
              className={`rounded-xl border-2 p-5 cursor-pointer transition-all bg-white ${
                selected?.accountId === a.accountId ? 'border-accent shadow-md' : 'border-border hover:border-accent/40'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-primary">{a.accountType} Account</span>
                <GenericStatusBadge status={a.accountStatus} />
              </div>
              <p className="font-mono text-sm text-text-secondary mt-1">{a.maskedAccountNumber}</p>
              {a.debitCardLast4 && (
                <p className="font-mono text-xs text-accent font-semibold mt-0.5">Debit Card: XXXX {a.debitCardLast4}</p>
              )}
              <p className="text-2xl font-bold text-primary mt-3">{formatInr(a.balance)}</p>
              <p className="text-xs text-text-secondary mt-1">{a.branch}</p>
            </div>
          ))}
        </div>

        {selected && (
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  Mock Transaction History — {selected.maskedAccountNumber}
                </CardTitle>
                <p className="text-xs text-text-secondary mt-0.5">
                  Opened: {selected.activatedAt ? new Date(selected.activatedAt).toLocaleDateString('en-IN') : 'N/A'} • {selected.branch}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={downloadMockStatement}>
                <Download className="h-4 w-4" /> Download Mock Statement
              </Button>
            </CardHeader>
            <CardContent>
              {txns.length === 0 ? (
                <p className="text-xs text-text-secondary py-6 text-center">No mock transactions found.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="border-b border-border text-text-secondary">
                      <tr>
                        <th className="py-2.5 pr-4">Date</th>
                        <th className="py-2.5 pr-4">Reference</th>
                        <th className="py-2.5 pr-4">Description</th>
                        <th className="py-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {txns.map((t) => (
                        <tr key={t.transactionId}>
                          <td className="py-3 pr-4 text-text-secondary whitespace-nowrap">
                            {new Date(t.transactionDate).toLocaleDateString('en-IN')}
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs">{t.referenceNumber}</td>
                          <td className="py-3 pr-4 text-primary">{t.description}</td>
                          <td className={`py-3 text-right font-semibold whitespace-nowrap ${t.transactionType === 'Credit' ? 'text-success' : 'text-danger'}`}>
                            <span className="inline-flex items-center gap-1">
                              {t.transactionType === 'Credit' ? <ArrowDownLeft className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
                              {t.transactionType === 'Credit' ? '+' : '-'}{formatInr(t.amount)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </CustomerLayout>
  );
}

