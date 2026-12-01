import { useEffect, useState } from 'react';
import api from '@/services/api';
import { CustomerLayout } from '@/components/layout/CustomerLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/components/ui/ToastNotification';
import type { ApiResponse } from '@/types';
import { UserCog, Lock, Save } from 'lucide-react';

export default function ProfilePage() {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [mpinForm, setMpinForm] = useState({ currentMpin: '', newMpin: '', confirmNewMpin: '' });

  useEffect(() => {
    api
      .get<ApiResponse<any>>('/profile')
      .then((res) => {
        if (res.data.success) setProfile(res.data.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { data } = await api.put<ApiResponse<any>>('/profile', {
        occupation: profile.occupation,
        addressLine1: profile.addressLine1,
        addressLine2: profile.addressLine2,
        city: profile.city,
        state: profile.state,
        postalCode: profile.postalCode,
      });
      if (data.success) addToast('success', 'Profile Saved', 'Your details have been updated.');
    } catch (err: any) {
      addToast('error', 'Error', err.response?.data?.message || 'Could not update profile.');
    }
  };

  const handleChangeMpin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { data } = await api.post<ApiResponse<any>>('/profile/change-mpin', mpinForm);
      if (data.success) {
        addToast('success', 'MPIN Changed', 'Your 6-digit MPIN has been updated.');
        setMpinForm({ currentMpin: '', newMpin: '', confirmNewMpin: '' });
      }
    } catch (err: any) {
      addToast('error', 'Error', err.response?.data?.message || 'Could not change MPIN.');
    }
  };

  if (loading) {
    return (
      <CustomerLayout>
        <div className="py-24 flex justify-center"><LoadingSpinner size="lg" text="Loading profile..." /></div>
      </CustomerLayout>
    );
  }

  return (
    <CustomerLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
          <UserCog className="h-6 w-6 text-accent" /> Profile &amp; Security Settings
        </h1>

        {profile && (
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader><CardTitle className="text-base">Personal &amp; Address Details</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
                  <div><label className="block font-medium mb-1">Full Name</label><Input value={profile.fullName} disabled /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="block font-medium mb-1">Email</label><Input value={profile.email} disabled /></div>
                    <div><label className="block font-medium mb-1">Verified Mobile</label><Input value={`+91 ${profile.maskedMobile}`} disabled /></div>
                  </div>
                  <div><label className="block font-medium mb-1">Occupation</label><Input value={profile.occupation} onChange={(e) => setProfile({ ...profile, occupation: e.target.value })} /></div>
                  <div><label className="block font-medium mb-1">Address Line 1</label><Input value={profile.addressLine1} onChange={(e) => setProfile({ ...profile, addressLine1: e.target.value })} /></div>
                  <div className="grid grid-cols-3 gap-2">
                    <div><label className="block font-medium mb-1">City</label><Input value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })} /></div>
                    <div><label className="block font-medium mb-1">State</label><Input value={profile.state} onChange={(e) => setProfile({ ...profile, state: e.target.value })} /></div>
                    <div><label className="block font-medium mb-1">PIN Code</label><Input maxLength={6} value={profile.postalCode} onChange={(e) => setProfile({ ...profile, postalCode: e.target.value.replace(/\D/g, '') })} /></div>
                  </div>
                  <Button type="submit" size="sm"><Save className="h-4 w-4" /> Save Changes</Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><Lock className="h-4 w-4 text-accent" /> Change 6-Digit MPIN</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={handleChangeMpin} className="space-y-3 text-xs">
                  <div><label className="block font-medium mb-1">Current MPIN</label><Input type="password" maxLength={6} value={mpinForm.currentMpin} onChange={(e) => setMpinForm({ ...mpinForm, currentMpin: e.target.value.replace(/\D/g, '') })} /></div>
                  <div><label className="block font-medium mb-1">New 6-Digit MPIN</label><Input type="password" maxLength={6} value={mpinForm.newMpin} onChange={(e) => setMpinForm({ ...mpinForm, newMpin: e.target.value.replace(/\D/g, '') })} /></div>
                  <div><label className="block font-medium mb-1">Confirm New MPIN</label><Input type="password" maxLength={6} value={mpinForm.confirmNewMpin} onChange={(e) => setMpinForm({ ...mpinForm, confirmNewMpin: e.target.value.replace(/\D/g, '') })} /></div>
                  <Button type="submit" variant="primary" size="sm">Update MPIN</Button>
                </form>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}

