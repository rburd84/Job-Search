import React, {useEffect, useState} from 'react';
import type {ApplicationStage, JobApplication, PipelineMetrics} from '../types/crm';
import {crmApi} from '../services/api';
import {TableView} from '../components/TableView';
import {KanbanView} from '../components/KanbanView';
import {OptimizationDrawer} from '../components/OptimizationDrawer';
import {AddJobModal} from '../components/AddJobModal';
// import {ResumeModal} from '../components/ResumeModal';
import {ResumeManagerModal} from '../components/ResumeManagerModal';
// import {AddApplicationModal} from '../components/AddApplicationModal';
import {EditApplicationModal} from '../components/EditApplicationModal';
import {
    AlertCircle,
    Briefcase,
    CalendarCheck,
    Download,
    FileText,
    Filter,
    LogOut,
    Plus,
    RefreshCw,
    Search,
    Send,
    TrendingUp
} from 'lucide-react';

export interface DashboardProps {
    onLogout?: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({onLogout}) => {
    const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
    const [applications, setApplications] = useState<JobApplication[]>([]);
    const [metrics, setMetrics] = useState<PipelineMetrics | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedStage, setSelectedStage] = useState<ApplicationStage | 'All'>('All');
    // const [selectedAppForAudit, setSelectedAppForAudit] = useState<JobApplication | null>(null);
    const [activeOptApp, setActiveOptApp] = useState<JobApplication | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isResumeModalOpen, setIsResumeModalOpen] = useState(false);
    const [editingApplication, setEditingApplication] = useState<JobApplication | null>(null);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);


    useEffect(() => {
        // Debounce search typing by 300ms
        const timer = setTimeout(() => {
            loadDashboardData(searchQuery, selectedStage);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchQuery, selectedStage]);

    // Fetch applications & live KPI metrics from FastAPI backend
    const loadDashboardData = async (query = searchQuery, stage = selectedStage) => {
        try {
            setIsLoading(true);
            const stageFilter = stage === 'All' ? undefined : stage;
            const data = await crmApi.getApplications(query, stageFilter);
            setApplications(data.items);
            setMetrics(data.metrics);
        } catch (err) {
            console.error('Failed to communicate with backend', err);
        } finally {
            setIsLoading(false);
        }
    };

    const displayedApplications = applications.filter((app) => {
        if (!searchQuery.trim()) return true;

        const query = searchQuery.toLowerCase().trim();

        return (
            app.job_title?.toLowerCase().includes(query) ||
            app.company_name?.toLowerCase().includes(query) ||
            app.location?.toLowerCase().includes(query)
        )
    })

    // Handle stage transitions via backend PATCH
    const handleStageChange = async (appId: string, newStage: ApplicationStage) => {
        try {
            setErrorMessage(null);
            await crmApi.updateStage(appId, newStage);
            await loadDashboardData(); // Re-sync table rows and live conversion metrics
        } catch (err: any) {
            setErrorMessage(err.message);
        }
    };

    // Handle deletion
    const handleDelete = async (appId: string) => {
        if (!window.confirm('Are you sure you want to delete this application?')) return;
        try {
            setErrorMessage(null);
            await crmApi.deleteApplication(appId);
            await loadDashboardData();
        } catch (err: any) {
            setErrorMessage(err.message);
        }
    };

    const handleOpenEdit = (app: JobApplication) => {
        setEditingApplication(app);
        setIsEditModalOpen(true);
    };

    const handleApplicationUpdated = (updated: JobApplication) => {
        setApplications((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    };

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
            {/* 1. Global Navigation Bar */}
            <nav
                className="bg-white border-b border-slate-200 px-8 py-3.5 flex items-center justify-between sticky top-0 z-30 shadow-xs">
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-blue-600 text-white font-black text-sm tracking-wider">
                        CRM
                    </div>
                    <div>
                        <h1 className="text-base font-bold text-slate-900 leading-tight">Job Search CRM</h1>
                        <p className="text-[11px] text-slate-500">Pipeline & Application Optimization Engine</p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={() => setIsResumeModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 transition"
                    >
                        <FileText className="w-3.5 h-3.5 text-blue-600"/>
                        <span>Resumes</span>
                    </button>
                    <button
                        onClick={() => loadDashboardData()}
                        disabled={isLoading}
                        className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500 transition"
                        title="Refresh data"
                    >
                        <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}/>
                    </button>
                    {onLogout && (
                        <button
                            onClick={onLogout}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="Sign out of your session"
                        >
                            <LogOut className="w-3.5 h-3.5"/>
                            <span>Sign Out</span>
                        </button>
                    )}
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">Sprint 2</span>
                </div>
            </nav>

            <div className="max-w-7xl mx-auto px-8 pt-6 space-y-6">
                {/* Error Alert Banner */}
                {errorMessage && (
                    <div
                        className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between shadow-xs">
                        <div className="flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0"/>
                            <span>{errorMessage}</span>
                        </div>
                        <button
                            onClick={() => setErrorMessage(null)}
                            className="font-bold text-rose-600 hover:text-rose-900 px-2"
                        >
                            ✕
                        </button>
                    </div>
                )}

                {/* 2. Top Summary KPI Cards (Page 6 Wireframe 2) */}
                <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div
                        className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                        <div>
                            <span
                                className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Saved</span>
                            <p className="text-2xl font-black text-slate-900 mt-0.5">{metrics ? metrics.total_applications : '—'}</p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-100 text-slate-600">
                            <Briefcase className="w-5 h-5"/>
                        </div>
                    </div>

                    <div
                        className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                        <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Active Applied</span>
                            <p className="text-2xl font-black text-blue-700 mt-0.5">{metrics ? metrics.applied_count : '—'}</p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600">
                            <Send className="w-5 h-5"/>
                        </div>
                    </div>

                    <div
                        className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                        <div>
                            <span
                                className="text-[11px] font-bold uppercase tracking-wider text-amber-600">Interviewing</span>
                            <p className="text-2xl font-black text-amber-700 mt-0.5">{metrics ? metrics.interviewing_count : '—'}</p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600">
                            <CalendarCheck className="w-5 h-5"/>
                        </div>
                    </div>

                    <div
                        className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                        <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Interview Rate</span>
                            <p className="text-2xl font-black text-emerald-700 mt-0.5">
                                {metrics ? `${metrics.interview_conversion_rate}%` : '—'}
                            </p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600">
                            <TrendingUp className="w-5 h-5"/>
                        </div>
                    </div>
                </section>

                {/* 3. Main Filter & Control Toolbar */}
                <section
                    className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3 flex-1 min-w-[280px]">
                        {/* Search Input */}
                        <div className="relative flex-1">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"/>
                            <input
                                type="text"
                                placeholder="Search company, job title, or keywords..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500 bg-slate-50/50"
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => setSearchQuery('')}
                                    className="absolute right-2.5 top-2.5 text-xs teeeeext-slate-400 hover:text-slate-600"
                                >
                                    ✕
                                </button>
                            )}
                        </div>

                        {/* Stage Filter Dropdown */}
                        <div className="relative shrink-0">
                            <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"/>
                            <select
                                value={selectedStage}
                                onChange={(e) => setSelectedStage(e.target.value as ApplicationStage | 'All')}
                                className="pl-8 pr-7 py-2 text-xs border border-slate-300 rounded-lg bg-slate-50/50 font-medium text-slate-700 appearance-none focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer"
                            >
                                <option value="">All Stages</option>
                                <option value="Wishlist">Wishlist</option>
                                <option value="Applied">Applied</option>
                                <option value="Interviewing">Interviewing</option>
                                <option value="Offer">Offer</option>
                                <option value="Rejected">Rejected</option>
                            </select>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        {/* TableView - KanbanView Switcher Toggle */}
                        <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200">
                            <button
                                onClick={() => setViewMode('table')}
                                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition ${
                                    viewMode === 'table' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                📋 Table View
                            </button>
                            <button
                                onClick={() => setViewMode('kanban')}
                                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition ${
                                    viewMode === 'kanban' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                🗂️ Kanban Board
                            </button>
                        </div>

                        {/* Export CSV Button */}
                        <button
                            type="button"
                            onClick={async () => {
                                try {
                                    await crmApi.downloadCsvReport(searchQuery, selectedStage)
                                } catch (err: any) {
                                    alert(err.message || 'Failed to download Csv report.')
                                }
                            }}
                            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg shadow-xs transition"
                            title="Download timestamped CSV progress report"
                        >
                            <Download className="w-3.5 h-3.5 text-slate-500"/>
                            <span>Export CSV</span>
                        </button>

                        {/* Add Job Button */}
                        <button
                            onClick={() => setIsAddModalOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-xs transition"
                        >
                            <Plus className="w-3.5 h-3.5"/>
                            <span>Add Job</span>
                        </button>
                    </div>
                </section>

                {/* 4. Active View Rendering */}
                <section>
                    {viewMode === 'table' ? (
                        <TableView
                            applications={displayedApplications}
                            onStageChange={handleStageChange}
                            onSelectApplication={(app) => {
                                setActiveOptApp(app)
                            }}
                            onEdit={handleOpenEdit}
                            onDelete={handleDelete}
                            onOptimize={(app) => setActiveOptApp(app)}
                        />
                    ) : (
                        <KanbanView
                            applications={displayedApplications}
                            onStageChange={handleStageChange}
                            onOptimize={(app) => setActiveOptApp(app)}
                            onEdit={handleOpenEdit}
                            onDelete={handleDelete}
                        />
                    )}
                </section>
            </div>

            {/* 5. Slide-Over Optimization Drawer */}
            {activeOptApp && (
                <OptimizationDrawer
                    application={activeOptApp}
                    isOpen={Boolean(activeOptApp)}
                    onClose={() => setActiveOptApp(null)}
                    onApplicationUpdated={() => {
                        loadDashboardData(searchQuery, selectedStage);
                    }}
                    // onRunAudit={async (appId) => {
                    //     const result = await crmApi.optimizeApplication(appId);
                    //     await loadDashboardData()
                    //     return result;
                    // }}
                />
            )}

            <AddJobModal
                isOpen={isAddModalOpen}
                onClose={() => setIsAddModalOpen(false)}
                onJobAdded={() => {
                    loadDashboardData(searchQuery, selectedStage)
                }}
                // onSubmit={handleCreateApplication}
            />

            <ResumeManagerModal
                isOpen={isResumeModalOpen}
                onClose={() => setIsResumeModalOpen(false)}
                onPrimaryResumeChanged={() => {
                    loadDashboardData(searchQuery, selectedStage);
                }}
            />

            <EditApplicationModal
                isOpen={isEditModalOpen}
                application={editingApplication}
                onClose={() => {
                    setIsEditModalOpen(false);
                    setEditingApplication(null);
                }}
                onApplicationUpdated={handleApplicationUpdated}
            />
        </div>
    );
};








