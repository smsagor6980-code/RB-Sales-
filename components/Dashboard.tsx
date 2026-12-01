
import React, { useMemo, useState } from 'react';
import { Sale, Collection, Activity, Product, Expense, Customer, Staff, CompanyBranch, calculateLowStockAlerts } from '../types';
import { 
  DollarSign, TrendingUp, AlertCircle, ShoppingBag, 
  Wallet, PieChart, Activity as ActivityIcon, Package, BarChart3,
  ArrowUpRight, ArrowDownRight, Users, User, Trophy, Zap, RotateCcw,
  Tag, ChevronDown, Calendar, Building2, Globe, ArrowRight, CheckCircle2
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { getLocalDateString, formatDisplayDate, normalizeDate } from '../services/dateUtils';

interface DashboardProps {
  sales: Sale[];
  collections: Collection[];
  activities: Activity[];
  products: Product[];
  expenses: Expense[];
  customers: Customer[];
  setActivePage: (page: string) => void;
  isAdmin: boolean;
  currentStaff: Staff | null;
  companies?: CompanyBranch[];
  activeCompanyId?: string;
  onSelectCompany?: (companyId: string) => void;
  isMainCompanyUser?: boolean;
  allSales?: Sale[];
  allProducts?: Product[];
  allCustomers?: Customer[];
  allExpenses?: Expense[];
}

const StatCard = ({ title, value, subValue, icon: Icon, color, trend }: any) => {
  const colorMap: Record<string, { gradient: string; border: string; bgLight: string; text: string }> = {
    blue: {
      gradient: 'from-blue-600 to-indigo-700',
      border: 'hover:border-blue-300',
      bgLight: 'bg-blue-50/70 text-blue-700',
      text: 'text-blue-700'
    },
    green: {
      gradient: 'from-emerald-500 to-teal-700',
      border: 'hover:border-emerald-300',
      bgLight: 'bg-emerald-50/70 text-emerald-700',
      text: 'text-emerald-700'
    },
    red: {
      gradient: 'from-rose-500 to-red-700',
      border: 'hover:border-rose-300',
      bgLight: 'bg-rose-50/70 text-rose-700',
      text: 'text-rose-700'
    },
    orange: {
      gradient: 'from-amber-500 to-orange-600',
      border: 'hover:border-amber-300',
      bgLight: 'bg-amber-50/70 text-amber-700',
      text: 'text-amber-700'
    },
    purple: {
      gradient: 'from-purple-600 to-indigo-700',
      border: 'hover:border-purple-300',
      bgLight: 'bg-purple-50/70 text-purple-700',
      text: 'text-purple-700'
    },
    cyan: {
      gradient: 'from-cyan-600 to-blue-700',
      border: 'hover:border-cyan-300',
      bgLight: 'bg-cyan-50/70 text-cyan-700',
      text: 'text-cyan-700'
    }
  };

  const style = colorMap[color] || colorMap.blue;

  return (
    <div className={`bg-white p-5 sm:p-7 rounded-[32px] shadow-sm border-2 border-slate-100 ${style.border} hover:shadow-xl transition-all duration-300 relative overflow-hidden group`}>
      <div className={`absolute -right-6 -top-6 w-28 h-28 bg-gradient-to-br ${style.gradient} opacity-[0.06] rounded-full group-hover:scale-125 transition-transform duration-500`}></div>
      <div className="flex justify-between items-start mb-4 sm:mb-5">
        <div className={`p-3.5 sm:p-4 rounded-[20px] bg-gradient-to-br ${style.gradient} text-white shadow-md shadow-slate-900/10`}>
          <Icon size={22} strokeWidth={2.5} />
        </div>
        {trend !== undefined && (
           <div className={`flex items-center gap-1 text-[9px] font-black px-2.5 py-1 rounded-full ${trend > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
              {trend > 0 ? <ArrowUpRight size={12}/> : <ArrowDownRight size={12}/>}
              {Math.abs(trend)}%
           </div>
        )}
      </div>
      <div>
        <p className="text-[11px] font-black text-slate-600 uppercase tracking-[1.5px] mb-1">{title}</p>
        <h3 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tighter uppercase">{value}</h3>
        {subValue && <p className="text-[10px] text-slate-600 font-extrabold mt-1 uppercase tracking-widest">{subValue}</p>}
      </div>
    </div>
  );
};

const Dashboard: React.FC<DashboardProps> = ({ 
  sales, 
  collections, 
  activities, 
  products, 
  expenses, 
  customers, 
  setActivePage, 
  isAdmin, 
  currentStaff,
  companies = [],
  activeCompanyId = 'company-main',
  onSelectCompany,
  isMainCompanyUser = false,
  allSales,
  allProducts,
  allCustomers,
  allExpenses
}) => {
  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'year' | 'lifetime'>('today');

  const activeCompanyObj = useMemo(() => {
    if (!activeCompanyId || activeCompanyId === 'all' || activeCompanyId === '__loading__') return null;
    return companies.find(c => c.id === activeCompanyId) || null;
  }, [companies, activeCompanyId]);

  const branchCompanies = useMemo(() => {
    return companies.filter(c => c.id !== 'company-main' && !c.isDefault);
  }, [companies]);

  const mainCompanyObj = useMemo(() => {
    return companies.find(c => c.isDefault) || companies.find(c => c.id === 'company-main') || null;
  }, [companies]);

  const branchSummaries = useMemo(() => {
    if (!isMainCompanyUser || branchCompanies.length === 0) return [];
    const salesSrc = allSales || sales;
    const prodSrc = allProducts || products;
    const custSrc = allCustomers || customers;
    const expSrc = allExpenses || expenses;

    return branchCompanies.map(branch => {
      const bSales = salesSrc.filter(s => s.companyId === branch.id && ['approved', 'paid', 'due', 'delivered', 'partial'].includes(s.status || ''));
      const totalSales = bSales.reduce((sum, s) => sum + (Number(s.total) || 0), 0);
      const totalReceived = bSales.reduce((sum, s) => sum + (Number(s.paid) || 0), 0);
      const bCustomers = custSrc.filter(c => c.companyId === branch.id);
      const totalDue = bCustomers.reduce((sum, c) => sum + (Number(c.dueAmount) || 0), 0);
      const bProducts = prodSrc.filter(p => p.companyId === branch.id);
      const stockValue = bProducts.reduce((sum, p) => sum + ((Number(p.purchasePrice) || 0) * (Number(p.stock) || 0)), 0);
      const bExpenses = expSrc.filter(e => e.companyId === branch.id);
      const totalExpenses = bExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
      const expiryStr = branch.subscriptionPlan?.expiryDate || branch.subscriptionPlan?.renewalDate;
      const isPlanExpired = branch.billingModel !== 'free' && branch.billingModel !== 'commission' && (
        branch.subscriptionPlan?.status === 'expired' ||
        (expiryStr ? new Date(expiryStr).getTime() < Date.now() : false)
      );

      return {
        branch,
        ordersCount: bSales.length,
        totalSales,
        totalReceived,
        totalDue,
        productsCount: bProducts.length,
        stockValue,
        customersCount: bCustomers.length,
        totalExpenses,
        isPlanExpired
      };
    });
  }, [isMainCompanyUser, branchCompanies, allSales, allProducts, allCustomers, allExpenses, sales, products, customers, expenses]);

  const lowStockAlerts = useMemo(() => {
    if (!isAdmin) return [];
    return calculateLowStockAlerts(products);
  }, [products, isAdmin]);

  const approvedSales = useMemo(() => {
    return sales.filter(s => ['approved', 'paid', 'due', 'delivered', 'partial'].includes(s.status || ''));
  }, [sales]);

  const userSales = useMemo(() => {
    if (isAdmin) return approvedSales;
    return approvedSales.filter(s => s.soldById === currentStaff?.id);
  }, [approvedSales, isAdmin, currentStaff]);

  const stats = useMemo(() => {
    const today = getLocalDateString();
    const currentMonthPrefix = today.substring(0, 7);
    const currentYearPrefix = today.substring(0, 4);
    
    const isWithin = (dateStr: string) => {
      const normalized = normalizeDate(dateStr);
      if (!normalized) return false;
      if (period === 'lifetime') return true;
      if (period === 'today') return normalized === today;
      if (period === 'month') return normalized.startsWith(currentMonthPrefix);
      if (period === 'year') return normalized.startsWith(currentYearPrefix);
      if (period === 'week') {
        const diff = (new Date(today + 'T00:00:00').getTime() - new Date(normalized + 'T00:00:00').getTime()) / (1000 * 3600 * 24);
        return diff <= 7 && diff >= 0;
      }
      return false;
    };

    const fSales = userSales.filter(s => isWithin(s.date));
    const retailSales = fSales.filter(s => s.customerType !== 'wholesale').reduce((sum, s) => sum + (Number(s.total) || 0), 0);
    const wholesaleSales = fSales.filter(s => s.customerType === 'wholesale').reduce((sum, s) => sum + (Number(s.total) || 0), 0);
    const totalSales = retailSales + wholesaleSales;
    
    const totalReceived = fSales.reduce((sum, s) => sum + (Number(s.paid) || 0), 0);
    const totalDue = (customers || []).reduce((sum, c) => sum + (Number(c.dueAmount) || 0), 0);
    const totalStockValue = (products || []).reduce((sum, p) => sum + ((Number(p.purchasePrice) || 0) * (Number(p.stock) || 0)), 0);
    const totalCustomers = (customers || []).length;

    return { totalSales, retailSales, wholesaleSales, totalReceived, totalDue, totalStockValue, totalCustomers };
  }, [userSales, products, customers, period]);

  const topCustomers = useMemo(() => {
    const customerStats: Record<string, { name: string; total: number; count: number }> = {};
    
    userSales.forEach(sale => {
      if (!sale.customerId) return;
      const customer = customers.find(c => c.id === sale.customerId);
      const name = customer?.name || 'Unknown Customer';
      
      if (!customerStats[sale.customerId]) {
        customerStats[sale.customerId] = { name, total: 0, count: 0 };
      }
      customerStats[sale.customerId].total += (Number(sale.total) || 0);
      customerStats[sale.customerId].count += 1;
    });

    return Object.entries(customerStats)
      .map(([id, stats]) => ({ id, ...stats }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
  }, [userSales, customers]);

  const chartData = useMemo(() => {
    return [...Array(7)].map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const dateStr = getLocalDateString(d);
      const dailySales = userSales.filter(s => normalizeDate(s.date) === dateStr);
      return {
        name: d.toLocaleDateString('bn-BD', { weekday: 'short' }),
        retail: dailySales.filter(s => s.customerType !== 'wholesale').reduce((sum, s) => sum + (Number(s.total) || 0), 0),
        wholesale: dailySales.filter(s => s.customerType === 'wholesale').reduce((sum, s) => sum + (Number(s.total) || 0), 0)
      };
    });
  }, [userSales]);

  const formatCurrency = (val: number) => '৳' + new Intl.NumberFormat('en-IN').format(Math.round(val));

  return (
    <div className="space-y-8 sm:space-y-10 animate-in fade-in slide-in-from-bottom-6 duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h2 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tighter uppercase">
            {isAdmin ? 'পারফরম্যান্স হাব' : 'আমার ড্যাশবোর্ড'} 
            <span className="text-primary/20 text-xl sm:text-2xl font-light ml-3">v2.1</span>
          </h2>
          <div className="flex flex-wrap items-center gap-2.5 mt-1.5">
            <p className="text-slate-500 font-black text-[10px] sm:text-xs uppercase tracking-[2px]">
              {isAdmin ? 'রিটেইল এবং হোলসেল রিয়েল-টাইম ডেটা' : `স্বাগতম, ${currentStaff?.name}!`}
            </p>
            <span className="text-slate-300 hidden sm:inline">•</span>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 border border-indigo-200/80 rounded-full text-[11px] font-black text-indigo-950 shadow-2xs">
              <Calendar size={13} className="text-indigo-600 shrink-0" />
              <span>আজকের তারিখ: {formatDisplayDate(getLocalDateString())}</span>
            </div>
            {activeCompanyObj && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-200/80 rounded-full text-[11px] font-black text-amber-900 shadow-2xs">
                <Building2 size={13} className="text-amber-600 shrink-0" />
                <span>{activeCompanyObj.name}</span>
              </div>
            )}
          </div>
        </div>
        <div className="relative w-full md:w-auto">
          <select 
            value={period} 
            onChange={(e) => setPeriod(e.target.value as any)}
            className="w-full md:w-48 appearance-none bg-white border-2 border-slate-100 rounded-[24px] px-8 py-3.5 font-black text-[10px] uppercase tracking-[2px] text-slate-700 outline-none focus:border-primary transition-all shadow-sm cursor-pointer"
          >
            <option value="today">আজ</option>
            <option value="week">এই সপ্তাহ</option>
            <option value="month">এই মাস</option>
            <option value="year">এই বছর</option>
            <option value="lifetime">সব সময়</option>
          </select>
          <div className="absolute right-6 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
            <ChevronDown size={14} />
          </div>
        </div>
      </div>

      {/* Main Company Dashboard: Branch Selector & Inspection Controls (Visible ONLY to Main Company Owner/Admin) */}
      {isMainCompanyUser && companies.length > 0 && onSelectCompany && (
        <div className="bg-white rounded-[28px] border-2 border-slate-100 p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Building2 size={18} />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-black text-slate-900">
                  মূল কোম্পানি ড্যাশবোর্ড — ব্রাঞ্চ কোম্পানি সিলেক্টর
                </h3>
                <p className="text-[11px] text-slate-500 font-bold">
                  যেকোনো ব্রাঞ্চ কোম্পানি সিলেক্ট করে তার সকল বিক্রয়, স্টক, কাস্টমার ও হিসাব একসাথে দেখুন
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActivePage('companies')}
              className="px-3.5 py-2 bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 rounded-xl text-[11px] font-black transition-all flex items-center gap-1.5 self-start sm:self-auto"
            >
              <Building2 size={13} />
              <span>ব্রাঞ্চ ম্যানেজমেন্ট</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onSelectCompany('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 border ${
                activeCompanyId === 'all'
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <Globe size={13} />
              <span>সকল কোম্পানি (সব তথ্য)</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectCompany(mainCompanyObj?.id || 'company-main')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 border ${
                activeCompanyId === 'company-main' || (mainCompanyObj && activeCompanyId === mainCompanyObj.id)
                  ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <Building2 size={13} />
              <span>{mainCompanyObj?.name || 'মূল কোম্পানি'}</span>
            </button>

            {branchCompanies.map(branch => {
              const isSelected = activeCompanyId === branch.id;
              return (
                <button
                  key={branch.id}
                  type="button"
                  onClick={() => onSelectCompany(branch.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 border ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-white hover:bg-indigo-50/70 text-slate-700 border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: branch.headerBgColor || '#4f46e5' }}
                  />
                  <span>{branch.name}</span>
                  {isSelected && <CheckCircle2 size={13} className="text-amber-300" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {isAdmin && lowStockAlerts.length > 0 && (
        <div className="bg-rose-50 border-2 border-rose-100 rounded-[32px] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-rose-500 text-white rounded-2xl animate-pulse shrink-0">
              <AlertCircle size={24} />
            </div>
            <div>
              <h4 className="font-black text-rose-900 text-sm sm:text-base uppercase tracking-tight">কম স্টক অ্যালার্ট (Low Stock Alert)</h4>
              <p className="text-xs text-rose-700 font-bold mt-0.5">
                {lowStockAlerts.length} টি প্রোডাক্টের স্টক নির্ধারিত সীমার নিচে রয়েছে। অনুগ্রহ করে স্টক রিফিল করুন।
              </p>
            </div>
          </div>
          <button 
            onClick={() => setActivePage('products')}
            className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-[10px] sm:text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-lg shadow-rose-200"
          >
            ইনভেন্টরি দেখুন
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 sm:gap-6">
        <StatCard title="রিটেইল রেভিনিউ" value={formatCurrency(stats.retailSales)} icon={User} color="blue" />
        <StatCard title="হোলসেল রেভিনিউ" value={formatCurrency(stats.wholesaleSales)} icon={Tag} color="green" />
        <StatCard title="জমা (Received)" value={formatCurrency(stats.totalReceived)} icon={Wallet} color="purple" />
        <StatCard title="মোট বকেয়া" value={formatCurrency(stats.totalDue)} icon={AlertCircle} color="red" />
        <StatCard 
          title="স্টক ভ্যালু" 
          value={formatCurrency(stats.totalStockValue)} 
          subValue={isAdmin && lowStockAlerts.length > 0 ? `${lowStockAlerts.length} টি প্রোডাক্ট কম স্টক` : undefined}
          icon={Package} 
          color={isAdmin && lowStockAlerts.length > 0 ? "red" : "orange"} 
        />
        <StatCard title="মোট কাস্টমার" value={stats.totalCustomers} icon={Users} color="blue" />
      </div>

      {/* Main Company Dashboard: Branch Companies Overview Cards (Click any branch to view all its data) */}
      {isMainCompanyUser && branchSummaries.length > 0 && (activeCompanyId === 'all' || activeCompanyId === 'company-main' || (mainCompanyObj && activeCompanyId === mainCompanyObj.id)) && onSelectCompany && (
        <div className="bg-white p-6 sm:p-8 rounded-[36px] shadow-sm border-2 border-slate-100 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-black text-slate-900 text-base sm:text-lg flex items-center gap-2.5 uppercase tracking-tight">
                <Building2 size={22} className="text-indigo-600" />
                ব্রাঞ্চ কোম্পানি সমূহ (সিলেক্ট করে বিস্তারিত তথ্য দেখুন)
              </h3>
              <p className="text-xs text-slate-500 font-bold mt-0.5">
                মোট {branchSummaries.length} টি ব্রাঞ্চ কোম্পানি — যেকোনো ব্রাঞ্চে ক্লিক করলে সেই ব্রাঞ্চের সম্পূর্ণ হিসাব ও ডেটা প্রদর্শিত হবে
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {branchSummaries.map(({ branch, ordersCount, totalSales, totalReceived, totalDue, productsCount, stockValue, customersCount, isPlanExpired }) => (
              <div
                key={branch.id}
                onClick={() => onSelectCompany(branch.id)}
                className="group cursor-pointer p-5 rounded-3xl border-2 border-slate-100 hover:border-indigo-400 bg-slate-50/50 hover:bg-white hover:shadow-xl transition-all duration-200 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-2xl text-white flex items-center justify-center font-black text-sm shrink-0 shadow-sm"
                      style={{ backgroundColor: branch.headerBgColor || '#1e1e5f' }}
                    >
                      {branch.code?.slice(0, 2) || branch.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-black text-slate-900 text-sm truncate group-hover:text-indigo-700 transition-colors">
                        {branch.name}
                      </h4>
                      <div className="text-[11px] text-slate-500 font-bold truncate">
                        {branch.code || 'BR'} {branch.phone ? `• ${branch.phone}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-black ${branch.status === 'inactive' || branch.subscriptionPlan?.status === 'suspended' ? 'bg-rose-100 text-rose-700' : isPlanExpired ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'}`}>
                      {branch.status === 'inactive' || branch.subscriptionPlan?.status === 'suspended' ? 'বন্ধ' : isPlanExpired ? 'মেয়াদ শেষ' : 'সক্রিয়'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 bg-white p-3.5 rounded-2xl border border-slate-100 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 font-black block">মোট বিক্রয় ({ordersCount} টি)</span>
                    <span className="font-black text-slate-900 text-sm">{formatCurrency(totalSales)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-black block">আদায় (Received)</span>
                    <span className="font-black text-emerald-600 text-sm">{formatCurrency(totalReceived)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-black block">মোট বকেয়া</span>
                    <span className="font-black text-rose-600 text-sm">{formatCurrency(totalDue)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-black block">স্টক ({productsCount} পণ্য)</span>
                    <span className="font-black text-amber-600 text-sm">{formatCurrency(stockValue)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] font-bold text-slate-500">
                    কাস্টমার: <strong className="text-slate-800">{customersCount} জন</strong>
                  </span>
                  <span className="text-xs font-black text-indigo-600 group-hover:translate-x-1 transition-transform flex items-center gap-1">
                    সব তথ্য দেখুন <ArrowRight size={14} />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10">
        <div className="lg:col-span-8 space-y-10">
          <div className="bg-white p-6 sm:p-10 rounded-[40px] shadow-sm border-2 border-slate-100">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-10 gap-4">
               <h3 className="font-black text-slate-900 text-lg sm:text-xl flex items-center gap-3 uppercase tracking-tight">
                 <PieChart size={24} className="text-primary"/> 
                 রেভিনিউ ট্রেন্ডস
               </h3>
               <div className="flex gap-4">
                  <div className="flex items-center gap-2 text-[10px] font-black uppercase text-blue-600"><div className="w-2.5 h-2.5 bg-blue-600 rounded-full"></div> রিটেইল</div>
                  <div className="flex items-center gap-2 text-[10px] font-black uppercase text-emerald-600"><div className="w-2.5 h-2.5 bg-emerald-600 rounded-full"></div> হোলসেল</div>
               </div>
            </div>
            <div className="h-64 sm:h-96">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorRetail" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorWholesale" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="5 5" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 11, fontWeight: '900', fill: '#334155'}} dy={15} />
                  <YAxis axisLine={false} tickLine={false} tick={{fontSize: 11, fontWeight: '900', fill: '#334155'}} tickFormatter={(v) => v >= 1000 ? (v/1000)+'k' : v} />
                  <Tooltip 
                    cursor={{ stroke: '#1e1e5f', strokeWidth: 2, strokeDasharray: '5 5' }}
                    contentStyle={{ borderRadius: '24px', border: 'none', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.15)', padding: '15px', fontWeight: '900', color: '#0f172a' }}
                  />
                  <Area type="monotone" dataKey="retail" stroke="#2563eb" strokeWidth={5} fillOpacity={1} fill="url(#colorRetail)" animationDuration={1000} />
                  <Area type="monotone" dataKey="wholesale" stroke="#059669" strokeWidth={5} fillOpacity={1} fill="url(#colorWholesale)" animationDuration={1000} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Top 10 Customers Section */}
          <div className="bg-white p-6 sm:p-10 rounded-[40px] shadow-sm border-2 border-slate-100 overflow-hidden">
            <h3 className="font-black text-slate-900 text-lg sm:text-xl flex items-center gap-3 uppercase tracking-tight mb-8">
              <Trophy size={24} className="text-amber-500"/> 
              শীর্ষ ১০ কাস্টমার
            </h3>
            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full">
                <thead>
                  <tr className="text-left border-b-2 border-slate-100">
                    <th className="pb-4 text-[11px] font-black text-slate-600 uppercase tracking-widest">নাম</th>
                    <th className="pb-4 text-[11px] font-black text-slate-600 uppercase tracking-widest text-center">ইনভয়েস</th>
                    <th className="pb-4 text-[11px] font-black text-slate-600 uppercase tracking-widest text-right">মোট ক্রয়</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topCustomers.map((c, i) => (
                    <tr key={c.id} className="group hover:bg-slate-50 transition-colors">
                      <td className="py-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs ${
                            i === 0 ? 'bg-amber-100 text-amber-700' : 
                            i === 1 ? 'bg-slate-200 text-slate-700' :
                            i === 2 ? 'bg-orange-100 text-orange-700' : 'bg-slate-100 text-slate-700'
                          }`}>
                            {i + 1}
                          </div>
                          <span className="font-black text-slate-950 text-sm tracking-tight">{c.name}</span>
                        </div>
                      </td>
                      <td className="py-4 text-center">
                        <span className="text-[11px] font-black text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg">{c.count}</span>
                      </td>
                      <td className="py-4 text-right">
                        <span className="font-black text-slate-950 text-sm">{formatCurrency(c.total)}</span>
                      </td>
                    </tr>
                  ))}
                  {topCustomers.length === 0 && (
                    <tr>
                      <td colSpan={3} className="py-10 text-center font-black text-slate-500 uppercase text-xs tracking-widest">কোন ডেটা নেই</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white p-6 sm:p-10 rounded-[40px] shadow-sm border-2 border-slate-100 h-fit">
          <h3 className="font-black text-slate-900 mb-8 sm:mb-10 flex items-center gap-3 uppercase tracking-tight"><ActivityIcon size={24} className="text-orange-500"/> সাম্প্রতিক কার্যক্রম</h3>
          <div className="space-y-6 sm:space-y-8 relative before:absolute before:left-[19px] before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-100">
            {(activities || []).slice(0, 6).map((act, i) => (
              <div key={act.id} className="flex gap-4 sm:gap-6 items-start relative z-10 animate-in fade-in slide-in-from-left duration-500" style={{ animationDelay: `${i * 50}ms` }}>
                <div className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 shadow-lg border-2 ${
                  act.type === 'sale' ? 'bg-primary text-white border-primary/20' : 
                  act.type === 'return' ? 'bg-rose-600 text-white border-rose-200' : 'bg-emerald-600 text-white border-emerald-200'
                }`}>
                  {act.type === 'sale' ? <ShoppingBag size={18} /> : 
                   act.type === 'return' ? <RotateCcw size={18} /> : <DollarSign size={18} />}
                </div>
                <div className="min-w-0 flex-1">
                    <h4 className="text-[12px] font-black text-slate-950 uppercase tracking-tight truncate">{act.title}</h4>
                    <p className="text-[11px] text-slate-600 font-bold mt-0.5 truncate uppercase">{act.description}</p>
                    <div className="flex items-center gap-2 mt-1.5">
                       <span className="text-[10px] font-black text-slate-600 uppercase tracking-wider">{normalizeDate(act.date)}</span>
                       <span className="text-[10px] font-black text-primary bg-primary/10 px-2 py-0.5 rounded uppercase">৳{act.amount}</span>
                    </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
