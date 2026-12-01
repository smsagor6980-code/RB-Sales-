import React, { useState } from 'react';
import { 
  Store, Loader2, AlertTriangle, Eye, EyeOff, Lock, Mail, Phone, 
  ShoppingBag, CheckCircle, ShieldCheck, LogOut, Building2, MapPin, 
  Sparkles, User, ArrowRight, ExternalLink, Copy, Check, ChevronRight, 
  ChevronLeft, Palette, FileText, Globe, Layers, CheckCircle2, Coins,
  CreditCard, Zap
} from 'lucide-react';
import { auth, db } from '../services/firebase';
import { doc, getDoc, setDoc, collection, query, where, getDocs, getDocFromServer, getDocsFromServer, deleteDoc, DocumentData, DocumentReference, DocumentSnapshot, Query, QuerySnapshot } from 'firebase/firestore';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { Staff, CompanyBranch, CompanyBillingModel, CompanySubscriptionPlan, CompanyCommissionConfig } from '../types';

interface AuthProps {
  isOnline: boolean;
  onSetAdminMode: (isAdmin: boolean) => void;
  onStaffLogin: (staff: Staff | null) => void;
  onSwitchToShop: () => void;
  companies?: CompanyBranch[];
  activeCompanyId?: string;
  onSelectCompany?: (companyId: string) => void;
  authResolving?: boolean;
  onCompanyCreated?: (company: CompanyBranch, adminStaff: Staff) => void;
}

const Auth: React.FC<AuthProps> = ({ 
  isOnline, 
  onSetAdminMode, 
  onStaffLogin, 
  onSwitchToShop, 
  companies = [],
  activeCompanyId,
  onSelectCompany,
  authResolving = false,
  onCompanyCreated
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'register_company'>(() => {
    if (typeof window !== 'undefined') {
      try {
        const p = new URLSearchParams(window.location.search);
        if (p.get('mode') === 'register_company' || p.get('tab') === 'register_company' || p.get('action') === 'new_company' || p.get('register') === 'company') {
          return 'register_company';
        }
        if (p.get('tab') === 'register' || p.get('mode') === 'register') {
          return 'register';
        }
      } catch (e) {}
    }
    return 'login';
  });
  
  // Detect targeted company from URL or activeCompanyId prop
  const urlCompanyParam = typeof window !== 'undefined' ? (new URLSearchParams(window.location.search).get('company') || new URLSearchParams(window.location.search).get('branch') || new URLSearchParams(window.location.search).get('code')) : null;
  const targetCompany = companies.find(c => 
    (urlCompanyParam && (c.id === urlCompanyParam || (c.code && c.code.toLowerCase() === urlCompanyParam.toLowerCase()))) ||
    (activeCompanyId && c.id === activeCompanyId)
  ) || null;

  // Login & Staff Register State
  const [identifier, setIdentifier] = useState(targetCompany?.adminEmail || ''); 
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState(targetCompany?.id || activeCompanyId || '');

  React.useEffect(() => {
    if (targetCompany) {
      setSelectedBranchId(targetCompany.id);
      const preferredEmail = targetCompany.adminEmail || targetCompany.email || '';
      if (preferredEmail && !identifier) {
        setIdentifier(preferredEmail);
      }
    }
  }, [targetCompany]);

  // Company Register Multi-Tab State
  const [companyStep, setCompanyStep] = useState<'info' | 'contact' | 'admin' | 'billing' | 'theme'>('info');
  const [companyBillingType, setCompanyBillingType] = useState<'trial' | 'monthly' | 'commission'>('trial');
  const [companyName, setCompanyName] = useState('');
  const [companyTagline, setCompanyTagline] = useState('স্মার্ট ইনভেন্টরি ও সেলস সল্যুশন');
  const [companyOwnerName, setCompanyOwnerName] = useState('');
  const [companyPhone, setCompanyPhone] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [companyAddress, setCompanyAddress] = useState('');
  const [companyPassword, setCompanyPassword] = useState('');
  const [companyConfirmPassword, setCompanyConfirmPassword] = useState('');
  const [companyCurrency, setCompanyCurrency] = useState('৳');
  const [companyInvoicePrefix, setCompanyInvoicePrefix] = useState('');
  const [companyHeaderBg, setCompanyHeaderBg] = useState('#1e1e5f');
  const [copiedLink, setCopiedLink] = useState(false);

  // Suggested clean company code
  const cleanCodePreview = React.useMemo(() => {
    return companyName.trim().replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() || 'CMP';
  }, [companyName]);

  const handleCopySignupLink = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (typeof window !== 'undefined') {
      const url = `${window.location.origin}${window.location.pathname}?mode=register_company`;
      navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    }
  };

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [currentUser, setCurrentUser] = useState(auth.currentUser);
  const [isCheckingStaff, setIsCheckingStaff] = useState(false);
  const [pendingApprovalEmail, setPendingApprovalEmail] = useState<string | null>(null);
  const [matchedUnauthCompany, setMatchedUnauthCompany] = useState<CompanyBranch | null>(null);
  const [resetSentMsg, setResetSentMsg] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  const handleSendResetEmail = async () => {
    const emailToReset = identifier.trim().toLowerCase();
    if (!emailToReset || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailToReset)) {
      setError('পাসওয়ার্ড রিসেট করার জন্য উপরে আপনার সঠিক ইমেইল ঠিকানা লিখুন।');
      return;
    }
    setResetLoading(true);
    setResetSentMsg('');
    try {
      await sendPasswordResetEmail(auth, emailToReset);
      setResetSentMsg(`"${emailToReset}" ঠিকানায় পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে (যদি অ্যাকাউন্ট তৈরি থাকে)। ইনবক্স অথবা Spam ফোল্ডার চেক করুন। আর প্রথমবার লগইন হলে 'স্টাফ নিবন্ধন' থেকে পাসওয়ার্ড সেট করুন।`);
      setError('');
    } catch (err: any) {
      if (err?.code === 'auth/user-not-found') {
        setError('এই ইমেইলে এখনো কোনো পাসওয়ার্ড তৈরি করা হয়নি। অনুগ্রহ করে "স্টাফ নিবন্ধন" ট্যাব থেকে প্রথমবার পাসওয়ার্ড সেট করুন।');
      } else {
        setError('রিসেট ইমেইল পাঠানো যায়নি। অনুগ্রহ করে ইমেইলটি যাচাই করে আবার চেষ্টা করুন।');
      }
    } finally {
      setResetLoading(false);
    }
  };

  React.useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((u) => {
      setCurrentUser(u);
      if (!u) setPendingApprovalEmail(null);
    });
    return () => unsubscribe();
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    if (!currentUser || loading || authResolving) return;

    const getDocFresh = async (ref: DocumentReference<DocumentData>): Promise<DocumentSnapshot<DocumentData>> => {
      try {
        if (typeof navigator === 'undefined' || navigator.onLine) {
          return await getDocFromServer(ref);
        }
      } catch (e) {}
      return await getDoc(ref);
    };

    const getDocsFresh = async (ref: Query<DocumentData>): Promise<QuerySnapshot<DocumentData>> => {
      try {
        if (typeof navigator === 'undefined' || navigator.onLine) {
          return await getDocsFromServer(ref);
        }
      } catch (e) {}
      return await getDocs(ref);
    };

    const verifyAccess = async () => {
      const email = (currentUser.email || '').toLowerCase().trim();
      const isOwner = email === 'smsagor6980@gmail.com';
      let matchedComp = companies.find(c => 
        (c.adminEmail && c.adminEmail.toLowerCase().trim() === email) || 
        (c.email && c.email.toLowerCase().trim() === email)
      );

      if (!isOwner && !matchedComp && db) {
        try {
          const freshCompSnap = await getDocsFresh(collection(db, 'companies'));
          if (cancelled) return;
          const freshComps = freshCompSnap.docs.map(d => ({ ...d.data(), id: d.id } as CompanyBranch));
          matchedComp = freshComps.find(c =>
            (c.adminEmail && c.adminEmail.toLowerCase().trim() === email) ||
            (c.email && c.email.toLowerCase().trim() === email)
          );
        } catch (e) {}
      }

      if (isOwner || matchedComp) {
        setPendingApprovalEmail(null);
        onSetAdminMode(true);
        if (matchedComp) {
          const compStaff: Staff = {
            id: currentUser.uid,
            uid: currentUser.uid,
            name: matchedComp.adminName || matchedComp.name || 'Company Admin',
            email: email,
            phone: matchedComp.adminPhone || matchedComp.phone || '',
            designation: 'Admin',
            roleId: 'admin',
            companyId: matchedComp.id,
            companyName: matchedComp.name,
            status: 'active',
            isApproved: true,
            joinedDate: new Date().toISOString()
          };
          onSelectCompany?.(matchedComp.id);
          onStaffLogin(compStaff);
          try {
            localStorage.setItem('active_company_id', matchedComp.id);
          } catch (e) {}
        }
        return;
      }

      if (!db) return;
      setIsCheckingStaff(true);
      try {
        const selfSnap = await getDocFresh(doc(db, 'staff', currentUser.uid));
        if (cancelled) return;
        if (selfSnap.exists()) {
          const selfData = { ...(selfSnap.data() as Staff), id: currentUser.uid, uid: currentUser.uid };
          if (selfData.isApproved) {
            setPendingApprovalEmail(null);
            const d = (selfData.designation || '').trim().toLowerCase();
            const isPriv = ['admin', 'owner', 'manager', 'super admin', 'director', 'branch manager', 'company admin', 'executive', 'মালিক', 'এডমিন', 'ম্যানেজার'].includes(d) || selfData.roleId === 'admin' || selfData.roleId === 'owner';
            if (selfData.companyId) {
              onSelectCompany?.(selfData.companyId);
              try { localStorage.setItem('active_company_id', selfData.companyId); } catch (e) {}
            }
            onSetAdminMode(isPriv);
            onStaffLogin(selfData);
            return;
          } else {
            setPendingApprovalEmail(email);
          }
        }

        if (email) {
          const q = query(collection(db, 'staff'), where('email', '==', email));
          const qSnap = await getDocsFresh(q);
          if (cancelled) return;
          const approvedDoc = qSnap.docs.find(docItem => docItem.data().isApproved);
          if (approvedDoc) {
            setPendingApprovalEmail(null);
            const sData = { ...(approvedDoc.data() as Staff), id: currentUser.uid, uid: currentUser.uid };
            const d = (sData.designation || '').trim().toLowerCase();
            const isPriv = ['admin', 'owner', 'manager', 'super admin', 'director', 'branch manager', 'company admin', 'executive', 'মালিক', 'এডমিন', 'ম্যানেজার'].includes(d) || sData.roleId === 'admin' || sData.roleId === 'owner';
            if (sData.companyId) {
              onSelectCompany?.(sData.companyId);
              try { localStorage.setItem('active_company_id', sData.companyId); } catch (e) {}
            }
            onSetAdminMode(isPriv);
            onStaffLogin(sData);
          } else if (!qSnap.empty) {
            setPendingApprovalEmail(email);
          }
        }
      } catch (e) {
        // Ignore non-staff customer lookups
      } finally {
        if (!cancelled) setIsCheckingStaff(false);
      }
    };

    verifyAccess();
    return () => { cancelled = true; };
  }, [currentUser, companies, loading, authResolving, onSetAdminMode, onStaffLogin, onSelectCompany]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setResetSentMsg('');
    setMatchedUnauthCompany(null);
    
    if (!isOnline) {
      setError("আপনি অফলাইনে আছেন। ইন্টারনেট কানেকশন চেক করুন।");
      return;
    }

    setLoading(true);

    try {
      if (authMode === 'register_company') {
        // -------------------------------------------------------------
        // NEW COMPANY REGISTRATION
        // -------------------------------------------------------------
        const email = companyEmail.trim().toLowerCase();
        const pass = companyPassword.trim();

        if (!companyName.trim()) {
          setError("কোম্পানি বা শপের নাম পূরণ করুন।");
          setCompanyStep('info');
          setLoading(false);
          return;
        }

        if (!companyPhone.trim()) {
          setError("কোম্পানির অফিশিয়াল মোবাইল নম্বরটি পূরণ করুন।");
          setCompanyStep('contact');
          setLoading(false);
          return;
        }

        if (!email) {
          setError("কোম্পানির অ্যাডমিন লগইন ইমেইল পূরণ করুন।");
          setCompanyStep('admin');
          setLoading(false);
          return;
        }

        if (pass.length < 6) {
          setError("পাসওয়ার্ডটি অন্তত ৬ অক্ষরের হতে হবে।");
          setCompanyStep('admin');
          setLoading(false);
          return;
        }

        if (companyConfirmPassword && pass !== companyConfirmPassword.trim()) {
          setError("কনফার্ম পাসওয়ার্ডটি মূল পাসওয়ার্ডের সাথে মেলেনি।");
          setCompanyStep('admin');
          setLoading(false);
          return;
        }

        try {
          try { sessionStorage.setItem('company_registering_email', email); } catch (e) {}
          const userCredential = await createUserWithEmailAndPassword(auth, email, pass);
          if (db && userCredential.user) {
            const newCompanyId = `comp-${Date.now()}`;
            const cleanCode = companyName.trim().replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() || 'CMP';
            const code = `${cleanCode}-${Math.floor(100 + Math.random() * 900)}`;
            const now = new Date();
            const nowISO = now.toISOString();

            let bModel: CompanyBillingModel = 'subscription';
            let expDate = new Date(now.getTime() + 14 * 86400000).toISOString();
            let pName = '১৪ দিনের ফ্রি ট্রায়াল';
            let pFee = 0;
            let pCycle: 'trial' | 'monthly' = 'trial';
            let commRate = 0;

            if (companyBillingType === 'trial') {
              bModel = 'subscription';
              expDate = new Date(now.getTime() + 14 * 86400000).toISOString();
              pName = '১৪ দিনের ফ্রি ট্রায়াল';
              pFee = 0;
              pCycle = 'trial';
            } else if (companyBillingType === 'monthly') {
              bModel = 'subscription';
              expDate = new Date(now.getTime() + 30 * 86400000).toISOString();
              pName = 'স্টার্টার মাসিক প্ল্যান';
              pFee = 1000;
              pCycle = 'monthly';
            } else if (companyBillingType === 'commission') {
              bModel = 'commission';
              expDate = new Date(now.getTime() + 365 * 86400000).toISOString();
              pName = 'সেলস কমিশন মডেল';
              pFee = 0;
              commRate = 2;
            }

            const subPlan: CompanySubscriptionPlan = {
              planId: companyBillingType === 'trial' ? 'trial' : 'starter',
              planName: pName,
              cycle: pCycle,
              fee: pFee,
              status: 'active',
              startDate: nowISO,
              expiryDate: expDate,
              autoRenew: true
            };

            const commCfg: CompanyCommissionConfig = {
              type: 'percentage',
              rate: commRate,
              minCommissionPerSale: 0,
              totalCommissionAccrued: 0,
              totalCommissionPaid: 0,
              commissionDue: 0
            };

            // 1. Create Company Document
            const newCompany: CompanyBranch = {
              id: newCompanyId,
              name: companyName.trim(),
              code: code,
              phone: companyPhone.trim(),
              email: email,
              address: companyAddress.trim(),
              currency: companyCurrency || '৳',
              headerTitle: companyName.trim(),
              headerSubtitle: companyTagline || 'স্মার্ট বিজনেস ও ইনভেন্টরি সল্যুশন',
              headerBgColor: companyHeaderBg || '#1e1e5f',
              headerTextColor: '#ffffff',
              headerSubtitleColor: '#fcd34d',
              tagline: companyTagline || 'উন্নত সেবা ও নির্ভরযোগ্য ব্যবসা',
              invoicePrefix: companyInvoicePrefix.trim() || `INV-${cleanCode}-`,
              status: 'active',
              isDefault: false,
              billingModel: bModel,
              subscriptionPlan: subPlan,
              commissionConfig: commCfg,
              adminEmail: email,
              adminName: companyOwnerName.trim() || companyName.trim(),
              adminPhone: companyPhone.trim(),
              createdAt: nowISO,
              updatedAt: nowISO
            };

            await setDoc(doc(db, 'companies', newCompanyId), newCompany);

            // 2. Create Admin Staff Document for this company
            const newAdminStaff: Staff = {
              id: userCredential.user.uid,
              uid: userCredential.user.uid,
              name: companyOwnerName.trim() || `${companyName.trim()} Admin`,
              email: email,
              phone: companyPhone.trim(),
              designation: 'Admin',
              roleId: 'admin',
              companyId: newCompanyId,
              companyName: companyName.trim(),
              status: 'active',
              isApproved: true,
              joinedDate: nowISO
            };

            await setDoc(doc(db, 'staff', userCredential.user.uid), newAdminStaff);

            try {
              localStorage.setItem('active_company_id', newCompanyId);
            } catch (e) {}

            onCompanyCreated?.(newCompany, newAdminStaff);
            onSelectCompany?.(newCompanyId);
            onSetAdminMode(true);
            onStaffLogin(newAdminStaff);

            setSuccess("🎉 অভিনন্দন! আপনার কোম্পানি ও অ্যাডমিন অ্যাকাউন্ট তৈরি সম্পন্ন হয়েছে। আপনি এখন সরাসরি কোম্পানি পরিচালনা করতে পারবেন।");
          }
        } catch (fbError: any) {
          console.warn("Company Register Auth Error:", fbError);
          if (fbError.code === 'auth/email-already-in-use') {
            setError("এই ইমেইলটি দিয়ে ইতিপূর্বে অ্যাকাউন্ট খোলা হয়েছে। অনুগ্রহ করে লগইন করুন বা অন্য ইমেইল দিন।");
            setCompanyStep('admin');
          } else if (fbError.code === 'auth/weak-password') {
            setError("পাসওয়ার্ডটি দুর্বল। অনুগ্রহ করে অন্তত ৬ অক্ষরের একটি পাসওয়ার্ড দিন।");
            setCompanyStep('admin');
          } else if (fbError.code === 'auth/invalid-email') {
            setError("ইমেইল ফরম্যাটটি সঠিক নয়।");
            setCompanyStep('admin');
          } else {
            setError(fbError.message || "কোম্পানি তৈরি করা সম্ভব হচ্ছে না। অনুগ্রহ করে আবার চেষ্টা করুন।");
          }
        } finally {
          try { sessionStorage.removeItem('company_registering_email'); } catch (e) {}
        }
      } else if (authMode === 'register') {
        // -------------------------------------------------------------
        // STAFF REGISTRATION
        // -------------------------------------------------------------
        const email = identifier.trim().toLowerCase();
        const pass = password.trim();

        try {
          try { sessionStorage.setItem('staff_registering_email', email); } catch (e) {}
          const userCredential = await createUserWithEmailAndPassword(auth, email, pass);
          let createdStaffProfile: Staff | null = null;

          if (db && userCredential.user) {
            let existingStaffData: Partial<Staff> | null = null;
            let existingDocId: string | null = null;
            try {
              const emailLower = email.toLowerCase();
              const q = query(collection(db, 'staff'), where('email', '==', emailLower));
              const querySnap = await getDocs(q);
              if (!querySnap.empty) {
                const preCreatedDoc = querySnap.docs.find(d => d.id !== userCredential.user.uid && d.data().isApproved) || querySnap.docs.find(d => d.id !== userCredential.user.uid);
                if (preCreatedDoc) {
                  existingDocId = preCreatedDoc.id;
                  existingStaffData = preCreatedDoc.data() as Staff;
                }
              }
            } catch (err) {
              console.warn("Could not check existing staff by email:", err);
            }

            const isOwner = email.toLowerCase() === 'smsagor6980@gmail.com';
            let companyPool = companies;
            let matchedCompany = companyPool.find(c =>
              (c.adminEmail && c.adminEmail.toLowerCase().trim() === email) ||
              (c.email && c.email.toLowerCase().trim() === email)
            );
            if (!matchedCompany && db) {
              try {
                const freshCompSnap = (typeof navigator === 'undefined' || navigator.onLine)
                  ? await getDocsFromServer(collection(db, 'companies'))
                  : await getDocs(collection(db, 'companies'));
                const freshComps = freshCompSnap.docs.map(d => ({ ...d.data(), id: d.id } as CompanyBranch));
                if (freshComps.length > 0) companyPool = freshComps;
                matchedCompany = companyPool.find(c =>
                  (c.adminEmail && c.adminEmail.toLowerCase().trim() === email) ||
                  (c.email && c.email.toLowerCase().trim() === email)
                );
              } catch (compErr) {}
            }
            const targetCompId = matchedCompany?.id || selectedBranchId || existingStaffData?.companyId;
            const assignedComp = companyPool.find(c => c.id === targetCompId);

            const newStaff: Staff = {
              id: userCredential.user.uid,
              uid: userCredential.user.uid,
              name: name.trim() || (isOwner ? 'Owner' : (existingStaffData?.name || matchedCompany?.adminName || '')),
              email: email,
              phone: phone.trim() || (existingStaffData?.phone || matchedCompany?.adminPhone || matchedCompany?.phone || ''),
              designation: isOwner ? 'Owner' : (matchedCompany ? (existingStaffData?.designation || 'Admin') : (existingStaffData?.designation || 'Salesman')),
              ...(matchedCompany ? { roleId: existingStaffData?.roleId || 'admin' } : (existingStaffData?.roleId ? { roleId: existingStaffData.roleId } : {})),
              companyId: targetCompId,
              companyName: assignedComp?.name || existingStaffData?.companyName,
              status: (isOwner || matchedCompany) ? 'active' : (existingStaffData?.status || 'active'),
              isApproved: (isOwner || matchedCompany) ? true : (existingStaffData ? (existingStaffData.isApproved !== undefined ? existingStaffData.isApproved : false) : false),
              joinedDate: existingStaffData?.joinedDate || new Date().toISOString()
            };

            await setDoc(doc(db, 'staff', userCredential.user.uid), newStaff, { merge: true });
            createdStaffProfile = newStaff;
            if (existingDocId && existingDocId !== userCredential.user.uid) {
              try {
                await deleteDoc(doc(db, 'staff', existingDocId));
              } catch (delErr) {
                console.warn("Could not delete old staff document in register:", delErr);
              }
            }
          }

          if (createdStaffProfile?.isApproved) {
            const d = (createdStaffProfile.designation || '').trim().toLowerCase();
            const isPriv = ['admin', 'owner', 'manager', 'super admin', 'director', 'branch manager', 'company admin', 'executive', 'মালিক', 'এডমিন', 'ম্যানেজার'].includes(d) || createdStaffProfile.roleId === 'admin' || createdStaffProfile.roleId === 'owner';
            if (createdStaffProfile.companyId) {
              onSelectCompany?.(createdStaffProfile.companyId);
              try { localStorage.setItem('active_company_id', createdStaffProfile.companyId); } catch (e) {}
            }
            onSetAdminMode(isPriv);
            onStaffLogin(createdStaffProfile);
            setSuccess("নিবন্ধন ও লগইন সফল হয়েছে!");
          } else {
            try {
              await auth.signOut();
              setCurrentUser(null);
            } catch (e) {}
            setSuccess("নিবন্ধন সফল হয়েছে! অনুগ্রহ করে এডমিনের অনুমোদনের জন্য অপেক্ষা করুন, তারপর লগইন করুন।");
            setAuthMode('login');
            setName('');
            setIdentifier('');
            setPhone('');
            setPassword('');
          }
        } catch (fbError: any) {
          console.warn("Register Auth Error:", fbError);
          if (fbError.code === 'auth/email-already-in-use') {
            setError("এই ইমেইলটি দিয়ে ইতিপূর্বে অ্যাকাউন্ট খোলা হয়েছে। অনুগ্রহ করে লগইন করুন।");
          } else if (fbError.code === 'auth/weak-password') {
            setError("পাসওয়ার্ডটি দুর্বল। অনুগ্রহ করে অন্তত ৬ অক্ষরের একটি পাসওয়ার্ড দিন।");
          } else if (fbError.code === 'auth/invalid-email') {
            setError("ইমেইল ফরম্যাটটি সঠিক নয়।");
          } else {
            setError(fbError.message || "নিবন্ধন করা সম্ভব হচ্ছে না। অনুগ্রহ করে আবার চেষ্টা করুন।");
          }
        } finally {
          try { sessionStorage.removeItem('staff_registering_email'); } catch (e) {}
        }
      } else {
        // -------------------------------------------------------------
        // USER / COMPANY ADMIN / STAFF LOGIN
        // -------------------------------------------------------------
        const email = identifier.trim().toLowerCase();
        const pass = password.trim();

        try {
          const userCredential = await signInWithEmailAndPassword(auth, email, pass);
          
          const isOwner = email === 'smsagor6980@gmail.com';
          const matchedCompany = companies.find(c => 
            (c.adminEmail && c.adminEmail.toLowerCase().trim() === email) || 
            (c.email && c.email.toLowerCase().trim() === email)
          );

          if (isOwner || matchedCompany) {
            onSetAdminMode(true);
            if (matchedCompany) {
              const compStaff: Staff = {
                id: userCredential.user.uid,
                uid: userCredential.user.uid,
                name: matchedCompany.adminName || matchedCompany.name || 'Company Admin',
                email: email,
                phone: matchedCompany.adminPhone || matchedCompany.phone || '',
                designation: 'Admin',
                roleId: 'admin',
                companyId: matchedCompany.id,
                companyName: matchedCompany.name,
                status: 'active',
                isApproved: true,
                joinedDate: new Date().toISOString()
              };
              onSelectCompany?.(matchedCompany.id);
              onStaffLogin(compStaff);
              try {
                localStorage.setItem('active_company_id', matchedCompany.id);
              } catch (e) {}
            }
          }
        } catch (fbError: any) {
          console.warn("Auth Error Code:", fbError.code);
          
          if (fbError.code === 'auth/user-not-found' || fbError.code === 'auth/invalid-credential' || fbError.code === 'auth/wrong-password') {
            let emailExistsInDb = false;
            let hasRegisteredProfile = false;
            let matchedComp: CompanyBranch | undefined = companies.find(c =>
              (c.adminEmail && c.adminEmail.toLowerCase().trim() === email) ||
              (c.email && c.email.toLowerCase().trim() === email)
            );

            if (!matchedComp && db) {
              try {
                const freshCompSnap = (typeof navigator === 'undefined' || navigator.onLine)
                  ? await getDocsFromServer(collection(db, 'companies'))
                  : await getDocs(collection(db, 'companies'));
                const freshComps = freshCompSnap.docs.map(d => ({ ...d.data(), id: d.id } as CompanyBranch));
                matchedComp = freshComps.find(c =>
                  (c.adminEmail && c.adminEmail.toLowerCase().trim() === email) ||
                  (c.email && c.email.toLowerCase().trim() === email)
                );
              } catch (compCheckErr) {}
            }

            if (db) {
              try {
                const q = query(collection(db, 'staff'), where('email', '==', email));
                const querySnap = await getDocs(q);
                if (!querySnap.empty) {
                  emailExistsInDb = true;
                  hasRegisteredProfile = querySnap.docs.some(doc => {
                    const d = doc.data();
                    return d.uid && d.uid.trim() !== '' && !doc.id.startsWith('STAFF-') && !doc.id.startsWith('USER-');
                  });
                }
              } catch (dbCheckErr) {
                console.warn("Check email in db failed:", dbCheckErr);
              }
            }

            if (matchedComp) {
              setMatchedUnauthCompany(matchedComp);
              setError(`"${matchedComp.name}" ব্রাঞ্চের ইমেইল (${email}) সিস্টেমে রয়েছে। প্রথমবার লগইন হলে বা পাসওয়ার্ড সেট না থাকলে নিচের বাটনে ক্লিক করে পাসওয়ার্ড সেট করুন; অথবা আগে পাসওয়ার্ড দিয়ে থাকলে রিসেট করুন।`);
            } else if (emailExistsInDb && !hasRegisteredProfile) {
              setError("আপনার ইমেইলটি পূর্বে ড্যাশবোর্ডে যোগ করা হয়েছে কিন্তু পাসওয়ার্ড অ্যাকাউন্ট এখনো নিবন্ধিত হয়নি। অনুগ্রহ করে প্রথমে 'স্টাফ নিবন্ধন' ট্যাব থেকে এই ইমেইল দিয়ে পাসওয়ার্ড সেট করে অ্যাকাউন্ট তৈরি করে নিন।");
            } else {
              setError("ইমেইল অথবা পাসওয়ার্ডটি সঠিক নয়। অনুগ্রহ করে আবার যাচাই করুন।");
            }
          } else if (fbError.code === 'auth/wrong-password') {
            setError("ভুল পাসওয়ার্ড। আবার চেষ্টা করুন।");
          } else if (fbError.code === 'auth/invalid-email') {
            setError("ইমেইল ফরম্যাটটি সঠিক নয়।");
          } else if (fbError.code === 'auth/too-many-requests') {
            setError("বেশিবার ভুল ট্রাই করেছেন। কিছুক্ষণ পর আবার চেষ্টা করুন।");
          } else if (fbError.code === 'auth/network-request-failed') {
            setError("ইন্টারনেট সমস্যা। আপনার কানেকশন চেক করুন।");
          } else {
            setError("লগইন করা সম্ভব হচ্ছে না। সঠিক তথ্য প্রদান করুন।");
          }
          setLoading(false);
          return;
        }
      }
    } catch (err: any) {
      console.warn("General Auth Error:", err);
      setError(err.message || "একটি সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।");
    } finally {
      setLoading(false);
    }
  };

  if (currentUser) {
    if (loading || authResolving || isCheckingStaff) {
      return (
        <div className="min-h-screen bg-primary flex items-center justify-center p-4">
          <div className="bg-white rounded-[40px] shadow-2xl w-full max-w-md p-10 text-center space-y-5">
            <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-3xl flex items-center justify-center mx-auto">
              <Loader2 className="animate-spin" size={32} />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-800">অ্যাকাউন্ট যাচাই করা হচ্ছে...</h2>
              <p className="text-xs text-slate-500 font-bold mt-2">
                অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন, আপনার ব্রাঞ্চ ও ড্যাশবোর্ড প্রস্তুত হচ্ছে।
              </p>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-primary flex items-center justify-center p-4">
        <div className="bg-white rounded-[40px] shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-300">
          <div className="bg-primary p-10 text-center text-white">
            <Store size={48} className="mx-auto mb-4" />
            <h1 className="text-3xl font-black uppercase tracking-tight">REST BAZER</h1>
            <p className="text-[10px] opacity-50 font-bold uppercase tracking-[4px] mt-2">Business Solution</p>
          </div>
          <div className="p-8 text-center space-y-6">
            <div className="bg-rose-50 text-rose-600 p-6 rounded-[32px] border border-rose-100 font-bold flex flex-col items-center gap-3">
              <AlertTriangle size={32} />
              <h2 className="text-lg font-black uppercase tracking-tight text-slate-800">
                {pendingApprovalEmail ? 'অ্যাকাউন্ট অনুমোদনের অপেক্ষায়' : 'অ্যাক্সেস অনুমোদিত নয়'}
              </h2>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                {pendingApprovalEmail ? (
                  <>আপনার স্টাফ অ্যাকাউন্ট (<span className="text-primary font-bold">{currentUser.email}</span>) তৈরি রয়েছে, কিন্তু এখনো অ্যাডমিন কর্তৃক অনুমোদিত হয়নি। অনুমোদনের পর পুনরায় লগইন করুন।</>
                ) : (
                  <>আপনি বর্তমানে কাস্টমার হিসেবে লগইন আছেন (<span className="text-primary font-bold">{currentUser.email}</span>)। অ্যাডমিন বা স্টাফ প্যানেল অ্যাক্সেস করার অনুমতি আপনার অ্যাকাউন্টে নেই।</>
                )}
              </p>
            </div>
            <div className="space-y-3">
              <button 
                onClick={async () => {
                  try { localStorage.removeItem('active_company_id'); } catch (e) {}
                  await auth.signOut();
                  setCurrentUser(null);
                }}
                className="w-full bg-primary text-white py-4 rounded-2xl font-black uppercase text-xs shadow-2xl shadow-primary/20 flex justify-center items-center gap-2 active:scale-[0.98] transition-all"
              >
                <LogOut size={16} />
                লগআউট করে স্টাফ বা কোম্পানি লগইন পেজে যান
              </button>
              <button 
                onClick={onSwitchToShop}
                className="w-full bg-slate-100 text-slate-600 py-4 rounded-2xl font-black uppercase text-xs flex justify-center items-center gap-2 hover:bg-slate-200 transition-all"
              >
                <ShoppingBag size={18} />
                সরাসরি শপে যান
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-primary flex items-center justify-center p-4">
      <div className={`bg-white rounded-[40px] shadow-2xl w-full transition-all duration-300 overflow-hidden animate-in fade-in zoom-in duration-300 border border-slate-100 ${authMode === 'register_company' ? 'max-w-2xl' : 'max-w-lg'}`}>
        <div 
          className="p-8 sm:p-10 text-center text-white relative transition-colors duration-300"
          style={{ backgroundColor: authMode === 'register_company' ? companyHeaderBg : (targetCompany?.headerBgColor || '#1e1e5f') }}
        >
          {targetCompany?.logoUrl && authMode !== 'register_company' ? (
            <div className="w-16 h-16 rounded-2xl bg-white p-1 mx-auto mb-3 shadow-lg flex items-center justify-center overflow-hidden">
              <img src={targetCompany.logoUrl} alt={targetCompany.name} className="w-full h-full object-contain rounded-xl" />
            </div>
          ) : (
            <Store size={44} className="mx-auto mb-3 text-amber-300" />
          )}
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight" style={{ color: targetCompany?.headerTextColor || '#ffffff' }}>
            {authMode === 'register_company' ? (companyName.trim() || 'REST BAZER - NEW COMPANY') : (targetCompany ? targetCompany.name : 'REST BAZER')}
          </h1>
          <p className="text-[10px] font-black uppercase tracking-[3px] mt-1" style={{ color: targetCompany?.headerSubtitleColor || '#fcd34d' }}>
            {authMode === 'register_company' ? (companyTagline || 'অফিসিয়াল কোম্পানি সাইন-আপ ও অনবোর্ডিং') : (targetCompany ? (targetCompany.headerSubtitle || targetCompany.tagline || 'অফিসিয়াল কোম্পানি পোর্টাল') : 'Multi-Company & Inventory ERP')}
          </p>
          {targetCompany && authMode !== 'register_company' && (
            <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 bg-white/15 backdrop-blur-xs rounded-full text-[10px] font-black tracking-wider text-white border border-white/20">
              <Building2 size={12} className="text-amber-300" />
              <span>কোম্পানি কোড: {targetCompany.code || 'CMP'}</span>
            </div>
          )}
        </div>

        {/* 3 Main Mode Tabs: Login, Staff Register, Register New Company */}
        <div className="grid grid-cols-3 bg-slate-100 border-b border-slate-200 text-center">
          <button 
            type="button"
            className={`py-3.5 px-2 font-black text-[11px] uppercase tracking-wider transition-all ${authMode === 'login' ? 'bg-white text-primary border-t-4 border-primary shadow-xs' : 'text-slate-500 hover:text-slate-800'}`} 
            onClick={() => { setAuthMode('login'); setError(''); setSuccess(''); setResetSentMsg(''); setMatchedUnauthCompany(null); }}
          >
            লগইন
          </button>
          <button 
            type="button"
            className={`py-3.5 px-2 font-black text-[11px] uppercase tracking-wider transition-all ${authMode === 'register' ? 'bg-white text-primary border-t-4 border-primary shadow-xs' : 'text-slate-500 hover:text-slate-800'}`} 
            onClick={() => { setAuthMode('register'); setError(''); setSuccess(''); setResetSentMsg(''); setMatchedUnauthCompany(null); }}
          >
            স্টাফ নিবন্ধন
          </button>
          <button 
            type="button"
            className={`py-3.5 px-2 font-black text-[11px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${authMode === 'register_company' ? 'bg-white text-indigo-600 border-t-4 border-indigo-600 shadow-xs' : 'text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100'}`} 
            onClick={() => { setAuthMode('register_company'); setError(''); setSuccess(''); setResetSentMsg(''); setMatchedUnauthCompany(null); }}
          >
            <Sparkles size={12} className="text-indigo-600 animate-pulse" />
            নতুন কোম্পানি
          </button>
        </div>

        <div className="p-6 sm:p-8">
          {/* Company Signup Top Bar with "Open in New Tab" and "Copy Link" */}
          {authMode === 'register_company' && (
            <div className="mb-5 p-3.5 bg-gradient-to-r from-indigo-50 to-blue-50/60 border border-indigo-100/90 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Building2 size={16} />
                </div>
                <div>
                  <div className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                    <span>নতুন কোম্পানি সাইন-আপ পোর্টাল</span>
                    <span className="text-[9px] px-1.5 py-0.2 bg-indigo-200/80 text-indigo-800 rounded font-bold">New Tab Ready</span>
                  </div>
                  <div className="text-[10px] text-slate-500 font-medium">নির্ধারিত ট্যাবে ধাপে ধাপে তথ্য পূরণ করুন</div>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <a
                  href="?mode=register_company"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-all hover:scale-102 active:scale-98"
                  title="ব্রাউজারের নতুন ট্যাবে সাইন আপ পোর্টাল খুলুন"
                >
                  <ExternalLink size={13} className="text-indigo-600" />
                  <span>নতুন ট্যাবে খুলুন ↗</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopySignupLink}
                  className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-1 shadow-2xs transition-all"
                  title="সাইন আপ লিংক কপি করুন"
                >
                  {copiedLink ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                  <span className="text-[11px]">{copiedLink ? 'কপি হয়েছে' : 'লিংক'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Company Signup Sub-Tabs (৫ টি সুবিন্যস্ত ট্যাব) */}
          {authMode === 'register_company' && (
            <div className="mb-6 space-y-2">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 bg-slate-100 p-1.5 rounded-2xl border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setCompanyStep('info')}
                  className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition-all ${companyStep === 'info' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'}`}
                >
                  <Building2 size={12} />
                  <span>১. প্রতিষ্ঠান</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCompanyStep('contact')}
                  className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition-all ${companyStep === 'contact' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'}`}
                >
                  <MapPin size={12} />
                  <span>২. যোগাযোগ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCompanyStep('admin')}
                  className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition-all ${companyStep === 'admin' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'}`}
                >
                  <User size={12} />
                  <span>৩. অ্যাডমিন</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCompanyStep('billing')}
                  className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition-all ${companyStep === 'billing' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'}`}
                >
                  <CreditCard size={12} />
                  <span>৪. বিলিং প্ল্যান</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCompanyStep('theme')}
                  className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition-all ${companyStep === 'theme' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'}`}
                >
                  <Palette size={12} />
                  <span>৫. প্রিভিউ</span>
                </button>
              </div>

              {/* Progress Indicator */}
              <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                <div 
                  className="bg-indigo-600 h-full transition-all duration-300 rounded-full"
                  style={{
                    width: companyStep === 'info' ? '20%' : companyStep === 'contact' ? '40%' : companyStep === 'admin' ? '60%' : companyStep === 'billing' ? '80%' : '100%'
                  }}
                />
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {success && (
              <div className="bg-emerald-50 text-emerald-700 p-4 rounded-2xl text-xs flex gap-3 border border-emerald-200 font-bold items-start leading-relaxed">
                <CheckCircle size={20} className="shrink-0 text-emerald-600 mt-0.5" /> 
                <span>{success}</span>
              </div>
            )}
            {resetSentMsg && (
              <div className="bg-emerald-50 text-emerald-700 p-4 rounded-2xl text-xs flex gap-3 border border-emerald-200 font-bold items-start leading-relaxed">
                <CheckCircle size={20} className="shrink-0 text-emerald-600 mt-0.5" /> 
                <span>{resetSentMsg}</span>
              </div>
            )}
            {error && (
              <div className="bg-rose-50 text-rose-600 p-4 rounded-2xl text-xs border border-rose-200 font-bold space-y-3 leading-relaxed">
                <div className="flex gap-3 items-start">
                  <AlertTriangle size={20} className="shrink-0 text-rose-500 mt-0.5" /> 
                  <span>{error}</span>
                </div>
                {authMode !== 'register_company' && (
                  <div className="flex flex-wrap gap-2 pl-8">
                    {authMode === 'login' && matchedUnauthCompany && (
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('register');
                          setSelectedBranchId(matchedUnauthCompany.id);
                          setName(matchedUnauthCompany.adminName || matchedUnauthCompany.name || '');
                          setPhone(matchedUnauthCompany.adminPhone || matchedUnauthCompany.phone || '');
                          setPassword('');
                          setError('');
                          setMatchedUnauthCompany(null);
                        }}
                        className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[11px] font-black transition-all shadow-xs"
                      >
                        প্রথমবার পাসওয়ার্ড সেট / সক্রিয় করুন
                      </button>
                    )}
                    {identifier.trim().includes('@') && (
                      <button
                        type="button"
                        disabled={resetLoading}
                        onClick={handleSendResetEmail}
                        className="px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-rose-200 rounded-xl text-[11px] font-black transition-all"
                      >
                        {resetLoading ? 'পাঠানো হচ্ছে...' : 'পাসওয়ার্ড ভুলে গেছেন? রিসেট ইমেইল পাঠান'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            
            {/* ======================================================= */}
            {/* 1. NEW COMPANY REGISTRATION MULTI-TAB FORM              */}
            {/* ======================================================= */}
            {authMode === 'register_company' && (
              <div className="space-y-4 animate-in fade-in duration-200">
                {/* TAB 1: COMPANY PROFILE & INFO */}
                {companyStep === 'info' && (
                  <div className="space-y-3.5 animate-in fade-in">
                    <div className="p-3 bg-indigo-50/80 border border-indigo-100 rounded-2xl text-xs text-indigo-900 font-bold flex items-center gap-2">
                      <Building2 size={18} className="text-indigo-600 shrink-0" />
                      <span>ধাপ ১: আপনার কোম্পানি বা শপের প্রাথমিক পরিচিতি লিখুন</span>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">কোম্পানি / প্রতিষ্ঠানের নাম *</label>
                      <div className="relative">
                        <Building2 className="absolute left-4 top-3.5 text-slate-400" size={17} />
                        <input 
                          type="text" 
                          required 
                          className="w-full border border-slate-200 rounded-xl pl-11 pr-4 py-3 text-xs bg-slate-50 font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white" 
                          placeholder="যেমন: আরএফএল ট্রেডিং, রহিম এন্টারপ্রাইজ" 
                          value={companyName} 
                          onChange={e => {
                            setCompanyName(e.target.value);
                            if (!companyInvoicePrefix) {
                              const clean = e.target.value.trim().replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase();
                              if (clean) setCompanyInvoicePrefix(`INV-${clean}-`);
                            }
                          }} 
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">স্লোগান / ব্যবসার ট্যাগলাইন</label>
                      <div className="relative">
                        <FileText className="absolute left-4 top-3.5 text-slate-400" size={17} />
                        <input 
                          type="text" 
                          className="w-full border border-slate-200 rounded-xl pl-11 pr-4 py-3 text-xs bg-slate-50 font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white" 
                          placeholder="যেমন: পাইকারি ও খুচরা বিক্রেতা" 
                          value={companyTagline} 
                          onChange={e => setCompanyTagline(e.target.value)} 
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 flex items-center justify-between">
                        <span>ইনভয়েস প্রিফিক্স কোড</span>
                        <span className="text-[10px] text-slate-400 font-mono">যেমন: INV-RFL-</span>
                      </label>
                      <div className="relative">
                        <FileText className="absolute left-4 top-3.5 text-slate-400" size={17} />
                        <input 
                          type="text" 
                          className="w-full border border-slate-200 rounded-xl pl-11 pr-4 py-3 text-xs bg-slate-50 font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white font-mono" 
                          placeholder={`INV-${cleanCodePreview}-`} 
                          value={companyInvoicePrefix} 
                          onChange={e => setCompanyInvoicePrefix(e.target.value)} 
                        />
                      </div>
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!companyName.trim()) {
                            setError("অনুগ্রহ করে কোম্পানির নাম পূরণ করুন।");
                            return;
                          }
                          setError('');
                          setCompanyStep('contact');
                        }}
                        className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all shadow-md shadow-indigo-600/20"
                      >
                        <span>পরবর্তী ধাপ: যোগাযোগ ও ব্রাঞ্চ</span>
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 2: CONTACT & LOCATION */}
                {companyStep === 'contact' && (
                  <div className="space-y-3.5 animate-in fade-in">
                    <div className="p-3 bg-emerald-50/80 border border-emerald-100 rounded-2xl text-xs text-emerald-900 font-bold flex items-center gap-2">
                      <MapPin size={18} className="text-emerald-600 shrink-0" />
                      <span>ধাপ ২: যোগাযোগ নম্বর, ঠিকানা ও কারেন্সি কনফিগার করুন</span>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">অফিসিয়াল মোবাইল নম্বর *</label>
                      <div className="relative">
                        <Phone className="absolute left-4 top-3.5 text-slate-400" size={17} />
                        <input 
                          type="tel" 
                          required 
                          className="w-full border border-slate-200 rounded-xl pl-11 pr-4 py-3 text-xs bg-slate-50 font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white" 
                          placeholder="017XXXXXXXX" 
                          value={companyPhone} 
                          onChange={e => setCompanyPhone(e.target.value)} 
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">ঠিকানা ও লোকেশন</label>
                      <div className="relative">
                        <MapPin className="absolute left-4 top-3.5 text-slate-400" size={17} />
                        <input 
                          type="text" 
                          className="w-full border border-slate-200 rounded-xl pl-11 pr-4 py-3 text-xs bg-slate-50 font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white" 
                          placeholder="দোকান নং / বাজার / থানা / জেলা" 
                          value={companyAddress} 
                          onChange={e => setCompanyAddress(e.target.value)} 
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">ডিফল্ট কারেন্সি চিহ্ন</label>
                      <div className="relative">
                        <Coins className="absolute left-4 top-3.5 text-slate-400" size={17} />
                        <select
                          value={companyCurrency}
                          onChange={e => setCompanyCurrency(e.target.value)}
                          className="w-full border border-slate-200 rounded-xl pl-11 pr-4 py-3 text-xs bg-slate-50 font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white"
                        >
                          <option value="৳">৳ (BDT - বাংলাদেশি টাকা)</option>
                          <option value="$">$ (USD - ডলার)</option>
                          <option value="₹">₹ (INR - রুপি)</option>
                          <option value="€">€ (EUR - ইউরো)</option>
                          <option value="£">£ (GBP - পাউন্ড)</option>
                          <option value="SAR">SAR (সৌদি রিয়াল)</option>
                          <option value="AED">AED (ইউএই দিরহাম)</option>
                        </select>
                      </div>
                    </div>

                    <div className="pt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCompanyStep('info')}
                        className="w-1/3 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black flex items-center justify-center gap-1 transition-all"
                      >
                        <ChevronLeft size={15} />
                        <span>আগের ধাপ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!companyPhone.trim()) {
                            setError("অনুগ্রহ করে মোবাইল নম্বরটি দিন।");
                            return;
                          }
                          setError('');
                          setCompanyStep('admin');
                        }}
                        className="w-2/3 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all shadow-md shadow-indigo-600/20"
                      >
                        <span>পরবর্তী ধাপ: অ্যাডমিন একাউন্ট</span>
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 3: ADMIN ACCOUNT & PASSWORD */}
                {companyStep === 'admin' && (
                  <div className="space-y-3.5 animate-in fade-in">
                    <div className="p-3 bg-violet-50/80 border border-violet-100 rounded-2xl text-xs text-violet-900 font-bold flex items-center gap-2">
                      <User size={18} className="text-violet-600 shrink-0" />
                      <span>ধাপ ৩: কোম্পানির মালিক বা অ্যাডমিনের লগইন তথ্য নির্ধারণ করুন</span>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">মালিক / প্রতিনিধির নাম *</label>
                      <div className="relative">
                        <User className="absolute left-4 top-3.5 text-slate-400" size={17} />
                        <input 
                          type="text" 
                          required 
                          className="w-full border border-slate-200 rounded-xl pl-11 pr-4 py-3 text-xs bg-slate-50 font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white" 
                          placeholder="আপনার পূর্ণ নাম" 
                          value={companyOwnerName} 
                          onChange={e => setCompanyOwnerName(e.target.value)} 
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">কোম্পানি অ্যাডমিন লগইন ইমেইল *</label>
                      <div className="relative">
                        <Mail className="absolute left-4 top-3.5 text-slate-400" size={17} />
                        <input 
                          type="email" 
                          required 
                          className="w-full border border-slate-200 rounded-xl pl-11 pr-4 py-3 text-xs bg-slate-50 font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white" 
                          placeholder="admin@company.com" 
                          value={companyEmail} 
                          onChange={e => setCompanyEmail(e.target.value)} 
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-700">লগইন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *</label>
                        <div className="relative">
                          <Lock className="absolute left-4 top-3.5 text-slate-400" size={17} />
                          <input 
                            type={showPassword ? "text" : "password"} 
                            required 
                            className="w-full border border-slate-200 rounded-xl pl-11 pr-10 py-3 text-xs bg-slate-50 font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white" 
                            placeholder="পাসওয়ার্ড লিখুন" 
                            value={companyPassword} 
                            onChange={e => setCompanyPassword(e.target.value)} 
                          />
                          <button 
                            type="button" 
                            onClick={() => setShowPassword(!showPassword)} 
                            className="absolute right-3 top-3 text-slate-400 hover:text-indigo-600 transition-colors"
                          >
                            {showPassword ? <EyeOff size={16}/> : <Eye size={16}/>}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-700">পাসওয়ার্ড নিশ্চিত করুন</label>
                        <div className="relative">
                          <Lock className="absolute left-4 top-3.5 text-slate-400" size={17} />
                          <input 
                            type={showPassword ? "text" : "password"} 
                            className="w-full border border-slate-200 rounded-xl pl-11 pr-4 py-3 text-xs bg-slate-50 font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white" 
                            placeholder="পুনরায় পাসওয়ার্ড লিখুন" 
                            value={companyConfirmPassword} 
                            onChange={e => setCompanyConfirmPassword(e.target.value)} 
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCompanyStep('contact')}
                        className="w-1/3 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black flex items-center justify-center gap-1 transition-all"
                      >
                        <ChevronLeft size={15} />
                        <span>আগের ধাপ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!companyEmail.trim()) {
                            setError("অনুগ্রহ করে লগইন ইমেইল লিখুন।");
                            return;
                          }
                          if (companyPassword.length < 6) {
                            setError("পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।");
                            return;
                          }
                          if (companyConfirmPassword && companyPassword !== companyConfirmPassword.trim()) {
                            setError("কনফার্ম পাসওয়ার্ডটি মেলেনি।");
                            return;
                          }
                          setError('');
                          setCompanyStep('billing');
                        }}
                        className="w-2/3 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all shadow-md shadow-indigo-600/20"
                      >
                        <span>পরবর্তী ধাপ: বিলিং প্ল্যান</span>
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 4: BILLING MODEL & SUBSCRIPTION */}
                {companyStep === 'billing' && (
                  <div className="space-y-4 animate-in fade-in">
                    <div className="p-3 bg-emerald-50/80 border border-emerald-100 rounded-2xl text-xs text-emerald-900 font-bold flex items-center gap-2">
                      <CreditCard size={18} className="text-emerald-600 shrink-0" />
                      <span>ধাপ ৪: আপনার কোম্পানির সাবস্ক্রিপশন বা কমিশন পলিসি নির্বাচন করুন</span>
                    </div>

                    <div className="space-y-3">
                      {/* Plan 1: 14-day Free Trial */}
                      <div
                        onClick={() => setCompanyBillingType('trial')}
                        className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${companyBillingType === 'trial' ? 'border-emerald-600 bg-emerald-50/50 shadow-sm' : 'border-slate-200 hover:border-slate-300'}`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="w-4 h-4 rounded-full border-2 flex items-center justify-center border-emerald-600">
                              {companyBillingType === 'trial' && <span className="w-2 h-2 rounded-full bg-emerald-600" />}
                            </span>
                            <span className="text-xs font-black text-slate-900">🎁 ১৪ দিনের প্রিমিয়াম ফ্রি ট্রায়াল</span>
                          </div>
                          <span className="text-[10px] bg-emerald-100 text-emerald-800 font-black px-2.5 py-0.5 rounded-full">
                            সম্পূর্ণ বিনামূল্যে (৳০)
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 font-medium mt-1.5 ml-6 leading-relaxed">
                          কোনো প্রাথমিক চার্জ ছাড়াই ১৪ দিন পূর্ণ পিওএস, সেলস, বারকোড ও ইনভেন্টরি ফিচার উপভোগ করুন। ট্রায়াল শেষে রিনিউ বা প্ল্যান পরিবর্তন করতে পারবেন।
                        </p>
                      </div>

                      {/* Plan 2: Starter Monthly */}
                      <div
                        onClick={() => setCompanyBillingType('monthly')}
                        className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${companyBillingType === 'monthly' ? 'border-indigo-600 bg-indigo-50/50 shadow-sm' : 'border-slate-200 hover:border-slate-300'}`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="w-4 h-4 rounded-full border-2 flex items-center justify-center border-indigo-600">
                              {companyBillingType === 'monthly' && <span className="w-2 h-2 rounded-full bg-indigo-600" />}
                            </span>
                            <span className="text-xs font-black text-slate-900">💎 স্টার্টার মাসিক সাবস্ক্রিপশন</span>
                          </div>
                          <span className="text-[10px] bg-indigo-100 text-indigo-800 font-black px-2.5 py-0.5 rounded-full">
                            ৳১,০০০ / মাস
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 font-medium mt-1.5 ml-6 leading-relaxed">
                          আনলিমিটেড প্রোডাক্ট ও সেলস ট্র্যাকিং, ক্লাউড ব্যাকআপ এবং ফুল পিওএস ফিচার প্রতি মাসে নির্দিষ্ট ফি দিয়ে ব্যবহার করুন।
                        </p>
                      </div>

                      {/* Plan 3: Sales Commission */}
                      <div
                        onClick={() => setCompanyBillingType('commission')}
                        className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${companyBillingType === 'commission' ? 'border-purple-600 bg-purple-50/50 shadow-sm' : 'border-slate-200 hover:border-slate-300'}`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="w-4 h-4 rounded-full border-2 flex items-center justify-center border-purple-600">
                              {companyBillingType === 'commission' && <span className="w-2 h-2 rounded-full bg-purple-600" />}
                            </span>
                            <span className="text-xs font-black text-slate-900">🏷️ সেলস কমিশন ভিত্তিক মডেল</span>
                          </div>
                          <span className="text-[10px] bg-purple-100 text-purple-800 font-black px-2.5 py-0.5 rounded-full">
                            বিক্রির উপর ২% কমিশন
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 font-medium mt-1.5 ml-6 leading-relaxed">
                          মাসিক কোনো ফিক্সড সাবস্ক্রিপশন ফি নেই। পণ্য বিক্রি হলে বিক্রয়মূল্যের উপর মাত্র ২% কমিশন হিসেবে ধার্য হবে।
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCompanyStep('admin')}
                        className="w-1/3 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black flex items-center justify-center gap-1 transition-all"
                      >
                        <ChevronLeft size={15} />
                        <span>আগের ধাপ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCompanyStep('theme')}
                        className="w-2/3 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all shadow-md shadow-indigo-600/20"
                      >
                        <span>পরবর্তী ধাপ: থিম ও প্রিভিউ</span>
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 5: THEME & LIVE PREVIEW */}
                {companyStep === 'theme' && (
                  <div className="space-y-4 animate-in fade-in">
                    <div className="p-3 bg-amber-50/80 border border-amber-100 rounded-2xl text-xs text-amber-900 font-bold flex items-center gap-2">
                      <Palette size={18} className="text-amber-600 shrink-0" />
                      <span>ধাপ ৫: কোম্পানির হেডার থিম কালার পছন্দ করুন ও লাইভ প্রিভিউ দেখুন</span>
                    </div>

                    {/* Color Theme Selector */}
                    <div className="space-y-2">
                      <label className="text-[11px] font-bold text-slate-700">হেডার কালার প্রিসেট</label>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {[
                          { id: '#1e1e5f', name: 'ডিপ নেভি', bg: '#1e1e5f' },
                          { id: '#064e3b', name: 'এমারেল্ড', bg: '#064e3b' },
                          { id: '#431407', name: 'চকলেট', bg: '#431407' },
                          { id: '#3b0764', name: 'পার্পল', bg: '#3b0764' },
                          { id: '#0f172a', name: 'মিডনাইট', bg: '#0f172a' },
                          { id: '#701a75', name: 'ম্যাজেন্টা', bg: '#701a75' },
                        ].map(theme => (
                          <button
                            key={theme.id}
                            type="button"
                            onClick={() => setCompanyHeaderBg(theme.id)}
                            style={{ backgroundColor: theme.bg }}
                            className={`h-11 rounded-xl text-white text-[10px] font-bold flex flex-col items-center justify-center transition-all border-2 ${companyHeaderBg === theme.id ? 'border-amber-400 scale-105 shadow-md' : 'border-transparent opacity-85 hover:opacity-100'}`}
                          >
                            <span>{theme.name}</span>
                            {companyHeaderBg === theme.id && <Check size={12} className="text-amber-300 mt-0.5" />}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Live Preview Card */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-bold text-slate-700">লাইভ পোর্টাল কার্ড প্রিভিউ:</span>
                      <div 
                        style={{ backgroundColor: companyHeaderBg }} 
                        className="p-5 rounded-2xl text-white shadow-md border border-white/10 relative overflow-hidden transition-colors duration-300"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center font-black text-amber-300 text-sm shrink-0 border border-white/20">
                              {cleanCodePreview}
                            </div>
                            <div className="min-w-0">
                              <h3 className="text-base font-black truncate">{companyName || 'আপনার কোম্পানির নাম'}</h3>
                              <p className="text-[11px] text-amber-300 font-medium truncate">{companyTagline || 'অফিসিয়াল ব্রাঞ্চ পোর্টাল'}</p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-bold">
                              কোড: {cleanCodePreview}-101
                            </span>
                          </div>
                        </div>

                        <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-2 gap-2 text-[10px]">
                          <div>
                            <span className="text-white/60 block">মালিক / এডমিন:</span>
                            <span className="font-bold text-white truncate block">{companyOwnerName || 'নাম লিখা হয়নি'}</span>
                          </div>
                          <div>
                            <span className="text-white/60 block">ইনভয়েস প্রিফিক্স:</span>
                            <span className="font-mono font-bold text-amber-300 truncate block">{companyInvoicePrefix || `INV-${cleanCodePreview}-`}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCompanyStep('billing')}
                        className="w-1/3 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black flex items-center justify-center gap-1 transition-all"
                      >
                        <ChevronLeft size={15} />
                        <span>আগের ধাপ</span>
                      </button>
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-2/3 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 active:scale-[0.98] transition-all"
                      >
                        {loading ? <Loader2 className="animate-spin" size={17} /> : <Sparkles size={16} />}
                        <span>🎉 কোম্পানি তৈরি ও সক্রিয় করুন</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ======================================================= */}
            {/* 2. LOGIN OR STAFF REGISTER FORM                         */}
            {/* ======================================================= */}
            {authMode !== 'register_company' && (
              <div className="space-y-3.5">
                {targetCompany && (
                  <div className="bg-indigo-50/80 border border-indigo-100 rounded-2xl p-3 flex items-center justify-between text-xs text-indigo-950 gap-2">
                    <div className="flex items-center gap-2">
                      <Building2 size={16} className="text-indigo-600 shrink-0" />
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold">{targetCompany.name}</span>
                          {(targetCompany.status === 'inactive' || targetCompany.subscriptionPlan?.status === 'suspended') && (
                            <span className="px-1.5 py-0.5 bg-rose-100 text-rose-700 text-[9px] font-black rounded">সাময়িক বন্ধ</span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500 block">লগইন করলে সরাসরি এই কোম্পানির ডেটা দেখতে পারবেন</span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 bg-white text-indigo-700 text-[10px] font-bold rounded-lg border border-indigo-200 shadow-2xs shrink-0">
                      {targetCompany.code || 'CMP'}
                    </span>
                  </div>
                )}

                {authMode === 'register' && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">আপনার নাম *</label>
                    <input 
                      type="text" 
                      required 
                      className="w-full border border-slate-200 rounded-xl p-3.5 text-xs bg-slate-50 font-bold outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary focus:bg-white" 
                      placeholder="পূর্ণ নাম লিখুন" 
                      value={name} 
                      onChange={e => setName(e.target.value)} 
                    />
                  </div>
                )}
                
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">ইমেইল ঠিকানা *</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-3.5 text-slate-400" size={17} />
                    <input 
                      type="email" 
                      required 
                      className="w-full border border-slate-200 rounded-xl pl-11 pr-4 py-3.5 text-xs bg-slate-50 font-bold outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary focus:bg-white" 
                      placeholder="example@mail.com" 
                      value={identifier} 
                      onChange={e => setIdentifier(e.target.value)} 
                    />
                  </div>
                </div>
                
                {authMode === 'register' && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">ফোন নম্বর *</label>
                      <div className="relative">
                        <Phone className="absolute left-4 top-3.5 text-slate-400" size={17} />
                        <input 
                          type="tel" 
                          required 
                          className="w-full border border-slate-200 rounded-xl pl-11 pr-4 py-3.5 text-xs bg-slate-50 font-bold outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary focus:bg-white" 
                          placeholder="017XXXXXXXX" 
                          value={phone} 
                          onChange={e => setPhone(e.target.value)} 
                        />
                      </div>
                    </div>

                    {companies.length > 0 && (
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-700">কোম্পানি / ব্রাঞ্চ নির্ধারণ করুন</label>
                        <select
                          value={urlCompanyParam && targetCompany ? targetCompany.id : selectedBranchId}
                          disabled={Boolean(urlCompanyParam && targetCompany)}
                          onChange={e => setSelectedBranchId(e.target.value)}
                          className="w-full border border-slate-200 rounded-xl p-3.5 text-xs bg-slate-50 font-bold outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary focus:bg-white disabled:opacity-75 disabled:cursor-not-allowed"
                        >
                          <option value="">-- কোম্পানি নির্বাচন করুন (ঐচ্ছিক) --</option>
                          {companies.map(c => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.code || 'BR'})
                            </option>
                          ))}
                        </select>
                        {urlCompanyParam && targetCompany && (
                          <p className="text-[10px] text-indigo-600 font-bold">লিংক অনুযায়ী "{targetCompany.name}" নির্ধারিত রয়েছে।</p>
                        )}
                      </div>
                    )}
                  </>
                )}

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-700">পাসওয়ার্ড *</label>
                    {authMode === 'login' && (
                      <button
                        type="button"
                        disabled={resetLoading}
                        onClick={handleSendResetEmail}
                        className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 hover:underline"
                      >
                        পাসওয়ার্ড ভুলে গেছেন?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-4 top-3.5 text-slate-400" size={17} />
                    <input 
                      type={showPassword ? "text" : "password"} 
                      required 
                      className="w-full border border-slate-200 rounded-xl pl-11 pr-11 py-3.5 text-xs bg-slate-50 font-bold outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary focus:bg-white" 
                      placeholder="পাসওয়ার্ড লিখুন" 
                      value={password} 
                      onChange={e => setPassword(e.target.value)} 
                    />
                    <button 
                      type="button" 
                      onClick={() => setShowPassword(!showPassword)} 
                      className="absolute right-3.5 top-3.5 text-slate-400 hover:text-primary transition-colors"
                    >
                      {showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {authMode !== 'register_company' && (
              <button 
                type="submit" 
                disabled={loading} 
                className="w-full text-white py-4 rounded-2xl font-black uppercase text-xs shadow-xl flex justify-center items-center gap-2 active:scale-[0.98] transition-all mt-4 bg-primary hover:bg-primary/90 shadow-primary/25"
              >
                {loading ? (
                  <Loader2 className="animate-spin" size={18}/>
                ) : authMode === 'login' ? (
                  <>লগইন করুন <ArrowRight size={15} /></>
                ) : (
                  <>স্টাফ হিসেবে নিবন্ধন করুন</>
                )}
              </button>
            )}

            <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
              <button 
                type="button"
                onClick={onSwitchToShop}
                className="w-full bg-slate-100 text-slate-600 py-3.5 rounded-2xl font-black uppercase text-xs flex justify-center items-center gap-2 hover:bg-slate-200 transition-all"
              >
                <ShoppingBag size={16} />
                সরাসরি অনলাইন শপে যান
              </button>
            </div>

            {/* Helpful Guide / instructions */}
            <div className="mt-4 p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-[11px] leading-relaxed space-y-2 text-slate-600 font-medium text-left">
              <p className="font-black text-slate-800 uppercase tracking-wider text-[10px] flex items-center gap-1.5 mb-1 text-primary">
                <ShieldCheck size={14} /> নির্দেশাবলী / Instructions:
              </p>
              <p>
                🏢 <strong className="text-indigo-900">নতুন কোম্পানি:</strong> উপরের <strong>"নতুন কোম্পানি"</strong> ট্যাবে ক্লিক করে আপনার কোম্পানির নাম ও তথ্য দিয়ে সরাসরি অ্যাকাউন্ট খুলে নিন। আপনি আপনার কোম্পানির সম্পূর্ণ ডেটা ও অ্যাডমিন নিয়ন্ত্রণ পাবেন।
              </p>
              <p>
                🔑 <strong className="text-slate-800">মালিক / এডমিন:</strong> যেকোনো কোম্পানি এডমিন তার নির্ধারিত ইমেইল ও পাসওয়ার্ড দিয়ে সরাসরি লগইন করে নিজের ব্রাঞ্চ পরিচালনা করতে পারবেন।
              </p>
            </div>
            
            {!isOnline && (
              <p className="text-[10px] text-center text-rose-500 font-black uppercase mt-4 tracking-widest">You are currently offline</p>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};

export default Auth;