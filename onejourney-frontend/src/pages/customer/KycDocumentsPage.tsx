import { useEffect, useState } from 'react';
import api from '@/services/api';
import { CustomerLayout } from '@/components/layout/CustomerLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GenericStatusBadge } from '@/components/ui/StatusBadge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/components/ui/ToastNotification';
import type { ApiResponse } from '@/types';
import { ShieldCheck, UploadCloud, RefreshCw, Trash2, FileText, Save, AlertTriangle } from 'lucide-react';

interface KycDoc {
  documentId: string;
  documentType: string;
  documentNumber?: string;
  issueDate?: string;
  expiryDate?: string;
  fileName: string;
  fileSize: number;
  verificationStatus: string;
  aiVerificationStatus?: string;
  aiConfidenceScore?: number;
  aiVerificationSummary?: string;
  rejectionReason?: string;
  uploadedAt: string;
  reviewedAt?: string;
}

export default function KycDocumentsPage() {
  const { addToast } = useToast();
  const [tab, setTab] = useState<'docs' | 'form'>('docs');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Document Vault state
  const [docs, setDocs] = useState<KycDoc[]>([]);
  const [docType, setDocType] = useState('PAN Card');
  const [docNumber, setDocNumber] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');

  // Individual KYC Updation Form state (aligned with Indian Bank KYC Annexure B)
  const [kycStatus, setKycStatus] = useState('Pending');
  const [form, setForm] = useState({
    prefix: 'Mr',
    firstName: '',
    middleName: '',
    lastName: '',
    maidenName: '',
    dateOfBirth: '',
    gender: 'Male',
    maritalStatus: 'Unmarried',
    relationType: 'Father',
    relationName: '',
    nationality: 'In-Indian',
    occupationType: 'S-Service (Private Sector)',
    monthlyIncome: '',
    sourceOfIncome: ['Salary'] as string[],
    category: 'General',
    education: 'Graduate',
    organizationName: '',
    designation: '',
    pepStatus: 'None',
    taxResidentIndiaOnly: 'Yes',
    panNumber: '',
    ovdType: 'Passport',
    ovdNumber: '',
    ovdIssueDate: '',
    ovdExpiryDate: '',
    addressType: 'Residential',
    addressLine1: '',
    city: '',
    district: '',
    state: '',
    pinCode: '',
    sameCorrespondenceAddress: true,
    declarationAccepted: false,
  });

  const loadAll = () => {
    setLoading(true);
    Promise.all([
      api.get<ApiResponse<KycDoc[]>>('/kyc/documents'),
      api.get<ApiResponse<{ kycStatus: string; kycData: any }>>('/kyc/profile'),
    ])
      .then(([dRes, pRes]) => {
        if (dRes.data.success && dRes.data.data) setDocs(dRes.data.data);
        if (pRes.data.success && pRes.data.data) {
          const profileData = pRes.data.data;
          setKycStatus(profileData.kycStatus);
          if (profileData.kycData) {
            setForm((prev) => ({ ...prev, ...profileData.kycData }));
          }
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleUpload = async (file: File, replaceId?: string) => {
    const fd = new FormData();
    fd.append('documentType', docType);
    if (docNumber) fd.append('documentNumber', docNumber);
    if (issueDate) fd.append('issueDate', issueDate);
    if (expiryDate) fd.append('expiryDate', expiryDate);
    if (replaceId) fd.append('replaceDocumentId', replaceId);
    fd.append('file', file);

    try {
      const { data } = await api.post<ApiResponse<any>>('/kyc/documents', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (data.success) {
        addToast('success', replaceId ? 'Document Replaced' : 'Uploaded', `${file.name} saved securely.`);
        setDocNumber('');
        loadAll();
      }
    } catch (err: any) {
      addToast('error', 'Upload Failed', err.response?.data?.message || 'Could not upload document.');
    }
  };

  const handleDelete = async (id: string) => {
    await api.delete(`/kyc/documents/${id}`);
    addToast('info', 'Removed', 'Document deleted.');
    loadAll();
  };

  const handleSaveKycForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.declarationAccepted) {
      addToast('warning', 'Declaration Required', 'Please accept the KYC self-certification declaration.');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.put<ApiResponse<any>>('/kyc/profile', form);
      if (data.success) {
        setKycStatus(data.data.kycStatus);
        addToast('success', 'KYC Saved', 'Your Individual KYC Updation Form has been saved.');
      }
    } catch {
      addToast('error', 'Error', 'Could not save KYC form.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <CustomerLayout>
        <div className="py-24 flex justify-center"><LoadingSpinner size="lg" text="Loading KYC & Documents..." /></div>
      </CustomerLayout>
    );
  }

  return (
    <CustomerLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-accent" /> KYC &amp; Document Vault
            </h1>
            <p className="text-xs text-text-secondary mt-1">
              Manage your Individual KYC Updation Form and upload or replace verification documents.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('docs')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold ${tab === 'docs' ? 'bg-primary text-white' : 'bg-white border border-border text-text-secondary'}`}
            >
              Document Vault ({docs.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('form')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold ${tab === 'form' ? 'bg-primary text-white' : 'bg-white border border-border text-text-secondary'}`}
            >
              Individual KYC Form
            </button>
          </div>
        </div>

        {tab === 'docs' ? (
          <div className="space-y-6">
            <Card>
              <CardHeader><CardTitle className="text-base">Upload New KYC Document (PDF / JPG / PNG, Max 5 MB)</CardTitle></CardHeader>
              <CardContent className="grid sm:grid-cols-4 gap-3 items-end text-xs">
                <div>
                  <label className="block font-medium text-primary mb-1">Document Type</label>
                  <select value={docType} onChange={(e) => setDocType(e.target.value)} className="h-11 w-full rounded-lg border border-border px-3">
                    <option value="PAN Card">PAN Card</option>
                    <option value="Aadhaar Card">Aadhaar Card</option>
                    <option value="SSC Certificate">SSC / 10th Certificate</option>
                    <option value="Salary Slips / Income Proof">Salary Slips / Income Proof</option>
                    <option value="Identity Proof">Passport / Voter ID / Driving License</option>
                    <option value="Address Proof">Address Proof (Utility Bill / Bank Statement)</option>
                    <option value="Photograph">Passport Size Photograph</option>
                    <option value="Signature">Applicant Signature</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-primary mb-1">Document Number (Optional)</label>
                  <Input value={docNumber} onChange={(e) => setDocNumber(e.target.value)} placeholder="e.g. ABCDV1234K" />
                </div>
                <div>
                  <label className="block font-medium text-primary mb-1">Issue / Expiry Date</label>
                  <Input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
                </div>
                <div>
                  <label className="flex items-center justify-center gap-2 h-11 rounded-lg bg-accent text-white font-semibold cursor-pointer hover:bg-accent/90">
                    <UploadCloud className="h-4 w-4" /> Select &amp; Upload
                    <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={(e) => { if (e.target.files?.[0]) handleUpload(e.target.files[0]); e.target.value = ''; }} />
                  </label>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base">Uploaded Documents</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {docs.length === 0 ? (
                  <p className="text-xs text-text-secondary py-6 text-center">No documents uploaded yet.</p>
                ) : (
                  docs.map((d) => (
                    <div key={d.documentId} className="rounded-xl border border-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-accent" />
                          <span className="font-semibold text-sm text-primary">{d.documentType}</span>
                          <GenericStatusBadge status={d.verificationStatus === 'AiVerified' ? 'UnderReview' : d.verificationStatus} />
                        </div>
                        <p className="text-xs text-text-secondary">
                          {d.fileName} • {(d.fileSize / 1024).toFixed(1)} KB {d.documentNumber ? `• No: ${d.documentNumber}` : ''}
                        </p>
                        {d.verificationStatus === 'Verified' && (
                          <p className="text-xs text-success font-medium">
                            Verified by Bank Reviewer{d.reviewedAt ? ` on ${new Date(d.reviewedAt).toLocaleDateString('en-IN')}` : ''}.
                          </p>
                        )}
                        {d.rejectionReason && (
                          <p className="text-xs text-danger flex items-center gap-1.5 font-medium">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> Rejection Reason: {d.rejectionReason}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {(d.verificationStatus === 'Rejected' || d.verificationStatus === 'ReplacementRequired') && (
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-warning text-white text-xs font-semibold cursor-pointer">
                            <RefreshCw className="h-3.5 w-3.5" /> Replace File
                            <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={(e) => { if (e.target.files?.[0]) handleUpload(e.target.files[0], d.documentId); e.target.value = ''; }} />
                          </label>
                        )}
                        {d.verificationStatus !== 'Verified' && (
                          <Button size="sm" variant="ghost" onClick={() => handleDelete(d.documentId)}>
                            <Trash2 className="h-4 w-4 text-danger" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        ) : (
          <form onSubmit={handleSaveKycForm}>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base">Individual KYC Updation Form</CardTitle>
                  <p className="text-xs text-text-secondary mt-0.5">Structured per Indian CKYC / Banking KYC Annexure B guidelines.</p>
                </div>
                <GenericStatusBadge status={kycStatus} />
              </CardHeader>
              <CardContent className="space-y-6 text-xs">
                {/* 1. Personal Details */}
                <div className="space-y-3">
                  <h3 className="font-bold text-sm text-primary border-b border-border pb-1.5">1. Personal Details</h3>
                  <div className="grid sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block font-medium mb-1">Prefix</label>
                      <select value={form.prefix} onChange={(e) => setForm({ ...form, prefix: e.target.value })} className="h-11 w-full rounded-lg border border-border px-3">
                        <option>Mr</option><option>Ms</option><option>Mrs</option><option>Dr</option>
                      </select>
                    </div>
                    <div><label className="block font-medium mb-1">First Name *</label><Input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} /></div>
                    <div><label className="block font-medium mb-1">Middle Name</label><Input value={form.middleName} onChange={(e) => setForm({ ...form, middleName: e.target.value })} /></div>
                    <div><label className="block font-medium mb-1">Last Name *</label><Input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></div>
                  </div>
                  <div className="grid sm:grid-cols-4 gap-3">
                    <div><label className="block font-medium mb-1">Maiden Name</label><Input value={form.maidenName} onChange={(e) => setForm({ ...form, maidenName: e.target.value })} /></div>
                    <div><label className="block font-medium mb-1">Date of Birth *</label><Input type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} /></div>
                    <div>
                      <label className="block font-medium mb-1">Gender *</label>
                      <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="h-11 w-full rounded-lg border border-border px-3">
                        <option>Male</option><option>Female</option><option>Transgender</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Marital Status *</label>
                      <select value={form.maritalStatus} onChange={(e) => setForm({ ...form, maritalStatus: e.target.value })} className="h-11 w-full rounded-lg border border-border px-3">
                        <option>Married</option><option>Unmarried</option><option>Others</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-medium mb-1">Father / Mother / Spouse *</label>
                      <select value={form.relationType} onChange={(e) => setForm({ ...form, relationType: e.target.value })} className="h-11 w-full rounded-lg border border-border px-3">
                        <option>Father</option><option>Mother</option><option>Spouse</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2"><label className="block font-medium mb-1">Full Name of Father/Mother/Spouse *</label><Input value={form.relationName} onChange={(e) => setForm({ ...form, relationName: e.target.value })} /></div>
                  </div>
                  <div className="grid sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block font-medium mb-1">Occupation Type *</label>
                      <select value={form.occupationType} onChange={(e) => setForm({ ...form, occupationType: e.target.value })} className="h-11 w-full rounded-lg border border-border px-3">
                        <option>S-Service (Private Sector)</option>
                        <option>S-Service (Public Sector)</option>
                        <option>S-Service (Government)</option>
                        <option>O-Professional</option>
                        <option>O-Self Employed</option>
                        <option>B-Business</option>
                        <option>Retired</option>
                        <option>House Wife</option>
                        <option>Student</option>
                      </select>
                    </div>
                    <div><label className="block font-medium mb-1">Monthly Income (₹) *</label><Input value={form.monthlyIncome} onChange={(e) => setForm({ ...form, monthlyIncome: e.target.value })} /></div>
                    <div>
                      <label className="block font-medium mb-1">PEP Status *</label>
                      <select value={form.pepStatus} onChange={(e) => setForm({ ...form, pepStatus: e.target.value })} className="h-11 w-full rounded-lg border border-border px-3">
                        <option value="None">None</option>
                        <option value="Politically Exposed Person">Politically Exposed Person</option>
                        <option value="Related to PEP">Related to PEP</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Tax Resident of India Only? *</label>
                      <select value={form.taxResidentIndiaOnly} onChange={(e) => setForm({ ...form, taxResidentIndiaOnly: e.target.value })} className="h-11 w-full rounded-lg border border-border px-3">
                        <option value="Yes">Yes (IN)</option>
                        <option value="No">No (FATCA Applicable)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* 2. Proof of Identity & PAN */}
                <div className="space-y-3">
                  <h3 className="font-bold text-sm text-primary border-b border-border pb-1.5">2. PAN &amp; Officially Valid Document (OVD)</h3>
                  <div className="grid sm:grid-cols-4 gap-3">
                    <div><label className="block font-medium mb-1">PAN *</label><Input maxLength={10} value={form.panNumber} onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })} /></div>
                    <div>
                      <label className="block font-medium mb-1">OVD Document Type *</label>
                      <select value={form.ovdType} onChange={(e) => setForm({ ...form, ovdType: e.target.value })} className="h-11 w-full rounded-lg border border-border px-3">
                        <option>Passport</option><option>Voter ID</option><option>Driving Licence</option><option>Aadhaar (Mock Only)</option>
                      </select>
                    </div>
                    <div><label className="block font-medium mb-1">OVD Number *</label><Input value={form.ovdNumber} onChange={(e) => setForm({ ...form, ovdNumber: e.target.value })} /></div>
                    <div><label className="block font-medium mb-1">Issue Date</label><Input type="date" value={form.ovdIssueDate} onChange={(e) => setForm({ ...form, ovdIssueDate: e.target.value })} /></div>
                  </div>
                </div>

                {/* 3. Address */}
                <div className="space-y-3">
                  <h3 className="font-bold text-sm text-primary border-b border-border pb-1.5">3. Current / Permanent Address</h3>
                  <div className="grid sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-2"><label className="block font-medium mb-1">Address *</label><Input value={form.addressLine1} onChange={(e) => setForm({ ...form, addressLine1: e.target.value })} /></div>
                    <div><label className="block font-medium mb-1">City / District *</label><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
                    <div><label className="block font-medium mb-1">PIN Code *</label><Input maxLength={6} value={form.pinCode} onChange={(e) => setForm({ ...form, pinCode: e.target.value.replace(/\D/g, '') })} /></div>
                  </div>
                </div>

                {/* 4. Declaration */}
                <label className="flex items-start gap-2.5 cursor-pointer rounded-xl bg-background p-3.5">
                  <input type="checkbox" checked={form.declarationAccepted} onChange={(e) => setForm({ ...form, declarationAccepted: e.target.checked })} className="mt-0.5 h-4 w-4 accent-accent" />
                  <span>
                    I hereby declare that the details furnished above are true and correct to the best of my knowledge (KYC Self-Certification).
                  </span>
                </label>

                <div className="flex justify-end">
                  <Button type="submit" isLoading={saving}>
                    <Save className="h-4 w-4" /> Save KYC Form
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>
        )}
      </div>
    </CustomerLayout>
  );
}

