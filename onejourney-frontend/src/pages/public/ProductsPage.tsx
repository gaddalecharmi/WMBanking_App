import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '@/services/api';
import type { ApiResponse, BankingProduct } from '@/types';
import { AppShell } from '@/components/shared/AppShell';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useAuth } from '@/context/AuthContext';

export default function ProductsPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [products, setProducts] = useState<BankingProduct[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<ApiResponse<BankingProduct[]>>('/products')
      .then(({ data }) => setProducts(data.data ?? []))
      .catch(() => setError('Products could not be loaded. Please try again.'));
  }, []);

  return (
    <AppShell>
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h1 className="text-4xl font-bold text-primary">Choose what is right for you</h1>
        <p className="mt-3 text-text-secondary">Compare our available products and start your application.</p>
        {error && <p className="mt-8 text-danger">{error}</p>}
        {!error && products.length === 0 && <LoadingSpinner text="Loading products..." />}
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {products.map((product) => (
            <Card key={product.id} className="flex flex-col p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-accent">{product.category}</p>
              <h2 className="mt-2 text-xl font-semibold text-primary">{product.name}</h2>
              <p className="mt-3 flex-1 text-sm text-text-secondary">{product.description}</p>
              {product.interestRate && <p className="mt-5 font-semibold text-primary">{product.interestRate}</p>}
              <Button
                className="mt-5"
                onClick={() => navigate(
                  isAuthenticated ? `/customer/apply/${product.id}` : '/login',
                  isAuthenticated ? undefined : { state: { from: { pathname: `/customer/apply/${product.id}` } } }
                )}
              >
                Apply now
              </Button>
            </Card>
          ))}
        </div>
        <Link to="/" className="mt-8 inline-block text-sm text-accent hover:underline">Back to home</Link>
      </section>
    </AppShell>
  );
}
