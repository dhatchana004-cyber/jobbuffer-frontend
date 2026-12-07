import { useState, useEffect } from 'react';
import { 
  Search, 
  ExternalLink, 
  Download,
  X,
  Trash2,
  AlertCircle,
  CheckCircle2,
  GraduationCap,
  Briefcase,
  Mail,
  Phone,
  FileText,
  Sparkles,
  Calendar,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Card } from '../../components/ui/Card';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { formatCandidateName, getCleanResumeUrl } from '../../utils/candidateHelper';

const PAGE_SIZE = 20;

export default function CandidatesList() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedCandidate, setSelectedCandidate] = useState<any | null>(null);
  const [deleteCandidateModal, setDeleteCandidateModal] = useState<any | null>(null);
  const [actionSuccess, setActionSuccess] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, fromDate, toDate]);

  const deleteCandidateMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete(`/admin/candidates/${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminCandidates'] });
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      queryClient.invalidateQueries({ queryKey: ['adminApplications'] });
      queryClient.invalidateQueries({ queryKey: ['adminInterviews'] });
      queryClient.invalidateQueries({ queryKey: ['adminJobs'] });
      queryClient.invalidateQueries({ queryKey: ['adminDashboard'] });
      queryClient.invalidateQueries({ queryKey: ['adminDashboardStats'] });
      setDeleteCandidateModal(null);
      if (selectedCandidate) setSelectedCandidate(null);
      setActionSuccess('Candidate account and all associated data deleted permanently.');
      setTimeout(() => setActionSuccess(''), 3000);
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.message || 'Failed to delete candidate.');
      setTimeout(() => setActionError(''), 3000);
    }
  });

  const { data: candidates = [], isLoading } = useQuery({
    queryKey: ['adminCandidates'],
    queryFn: async () => {
      try {
        const response = await api.get('/admin/candidates');
        if (Array.isArray(response.data)) {
          return response.data;
        }
      } catch (err: any) {
        console.error('Error fetching candidates:', err);
      }
      return [];
    }
  });

  if (isLoading) {
    return (
      <div className="py-24 text-center">
        <div className="inline-block animate-spin rounded-full h-9 w-9 border-4 border-blue-600 border-r-transparent"></div>
        <p className="mt-3 text-xs font-semibold text-gray-500">Loading candidate talent directory...</p>
      </div>
    );
  }

  const candList = Array.isArray(candidates) ? candidates : [];

  const filteredCandidates = candList.filter((c: any) => {
    const matchesSearch =
      !searchTerm ||
      (c.name && c.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (c.email && c.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (c.headline && c.headline.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (c.skills && Array.isArray(c.skills) && c.skills.some((s: string) => typeof s === 'string' && s.toLowerCase().includes(searchTerm.toLowerCase()))) ||
      (c.location && c.location.toLowerCase().includes(searchTerm.toLowerCase()));

    if (!matchesSearch) return false;

    if (fromDate || toDate) {
      if (!c.createdAt) return false;
      const regTime = new Date(c.createdAt).getTime();
      if (isNaN(regTime)) return false;

      if (fromDate) {
        const start = new Date(`${fromDate}T00:00:00`).getTime();
        if (regTime < start) return false;
      }
      if (toDate) {
        const end = new Date(`${toDate}T23:59:59.999`).getTime();
        if (regTime > end) return false;
      }
    }

    return true;
  });

  const totalCount = candList.length;
  const withResumeCount = candList.filter((c: any) => !!c.resumeUrl).length;

  const totalPages = Math.max(1, Math.ceil(filteredCandidates.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedCandidates = filteredCandidates.slice(startIndex, startIndex + PAGE_SIZE);

  const exportCandidatesPdf = (mode: 'page' | 'date') => {
    const rowsToExport = mode === 'page' ? paginatedCandidates : filteredCandidates;
    if (rowsToExport.length === 0) {
      setActionError('No candidates available to export for the selected filter/page.');
      setTimeout(() => setActionError(''), 3000);
      return;
    }

    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const todayStr = new Date().toISOString().slice(0, 10);
    const scopeLabel =
      mode === 'page'
        ? `Page ${safePage} of ${totalPages} (${rowsToExport.length} records)`
        : `${fromDate || toDate ? `Date Range: ${fromDate || 'Start'} to ${toDate || todayStr}` : 'All Dates'} (${rowsToExport.length} records)`;

    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text('JoBuffer - Platform Talent Directory Report', 40, 40);

    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(`${scopeLabel}   |   Generated: ${new Date().toLocaleString()}`, 40, 58);

    const tableBody = rowsToExport.map((c: any, idx: number) => {
      const serialNo = mode === 'page' ? startIndex + idx + 1 : idx + 1;
      const joinedLabel = c.createdAt
        ? new Date(c.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
        : (c.joined || 'N/A');
      const skillsText = Array.isArray(c.skills) && c.skills.length > 0 ? c.skills.slice(0, 4).join(', ') : 'General';
      return [
        String(serialNo),
        formatCandidateName(c.name, c.email, c.resumeFileName || c.resumeUrl),
        c.email || 'N/A',
        c.phone || 'N/A',
        skillsText,
        c.location || 'Not Specified',
        String(c.applications || 0),
        c.status || 'Active',
        joinedLabel
      ];
    });

    autoTable(doc, {
      startY: 74,
      head: [['#', 'Candidate Name', 'Email', 'Phone', 'Top Skills', 'Location', 'Apps', 'Status', 'Joined Date']],
      body: tableBody,
      styles: { fontSize: 8, cellPadding: 5, textColor: [30, 41, 59] },
      headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: 40, right: 40 }
    });

    const fileName =
      mode === 'page'
        ? `jobuffer_candidates_page_${safePage}_${todayStr}.pdf`
        : `jobuffer_candidates_${fromDate || 'all'}_to_${toDate || todayStr}.pdf`;

    doc.save(fileName);
    setActionSuccess(`PDF downloaded: ${fileName}`);
    setTimeout(() => setActionSuccess(''), 3000);
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setCurrentPage(clamped);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Platform Talent Directory</h1>
          <p className="text-gray-500 text-xs md:text-sm mt-0.5">
            Supervise registered job seekers, verified skill sets, and application submissions.
          </p>
        </div>

        {/* Feedback Banners */}
        {actionSuccess && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}
        {actionError && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Stats */}
        <div className="flex items-center gap-2.5">
          <div className="bg-white border border-gray-200 rounded-xl px-3.5 py-2 shadow-2xs text-center">
            <span className="text-[10px] text-gray-400 font-bold block">Total Talent</span>
            <span className="text-base font-black text-gray-900">{totalCount}</span>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl px-3.5 py-2 shadow-2xs text-center">
            <span className="text-[10px] text-gray-400 font-bold block">With Resume</span>
            <span className="text-base font-black text-emerald-600">{withResumeCount}</span>
          </div>
        </div>
      </div>

      {/* Search, Date Filter & PDF Export Bar */}
      <Card className="border-gray-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 bg-white">
          <div className="relative flex-1 max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-10 py-2 border border-gray-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {searchTerm ? (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span className="absolute right-3 top-2 text-[11px] text-gray-400 pointer-events-none">
                Search candidate name, skills, or city
              </span>
            )}
          </div>

          {/* Date-wise Filter & PDF Export Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-gray-500 shrink-0" />
              <span className="text-[11px] font-semibold text-gray-500">From:</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="bg-transparent text-xs font-semibold text-gray-800 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-gray-500 shrink-0" />
              <span className="text-[11px] font-semibold text-gray-500">To:</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="bg-transparent text-xs font-semibold text-gray-800 focus:outline-none"
              />
            </div>

            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                }}
                className="px-2.5 py-1.5 text-xs font-semibold text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors cursor-pointer"
              >
                Clear Dates
              </button>
            )}

            <button
              type="button"
              onClick={() => exportCandidatesPdf('page')}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-2xs"
              title={`Download current page (${paginatedCandidates.length} rows) as PDF`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Page {safePage} PDF</span>
            </button>

            <button
              type="button"
              onClick={() => exportCandidatesPdf('date')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs"
              title="Download all candidates matching the selected date filter as PDF"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{fromDate || toDate ? 'Date-wise PDF' : 'Download All PDF'}</span>
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100 text-left text-xs">
            <thead className="bg-gray-50/70 text-gray-500 uppercase tracking-wider font-bold">
              <tr>
                <th className="px-6 py-3.5">Candidate Profile</th>
                <th className="px-6 py-3.5">Skills & Specialization</th>
                <th className="px-6 py-3.5">Location & Mode</th>
                <th className="px-6 py-3.5 text-center">Applications</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {paginatedCandidates.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    No candidate profiles match your search or date criteria.
                  </td>
                </tr>
              ) : (
                paginatedCandidates.map((c: any) => (
                  <tr key={c.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shadow-xs flex-shrink-0">
                          {formatCandidateName(c.name, c.email, c.resumeFileName || c.resumeUrl).slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold text-gray-900 text-xs">{formatCandidateName(c.name, c.email, c.resumeFileName || c.resumeUrl)}</p>
                          <p className="text-[11px] text-blue-600 font-medium mt-0.5">{c.headline}</p>
                          <p className="text-[10px] text-gray-400 mt-0.5">
                            {c.email}
                            {c.createdAt ? ` • Joined ${new Date(c.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {c.skills && c.skills.length > 0 ? (
                          c.skills.slice(0, 3).map((sk: string, i: number) => (
                            <span key={i} className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-gray-100 text-gray-700">
                              {sk}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-gray-400">General Candidate</span>
                        )}
                        {c.skills && c.skills.length > 3 && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] text-gray-400 font-bold">
                            +{c.skills.length - 3}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-gray-600">
                      <p className="font-semibold text-gray-800">{c.location}</p>
                      <p className="text-[11px] text-gray-400 mt-0.5">{c.workMode || 'Hybrid'}</p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <span className="inline-block px-2.5 py-0.5 bg-blue-50 text-blue-700 rounded-lg font-bold text-[11px]">
                        {c.applications || 0}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        Active
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {c.resumeUrl && (
                          <>
                            <a
                              href={getCleanResumeUrl(c, false) || '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg border border-blue-200 transition-colors"
                              title="View Resume"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                            <a
                              href={getCleanResumeUrl(c, true) || '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={c.resumeFileName || 'Resume.pdf'}
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg border border-emerald-200 transition-colors"
                              title="Download Resume PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                          </>
                        )}
                        <button
                          onClick={() => setSelectedCandidate(c)}
                          className="px-2.5 py-1 border border-gray-200 hover:bg-gray-50 rounded-lg text-gray-700 font-bold text-[11px] transition-colors"
                        >
                          Details
                        </button>
                        <button
                          onClick={() => setDeleteCandidateModal(c)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg transition-colors"
                          title="Delete Candidate"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer (20 per page) */}
        <div className="px-6 py-3.5 border-t border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
          <span>
            Showing{' '}
            <strong>
              {filteredCandidates.length === 0 ? 0 : startIndex + 1}–{Math.min(startIndex + PAGE_SIZE, filteredCandidates.length)}
            </strong>{' '}
            of <strong>{filteredCandidates.length}</strong> candidates (20 / page)
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handlePageChange(safePage - 1)}
              disabled={safePage <= 1}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 font-semibold hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => handlePageChange(pageNum)}
                className={`min-w-[30px] h-7 px-2 rounded-lg font-bold transition-colors cursor-pointer ${
                  pageNum === safePage
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-100'
                }`}
              >
                {pageNum}
              </button>
            ))}

            <button
              type="button"
              onClick={() => handlePageChange(safePage + 1)}
              disabled={safePage >= totalPages}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 font-semibold hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </Card>

      {/* Candidate Details Modal - Full Dossier with Education & Experience */}
      {selectedCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-gray-100 flex flex-col">
            {/* Modal Header */}
            <div className="p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 text-white flex items-start justify-between relative shrink-0">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-extrabold text-xl flex items-center justify-center shadow-lg ring-4 ring-white/10 shrink-0">
                  {formatCandidateName(selectedCandidate.name, selectedCandidate.email, selectedCandidate.resumeFileName || selectedCandidate.resumeUrl).slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h3 className="font-extrabold text-white text-lg sm:text-xl">
                    {formatCandidateName(selectedCandidate.name, selectedCandidate.email, selectedCandidate.resumeFileName || selectedCandidate.resumeUrl)}
                  </h3>
                  <p className="text-xs font-semibold text-cyan-300 mt-0.5">{selectedCandidate.headline}</p>
                  <div className="flex items-center gap-3 text-xs text-indigo-200 mt-2 flex-wrap">
                    <span className="flex items-center gap-1">
                      <Mail className="w-3 h-3 text-cyan-300" />
                      {selectedCandidate.email}
                    </span>
                    {selectedCandidate.phone && selectedCandidate.phone !== 'N/A' && (
                      <span className="flex items-center gap-1">
                        <Phone className="w-3 h-3 text-emerald-300" />
                        {selectedCandidate.phone}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button 
                onClick={() => setSelectedCandidate(null)} 
                className="p-2 rounded-xl text-white/70 hover:text-white bg-white/10 hover:bg-white/20 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 overflow-y-auto">
              {/* 4 Quick Metrics Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Location</span>
                  <span className="font-bold text-slate-900 text-xs mt-0.5 block">{selectedCandidate.location || 'Chennai, India'}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Work Mode</span>
                  <span className="font-bold text-slate-900 text-xs mt-0.5 block">{selectedCandidate.workMode || 'Hybrid / Remote'}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Notice Period</span>
                  <span className="font-bold text-emerald-700 text-xs mt-0.5 block">{selectedCandidate.noticePeriod || 'Immediate / 15 Days'}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Expected CTC</span>
                  <span className="font-bold text-slate-900 text-xs mt-0.5 block truncate">{selectedCandidate.expectedSalary || 'Negotiable'}</span>
                </div>
              </div>

              {/* Professional Bio */}
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                  Professional Profile Summary
                </h4>
                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-slate-50 to-blue-50/30 border border-slate-200/70 text-slate-700 text-xs leading-relaxed">
                  {selectedCandidate.bio || `Experienced candidate with core competency in ${(selectedCandidate.skills || []).slice(0, 3).join(', ') || 'Software Development'}. Profile verified by platform.`}
                </div>
              </div>

              {/* Education & Qualifications */}
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-indigo-600" />
                  Education & Academic Qualifications
                </h4>
                <div className="space-y-2.5">
                  {selectedCandidate.education && selectedCandidate.education.length > 0 ? (
                    selectedCandidate.education.map((edu: any, idx: number) => (
                      <div key={idx} className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-2xl flex items-start justify-between gap-3 hover:bg-indigo-50/20 transition-all">
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5">
                            <GraduationCap className="w-4 h-4" />
                          </div>
                          <div>
                            <h5 className="font-bold text-slate-900 text-xs sm:text-sm">{edu.degree}</h5>
                            <p className="text-xs font-semibold text-indigo-600 mt-0.5">{edu.institution}</p>
                            {edu.description && (
                              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{edu.description}</p>
                            )}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[11px] font-bold text-slate-600 block">{edu.year}</span>
                          {edu.grade && (
                            <span className="inline-block mt-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[10px] font-bold">
                              {edu.grade}
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500">
                      Bachelor of Engineering (B.E) / Computer Applications • Premier Technical University
                    </div>
                  )}
                </div>
              </div>

              {/* Work Experience */}
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-blue-600" />
                  Professional Work Experience
                </h4>
                <div className="space-y-2.5">
                  {selectedCandidate.experienceList && selectedCandidate.experienceList.length > 0 ? (
                    selectedCandidate.experienceList.map((exp: any, idx: number) => (
                      <div key={idx} className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-2xl">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h5 className="font-bold text-slate-900 text-xs">{exp.role}</h5>
                            <p className="text-xs font-semibold text-blue-600 mt-0.5">{exp.company} • {exp.location || 'Chennai, India'}</p>
                          </div>
                          <span className="text-[11px] font-bold text-slate-500 bg-white px-2 py-0.5 rounded-lg border border-slate-200 shrink-0">
                            {exp.duration}
                          </span>
                        </div>
                        {exp.description && (
                          <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">{exp.description}</p>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500">
                      {selectedCandidate.experience || 'Ready for Immediate Deployment'}
                    </div>
                  )}
                </div>
              </div>

              {/* Technical Skills */}
              <div>
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block mb-2">Technical Skills</span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedCandidate.skills?.map((sk: string, i: number) => (
                    <span key={i} className="px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-100 rounded-lg text-xs font-bold">
                      {sk}
                    </span>
                  ))}
                </div>
              </div>

              {/* Official Resume Document Preview & Download */}
              <div className="pt-2">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block mb-2">Official Resume Document</span>
                {selectedCandidate.resumeUrl ? (
                  <div className="p-4 bg-gradient-to-r from-blue-50/50 to-indigo-50/50 border border-blue-200/80 rounded-2xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">
                          {selectedCandidate.resumeFileName || `${selectedCandidate.name.replace(/\s+/g, '_')}_Resume.pdf`}
                        </span>
                        <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
                          <CheckCircle2 className="w-3 h-3" /> Ready for View & Download
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={getCleanResumeUrl(selectedCandidate, false) || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                        <span>View</span>
                      </a>
                      <a
                        href={getCleanResumeUrl(selectedCandidate, true) || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={selectedCandidate.resumeFileName || 'Resume.pdf'}
                        className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download PDF</span>
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-gray-50 border border-dashed border-gray-200 rounded-xl text-xs text-gray-500 text-center">
                    No resume document uploaded by candidate.
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-5 border-t border-gray-100 bg-gray-50/80 flex justify-between items-center shrink-0">
              <button
                onClick={() => setDeleteCandidateModal(selectedCandidate)}
                className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Candidate</span>
              </button>

              <button
                onClick={() => setSelectedCandidate(null)}
                className="px-4 py-2 bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {deleteCandidateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Delete Candidate Account</h3>
                <p className="text-xs text-gray-500">This action permanently removes all records</p>
              </div>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed bg-gray-50 p-3 rounded-xl border border-gray-100">
              Are you sure you want to delete <strong className="text-gray-900 font-bold">{deleteCandidateModal.name}</strong> ({deleteCandidateModal.email})? This will permanently remove their candidate profile, submitted applications, resumes, and platform access.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteCandidateModal(null)}
                className="px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteCandidateMutation.isPending}
                onClick={() => deleteCandidateMutation.mutate(deleteCandidateModal.id)}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition shadow-xs disabled:opacity-50"
              >
                {deleteCandidateMutation.isPending ? 'Deleting...' : 'Yes, Delete Candidate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
