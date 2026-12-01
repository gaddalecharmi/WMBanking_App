import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { CustomerLayout } from '@/components/layout/CustomerLayout';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { ApiResponse } from '@/types';
import {
  ShoppingBag,
  CreditCard,
  Landmark,
  PiggyBank,
  TrendingUp,
  ArrowRight,
  CheckCircle2,
  FileText,
} from 'lucide-react';

export interface BankingProductDto {
  productId: string;
  name: string;
  category: string;
  description: string;
  simulatedRateLabel: string;
  amountRangeLabel: string;
  tenureLabel: string;
  benefits: string[];
  eligibility: string[];
  requiredDocuments: string[];
  variants: { id: string; name: string; fee: string; perk: string }[];
}

const CATEGORIES = ['All', 'Loans', 'Cards', 'Deposits'];

function getProductIcon(category: string) {
  if (category === 'Loans') return TrendingUp;
  if (category === 'Cards') return CreditCard;
  return PiggyBank;
}

export default function ProductsPage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState<BankingProductDto[]>([]);
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .get<ApiResponse<BankingProductDto[]>>(`/products?category=${category}`)
      .then((res) => {
        if (res.data.success && res.data.data) setProducts(res.data.data);
        else setError(res.data.message || 'Could not load products.');
      })
      .catch(() => setError('Could not connect to Products API. Make sure the backend is restarted after applying the latest migration.'))
      .finally(() => setLoading(false));
  }, [category]);

  return (
    <CustomerLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
              <ShoppingBag className="h-6 w-6 text-accent" /> Products &amp; Services
            </h1>
            <p className="text-xs sm:text-sm text-text-secondary mt-1">
              Explore OneBank Personal Loans, Credit Cards, Fixed Deposits, and Recurring Deposits. All rates &amp; offers are simulated for demo purposes.
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  category === cat
                    ? 'bg-primary text-white'
                    : 'bg-white border border-border text-text-secondary hover:text-primary'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-20 flex justify-center">
            <LoadingSpinner size="lg" text="Loading OneBank products..." />
          </div>
        ) : error ? (
          <div className="rounded-xl border border-danger/30 bg-danger/10 p-6 text-center text-sm text-danger">
            {error}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {products.map((p) => {
              const Icon = getProductIcon(p.category);
              return (
                <Card key={p.productId} className="flex flex-col justify-between">
                  <CardContent className="p-6 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-accent-light text-accent flex items-center justify-center shrink-0">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <Badge variant="info">{p.category}</Badge>
                          <h2 className="text-lg font-bold text-primary mt-1">{p.name}</h2>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">{p.description}</p>

                    <div className="rounded-xl bg-background p-3.5 grid grid-cols-2 gap-3 text-xs border border-border">
                      <div>
                        <span className="text-text-secondary block">Simulated Rate / Fee</span>
                        <span className="font-semibold text-primary">{p.simulatedRateLabel}</span>
                      </div>
                      <div>
                        <span className="text-text-secondary block">Range / Limit</span>
                        <span className="font-semibold text-primary">{p.amountRangeLabel}</span>
                      </div>
                    </div>

                    <ul className="space-y-1.5 text-xs text-text-secondary">
                      {p.benefits.slice(0, 3).map((b) => (
                        <li key={b} className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="pt-2 border-t border-border flex items-center justify-between gap-3">
                      <span className="text-[11px] text-text-secondary flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5" /> {p.requiredDocuments.length} KYC docs required
                      </span>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => navigate(`/products/${p.productId}`)}>
                          Details &amp; Calculator
                        </Button>
                        <Button size="sm" onClick={() => navigate(`/apply/${p.productId}`)}>
                          Apply <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <div className="rounded-xl bg-warning/10 border border-warning/30 p-3.5 text-xs text-text-primary flex items-center gap-2">
          <Landmark className="h-4 w-4 text-warning shrink-0" />
          <span>
            <strong>Demo Disclaimer:</strong> Interest rates, fees, and eligibility checks are fictional demonstration values and do not represent real bank offers.
          </span>
        </div>
      </div>
    </CustomerLayout>
  );
}

