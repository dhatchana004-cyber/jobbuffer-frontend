import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';

export interface SubscriptionPricing {
  proPrice: number;
  proOriginalPrice: number;
  recruiter1MonthPrice?: number;
  recruiter1MonthOriginalPrice?: number;
  recruiter3MonthPrice?: number;
  recruiter3MonthOriginalPrice?: number;
  recruiter6MonthPrice?: number;
  recruiter6MonthOriginalPrice?: number;
  currency: string;
  currencySymbol: string;
  billingCycle: string;
  monthlyJobLimit: number;
  candidateProfileLimit: number;
  atsFeatureEnabled: boolean;
  upiId: string;
  accountName: string;
  taxPercentage?: number;
  featuresList?: string[];
  plans?: any;
}

export interface RecruiterSubscriptionData {
  plan: 'FREE' | 'PRO';
  isPro: boolean;
  planActivatedAt?: string;
  planExpiresAt?: string | null;
  duration?: '1_MONTH' | '3_MONTH' | '6_MONTH';
  durationDays?: number;
  daysRemaining?: number;
  pricing?: SubscriptionPricing;
  limits: {
    jobsMonthly: number;
    candidateProfiles: number;
    applicantManagementAts: boolean;
  };
  usage: {
    monthlyJobsPosted: number;
    totalActiveJobs: number;
    viewedProfilesCount: number;
    jobsRemaining: number;
    profilesRemaining: number;
  };
  features: {
    jobPostingText: string;
    candidateProfilesText: string;
    atsText: string;
  };
}

function getScopedPlanKey(): string {
  try {
    const raw = localStorage.getItem('user');
    const parsed = raw ? JSON.parse(raw) : null;
    const uid = parsed?.id || parsed?.email;
    return uid ? `recruiter_plan_${String(uid).toLowerCase()}` : 'recruiter_plan_guest';
  } catch {
    return 'recruiter_plan_guest';
  }
}

function getCurrentUserId(): string {
  try {
    const raw = localStorage.getItem('user');
    const parsed = raw ? JSON.parse(raw) : null;
    return String(parsed?.id || parsed?.email || 'anon');
  } catch {
    return 'anon';
  }
}

export function useRecruiterPlan(options?: { enabled?: boolean }) {
  const isEnabled = options?.enabled ?? true;
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalFeature, setModalFeature] = useState<string>('ats');
  const currentUserId = getCurrentUserId();
  const scopedPlanKey = getScopedPlanKey();

  const { data: subscription, isLoading, refetch } = useQuery<RecruiterSubscriptionData>({
    queryKey: ['recruiterSubscription', currentUserId],
    enabled: isEnabled,
    queryFn: async () => {
      try {
        const res = await api.get('/recruiter/subscription');
        if (res.data && res.data.plan) {
          localStorage.setItem(scopedPlanKey, res.data.plan);
          return res.data;
        }
      } catch (e) {
        // Fallback to user-scoped localStorage if offline
      }
      
      const localPlan = (localStorage.getItem(scopedPlanKey) || 'FREE').toUpperCase() as 'FREE' | 'PRO';
      const isPro = localPlan === 'PRO';
      return {
        plan: localPlan,
        isPro,
        planActivatedAt: new Date().toISOString(),
        limits: {
          jobsMonthly: isPro ? 50 : 10,
          candidateProfiles: isPro ? 100 : 50,
          applicantManagementAts: isPro
        },
        usage: {
          monthlyJobsPosted: 0,
          totalActiveJobs: 0,
          viewedProfilesCount: 0,
          jobsRemaining: isPro ? 50 : 10,
          profilesRemaining: isPro ? 100 : 50
        },
        features: {
          jobPostingText: isPro ? 'Up to 50 jobs monthly' : '10 limited jobs monthly posting',
          candidateProfilesText: isPro ? 'View up to 100 candidate profiles' : 'Only view 50 candidate profiles',
          atsText: isPro ? 'Applicant management with ATS' : 'Applicant management (Basic - ATS Locked)'
        }
      };
    },
    staleTime: 1000 * 30
  });

  const activateMutation = useMutation({
    mutationFn: async (payload: { plan: 'FREE' | 'PRO'; duration?: string; paymentDetails?: any } | 'FREE' | 'PRO') => {
      const targetPlan = typeof payload === 'string' ? payload : payload.plan;
      const paymentDetails = typeof payload === 'string' ? undefined : payload.paymentDetails;
      const duration = typeof payload === 'string' ? undefined : (payload.duration || paymentDetails?.duration);
      const res = await api.post('/recruiter/subscription/activate', { plan: targetPlan, duration, paymentDetails });
      localStorage.setItem(scopedPlanKey, targetPlan);
      return res.data;
    },
    onSuccess: (data, variables) => {
      const targetPlan = typeof variables === 'string' ? variables : variables.plan;
      queryClient.invalidateQueries({ queryKey: ['recruiterSubscription'] });
      queryClient.invalidateQueries({ queryKey: ['recruiterJobs'] });
      queryClient.invalidateQueries({ queryKey: ['recruiterApplications'] });
      queryClient.invalidateQueries({ queryKey: ['candidatesDiscovery'] });
      queryClient.invalidateQueries({ queryKey: ['recruiterDashboard'] });
      queryClient.invalidateQueries({ queryKey: ['recruiterSubscriptionPayments'] });
      // Close modal automatically only on FREE downgrade; PRO flow displays Step 4 Tax Invoice inside modal
      if (targetPlan === 'FREE' || !data?.payment) {
        setIsModalOpen(false);
      }
    }
  });

  const trackViewMutation = useMutation({
    mutationFn: async () => {
      try {
        const res = await api.post('/recruiter/subscription/view-candidate');
        return res.data;
      } catch (err: any) {
        return null;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruiterSubscription'] });
    }
  });

  const isPro = subscription?.isPro ?? (localStorage.getItem(scopedPlanKey) === 'PRO');
  const plan: 'FREE' | 'PRO' = isPro ? 'PRO' : 'FREE';

  const openUpgradeModal = (feature = 'ats') => {
    setModalFeature(feature);
    setIsModalOpen(true);
  };

  const closeUpgradeModal = () => {
    setIsModalOpen(false);
  };

  const defaultPricing: SubscriptionPricing = {
    proPrice: 300,
    proOriginalPrice: 500,
    recruiter1MonthPrice: 300,
    recruiter1MonthOriginalPrice: 500,
    recruiter3MonthPrice: 1000,
    recruiter3MonthOriginalPrice: 1500,
    recruiter6MonthPrice: 2000,
    recruiter6MonthOriginalPrice: 2501,
    currency: 'INR',
    currencySymbol: '₹',
    billingCycle: 'Monthly',
    monthlyJobLimit: 50,
    candidateProfileLimit: 100,
    atsFeatureEnabled: true,
    upiId: 'jobbuffer@hdfcbank',
    accountName: 'JoBuffer Talent Private Limited'
  };

  const pricing = subscription?.pricing || defaultPricing;

  return {
    subscription,
    plan,
    isPro,
    isLoading,
    refetch,
    pricing,
    maxJobs: isPro ? (pricing.monthlyJobLimit || 50) : 10,
    maxProfiles: isPro ? (pricing.candidateProfileLimit || 100) : 50,
    hasAts: isPro,
    isModalOpen,
    modalFeature,
    openUpgradeModal,
    closeUpgradeModal,
    activatePlan: activateMutation.mutate,
    activatePlanAsync: activateMutation.mutateAsync,
    isActivating: activateMutation.isPending,
    trackProfileView: trackViewMutation.mutate
  };
}
