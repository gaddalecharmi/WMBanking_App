import { FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '@/services/api';
import type { ApiResponse } from '@/types';
import { AppShell } from '@/components/shared/AppShell';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';

type Field = {
  key: string;
  label: string;
  type?: 'text' | 'date' | 'number' | 'email' | 'tel' | 'select';
  options?: string[];
  required?: boolean;
  help?: string;
};

const INDIAN_STATE_CITIES: Record<string, string[]> = {
  'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Tirupati'],
  'Arunachal Pradesh': ['Itanagar', 'Naharlagun', 'Pasighat'],
  Assam: ['Guwahati', 'Dibrugarh', 'Silchar'],
  Bihar: ['Patna', 'Gaya', 'Muzaffarpur', 'Bhagalpur'],
  Chhattisgarh: ['Raipur', 'Bhilai', 'Bilaspur'],
  Goa: ['Panaji', 'Margao', 'Vasco da Gama'],
  Gujarat: ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot'],
  Haryana: ['Gurugram', 'Faridabad', 'Panipat', 'Ambala'],
  'Himachal Pradesh': ['Shimla', 'Dharamshala', 'Solan'],
  Jharkhand: ['Ranchi', 'Jamshedpur', 'Dhanbad'],
  Karnataka: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi'],
  Kerala: ['Thiruvananthapuram', 'Kochi', 'Kozhikode', 'Thrissur'],
  'Madhya Pradesh': ['Bhopal', 'Indore', 'Gwalior', 'Jabalpur'],
  Maharashtra: ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Thane'],
  Manipur: ['Imphal', 'Thoubal'],
  Meghalaya: ['Shillong', 'Tura'],
  Mizoram: ['Aizawl', 'Lunglei'],
  Nagaland: ['Kohima', 'Dimapur'],
  Odisha: ['Bhubaneswar', 'Cuttack', 'Rourkela'],
  Punjab: ['Chandigarh', 'Ludhiana', 'Amritsar', 'Jalandhar'],
  Rajasthan: ['Jaipur', 'Jodhpur', 'Udaipur', 'Kota'],
  Sikkim: ['Gangtok', 'Namchi'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Salem'],
  Telangana: ['Hyderabad', 'Warangal', 'Nizamabad'],
  Tripura: ['Agartala', 'Udaipur'],
  Uttarakhand: ['Dehradun', 'Haridwar', 'Haldwani'],
  'Uttar Pradesh': ['Lucknow', 'Kanpur', 'Noida', 'Varanasi', 'Prayagraj'],
  'West Bengal': ['Kolkata', 'Howrah', 'Durgapur', 'Siliguri'],
  'Andaman and Nicobar Islands': ['Port Blair'],
  Chandigarh: ['Chandigarh'],
  'Dadra and Nagar Haveli and Daman and Diu': ['Daman', 'Silvassa'],
  Delhi: ['New Delhi', 'Delhi'],
  'Jammu and Kashmir': ['Srinagar', 'Jammu'],
  Ladakh: ['Leh', 'Kargil'],
  Lakshadweep: ['Kavaratti'],
  Puducherry: ['Puducherry', 'Karaikal'],
};

const INDIAN_STATES = Object.keys(INDIAN_STATE_CITIES);
const COUNTRY_OPTIONS = (() => {
  const regionCodes = `AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW`.split(' ');
  const names = new Intl.DisplayNames(['en'], { type: 'region' });
  return regionCodes.map((code) => names.of(code) ?? code).sort((a, b) => a.localeCompare(b));
})();

const PERSONAL_FIELDS: Field[] = [
  { key: 'title', label: 'Title', type: 'select', options: ['Mr', 'Mrs', 'Ms', 'Mx', 'Dr'], required: true },
  { key: 'fullName', label: 'Full legal name', required: true, help: 'Enter your name exactly as it appears on your identity document.' },
  { key: 'previousNames', label: 'Previous names', help: 'Include any former legal names, or enter None.' },
  { key: 'dateOfBirth', label: 'Date of birth', type: 'date', required: true },
  { key: 'nationality', label: 'Nationality', type: 'select', options: COUNTRY_OPTIONS, required: true },
  { key: 'countryOfBirth', label: 'Country of birth', type: 'select', options: COUNTRY_OPTIONS, required: true },
  { key: 'residencyStatus', label: 'Residency status', type: 'select', options: ['Resident Indian', 'Non-resident Indian', 'Person of Indian Origin'], required: true },
  { key: 'taxResidency', label: 'Tax residency country', type: 'select', options: COUNTRY_OPTIONS, required: true },
  { key: 'pan', label: 'PAN', required: true, help: 'Enter the 10-character PAN used for financial services.' },
  { key: 'aadhaarConsent', label: 'Aadhaar-based KYC consent', type: 'select', options: ['I consent to authorised e-KYC verification', 'I will provide another officially valid document'], required: true },
  { key: 'addressLine1', label: 'Current home address', required: true },
  { key: 'addressLine2', label: 'Address line 2' },
  { key: 'state', label: 'State or Union Territory', type: 'select', options: INDIAN_STATES, required: true },
  { key: 'city', label: 'City or town', type: 'select', required: true },
  { key: 'pincode', label: 'PIN code', required: true, help: 'Enter a valid six-digit Indian PIN code.' },
  { key: 'residentialStatus', label: 'Residential status', type: 'select', options: ['Owned', 'Rented', 'Family accommodation', 'Company accommodation', 'Other'], required: true },
  { key: 'movedInDate', label: 'Date moved to current address', type: 'date' },
  { key: 'previousAddress', label: 'Previous address if at current address less than 3 years', help: 'Enter None if not applicable.' },
  { key: 'phoneNumber', label: 'Indian mobile number', type: 'tel' as Field['type'], required: true },
  { key: 'email', label: 'Email address', type: 'email', required: true },
  { key: 'marketingPreference', label: 'Marketing preference', type: 'select', options: ['No marketing', 'Email', 'Email and SMS'] },
];

const SHARED_FINANCIAL_FIELDS: Field[] = [
  { key: 'employmentStatus', label: 'Employment status', type: 'select', options: ['Employed full-time', 'Employed part-time', 'Self-employed', 'Retired', 'Student', 'Unemployed', 'Other'], required: true },
  { key: 'employerName', label: 'Employer or business name', required: true },
  { key: 'occupation', label: 'Occupation or role', required: true },
  { key: 'annualIncome', label: 'Annual income before tax (₹)', type: 'number', required: true },
  { key: 'monthlyHousingCosts', label: 'Monthly housing costs (₹)', type: 'number', required: true },
  { key: 'monthlyLivingCosts', label: 'Monthly living costs (₹)', type: 'number', required: true },
  { key: 'monthlyDebtPayments', label: 'Monthly debt repayments (₹)', type: 'number', required: true },
  { key: 'dependents', label: 'Number of financial dependants', type: 'number', required: true },
  { key: 'sourceOfFunds', label: 'Main source of funds', type: 'select', options: ['Employment', 'Self-employment', 'Pension', 'Benefits', 'Savings', 'Investments', 'Other'], required: true },
];

const ACCOUNT_FINANCIAL_FIELDS: Field[] = [
  { key: 'employmentStatus', label: 'Employment status', type: 'select', options: ['Employed full-time', 'Employed part-time', 'Self-employed', 'Retired', 'Student', 'Unemployed', 'Other'], required: true },
  { key: 'monthlyIncomePaidIn', label: 'Expected monthly income paid into account (₹)', type: 'number', required: true },
  { key: 'sourceOfFunds', label: 'Main source of funds', type: 'select', options: ['Employment', 'Self-employment', 'Pension', 'Benefits', 'Savings', 'Investments', 'Other'], required: true },
];

const SAVER_FINANCIAL_FIELDS: Field[] = [
  { key: 'employmentStatus', label: 'Employment status', type: 'select', options: ['Employed full-time', 'Employed part-time', 'Self-employed', 'Retired', 'Student', 'Unemployed', 'Other'], required: true },
  { key: 'annualIncome', label: 'Annual income before tax (₹)', type: 'number', required: true },
  { key: 'sourceOfFunds', label: 'Main source of savings', type: 'select', options: ['Employment income', 'Existing savings', 'Sale of asset', 'Inheritance', 'Other'], required: true },
];

const PRODUCT_FIELDS: Record<string, Field[]> = {
  'everyday-banking': [
    ...ACCOUNT_FINANCIAL_FIELDS,
    { key: 'accountPurpose', label: 'How will you use this account?', type: 'select', options: ['Salary and everyday spending', 'Bills and direct debits', 'Savings and payments', 'Other'], required: true },
    { key: 'overdraftRequested', label: 'Would you like to request an overdraft?', type: 'select', options: ['No', 'Yes'] },
  ],
  'smart-saver': [
    ...SAVER_FINANCIAL_FIELDS,
    { key: 'savingsGoal', label: 'What are you saving for?', required: true },
    { key: 'initialDeposit', label: 'Initial deposit (£)', type: 'number', required: true },
    { key: 'regularDeposit', label: 'Expected regular monthly deposit (£)', type: 'number', required: true },
    { key: 'accountPurpose', label: 'Savings access preference', type: 'select', options: ['Instant access', 'Notice account', 'Fixed term', 'Not sure'], required: true },
  ],
  'personal-loan': [
    { key: 'loanPurpose', label: 'Purpose of the loan', type: 'select', options: ['Home improvements', 'Car purchase', 'Debt consolidation', 'Education', 'Wedding or event', 'Holiday', 'Other'], required: true },
    { key: 'amount', label: 'Requested loan amount (£)', type: 'number', required: true },
    { key: 'termMonths', label: 'Repayment term (months)', type: 'number', required: true },
    ...SHARED_FINANCIAL_FIELDS,
  ],
  'credit-card': [
    { key: 'cardPurpose', label: 'Main purpose of the card', type: 'select', options: ['Everyday spending', 'Balance transfer', 'Large purchase', 'Building credit history', 'Other'], required: true },
    { key: 'requestedLimit', label: 'Requested credit limit (£)', type: 'number', required: true },
    { key: 'existingCreditCommitments', label: 'Existing loans or credit commitments (£ per month)', type: 'number', required: true },
    { key: 'repaymentPlan', label: 'How will you repay the card?', type: 'select', options: ['Pay in full each month', 'Pay at least the minimum', 'Not sure'], required: true },
    ...SHARED_FINANCIAL_FIELDS,
  ],
};

interface Application {
  id: string;
  referenceNumber: string;
  productId: string;
  status: string;
}

interface Document {
  id: string;
  documentType: string;
  fileName: string;
  status: string;
}

function FieldControl({ field, value, onChange, optionsOverride }: { field: Field; value: string; onChange: (value: string) => void; optionsOverride?: string[] }) {
  if (field.type === 'select') {
    return (
      <label className="block text-sm text-text-secondary">
        {field.label}{field.required && ' *'}
        <select value={value} onChange={(event) => onChange(event.target.value)} required={field.required} disabled={field.key === 'city' && !(optionsOverride?.length)} className="mt-1 flex h-11 w-full rounded-lg border border-border bg-white px-4 text-sm text-text-primary focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:bg-gray-100">
          <option value="">{field.key === 'city' && !(optionsOverride?.length) ? 'Select a state first' : 'Select an option'}</option>
          {(optionsOverride ?? field.options)?.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
        {field.help && <span className="mt-1 block text-xs">{field.help}</span>}
      </label>
    );
  }
  return <Input type={field.type ?? 'text'} placeholder={`${field.label}${field.required ? ' *' : ''}`} value={value} onChange={(event) => onChange(event.target.value)} required={field.required} min={field.type === 'number' ? 0 : undefined} />;
}

export default function ApplicationPage() {
  const { productId = '' } = useParams();
  const [values, setValues] = useState<Record<string, string>>({});
  const [application, setApplication] = useState<Application | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [requiredDocuments, setRequiredDocuments] = useState<string[]>([]);
  const [documentType, setDocumentType] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const productFields = PRODUCT_FIELDS[productId] ?? [];
  const setValue = (key: string, value: string) => setValues((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    let active = true;
    api.get<ApiResponse<string[]>>(`/applications/requirements/${productId}`)
      .then(({ data }) => {
        const documents = data.data ?? [];
        if (!active) return;
        setRequiredDocuments(documents);
        setDocumentType(documents[0] ?? '');
      })
      .catch(() => setError('Product document requirements could not be loaded.'));
    return () => { active = false; };
  }, [productId]);

  useEffect(() => {
    if (!application) return;
    api.get<ApiResponse<Document[]>>(`/applications/${application.id}/documents`)
      .then(({ data }) => setDocuments(data.data ?? []))
      .catch(() => setError('Documents could not be loaded.'));
  }, [application]);

  async function createApplication(event: FormEvent) {
    event.preventDefault();
    setError('');
    setMessage('');
    setIsSaving(true);
    const personalDetails = Object.fromEntries(PERSONAL_FIELDS.map((field) => [field.key, values[field.key] ?? '']));
    const productSpecificDetails = Object.fromEntries(productFields.map((field) => [field.key, values[field.key] ?? '']));
    try {
      const { data } = await api.post<ApiResponse<Application>>('/applications', { productId, personalDetails, productSpecificDetails, declarations: { informationIsAccurate: true } });
      if (!data.success || !data.data) { setError(data.errors.join(', ') || data.message); return; }
      setApplication(data.data);
      setMessage('Application saved as a draft. Upload every mandatory document before submitting.');
    } catch { setError('The application could not be created.'); }
    finally { setIsSaving(false); }
  }

  async function uploadDocument(event: FormEvent) {
    event.preventDefault();
    if (!application || !file) { setError('Choose a document file first.'); return; }
    setError('');
    const formData = new FormData();
    formData.append('documentType', documentType);
    formData.append('file', file);
    try {
      const { data } = await api.post<ApiResponse<Document>>(`/applications/${application.id}/documents`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      if (!data.success || !data.data) { setError(data.errors.join(', ') || data.message); return; }
      setDocuments((current) => [...current.filter((item) => item.documentType !== data.data!.documentType), data.data!]);
      setFile(null);
      setMessage(`${documentType} uploaded successfully.`);
    } catch { setError('Upload failed. Use a clear PDF, JPG, or PNG file up to 10 MB.'); }
  }

  async function submitApplication() {
    if (!application) return;
    const missing = requiredDocuments.filter((required) => !documents.some((document) => document.documentType.toLowerCase() === required.toLowerCase()));
    if (missing.length > 0) { setError(`Upload mandatory documents first: ${missing.join(', ')}.`); return; }
    setError('');
    try {
      const { data } = await api.post<ApiResponse<Application>>(`/applications/${application.id}/submit`);
      if (!data.success || !data.data) { setError(data.errors.join(', ') || data.message); return; }
      setApplication(data.data);
      setMessage('Application submitted for review. You can track its status from Applications.');
    } catch { setError('The application could not be submitted.'); }
  }

  return (
    <AppShell>
      <section className="mx-auto max-w-4xl px-4 py-12">
        <Link to="/customer/products" className="text-sm text-accent hover:underline">Back to products</Link>
        <h1 className="mt-4 text-3xl font-bold text-primary">Apply for {productId.split('-').join(' ')}</h1>
        <p className="mt-2 text-text-secondary">Complete the required personal, financial, and product details. This demo does not perform a real credit or identity check.</p>
        {error && <p className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}
        {message && <p className="mt-5 rounded-lg bg-green-50 p-3 text-sm text-green-700">{message}</p>}

        {!application ? (
          <form onSubmit={createApplication} className="mt-8 space-y-6">
            <Card className="p-6"><h2 className="text-xl font-semibold text-primary">Personal and KYC details</h2><p className="mb-5 mt-1 text-sm text-text-secondary">Provide details used for Indian customer identification, tax residency, address verification, and affordability checks.</p><div className="grid gap-4 md:grid-cols-2">{PERSONAL_FIELDS.map((field) => <FieldControl key={field.key} field={field} value={values[field.key] ?? ''} optionsOverride={field.key === 'city' ? (INDIAN_STATE_CITIES[values.state] ?? []) : undefined} onChange={(value) => { setValue(field.key, value); if (field.key === 'state') setValue('city', ''); }} />)}</div></Card>
            {productFields.length > 0 && <Card className="p-6"><h2 className="text-xl font-semibold text-primary">{['personal-loan', 'credit-card'].includes(productId) ? 'Product and affordability details' : 'Account details'}</h2><p className="mb-5 mt-1 text-sm text-text-secondary">{['personal-loan', 'credit-card'].includes(productId) ? 'Banks commonly use income, household costs, dependants, and existing commitments to assess affordability.' : 'These questions help us understand how you plan to use and fund this account.'}</p><div className="grid gap-4 md:grid-cols-2">{productFields.map((field) => <FieldControl key={field.key} field={field} value={values[field.key] ?? ''} onChange={(value) => setValue(field.key, value)} />)}</div></Card>}
            <Card className="p-6"><h2 className="text-xl font-semibold text-primary">Mandatory documents</h2><p className="mt-1 text-sm text-text-secondary">You will select each document type and upload clear originals. Your name and address should match this application.</p><ul className="mt-4 list-disc pl-5 text-sm">{requiredDocuments.map((document) => <li key={document}>{document}</li>)}</ul><Button type="submit" className="mt-6" isLoading={isSaving}>Save application and continue to documents</Button></Card>
          </form>
        ) : (
          <div className="mt-8 space-y-6">
            <Card className="p-6"><p className="text-sm text-text-secondary">Reference</p><p className="text-xl font-semibold text-primary">{application.referenceNumber}</p><p className="mt-2 text-sm">Status: <strong>{application.status}</strong></p>{application.status === 'Draft' && <Button className="mt-5" onClick={submitApplication}>Submit application</Button>}</Card>
            <Card className="p-6"><h2 className="text-xl font-semibold text-primary">Upload mandatory documents</h2><form onSubmit={uploadDocument} className="mt-4 space-y-4"><label className="block text-sm text-text-secondary">Document type<select value={documentType} onChange={(event) => setDocumentType(event.target.value)} className="mt-1 flex h-11 w-full rounded-lg border border-border bg-white px-4 text-sm text-text-primary"><option value="">Select document type</option>{requiredDocuments.map((document) => <option key={document} value={document}>{document}</option>)}</select></label><input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(event) => setFile(event.target.files?.[0] ?? null)} required className="block w-full text-sm" /><Button type="submit">Upload selected document</Button></form><ul className="mt-5 space-y-2 text-sm">{requiredDocuments.map((required) => { const uploaded = documents.find((document) => document.documentType.toLowerCase() === required.toLowerCase()); return <li key={required} className="flex justify-between border-b border-border py-2"><span>{required}</span><strong className={uploaded ? 'text-green-700' : 'text-danger'}>{uploaded ? uploaded.status : 'Required'}</strong></li>; })}</ul></Card>
          </div>
        )}
      </section>
    </AppShell>
  );
}
