import { useState } from 'react';
import {
  Database,
  Users,
  Briefcase,
  FileText,
  RefreshCw,
  Search,
  MapPin,
  Mail,
  Phone,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Lock
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { StatCard } from '../../components/ui/StatCard';

type OrasisTab = 'candidates' | 'jobs' | 'applications';

export default function Orassys() {
  const [activeTab, setActiveTab] = useState<OrasisTab>('candidates');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const {
    data: overview,
    isLoading: overviewLoading,
    refetch: refetchOverview,
    isFetching: overviewFetching
  } = useQuery({
    queryKey: ['adminOrasisOverview'],
    queryFn: async () => {
      const res = await api.get('/admin/orasis/overview');
      return res.data;
    }
  });

  const {
    data: tabResult,
    isLoading: tabLoading,
    refetch: refetchTab,
    isFetching: tabFetching
  } = useQuery({
    queryKey: ['adminOrasisData', activeTab, page, searchQuery],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: '50'
      });
      if (searchQuery.trim()) {
        params.set('search', searchQuery.trim());
      }
      const res = await api.get(`/admin/orasis/${activeTab}?${params.toString()}`);
      return res.data;
    }
  });

  const handleRefresh = async () => {
    await Promise.all([
      api.get('/admin/orasis/overview?refresh=true').then(() => refetchOverview()),
      api.get(`/admin/orasis/${activeTab}?page=${page}&limit=50&refresh=true`).then(() => refetchTab())
    ]).catch(() => {
      refetchOverview();
      refetchTab();
    });
  };

  const items: any[] = Array.isArray(tabResult?.data) ? tabResult.data : [];
  const filteredItems = items.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      String(item.name || '').toLowerCase().includes(q) ||
      String(item.email || '').toLowerCase().includes(q) ||
      String(item.title || item.jobTitle || '').toLowerCase().includes(q) ||
      String(item.company || '').toLowerCase().includes(q) ||
      String(item.location || '').toLowerCase().includes(q) ||
      (Array.isArray(item.skills) && item.skills.some((s: string) => s.toLowerCase().includes(q)))
    );
  });

  const pagination = tabResult?.pagination || { page: 1, limit: 50, total: filteredItems.length, totalPages: 1 };
  const isConnected = Boolean(tabResult?.connected || overview?.connected);
  const activeError = tabResult?.error || overview?.errors?.[activeTab];

  return (
    <div className="space-y-6 pb-16">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Orassys Data Hub
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Live read-only S2S feed from the ORASIS backend — kept separate from native JoBuffer records.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#EDE9FE] text-indigo-700 border border-indigo-200/70 flex items-center gap-1.5">
            <Lock className="w-3 h-3" />
            Read-Only S2S
          </span>
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold border flex items-center gap-1.5 ${
              isConnected
                ? 'bg-[#DCFCE7] text-emerald-700 border-emerald-200/70'
                : 'bg-[#FEE2E2] text-rose-700 border-rose-200/70'
            }`}
          >
            {isConnected ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
            {isConnected ? 'ORASIS Connected' : 'ORASIS Offline'}
          </span>
        </div>
      </div>

      {/* Peach-to-Lavender Banner */}
      <div className="bg-gradient-to-r from-[#FCE7D4] via-[#F3E2F7] to-[#D8CBF9] rounded-2xl p-6 border border-purple-200/70 text-slate-900 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Database className="w-5 h-5 text-indigo-700" />
              ORASIS S2S Integration
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
              Syncs candidates, jobs, and applications securely via server-side <code className="px-1.5 py-0.5 rounded bg-white/70 text-[11px] font-semibold">X-API-Key</code> authentication without modifying JoBuffer PostgreSQL tables.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={overviewFetching || tabFetching}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 text-slate-950 rounded-xl font-bold text-xs shadow-xs transition-colors cursor-pointer self-start lg:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${(overviewFetching || tabFetching) ? 'animate-spin' : ''}`} />
            Refresh Live Data
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="ORASIS Candidates"
          value={overviewLoading ? '...' : String(overview?.candidatesCount ?? 0)}
          icon={Users}
          color="blue"
        />
        <StatCard
          title="ORASIS Jobs"
          value={overviewLoading ? '...' : String(overview?.jobsCount ?? 0)}
          icon={Briefcase}
          color="purple"
        />
        <StatCard
          title="ORASIS Applications"
          value={overviewLoading ? '...' : String(overview?.applicationsCount ?? 0)}
          icon={FileText}
          color="green"
        />
      </div>

      {/* Error / Offline Banner */}
      {activeError && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Unable to fetch live {activeTab} from ORASIS</p>
            <p className="text-amber-700 mt-0.5">{activeError}</p>
          </div>
        </div>
      )}

      {/* Tabs + Search Bar */}
      <div className="bg-white/95 rounded-2xl border border-[#EAE3D7] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.025)] space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            {([
              { id: 'candidates', label: 'Candidates', icon: Users },
              { id: 'jobs', label: 'Jobs', icon: Briefcase },
              { id: 'applications', label: 'Applications', icon: FileText }
            ] as const).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setPage(1);
                  }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#EDE9FE] text-indigo-700 border border-indigo-200/70'
                      : 'bg-[#FAF7F2] text-slate-600 hover:bg-[#EFE6DA]/70 border border-[#EAE3D7]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder={`Search ORASIS ${activeTab}...`}
              className="w-full pl-9 pr-3 py-2 bg-[#FAF7F2] border border-[#E6DFD5] rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-400"
            />
          </div>
        </div>

        {/* Data List */}
        {tabLoading ? (
          <div className="py-16 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-indigo-600 border-r-transparent"></div>
            <p className="mt-3 text-xs font-semibold text-slate-500">Fetching ORASIS {activeTab}...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-14 text-center text-slate-400">
            <Database className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            <p className="text-sm font-semibold text-slate-600">No ORASIS {activeTab} found</p>
            <p className="text-xs text-slate-400 mt-1">
              {activeError
                ? 'Start or verify the ORASIS backend server and click Refresh Live Data.'
                : 'Try adjusting your search query.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeTab === 'candidates' &&
              filteredItems.map((c: any) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl border border-[#EDE7DC] bg-[#FAF8F5]/70 hover:bg-white transition-all space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#EFEAFE] text-indigo-700 border border-indigo-200/60 font-bold text-xs flex items-center justify-center shrink-0">
                        {String(c.name || 'OC').slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 truncate">{c.name}</h3>
                        <p className="text-xs text-slate-500 truncate">{c.headline || 'Candidate'}</p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EDE9FE] text-indigo-700 shrink-0">
                      ORASIS
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-3 text-[11px] text-slate-600">
                    {c.email && c.email !== 'N/A' && (
                      <span className="flex items-center gap-1">
                        <Mail className="w-3 h-3 text-slate-400" />
                        {c.email}
                      </span>
                    )}
                    {c.phone && c.phone !== 'N/A' && (
                      <span className="flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {c.phone}
                      </span>
                    )}
                    {c.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        {c.location}
                      </span>
                    )}
                  </div>

                  {Array.isArray(c.skills) && c.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {c.skills.slice(0, 6).map((skill: string, i: number) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-white border border-[#EAE3D7] text-slate-600"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}

                  {c.resumeUrl && (
                    <div className="pt-1">
                      <a
                        href={c.resumeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        View Resume
                      </a>
                    </div>
                  )}
                </div>
              ))}

            {activeTab === 'jobs' &&
              filteredItems.map((j: any) => (
                <div
                  key={j.id}
                  className="p-4 rounded-xl border border-[#EDE7DC] bg-[#FAF8F5]/70 hover:bg-white transition-all space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 truncate">{j.title}</h3>
                      <p className="text-xs text-slate-500 truncate">{j.company}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EDE9FE] text-indigo-700 shrink-0">
                      ORASIS
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px] text-slate-600">
                    <span className="px-2 py-0.5 rounded-md bg-white border border-[#EAE3D7]">{j.location}</span>
                    <span className="px-2 py-0.5 rounded-md bg-white border border-[#EAE3D7]">{j.jobType}</span>
                    <span className="px-2 py-0.5 rounded-md bg-[#DCFCE7] text-emerald-800 font-semibold">
                      {j.salary}
                    </span>
                  </div>
                </div>
              ))}

            {activeTab === 'applications' &&
              filteredItems.map((a: any) => (
                <div
                  key={a.id}
                  className="p-4 rounded-xl border border-[#EDE7DC] bg-[#FAF8F5]/70 hover:bg-white transition-all space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 truncate">{a.candidateName}</h3>
                      <p className="text-xs text-slate-500 truncate">
                        {a.jobTitle} • {a.company}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EDE9FE] text-indigo-700 shrink-0">
                      {a.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">{a.candidateEmail}</p>
                </div>
              ))}
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between pt-3 border-t border-[#F2ECE3] text-xs">
            <span className="text-slate-500">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-[#EAE3D7] bg-white disabled:opacity-40 font-semibold text-slate-700 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-lg border border-[#EAE3D7] bg-white disabled:opacity-40 font-semibold text-slate-700 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
