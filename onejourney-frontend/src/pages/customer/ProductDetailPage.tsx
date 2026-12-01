import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { CustomerLayout } from '@/components/layout/CustomerLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/components/ui/ToastNotification';
import type { ApiResponse } from '@/types';
import type { BankingProductDto } from './ProductsPage';
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  FileText,
  ShieldCheck,
  AlertCircle,
  Sparkles,
} from 'lucide-react';

function formatInr(amount: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
}

export default function ProductDetailPage() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [product, setProduct] = useState<BankingProductDto | null>(null);
  const [loading, setLoading] = useState(true);

  // Simulator values
  const [calcAmount, setCalcAmount] = useState(200000);
  const [calcMonths, setCalcMonths] = useState(24);
  const [calcRate, setCalcRate] = useState(10.75);

  // Eligibility form
  const [age, setAge] = useState(28);
  const [employmentType, setEmploymentType] = useState('Salaried');
  const [monthlyIncome, setMonthlyIncome] = useState(65000);
  const [existingEmi, setExistingEmi] = useState(5000);
  const [eligResult, setEligResult] = useState<{
    eligible: boolean;
    estimatedMaxEligibleAmount: number;
    reasons: string[];
    disclaimer: string;
  } | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!productId) return;
    api
      .get<ApiResponse<BankingProductDto>>(`/products/${productId}`)
      .then((res) => {
        if (res.data.success && res.data.data) {
          setProduct(res.data.data);
          if (res.data.data.productId === 'fixed-deposit') {
            setCalcAmount(100000);
            setCalcMonths(12);
            setCalcRate(7.1);
          } else if (res.data.data.productId === 'recurring-deposit') {
            setCalcAmount(5000);
            setCalcMonths(24);
            setCalcRate(6.9);
          }
        }
      })
      .finally(() => setLoading(false));
  }, [productId]);

  const handleEligibilityCheck = async () => {
    if (!productId) return;
    setChecking(true);
    try {
      const { data } = await api.post<ApiResponse<any>>(`/products/${productId}/eligibility-check`, {
        age,
        employmentType,
        monthlyIncome,
        existingMonthlyEmi: existingEmi,
        requestedAmount: calcAmount,
      });
      if (data.success && data.data) setEligResult(data.data);
    } catch {
      addToast('error', 'Error', 'Could not run eligibility simulation.');
    } finally {
      setChecking(false);
    }
  };

  if (loading) {
    return (
      <CustomerLayout>
        <div className="py-24 flex justify-center"><LoadingSpinner size="lg" text="Loading product details..." /></div>
      </CustomerLayout>
    );
  }

  if (!product) {
    return (
      <CustomerLayout>
        <div className="py-20 text-center">
          <p className="text-primary font-bold">Product not found</p>
          <Button className="mt-4" onClick={() => navigate('/products')}>Back to Products</Button>
        </div>
      </CustomerLayout>
    );
  }

  // Simulated financial math
  const rMonthly = calcRate / 12 / 100;
  const simulatedEmi =
    product.productId === 'personal-loan' && rMonthly > 0
      ? Math.round((calcAmount * rMonthly * Math.pow(1 + rMonthly, calcMonths)) / (Math.pow(1 + rMonthly, calcMonths) - 1))
      : 0;
  const simulatedFdMaturity =
    product.productId === 'fixed-deposit'
      ? Math.round(calcAmount * Math.pow(1 + calcRate / 100 / 4, (calcMonths / 12) * 4))
      : 0;
  const simulatedRdMaturity =
    product.productId === 'recurring-deposit'
      ? Math.round(calcAmount * calcMonths + (calcAmount * calcMonths * (calcMonths + 1) * calcRate) / (2 * 12 * 100))
      : 0;

  return (
    <CustomerLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        <Button variant="ghost" size="sm" onClick={() => navigate('/products')}>
          <ArrowLeft className="h-4 w-4" /> Back to Products &amp; Services
        </Button>

        {/* Hero Summary */}
        <Card>
          <CardContent className="p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <Badge variant="info">{product.category}</Badge>
              <h1 className="text-2xl sm:text-3xl font-bold text-primary">{product.name}</h1>
              <p className="text-sm text-text-secondary">{product.description}</p>
              <div className="flex flex-wrap gap-4 pt-2 text-xs">
                <span className="font-semibold text-accent">{product.simulatedRateLabel}</span>
                <span className="text-text-secondary">• {product.amountRangeLabel}</span>
                <span className="text-text-secondary">• {product.tenureLabel}</span>
              </div>
            </div>
            <div className="shrink-0">
              <Button size="lg" onClick={() => navigate(`/apply/${product.productId}`)}>
                Apply Now
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Card Variants if Credit Card */}
        {product.variants.length > 0 && (
          <div className="grid sm:grid-cols-3 gap-4">
            {product.variants.map((v) => (
              <Card key={v.id}>
                <CardContent className="p-5 space-y-2">
                  <h3 className="font-bold text-primary">{v.name}</h3>
                  <p className="text-xs font-semibold text-accent">{v.fee}</p>
                  <p className="text-xs text-text-secondary">{v.perk}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Benefits & Eligibility & Docs */}
          <Card>
            <CardHeader><CardTitle className="text-base">Benefits, Eligibility &amp; Required Documents</CardTitle></CardHeader>
            <CardContent className="space-y-5 text-xs">
              <div>
                <p className="font-bold text-primary mb-2">Key Benefits</p>
                <ul className="space-y-1.5 text-text-secondary">
                  {product.benefits.map((b) => (
                    <li key={b} className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" />{b}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-bold text-primary mb-2">Eligibility Criteria</p>
                <ul className="space-y-1.5 text-text-secondary">
                  {product.eligibility.map((e) => (
                    <li key={e} className="flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5 text-accent shrink-0" />{e}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-bold text-primary mb-2">Required KYC Documents</p>
                <ul className="space-y-1.5 text-text-secondary">
                  {product.requiredDocuments.map((d) => (
                    <li key={d} className="flex items-center gap-2"><FileText className="h-3.5 w-3.5 text-primary shrink-0" />{d}</li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>

          {/* Interactive Calculator + Demo Eligibility Simulator */}
          <div className="space-y-6">
            {product.productId !== 'credit-card' && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Calculator className="h-4 w-4 text-accent" />
                    {product.productId === 'personal-loan' ? 'Simulated EMI Calculator' : 'Simulated Maturity Estimator'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-primary mb-1">
                        {product.productId === 'recurring-deposit' ? 'Monthly Deposit (₹)' : 'Amount (₹)'}
                      </label>
                      <Input type="number" value={calcAmount} onChange={(e) => setCalcAmount(Number(e.target.value) || 0)} />
                    </div>
                    <div>
                      <label className="block font-medium text-primary mb-1">Tenure (Months)</label>
                      <Input type="number" value={calcMonths} onChange={(e) => setCalcMonths(Number(e.target.value) || 1)} />
                    </div>
                  </div>
                  <div className="rounded-xl bg-accent-light/50 p-4 flex items-center justify-between">
                    <span className="font-medium text-primary">
                      {product.productId === 'personal-loan' ? 'Estimated Monthly EMI' : 'Estimated Maturity Value'}
                    </span>
                    <span className="text-xl font-bold text-accent">
                      {product.productId === 'personal-loan'
                        ? formatInr(simulatedEmi)
                        : product.productId === 'fixed-deposit'
                        ? formatInr(simulatedFdMaturity)
                        : formatInr(simulatedRdMaturity)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-accent" /> Demo Eligibility Check
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-primary mb-1">Age</label>
                    <Input type="number" value={age} onChange={(e) => setAge(Number(e.target.value) || 0)} />
                  </div>
                  <div>
                    <label className="block font-medium text-primary mb-1">Employment</label>
                    <select
                      value={employmentType}
                      onChange={(e) => setEmploymentType(e.target.value)}
                      className="h-11 w-full rounded-lg border border-border bg-white px-3 text-xs"
                    >
                      <option value="Salaried">Salaried</option>
                      <option value="Self Employed">Self Employed</option>
                      <option value="Business">Business</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-primary mb-1">Monthly Income (₹)</label>
                    <Input type="number" value={monthlyIncome} onChange={(e) => setMonthlyIncome(Number(e.target.value) || 0)} />
                  </div>
                  <div>
                    <label className="block font-medium text-primary mb-1">Existing EMIs (₹)</label>
                    <Input type="number" value={existingEmi} onChange={(e) => setExistingEmi(Number(e.target.value) || 0)} />
                  </div>
                </div>

                <Button className="w-full" isLoading={checking} onClick={handleEligibilityCheck}>
                  Check Simulated Eligibility
                </Button>

                {eligResult && (
                  <div className={`rounded-xl border p-3.5 space-y-1 ${eligResult.eligible ? 'bg-success/10 border-success/30' : 'bg-warning/10 border-warning/30'}`}>
                    <p className="font-bold text-primary flex items-center gap-1.5">
                      {eligResult.eligible ? <CheckCircle2 className="h-4 w-4 text-success" /> : <AlertCircle className="h-4 w-4 text-warning" />}
                      {eligResult.eligible ? 'Eligible in Demo Simulation' : 'Does Not Meet Demo Criteria'}
                    </p>
                    {eligResult.estimatedMaxEligibleAmount > 0 && (
                      <p className="text-text-primary">Estimated Demo Cap: <strong>{formatInr(eligResult.estimatedMaxEligibleAmount)}</strong></p>
                    )}
                    {eligResult.reasons.map((r) => (
                      <p key={r} className="text-danger">{r}</p>
                    ))}
                    <p className="text-[11px] text-text-secondary pt-1">{eligResult.disclaimer}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </CustomerLayout>
  );
}

