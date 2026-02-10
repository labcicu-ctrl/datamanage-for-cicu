
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Plus, 
  Table as TableIcon, 
  BrainCircuit, 
  TrendingUp, 
  DollarSign, 
  FileCheck, 
  Search,
  Download,
  Upload,
  Trash2,
  Calendar,
  Sparkles,
  User,
  Phone,
  Clock,
  CheckCircle2,
  X,
  Edit2,
  Save,
  Database,
  RefreshCcw,
  Users,
  UserPlus,
  UserMinus,
  Contact,
  ChevronDown,
  FileSpreadsheet,
  HardDrive,
  CloudUpload,
  PieChart as PieChartIcon
} from 'lucide-react';
import { CustomerRecord, ViewMode, TAX_RATE } from './types';
import { StatsCard } from './components/StatsCards';
import { analyzeRecords, generateMockData } from './services/geminiService';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell 
} from 'recharts';

const STORAGE_KEY = 'ledger_pro_records_v2';
const TEAM_STORAGE_KEY = 'ledger_pro_team_members';

const DEFAULT_TEAM_MEMBERS = [
  "Rahul (Sr. Desgin engineer)",
  "Rohit (Engineer)",
  "Tushar (Project Manager)"
];

const SERVICE_TYPES = ["3D Scanning", "3D Scanning + design", "Inspection", "3D Printing"];

// Consistent colors for service types
const SERVICE_COLORS: Record<string, string> = {
  "3D Scanning": "#3b82f6", // blue-500
  "3D Scanning + design": "#6366f1", // indigo-500
  "Inspection": "#10b981", // emerald-500
  "3D Printing": "#f59e0b" // amber-500
};

const App: React.FC = () => {
  const [records, setRecords] = useState<CustomerRecord[]>([]);
  const [teamMembers, setTeamMembers] = useState<string[]>(DEFAULT_TEAM_MEMBERS);
  const [newMemberName, setNewMemberName] = useState('');
  const [isTeamEditing, setIsTeamEditing] = useState(false);
  const [lastSaved, setLastSaved] = useState<string>(new Date().toLocaleTimeString());
  
  const [view, setView] = useState<ViewMode>(ViewMode.SHEET);
  
  // Service Ledger Filters
  const [ledgerFilters, setLedgerFilters] = useState({
    company: '',
    contact: '',
    serviceType: 'all',
    assignment: 'all',
    date: '',
    targetDate: '',
    status: 'all',
    minPrice: '',
    maxPrice: ''
  });

  // Customer Directory Filters
  const [directoryFilters, setDirectoryFilters] = useState({
    company: '',
    contacts: '',
    minProjects: '',
    lastActive: ''
  });

  const [isAdding, setIsAdding] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiReport, setAiReport] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Suggestion states
  const [showCompanySugg, setShowCompanySugg] = useState(false);
  const [showContactSugg, setShowContactSugg] = useState(false);

  // Invoicing state
  const [invoicingRecordId, setInvoicingRecordId] = useState<string | null>(null);
  const [tempInvoiceDate, setTempInvoiceDate] = useState(new Date().toISOString().split('T')[0]);

  // Form State
  const initialFormState = {
    companyName: '',
    contactPerson: '',
    contactDetails: '',
    partName: '',
    serviceType: SERVICE_TYPES[0],
    rate: 0,
    date: new Date().toISOString().split('T')[0],
    targetDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    assignedTo: [] as string[],
    isInvoiced: false,
  };

  const [formData, setFormData] = useState<Omit<CustomerRecord, 'id'>>(initialFormState);

  // Persistance (Auto-save to Disk via LocalStorage)
  useEffect(() => {
    const savedRecords = localStorage.getItem(STORAGE_KEY);
    if (savedRecords) {
      try {
        const parsed = JSON.parse(savedRecords);
        setRecords(parsed);
      } catch (e) { console.error(e); }
    }

    const savedTeam = localStorage.getItem(TEAM_STORAGE_KEY);
    if (savedTeam) {
      try {
        setTeamMembers(JSON.parse(savedTeam));
      } catch (e) { console.error(e); }
    }
    setIsInitialized(true);
  }, []);

  useEffect(() => {
    if (isInitialized) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
      localStorage.setItem(TEAM_STORAGE_KEY, JSON.stringify(teamMembers));
      setLastSaved(new Date().toLocaleTimeString());
    }
  }, [records, teamMembers, isInitialized]);

  // Suggestions Logic
  const companyRegistry = useMemo(() => {
    const registry = new Map<string, { companyName: string; contacts: Map<string, string> }>();
    records.forEach(r => {
      const name = r.companyName.trim();
      if (!registry.has(name)) {
        registry.set(name, { companyName: r.companyName, contacts: new Map([[r.contactPerson.trim(), r.contactDetails]]) });
      } else {
        registry.get(name)!.contacts.set(r.contactPerson.trim(), r.contactDetails);
      }
    });
    return registry;
  }, [records]);

  const companySuggestions = useMemo(() => {
    if (!formData.companyName) return [];
    return Array.from(companyRegistry.keys()).filter(c => 
      c.toLowerCase().includes(formData.companyName.toLowerCase()) && 
      c.toLowerCase() !== formData.companyName.toLowerCase()
    );
  }, [companyRegistry, formData.companyName]);

  const contactSuggestions = useMemo(() => {
    const entry = companyRegistry.get(formData.companyName.trim());
    if (!entry || !formData.contactPerson) return [];
    return Array.from(entry.contacts.keys()).filter(name => 
      name.toLowerCase().includes(formData.contactPerson.toLowerCase()) &&
      name.toLowerCase() !== formData.contactPerson.toLowerCase()
    );
  }, [companyRegistry, formData.companyName, formData.contactPerson]);

  // Filtered Data Logic
  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const matchesCompany = r.companyName.toLowerCase().includes(ledgerFilters.company.toLowerCase());
      const matchesContact = r.contactPerson.toLowerCase().includes(ledgerFilters.contact.toLowerCase());
      const matchesService = ledgerFilters.serviceType === 'all' || r.serviceType === ledgerFilters.serviceType;
      const matchesAssignment = ledgerFilters.assignment === 'all' || r.assignedTo.includes(ledgerFilters.assignment);
      const matchesDate = r.date.includes(ledgerFilters.date);
      const matchesTarget = r.targetDate.includes(ledgerFilters.targetDate);
      const matchesStatus = ledgerFilters.status === 'all' || (ledgerFilters.status === 'invoiced' ? r.isInvoiced : !r.isInvoiced);
      const total = r.rate * (1 + TAX_RATE);
      const matchesMin = ledgerFilters.minPrice === '' || total >= parseFloat(ledgerFilters.minPrice);
      const matchesMax = ledgerFilters.maxPrice === '' || total <= parseFloat(ledgerFilters.maxPrice);
      return matchesCompany && matchesContact && matchesService && matchesAssignment && matchesDate && matchesTarget && matchesStatus && matchesMin && matchesMax;
    });
  }, [records, ledgerFilters]);

  const customerDirectory = useMemo(() => {
    const map = new Map<string, any>();
    records.forEach(r => {
      const key = r.companyName.trim();
      if (!map.has(key)) {
        map.set(key, { companyName: r.companyName, contacts: new Set([r.contactPerson]), details: new Map([[r.contactPerson, r.contactDetails]]), lastDate: r.date, count: 1 });
      } else {
        const item = map.get(key);
        item.contacts.add(r.contactPerson);
        item.details.set(r.contactPerson, r.contactDetails);
        item.count++;
        if (new Date(r.date) > new Date(item.lastDate)) item.lastDate = r.date;
      }
    });

    return Array.from(map.values()).map(c => ({
      ...c,
      contactsArray: Array.from(c.contacts).map(name => ({ name, details: c.details.get(name) }))
    })).filter(c => {
      const mCo = c.companyName.toLowerCase().includes(directoryFilters.company.toLowerCase());
      const mCon = directoryFilters.contacts === '' || c.contactsArray.some((cn: any) => cn.name.toLowerCase().includes(directoryFilters.contacts.toLowerCase()) || cn.details.toLowerCase().includes(directoryFilters.contacts.toLowerCase()));
      const mP = directoryFilters.minProjects === '' || c.count >= parseInt(directoryFilters.minProjects);
      const mD = directoryFilters.lastActive === '' || c.lastDate.includes(directoryFilters.lastActive);
      return mCo && mCon && mP && mD;
    }).sort((a, b) => a.companyName.localeCompare(b.companyName));
  }, [records, directoryFilters]);

  const stats = useMemo(() => {
    const totalRate = records.reduce((sum, r) => sum + r.rate, 0);
    const pendingInvoices = records.filter(r => !r.isInvoiced).length;
    return { totalRate, totalWithTax: totalRate * (1 + TAX_RATE), pendingInvoices };
  }, [records]);

  // Enhanced Analytics Data
  const analyticsData = useMemo(() => {
    const monthlyMap = new Map<string, any>();
    const serviceTotals: Record<string, number> = {};
    
    // Initialize service totals
    SERVICE_TYPES.forEach(st => serviceTotals[st] = 0);

    records.forEach(r => {
      const key = r.date.substring(0, 7); // YYYY-MM
      const current = monthlyMap.get(key) || { 
        key,
        month: new Date(r.date).toLocaleString('default', { month: 'short', year: 'numeric' }), 
        netRevenue: 0, 
        grossRevenue: 0 
      };
      
      // Initialize service keys for this month if they don't exist
      SERVICE_TYPES.forEach(st => {
        if (!current[st]) current[st] = 0;
      });

      // Add to monthly totals
      current.netRevenue += r.rate;
      current.grossRevenue += r.rate * (1 + TAX_RATE);
      
      // Add to service-specific monthly total
      if (SERVICE_TYPES.includes(r.serviceType)) {
        current[r.serviceType] += r.rate;
        serviceTotals[r.serviceType] += r.rate;
      }

      monthlyMap.set(key, current);
    });

    const monthlySorted = Array.from(monthlyMap.values()).sort((a, b) => b.key.localeCompare(a.key));
    const pieData = SERVICE_TYPES.map(st => ({ name: st, value: serviceTotals[st] })).filter(d => d.value > 0);

    return { monthlySorted, pieData };
  }, [records]);

  // Actions
  const handleSubmitRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingRecordId) {
      setRecords(records.map(r => r.id === editingRecordId ? { ...formData, id: editingRecordId } : r));
    } else {
      setRecords([{ ...formData, id: crypto.randomUUID() }, ...records]);
    }
    closeModal();
  };

  const closeModal = () => {
    setIsAdding(false);
    setEditingRecordId(null);
    setFormData(initialFormState);
    setShowCompanySugg(false);
    setShowContactSugg(false);
  };

  const openEditModal = (record: CustomerRecord) => {
    setEditingRecordId(record.id);
    setFormData({
      companyName: record.companyName,
      contactPerson: record.contactPerson,
      contactDetails: record.contactDetails,
      partName: record.partName,
      serviceType: record.serviceType,
      rate: record.rate,
      date: record.date,
      targetDate: record.targetDate,
      assignedTo: record.assignedTo,
      isInvoiced: record.isInvoiced,
    });
    setIsAdding(true);
  };

  const handleStatusChange = (id: string, currentStatus: boolean) => {
    if (!currentStatus) {
      setInvoicingRecordId(id);
      setTempInvoiceDate(new Date().toISOString().split('T')[0]);
    } else {
      setRecords(records.map(r => r.id === id ? { ...r, isInvoiced: false, invoiceDate: undefined } : r));
    }
  };

  const finalizeInvoicing = () => {
    if (invoicingRecordId) {
      setRecords(records.map(r => r.id === invoicingRecordId ? { ...r, isInvoiced: true, invoiceDate: tempInvoiceDate } : r));
      setInvoicingRecordId(null);
    }
  };

  const handleRunAnalysis = async () => {
    setIsAiLoading(true);
    setView(ViewMode.ASSISTANT);
    try {
      const report = await analyzeRecords(records);
      setAiReport(report);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleLoadMockData = async () => {
    setIsAiLoading(true);
    try {
      const mocks = await generateMockData();
      const newRecords = mocks.map((m: any) => ({ ...m, id: crypto.randomUUID() }));
      setRecords([...newRecords, ...records]);
    } finally {
      setIsAiLoading(false);
    }
  };

  // Disk/Drive Save Actions
  const exportToJSON = () => {
    const dataStr = JSON.stringify(records, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `LedgerPro_Backup_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportToCSV = () => {
    const headers = ["Company", "Contact", "Service", "Part", "Rate", "Total (Incl GST)", "Date", "Status"];
    const rows = records.map(r => [
      `"${r.companyName}"`,
      `"${r.contactPerson}"`,
      `"${r.serviceType}"`,
      `"${r.partName}"`,
      r.rate,
      (r.rate * (1 + TAX_RATE)).toFixed(2),
      r.date,
      r.isInvoiced ? "Invoiced" : "Pending"
    ]);
    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `LedgerPro_Spreadsheet_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importFromJSON = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target?.result as string);
        if (Array.isArray(imported)) {
          if (window.confirm(`Found ${imported.length} records. Merge with existing data?`)) {
            setRecords([...imported, ...records]);
          }
        }
      } catch (err) {
        alert("Invalid backup file format.");
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 overflow-hidden">
      <nav className="w-full md:w-64 bg-white border-r border-slate-200 p-4 flex flex-col shrink-0 max-h-screen overflow-y-auto custom-scrollbar">
        <div className="flex items-center gap-2 px-2 py-4 mb-4 border-b border-slate-100">
          <div className="bg-blue-600 p-2 rounded-lg"><TableIcon className="text-white w-6 h-6" /></div>
          <span className="font-bold text-xl text-slate-800">LedgerPro</span>
        </div>
        
        <div className="space-y-1">
          <button onClick={() => setView(ViewMode.SHEET)} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium ${view === ViewMode.SHEET ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}><TableIcon size={18}/> Service Ledger</button>
          <button onClick={() => setView(ViewMode.CUSTOMERS)} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium ${view === ViewMode.CUSTOMERS ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}><Contact size={18}/> Customer Directory</button>
          <button onClick={() => setView(ViewMode.ANALYTICS)} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium ${view === ViewMode.ANALYTICS ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}><TrendingUp size={18}/> Analytics</button>
          <button onClick={() => setView(ViewMode.ASSISTANT)} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium ${view === ViewMode.ASSISTANT ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}><BrainCircuit size={18}/> AI Insights</button>
        </div>
        
        <div className="mt-8 border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between mb-2 px-2">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Team</h4>
            <button onClick={() => setIsTeamEditing(!isTeamEditing)} className="text-blue-600 text-[10px] font-bold uppercase">{isTeamEditing ? 'Done' : 'Edit'}</button>
          </div>
          <div className="space-y-1 mb-2 max-h-40 overflow-y-auto custom-scrollbar">
            {teamMembers.map(m => (
              <div key={m} className="flex items-center justify-between text-xs py-1 px-2 bg-slate-50 rounded">
                <span className="truncate">{m}</span>
                {isTeamEditing && <button onClick={() => setTeamMembers(teamMembers.filter(tm => tm !== m))}><UserMinus size={12} className="text-red-400"/></button>}
              </div>
            ))}
          </div>
          <form onSubmit={e => { e.preventDefault(); if(newMemberName) { setTeamMembers([...teamMembers, newMemberName]); setNewMemberName(''); }}} className="flex gap-1 px-1">
            <input type="text" placeholder="Add..." className="flex-1 text-[11px] px-2 py-1 border rounded" value={newMemberName} onChange={e => setNewMemberName(e.target.value)} />
            <button type="submit" className="p-1 bg-blue-600 text-white rounded"><UserPlus size={12}/></button>
          </form>
        </div>

        {/* Data & Backup Center */}
        <div className="mt-8 border-t border-slate-100 pt-4 pb-4">
          <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 px-2 flex items-center gap-2">
            <Database size={10} /> Data Management
          </h4>
          <div className="space-y-2 px-1">
            <div className="flex items-center gap-2 px-2 py-1 text-[10px] font-semibold text-emerald-600 bg-emerald-50 rounded-md">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
              Auto-saved to Disk
            </div>
            <div className="text-[9px] text-slate-400 px-2 italic">Last sync: {lastSaved}</div>
            
            <button onClick={exportToCSV} className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-50 rounded transition-colors">
              <FileSpreadsheet size={14} className="text-blue-500" /> Export for Drive/Excel
            </button>
            <button onClick={exportToJSON} className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-50 rounded transition-colors">
              <HardDrive size={14} className="text-slate-400" /> Save Backup to Disk
            </button>
            <button onClick={() => fileInputRef.current?.click()} className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-50 rounded transition-colors">
              <Upload size={14} className="text-slate-400" /> Import Ledger File
            </button>
            <input type="file" ref={fileInputRef} className="hidden" accept=".json" onChange={importFromJSON} />
          </div>
        </div>

        <div className="mt-auto pt-4 border-t border-slate-100 flex flex-col gap-2">
           <button onClick={handleRunAnalysis} className="w-full text-xs font-bold py-2 bg-slate-100 text-slate-600 rounded hover:bg-slate-200 flex items-center justify-center gap-2"><Sparkles size={14}/> Run AI Analysis</button>
           <button onClick={handleLoadMockData} className="w-full text-xs font-bold py-2 bg-blue-50 text-blue-600 rounded hover:bg-blue-100">Load Mock Data</button>
        </div>
      </nav>

      <main className="flex-1 flex flex-col max-h-screen overflow-hidden">
        <header className="px-8 py-6 flex items-center justify-between bg-white border-b border-slate-200 shrink-0">
          <div>
            <h1 className="text-xl font-bold">{view.replace('_', ' ')}</h1>
            <p className="text-sm text-slate-500">Managing {records.length} records</p>
          </div>
          <div className="flex items-center gap-4">
             <div className="hidden md:flex flex-col items-end">
                <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1"><CloudUpload size={12}/> Browser Disk Sync Active</span>
                <span className="text-[10px] text-slate-400">Database updated {lastSaved}</span>
             </div>
             <button onClick={() => setIsAdding(true)} className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold shadow-sm transition-transform active:scale-95">+ New Entry</button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <StatsCard label="Net Revenue" value={`₹${stats.totalRate.toLocaleString()}`} icon={<DollarSign/>} colorClass="text-blue-600" />
            <StatsCard label="Gross Revenue" value={`₹${stats.totalWithTax.toLocaleString(undefined, {maximumFractionDigits: 0})}`} icon={<TrendingUp/>} colorClass="text-emerald-600" />
            <StatsCard label="Pending" value={stats.pendingInvoices.toString()} icon={<FileCheck/>} colorClass="text-amber-600" />
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden min-h-[400px]">
            {view === ViewMode.SHEET && (
              <div className="overflow-x-auto">
                <table className="w-full text-left min-w-[1000px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-bold text-slate-500 uppercase">Client</span>
                          <input type="text" placeholder="Filter..." className="text-[10px] p-1 border rounded w-full font-normal" value={ledgerFilters.company} onChange={e => setLedgerFilters({...ledgerFilters, company: e.target.value})} />
                        </div>
                      </th>
                      <th className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-bold text-slate-500 uppercase">Service</span>
                          <select className="text-[10px] p-1 border rounded font-normal" value={ledgerFilters.serviceType} onChange={e => setLedgerFilters({...ledgerFilters, serviceType: e.target.value})}>
                            <option value="all">All</option>
                            {SERVICE_TYPES.map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </div>
                      </th>
                      <th className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-bold text-slate-500 uppercase">Team</span>
                          <select className="text-[10px] p-1 border rounded font-normal" value={ledgerFilters.assignment} onChange={e => setLedgerFilters({...ledgerFilters, assignment: e.target.value})}>
                            <option value="all">All</option>
                            {teamMembers.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                        </div>
                      </th>
                      <th className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-bold text-slate-500 uppercase">Dates</span>
                          <input type="text" placeholder="Filter..." className="text-[10px] p-1 border rounded w-full font-normal" value={ledgerFilters.date} onChange={e => setLedgerFilters({...ledgerFilters, date: e.target.value})} />
                        </div>
                      </th>
                      <th className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-bold text-slate-500 uppercase">Status</span>
                          <select className="text-[10px] p-1 border rounded font-normal" value={ledgerFilters.status} onChange={e => setLedgerFilters({...ledgerFilters, status: e.target.value})}>
                            <option value="all">All</option>
                            <option value="invoiced">Invoiced</option>
                            <option value="pending">Pending</option>
                          </select>
                        </div>
                      </th>
                      <th className="px-4 py-3 text-right">
                         <button onClick={() => setLedgerFilters({company: '', contact: '', serviceType: 'all', assignment: 'all', date: '', targetDate: '', status: 'all', minPrice: '', maxPrice: ''})} className="text-[10px] text-blue-600 uppercase font-bold">Reset</button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRecords.map(r => (
                      <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-4"><div className="font-bold text-sm">{r.companyName}</div><div className="text-[10px] text-slate-400">{r.contactPerson}</div></td>
                        <td className="px-4 py-4 text-xs font-medium text-slate-700">{r.serviceType}</td>
                        <td className="px-4 py-4">
                           <div className="flex flex-wrap gap-1">{r.assignedTo.map(m => <span key={m} className="text-[9px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded font-bold">{m.split(' (')[0]}</span>)}</div>
                        </td>
                        <td className="px-4 py-4 text-[10px] text-slate-500">{new Date(r.date).toLocaleDateString()}</td>
                        <td className="px-4 py-4">
                          <button onClick={() => handleStatusChange(r.id, r.isInvoiced)} className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${r.isInvoiced ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{r.isInvoiced ? 'Invoiced' : 'Pending'}</button>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="flex justify-end gap-2">
                            <button onClick={() => openEditModal(r)} className="p-1 text-slate-300 hover:text-blue-600"><Edit2 size={14}/></button>
                            <button onClick={() => setRecords(records.filter(rec => rec.id !== r.id))} className="p-1 text-slate-300 hover:text-red-600"><Trash2 size={14}/></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {view === ViewMode.CUSTOMERS && (
               <div className="overflow-x-auto">
                 <table className="w-full text-left min-w-[900px]">
                   <thead>
                     <tr className="bg-slate-50 border-b border-slate-200">
                       <th className="px-6 py-4">
                         <div className="flex flex-col gap-1">
                           <span className="text-[10px] font-bold text-slate-500 uppercase">Company</span>
                           <input type="text" placeholder="Filter..." className="text-[10px] p-1 border rounded font-normal" value={directoryFilters.company} onChange={e => setDirectoryFilters({...directoryFilters, company: e.target.value})} />
                         </div>
                       </th>
                       <th className="px-6 py-4">
                         <div className="flex flex-col gap-1">
                           <span className="text-[10px] font-bold text-slate-500 uppercase">Contacts</span>
                           <input type="text" placeholder="Filter..." className="text-[10px] p-1 border rounded font-normal" value={directoryFilters.contacts} onChange={e => setDirectoryFilters({...directoryFilters, contacts: e.target.value})} />
                         </div>
                       </th>
                       <th className="px-6 py-4 text-center">
                         <div className="flex flex-col gap-1">
                           <span className="text-[10px] font-bold text-slate-500 uppercase">Projects</span>
                           <input type="number" placeholder="Min" className="text-[10px] p-1 border rounded font-normal w-16 mx-auto" value={directoryFilters.minProjects} onChange={e => setDirectoryFilters({...directoryFilters, minProjects: e.target.value})} />
                         </div>
                       </th>
                       <th className="px-6 py-4">
                         <div className="flex flex-col gap-1">
                           <span className="text-[10px] font-bold text-slate-500 uppercase">Last Active Date</span>
                           <input type="text" placeholder="Filter..." className="text-[10px] p-1 border rounded font-normal" value={directoryFilters.lastActive} onChange={e => setDirectoryFilters({...directoryFilters, lastActive: e.target.value})} />
                         </div>
                       </th>
                       <th className="px-6 py-4 text-right">
                         <button onClick={() => setDirectoryFilters({company: '', contacts: '', minProjects: '', lastActive: ''})} className="text-[10px] text-blue-600 font-bold uppercase">Reset</button>
                       </th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-100">
                     {customerDirectory.map(c => (
                       <tr key={c.companyName}>
                         <td className="px-6 py-6 font-bold text-sm">{c.companyName}</td>
                         <td className="px-6 py-6">
                           <div className="space-y-2">
                             {c.contactsArray.map((con: any) => (
                               <div key={con.name} className="text-xs border-l-2 border-blue-100 pl-2">
                                 <div className="font-semibold text-slate-700">{con.name}</div>
                                 <div className="text-[10px] text-slate-400">{con.details}</div>
                               </div>
                             ))}
                           </div>
                         </td>
                         <td className="px-6 py-6 text-center">
                           <span className="bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full text-xs font-bold">{c.count}</span>
                         </td>
                         <td className="px-6 py-6 text-sm text-slate-600">
                            <div className="flex items-center gap-2">
                              <Calendar size={14} className="text-slate-400" />
                              {new Date(c.lastDate).toLocaleDateString()}
                            </div>
                         </td>
                         <td className="px-6 py-6 text-right"></td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
               </div>
            )}

            {view === ViewMode.ANALYTICS && (
              <div className="p-8 space-y-12">
                {/* Top Section: Revenue Overview */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="bg-slate-50/50 p-6 rounded-2xl border border-slate-100 h-[450px]">
                    <h2 className="text-sm font-bold mb-6 text-slate-800 flex items-center gap-2 uppercase tracking-wide">
                      <TrendingUp size={16} className="text-blue-500" /> Monthly Revenue Trend
                    </h2>
                    <ResponsiveContainer width="100%" height="85%">
                      <BarChart data={analyticsData.monthlySorted}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fontSize: 10}} />
                        <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10}} />
                        <Tooltip 
                          cursor={{fill: '#f1f5f9'}}
                          contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}} 
                          formatter={(value: number) => `₹${value.toLocaleString()}`} 
                        />
                        <Legend iconType="circle" wrapperStyle={{fontSize: '11px'}} />
                        <Bar dataKey="netRevenue" name="Net Revenue" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="grossRevenue" name="Gross (Incl. Tax)" fill="#10b981" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="bg-slate-50/50 p-6 rounded-2xl border border-slate-100 h-[450px]">
                    <h2 className="text-sm font-bold mb-6 text-slate-800 flex items-center gap-2 uppercase tracking-wide">
                      <PieChartIcon size={16} className="text-indigo-500" /> Revenue Share by Service
                    </h2>
                    <ResponsiveContainer width="100%" height="85%">
                      <PieChart>
                        <Pie
                          data={analyticsData.pieData}
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={5}
                          dataKey="value"
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        >
                          {analyticsData.pieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={SERVICE_COLORS[entry.name] || '#cbd5e1'} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}}
                          formatter={(value: number) => `₹${value.toLocaleString()}`}
                        />
                        <Legend wrapperStyle={{fontSize: '11px'}} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Bottom Section: Stacked Service Performance */}
                <div className="bg-slate-50/50 p-6 rounded-2xl border border-slate-100 h-[500px]">
                  <h2 className="text-sm font-bold mb-6 text-slate-800 flex items-center gap-2 uppercase tracking-wide">
                    <Database size={16} className="text-amber-500" /> Monthly Service Mix (Revenue Distribution)
                  </h2>
                  <ResponsiveContainer width="100%" height="85%">
                    <BarChart data={analyticsData.monthlySorted}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fontSize: 10}} />
                      <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10}} />
                      <Tooltip 
                        cursor={{fill: '#f1f5f9'}}
                        contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}} 
                        formatter={(value: number) => `₹${value.toLocaleString()}`} 
                      />
                      <Legend iconType="circle" wrapperStyle={{fontSize: '11px'}} />
                      {SERVICE_TYPES.map(st => (
                        <Bar 
                          key={st} 
                          dataKey={st} 
                          name={st} 
                          stackId="a" 
                          fill={SERVICE_COLORS[st]} 
                          radius={[2, 2, 0, 0]}
                        />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {view === ViewMode.ASSISTANT && (
              <div className="p-8 max-w-none">
                {isAiLoading ? (
                  <div className="flex flex-col items-center justify-center py-24 gap-4">
                    <RefreshCcw className="animate-spin text-blue-600" size={32} />
                    <p className="text-slate-500 font-medium">Gemini is analyzing your business records...</p>
                  </div>
                ) : aiReport ? (
                  <div className="bg-slate-50 rounded-2xl p-8 border border-slate-100 shadow-inner whitespace-pre-wrap text-slate-700 leading-relaxed font-sans">
                    {aiReport}
                  </div>
                ) : (
                  <div className="text-center py-24">
                    <div className="bg-blue-50 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6">
                      <BrainCircuit className="text-blue-600" size={32} />
                    </div>
                    <h3 className="text-lg font-bold text-slate-800 mb-2">AI Business Intelligence</h3>
                    <p className="text-slate-500 max-sm mx-auto mb-8">Click the button in the sidebar to generate a comprehensive analysis of your service ledger.</p>
                    <button onClick={handleRunAnalysis} className="px-6 py-2 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 transition-colors">Start Analysis</button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {invoicingRecordId && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-2xl shadow-xl w-full max-w-sm">
            <h3 className="font-bold mb-4">Set Invoice Date</h3>
            <input type="date" className="w-full p-2 border rounded mb-4" value={tempInvoiceDate} onChange={e => setTempInvoiceDate(e.target.value)} />
            <div className="flex gap-2">
               <button onClick={() => setInvoicingRecordId(null)} className="flex-1 py-2 border rounded font-bold">Cancel</button>
               <button onClick={finalizeInvoicing} className="flex-1 py-2 bg-blue-600 text-white rounded font-bold">Set Invoiced</button>
            </div>
          </div>
        </div>
      )}

      {isAdding && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl animate-in zoom-in duration-200 overflow-visible">
            <div className="p-6 border-b flex justify-between items-center">
              <h3 className="text-lg font-bold">{editingRecordId ? 'Edit Entry' : 'New Entry'}</h3>
              <button onClick={closeModal}><X/></button>
            </div>
            <form onSubmit={handleSubmitRecord} className="p-8 grid grid-cols-2 gap-6">
               <div className="space-y-4">
                 <div className="relative">
                   <label className="text-xs font-bold text-slate-400">Company</label>
                   <input required type="text" className="w-full p-2 border rounded mt-1" value={formData.companyName} onChange={e => { setFormData({...formData, companyName: e.target.value}); setShowCompanySugg(true); }} onFocus={() => setShowCompanySugg(true)} onBlur={() => setTimeout(() => setShowCompanySugg(false), 200)} />
                   {showCompanySugg && companySuggestions.length > 0 && (
                     <div className="absolute bg-white border rounded shadow-lg mt-1 w-full z-50 overflow-hidden">
                       {companySuggestions.map(s => <button type="button" key={s} className="w-full text-left p-2 hover:bg-slate-50 text-xs" onClick={() => { setFormData({...formData, companyName: s}); setShowCompanySugg(false); }}>{s}</button>)}
                     </div>
                   )}
                 </div>
                 <div className="relative">
                   <label className="text-xs font-bold text-slate-400">Contact</label>
                   <input required type="text" className="w-full p-2 border rounded mt-1" value={formData.contactPerson} onChange={e => { setFormData({...formData, contactPerson: e.target.value}); setShowContactSugg(true); }} onFocus={() => setShowContactSugg(true)} onBlur={() => setTimeout(() => setShowContactSugg(false), 200)} />
                   {showContactSugg && contactSuggestions.length > 0 && (
                     <div className="absolute bg-white border rounded shadow-lg mt-1 w-full z-50 overflow-hidden">
                       {contactSuggestions.map(s => <button type="button" key={s} className="w-full text-left p-2 hover:bg-slate-50 text-xs" onClick={() => { const e = companyRegistry.get(formData.companyName.trim()); setFormData({...formData, contactPerson: s, contactDetails: e?.contacts.get(s) || ''}); setShowContactSugg(false); }}>{s}</button>)}
                     </div>
                   )}
                 </div>
                 <div><label className="text-xs font-bold text-slate-400">Details</label><input required type="text" className="w-full p-2 border rounded mt-1" value={formData.contactDetails} onChange={e => setFormData({...formData, contactDetails: e.target.value})} /></div>
                 <div><label className="text-xs font-bold text-slate-400">Service</label><select className="w-full p-2 border rounded mt-1" value={formData.serviceType} onChange={e => setFormData({...formData, serviceType: e.target.value})}>{SERVICE_TYPES.map(st => <option key={st} value={st}>{st}</option>)}</select></div>
               </div>
               <div className="space-y-4">
                 <div><label className="text-xs font-bold text-slate-400">Rate</label><input required type="number" className="w-full p-2 border rounded mt-1" value={formData.rate || ''} onChange={e => setFormData({...formData, rate: parseFloat(e.target.value) || 0})} /></div>
                 <div><label className="text-xs font-bold text-slate-400">Date</label><input required type="date" className="w-full p-2 border rounded mt-1" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} /></div>
                 <div>
                    <label className="text-xs font-bold text-slate-400">Assign Team</label>
                    <div className="border rounded p-2 mt-1 h-32 overflow-y-auto bg-slate-50">
                       {teamMembers.map(m => (
                         <label key={m} className="flex items-center gap-2 text-xs mb-1 cursor-pointer">
                           <input type="checkbox" checked={formData.assignedTo.includes(m)} onChange={() => setFormData({...formData, assignedTo: formData.assignedTo.includes(m) ? formData.assignedTo.filter(tm => tm !== m) : [...formData.assignedTo, m]})} /> {m}
                         </label>
                       ))}
                    </div>
                 </div>
               </div>
               <div className="col-span-2 flex gap-3 mt-4">
                 <button type="button" onClick={closeModal} className="flex-1 py-3 border rounded-xl font-bold">Cancel</button>
                 <button type="submit" className="flex-[2] py-3 bg-blue-600 text-white rounded-xl font-bold">Save Entry</button>
               </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
