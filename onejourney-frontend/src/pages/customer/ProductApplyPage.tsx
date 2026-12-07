import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { CustomerLayout } from '@/components/layout/CustomerLayout';
import { StepProgress } from '@/components/shared/StepProgress';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/components/ui/ToastNotification';
import type { ApiResponse } from '@/types';
import type { BankingProductDto } from './ProductsPage';
import { ArrowLeft, ArrowRight, CheckCircle2, Save, UploadCloud, AlertCircle } from 'lucide-react';

const STEPS = ['Product & Terms', 'Eligibility & Income', 'Application Details', 'KYC Documents', 'Review & Submit', 'Confirmed'];

export default function ProductApplyPage() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [product, setProduct] = useState<BankingProductDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');

  // Form states
  const [variantName, setVariantName] = useState('OneBank Classic');
  const [employmentType, setEmploymentType] = useState('Salaried');
  const [employer, setEmployer] = useState('');
  const [monthlyIncome, setMonthlyIncome] = useState(65000);
  const [existingEmi, setExistingEmi] = useState(0);
  const [requestedAmount, setRequestedAmount] = useState(250000);
  const [tenureMonths, setTenureMonths] = useState(24);
  const [purpose, setPurpose] = useState('Personal / Planned Expense');
  const [nomineeName, setNomineeName] = useState('');
  const [nomineeRelation, setNomineeRelation] = useState('Spouse');
  const [payoutType, setPayoutType] = useState('At Maturity');
  const [consent, setConsent] = useState(false);

  // Uploaded docs
  const [myDocs, setMyDocs] = useState<{ documentId: string; documentType: string; fileName: string; verificationStatus: string }[]>([]);
  const [docType, setDocType] = useState('PAN Card');

  // Result
  const [submittedApp, setSubmittedApp] = useState<{ applicationId: string; applicationReference: string; status: string } | null>(null);

  useEffect(() => {
    if (!productId) return;
    Promise.all([
      api.get<ApiResponse<BankingProductDto>>(`/products/${productId}`),
      api.get<ApiResponse<any[]>>('/kyc/documents'),
    ])
      .then(([pRes, dRes]) => {
        if (pRes.data.success && pRes.data.data) {
          const p = pRes.data.data;
          setProduct(p);
          if (p.productId === 'credit-card') setRequestedAmount(100000);
          else if (p.productId === 'fixed-deposit') setRequestedAmount(100000);
          else if (p.productId === 'recurring-deposit') setRequestedAmount(5000);
        }
        if (dRes.data.success && dRes.data.data) {
          const validDocs: any[] = [];
          const seenTypes = new Set<string>();
          for (const d of dRes.data.data) {
            if (d.verificationStatus === 'Rejected' || d.verificationStatus === 'AiFlagged' || d.verificationStatus === 'ReplacementRequired') {
              continue;
            }
            if (!seenTypes.has(d.documentType)) {
              seenTypes.add(d.documentType);
              validDocs.push(d);
            }
          }
          setMyDocs(validDocs);
        }
      })
      .finally(() => setLoading(false));
  }, [productId]);

  const handleUploadDoc = async (file: File, targetDocType?: string) => {
    const typeToUpload = targetDocType || docType;
    const fd = new FormData();
    fd.append('documentType', typeToUpload);
    fd.append('file', file);
    try {
      const { data } = await api.post<ApiResponse<any>>('/kyc/documents', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (data.success && data.data) {
        setMyDocs((prev) => [data.data, ...prev.filter((d) => d.documentType !== typeToUpload)]);
        addToast('success', 'Uploaded', `${file.name} saved for ${typeToUpload}.`);
      }
    } catch (err: any) {
      addToast('error', 'Upload Failed', err.response?.data?.message || 'Invalid file.');
    }
  };

  const handleSaveOrSubmit = async (submitNow: boolean) => {
    if (!product) return;
    setError('');
    if (submitNow && !consent) {
      setError('Please accept the declaration and terms before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        productId: product.productId,
        requestedAmount,
        tenureMonths: product.productId === 'credit-card' ? null : tenureMonths,
        variantName: product.productId === 'credit-card' ? variantName : null,
        submitNow,
        details: {
          employmentType,
          employer,
          monthlyIncome,
          existingEmi,
          purpose,
          nomineeName,
          nomineeRelation,
          payoutType,
        },
      };
      const { data } = await api.post<ApiResponse<any>>('/applications', payload);
      if (data.success && data.data) {
        setSubmittedApp(data.data);
        if (submitNow) {
          setStep(5);
          addToast('success', 'Submitted!', `Application ${data.data.applicationReference} submitted.`);
        } else {
          addToast('info', 'Draft Saved', `Saved as ${data.data.applicationReference}`);
          navigate('/applications');
        }
      } else {
        setError(data.message);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save application.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <CustomerLayout>
        <div className="py-24 flex justify-center"><LoadingSpinner size="lg" text="Preparing application..." /></div>
      </CustomerLayout>
    );
  }

  if (!product) {
    return (
      <CustomerLayout>
        <div className="py-20 text-center">
          <p className="font-bold text-primary">Product not found</p>
          <Button className="mt-4" onClick={() => navigate('/products')}>Back to Products</Button>
        </div>
      </CustomerLayout>
    );
  }

  const simulatedEmi =
    product.productId === 'personal-loan'
      ? Math.round((requestedAmount * (10.75 / 1200) * Math.pow(1 + 10.75 / 1200, tenureMonths)) / (Math.pow(1 + 10.75 / 1200, tenureMonths) - 1))
      : 0;

  const netIncome = Math.max(0, monthlyIncome - existingEmi);
  const cardTierMinSalary =
    variantName === 'OneBank Travel' ? 50000 : variantName === 'OneBank Rewards' ? 35000 : 20000;
  const maxEligibleAmount =
    product.productId === 'credit-card'
      ? Math.min(500000, Math.round(netIncome * 3))
      : product.category === 'Loans'
      ? Math.min(2500000, Math.round(netIncome * 24))
      : 10000000;
  const salaryTooLow =
    (product.productId === 'credit-card' && monthlyIncome < cardTierMinSalary) ||
    (product.category === 'Loans' && monthlyIncome < (product.minMonthlyIncome ?? 25000));
  const exceedsLimit =
    (product.productId === 'credit-card' || product.category === 'Loans') &&
    requestedAmount > maxEligibleAmount;

  return (
    <CustomerLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate('/products')}>
            <ArrowLeft className="h-4 w-4" /> Back to Products
          </Button>
          {step < 5 && (
            <Button variant="outline" size="sm" isLoading={submitting} onClick={() => handleSaveOrSubmit(false)}>
              <Save className="h-3.5 w-3.5" /> Save Draft
            </Button>
          )}
        </div>

        <div>
          <h1 className="text-2xl font-bold text-primary">Apply: {product.name}</h1>
          <p className="text-xs text-text-secondary mt-1">{product.simulatedRateLabel}</p>
        </div>

        <StepProgress steps={STEPS} currentStep={step} />

        <Card>
          <CardContent className="p-6 sm:p-8 space-y-6">
            {error && (
              <div className="flex items-start gap-2 rounded-xl bg-danger/10 border border-danger/30 p-3 text-xs text-danger">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {step === 0 && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-primary">Step 1: Product Overview &amp; Disclaimer</h2>
                <p className="text-sm text-text-secondary">{product.description}</p>
                <div className="rounded-xl bg-background p-4 grid sm:grid-cols-3 gap-4 text-xs">
                  <div><span className="text-text-secondary block">Rate / Fee</span><strong>{product.simulatedRateLabel}</strong></div>
                  <div><span className="text-text-secondary block">Range</span><strong>{product.amountRangeLabel}</strong></div>
                  <div><span className="text-text-secondary block">Tenure</span><strong>{product.tenureLabel}</strong></div>
                </div>
                <p className="text-xs text-warning bg-warning/10 p-3 rounded-lg">
                  Note: Eligibility and rates are indicative. Submitting does not guarantee approval.
                </p>
                <div className="flex justify-end">
                  <Button onClick={() => setStep(1)}>Continue <ArrowRight className="h-4 w-4" /></Button>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-primary">Step 2: Employment &amp; Income Details</h2>
                <div className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-medium text-primary mb-1">Employment Type</label>
                    <select value={employmentType} onChange={(e) => setEmploymentType(e.target.value)} className="h-11 w-full rounded-lg border border-border px-3">
                      <option value="Salaried">Salaried</option>
                      <option value="Self Employed">Self Employed</option>
                      <option value="Business">Business</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-primary mb-1">Employer / Business Name</label>
                    <Input value={employer} onChange={(e) => setEmployer(e.target.value)} placeholder="e.g. TechNova India" />
                  </div>
                  <div>
                    <label className="block font-medium text-primary mb-1">Monthly Income (₹)</label>
                    <Input type="number" value={monthlyIncome} onChange={(e) => setMonthlyIncome(Number(e.target.value) || 0)} />
                  </div>
                  <div>
                    <label className="block font-medium text-primary mb-1">Existing Monthly EMIs (₹)</label>
                    <Input type="number" value={existingEmi} onChange={(e) => setExistingEmi(Number(e.target.value) || 0)} />
                  </div>
                </div>
                <div className="flex justify-between">
                  <Button variant="outline" onClick={() => setStep(0)}><ArrowLeft className="h-4 w-4" /> Back</Button>
                  <Button
                    onClick={() => {
                      if (employer.trim().length < 2) {
                        addToast('warning', 'Required Field', 'Please enter your Employer or Business name.');
                        return;
                      }
                      if (monthlyIncome <= 0) {
                        addToast('warning', 'Invalid Income', 'Monthly income must be greater than ₹0.');
                        return;
                      }
                      setStep(2);
                    }}
                  >
                    Continue <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-primary">Step 3: Product Specific Details</h2>
                {product.productId === 'credit-card' && product.variants.length > 0 && (
                  <div className="grid sm:grid-cols-3 gap-3">
                    {product.variants.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setVariantName(v.name)}
                        className={`rounded-xl border-2 p-3 text-left text-xs ${
                          variantName === v.name ? 'border-accent bg-accent-light/30' : 'border-border'
                        }`}
                      >
                        <p className="font-bold text-primary">{v.name}</p>
                        <p className="text-accent font-semibold mt-0.5">{v.fee}</p>
                        <p className="text-text-secondary mt-1">{v.perk}</p>
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-medium text-primary mb-1">
                      {product.productId === 'recurring-deposit' ? 'Monthly Deposit (₹)' : product.productId === 'credit-card' ? 'Requested Credit Limit (₹)' : 'Requested Amount (₹)'}
                    </label>
                    <Input type="number" value={requestedAmount} onChange={(e) => setRequestedAmount(Number(e.target.value) || 0)} />
                  </div>
                  {product.productId !== 'credit-card' && (
                    <div>
                      <label className="block font-medium text-primary mb-1">Tenure (Months)</label>
                      <Input type="number" value={tenureMonths} onChange={(e) => setTenureMonths(Number(e.target.value) || 6)} />
                    </div>
                  )}
                  {(product.productId === 'fixed-deposit' || product.productId === 'recurring-deposit') ? (
                    <>
                      <div>
                        <label className="block font-medium text-primary mb-1">Nominee Name</label>
                        <Input value={nomineeName} onChange={(e) => setNomineeName(e.target.value)} placeholder="Nominee full name" />
                      </div>
                      <div>
                        <label className="block font-medium text-primary mb-1">Payout Preference</label>
                        <select value={payoutType} onChange={(e) => setPayoutType(e.target.value)} className="h-11 w-full rounded-lg border border-border px-3">
                          <option value="At Maturity">At Maturity</option>
                          <option value="Quarterly">Quarterly</option>
                          <option value="Monthly">Monthly</option>
                        </select>
                      </div>
                    </>
                  ) : (
                    <div className="sm:col-span-2">
                      <label className="block font-medium text-primary mb-1">Purpose</label>
                      <Input value={purpose} onChange={(e) => setPurpose(e.target.value)} />
                    </div>
                  )}
                </div>

                {(product.productId === 'credit-card' || product.category === 'Loans') && (
                  <div className={`rounded-xl p-3.5 text-xs border ${salaryTooLow || exceedsLimit ? 'bg-danger/10 border-danger/30 text-danger' : 'bg-accent-light/40 border-accent/20 text-primary'}`}>
                    <div className="flex flex-wrap justify-between gap-2 items-center">
                      <span>
                        {product.productId === 'credit-card'
                          ? `Salary-Based Max Credit Limit (3x net income): `
                          : `Salary-Based Max Loan Limit (24x net income): `}
                        <strong>₹{maxEligibleAmount.toLocaleString('en-IN')}</strong>
                      </span>
                      {product.productId === 'credit-card' && (
                        <span>Tier Min Salary: <strong>₹{cardTierMinSalary.toLocaleString('en-IN')}/mo</strong></span>
                      )}
                    </div>
                    {salaryTooLow && (
                      <p className="mt-1 font-medium">
                        Your monthly salary is below the minimum requirement for this tier/product.
                      </p>
                    )}
                    {!salaryTooLow && exceedsLimit && (
                      <p className="mt-1 font-medium">
                        Requested amount exceeds your salary-based limit of ₹{maxEligibleAmount.toLocaleString('en-IN')}.
                      </p>
                    )}
                  </div>
                )}

                {product.productId === 'personal-loan' && (
                  <div className="rounded-xl bg-accent-light/50 p-3.5 text-xs flex justify-between items-center">
                    <span>Estimated Monthly EMI (at 10.75% p.a.):</span>
                    <strong className="text-base text-accent">₹{simulatedEmi.toLocaleString('en-IN')} / mo</strong>
                  </div>
                )}

                <div className="flex justify-between">
                  <Button variant="outline" onClick={() => setStep(1)}><ArrowLeft className="h-4 w-4" /> Back</Button>
                  <Button
                    disabled={salaryTooLow || exceedsLimit}
                    onClick={() => {
                      if (requestedAmount <= 0) {
                        addToast('warning', 'Invalid Amount', 'Please enter a valid requested amount.');
                        return;
                      }
                      if (product.productId !== 'credit-card' && tenureMonths < 6) {
                        addToast('warning', 'Invalid Tenure', 'Tenure must be at least 6 months.');
                        return;
                      }
                      if ((product.productId === 'fixed-deposit' || product.productId === 'recurring-deposit') && nomineeName.trim().length < 2) {
                        addToast('warning', 'Nominee Required', 'Please enter a valid nominee name.');
                        return;
                      }
                      if (product.productId !== 'fixed-deposit' && product.productId !== 'recurring-deposit' && purpose.trim().length < 3) {
                        addToast('warning', 'Purpose Required', 'Please enter the purpose for your application.');
                        return;
                      }
                      setStep(3);
                    }}
                  >
                    Continue <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-primary">Step 4: KYC &amp; Verification Documents</h2>
                <p className="text-xs text-text-secondary">
                  Please upload all required documents below (PDF, JPG, or PNG, max 5 MB each).
                </p>

                <div className="space-y-3">
                  {(product.requiredDocuments.length > 0
                    ? product.requiredDocuments
                    : ['PAN Card', 'Aadhaar Card', 'SSC Certificate']
                  ).map((reqDoc) => {
                    const uploaded = myDocs.find((d) => d.documentType === reqDoc);
                    return (
                      <div key={reqDoc} className="rounded-xl border border-border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-primary">{reqDoc}</span>
                            {uploaded ? (
                              <span className="text-[11px] font-semibold text-success flex items-center gap-1">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Uploaded ({uploaded.fileName})
                              </span>
                            ) : (
                              <span className="text-[11px] font-medium text-warning">Required</span>
                            )}
                          </div>
                        </div>
                        <label className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-accent text-accent hover:bg-accent-light/30 text-xs font-semibold cursor-pointer shrink-0">
                          <UploadCloud className="h-4 w-4" /> {uploaded ? 'Replace' : 'Upload File'}
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files?.[0]) handleUploadDoc(e.target.files[0], reqDoc);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-between">
                  <Button variant="outline" onClick={() => setStep(2)}><ArrowLeft className="h-4 w-4" /> Back</Button>
                  <Button
                    onClick={() => {
                      const requiredList = product.requiredDocuments.length > 0
                        ? product.requiredDocuments
                        : ['PAN Card', 'Aadhaar Card', 'SSC Certificate'];
                      const missing = requiredList.filter((reqDoc) => !myDocs.some((d) => d.documentType === reqDoc));
                      if (missing.length > 0) {
                        addToast('warning', 'Documents Required', `Please upload: ${missing.join(', ')}`);
                        return;
                      }
                      setStep(4);
                    }}
                  >
                    Review Application <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-primary">Step 5: Review &amp; Consent</h2>
                <div className="rounded-xl bg-background p-4 grid sm:grid-cols-2 gap-3 text-xs">
                  <div><span className="text-text-secondary">Product:</span> <strong>{product.name}</strong></div>
                  {product.productId === 'credit-card' && <div><span className="text-text-secondary">Card Tier:</span> <strong>{variantName}</strong></div>}
                  <div><span className="text-text-secondary">Amount:</span> <strong>₹{requestedAmount.toLocaleString('en-IN')}</strong></div>
                  {product.productId !== 'credit-card' && <div><span className="text-text-secondary">Tenure:</span> <strong>{tenureMonths} Months</strong></div>}
                  <div><span className="text-text-secondary">Employment:</span> <strong>{employmentType} ({employer || 'N/A'})</strong></div>
                  <div><span className="text-text-secondary">Monthly Income:</span> <strong>₹{monthlyIncome.toLocaleString('en-IN')}</strong></div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-primary cursor-pointer">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-accent" />
                  <span>I confirm all entered details are accurate for this OneBank application and understand submitting does not guarantee approval.</span>
                </label>

                <div className="flex justify-between">
                  <Button variant="outline" onClick={() => setStep(3)}><ArrowLeft className="h-4 w-4" /> Back</Button>
                  <Button isLoading={submitting} onClick={() => handleSaveOrSubmit(true)}>Submit Application</Button>
                </div>
              </div>
            )}

            {step === 5 && submittedApp && (
              <div className="text-center space-y-5 py-4">
                <CheckCircle2 className="h-14 w-14 text-success mx-auto" />
                <h2 className="text-2xl font-bold text-primary">Application Submitted!</h2>
                <p className="text-sm text-text-secondary">
                  Reference: <strong className="font-mono text-primary">{submittedApp.applicationReference}</strong> • Status: <strong>{submittedApp.status}</strong>
                </p>
                <div className="flex justify-center gap-3">
                  <Button onClick={() => navigate(`/product-applications/${submittedApp.applicationId}`)}>
                    Track Application <ArrowRight className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" onClick={() => navigate('/applications')}>View All Applications</Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </CustomerLayout>
  );
}

