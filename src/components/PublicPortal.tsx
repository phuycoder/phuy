import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  ChevronRight,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Flag,
  Heart,
  Image as ImageIcon,
  LogIn,
  Mail,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Sun,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { ContestItem, PortalPayload, PostItem } from '../types';
import { apiFetch } from '../utils/api';
import { triggerSampleDocumentDownload } from '../utils/defaultPortalData';
import { PWAInstallButton } from '../utils/pwa';
import { Modal, QrCodeImage, useToast } from './SharedUI';

type PublicPage =
  | 'home'
  | 'news'
  | 'announcements'
  | 'emulation'
  | 'schedule'
  | 'about'
  | 'library'
  | 'lookup'
  | 'forms'
  | 'tests'
  | 'wishes'
  | 'verify';

export const PublicPortal: React.FC<{
  data: PortalPayload | null;
  loading: boolean;
  darkMode: boolean;
  onToggleDark: () => void;
  onOpenLogin: () => void;
  onRefresh: () => void;
}> = ({ data, loading, darkMode, onToggleDark, onOpenLogin, onRefresh }) => {
  const { notify } = useToast();
  const [page, setPage] = useState<PublicPage>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // News & Announcements state
  const [newsSearch, setNewsSearch] = useState('');
  const [newsCategory, setNewsCategory] = useState('Tất cả');
  const [readingPost, setReadingPost] = useState<{
    post: PostItem;
    related: PostItem[];
  } | null>(null);

  // Schedule state
  const [scheduleRange, setScheduleRange] = useState<'all' | 'week' | 'month'>('all');

  // Emulation filter state
  const [emuGradeFilter, setEmuGradeFilter] = useState<'all' | number>('all');

  // Contest lookup & registration
  const [lookupContestId, setLookupContestId] = useState<number>(0);
  const [lookupSbd, setLookupSbd] = useState('');
  const [lookupCode, setLookupCode] = useState('');
  const [lookupResult, setLookupResult] = useState<{
    contestTitle: string;
    candidate: {
      sbd: string;
      full_name: string;
      unit_name: string;
      group_name: string;
      room_name: string;
      prize: string;
      final_rank: number | null;
      final_score: number | null;
      appeal_note: string;
    };
    roundScores: Array<{ roundName: string; totalScore: number; comment: string }>;
  } | null>(null);
  const [regContest, setRegContest] = useState<ContestItem | null>(null);
  const [regName, setRegName] = useState('');
  const [regUnit, setRegUnit] = useState('');
  const [regStudentCode, setRegStudentCode] = useState('');

  // Form / Survey modal
  const [activeForm, setActiveForm] = useState<{
    title: string;
    share_code: string;
    is_anonymous: number;
    fields: Array<{ id: string; label: string; type: string; required?: boolean; options?: string[] }>;
  } | null>(null);
  const [formResponderName, setFormResponderName] = useState('');
  const [formResponderUnit, setFormResponderUnit] = useState('');
  const [formAnswers, setFormAnswers] = useState<Record<string, string | string[]>>({});

  // Online Test state
  const [activeTest, setActiveTest] = useState<{
    title: string;
    testCode: string;
    durationMinutes: number;
    questions: Array<{ id: string; type: string; prompt: string; options: string[]; points: number }>;
  } | null>(null);
  const [testStudentCode, setTestStudentCode] = useState('');
  const [testStudentName, setTestStudentName] = useState('');
  const [testUnitName, setTestUnitName] = useState('');
  const [testAnswers, setTestAnswers] = useState<Record<string, string>>({});
  const [testOutcome, setTestOutcome] = useState<string | null>(null);

  // Congress Wishes
  const [wishName, setWishName] = useState('');
  const [wishUnit, setWishUnit] = useState('');
  const [wishMsg, setWishMsg] = useState('');
  const [approvedWishes, setApprovedWishes] = useState<
    Array<{ id: number; sender_name: string; sender_unit: string; message: string }>
  >([]);

  // Certificate verification
  const [certCode, setCertCode] = useState('CN-HG-2026-001');
  const [certResult, setCertResult] = useState<{
    valid: boolean;
    certificate?: {
      cert_type: string;
      recipient_name: string;
      recipient_unit: string;
      achievement_title: string;
      issued_date: string;
      verify_code: string;
      is_revoked: number;
    };
  } | null>(null);

  // Suggestion box
  const [sugCategory, setSugCategory] = useState('Đề xuất hoạt động');
  const [sugAnon, setSugAnon] = useState(true);
  const [sugName, setSugName] = useState('');
  const [sugUnit, setSugUnit] = useState('');
  const [sugContent, setSugContent] = useState('');

  const settings = data?.settings ?? {};
  const siteName = settings.site_name || 'LIÊN ĐỘI TRƯỜNG THCS HẬU GIANG';
  const unitName = settings.unit_name || 'Liên đội Trường THCS Hậu Giang';
  const themeBanner = settings.banner_url || '/src/assets/images/hero_liendoi_banner_1796967643392.jpg';
  const latestPub = data?.publications?.[0] ?? null;

  const filteredRankings = useMemo(() => {
    if (!latestPub) return [];
    if (emuGradeFilter === 'all') return latestPub.rankings;
    return latestPub.rankings.filter((r) => r.grade === emuGradeFilter);
  }, [latestPub, emuGradeFilter]);

  const newsPosts = useMemo(() => {
    const all = data?.posts ?? [];
    return all.filter((p) => {
      if (page === 'news' && p.post_type !== 'Tin tức') return false;
      if (page === 'announcements' && p.post_type !== 'Thông báo') return false;
      if (newsCategory !== 'Tất cả' && p.category !== newsCategory) return false;
      if (newsSearch.trim()) {
        const q = newsSearch.toLowerCase();
        return p.title.toLowerCase().includes(q) || p.summary.toLowerCase().includes(q);
      }
      return true;
    });
  }, [data?.posts, page, newsCategory, newsSearch]);

  const openPostDetail = async (id: number) => {
    try {
      const res = await apiFetch<{ post: PostItem; related: PostItem[] }>(`/public/posts/${id}`);
      setReadingPost(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không tải được bài viết', 'error');
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cid = lookupContestId || data?.contests?.[0]?.id || 0;
    try {
      const res = await apiFetch<NonNullable<typeof lookupResult>>(
        `/public/contests/lookup?contestId=${cid}&sbd=${encodeURIComponent(lookupSbd)}&lookupCode=${encodeURIComponent(lookupCode)}`,
      );
      setLookupResult(res);
    } catch (err) {
      setLookupResult(null);
      notify(err instanceof Error ? err.message : 'Không tìm thấy kết quả', 'error');
    }
  };

  const handleContestRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regContest) return;
    try {
      const res = await apiFetch<{ sbd: string; lookupCode: string; message: string }>(
        `/public/contests/${regContest.id}/register`,
        {
          method: 'POST',
          body: JSON.stringify({
            fullName: regName,
            unitName: regUnit,
            studentCode: regStudentCode,
          }),
        },
      );
      notify(`${res.message} SBD: ${res.sbd} | Mã tra cứu: ${res.lookupCode}`);
      setRegContest(null);
      setRegName('');
      setRegUnit('');
      setRegStudentCode('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Đăng ký thất bại', 'error');
    }
  };

  const openFormByCode = async (shareCode: string) => {
    try {
      const res = await apiFetch<{
        form: NonNullable<typeof activeForm>;
      }>(`/public/forms/${shareCode}`);
      setActiveForm(res.form);
      setFormAnswers({});
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không tải được biểu mẫu', 'error');
    }
  };

  const submitPublicForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeForm) return;
    try {
      const res = await apiFetch<{ message: string }>(`/public/forms/${activeForm.share_code}/submit`, {
        method: 'POST',
        body: JSON.stringify({
          respondentName: formResponderName,
          respondentUnit: formResponderUnit,
          answers: formAnswers,
        }),
      });
      notify(res.message);
      setActiveForm(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gửi biểu mẫu thất bại', 'error');
    }
  };

  const openTestByCode = async (testCode: string) => {
    try {
      const res = await apiFetch<{ test: NonNullable<typeof activeTest> }>(`/public/tests/${testCode}`);
      setActiveTest(res.test);
      setTestAnswers({});
      setTestOutcome(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không tải được bài kiểm tra', 'error');
    }
  };

  const submitPublicTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTest) return;
    try {
      const res = await apiFetch<{ message: string }>(`/public/tests/${activeTest.testCode}/submit`, {
        method: 'POST',
        body: JSON.stringify({
          studentCode: testStudentCode,
          studentName: testStudentName,
          unitName: testUnitName,
          answers: testAnswers,
        }),
      });
      setTestOutcome(res.message);
      notify(res.message);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Nộp bài thất bại', 'error');
    }
  };

  const loadWishesPage = async () => {
    setPage('wishes');
    if (data?.activeCongress?.id) {
      try {
        const res = await apiFetch<{ wishes: typeof approvedWishes }>(
          `/public/congress/${data.activeCongress.id}/wishes`,
        );
        setApprovedWishes(res.wishes);
      } catch {
        // ignore
      }
    }
  };

  const submitWish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.activeCongress?.id) return;
    try {
      const res = await apiFetch<{ message: string }>(
        `/public/congress/${data.activeCongress.id}/wishes`,
        {
          method: 'POST',
          body: JSON.stringify({ senderName: wishName, senderUnit: wishUnit, message: wishMsg }),
        },
      );
      notify(res.message);
      setWishName('');
      setWishUnit('');
      setWishMsg('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không gửi được lời chúc', 'error');
    }
  };

  const verifyCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<NonNullable<typeof certResult>>(
        `/public/certificates/verify/${encodeURIComponent(certCode)}`,
      );
      setCertResult(res);
    } catch (err) {
      setCertResult({ valid: false });
      notify(err instanceof Error ? err.message : 'Mã xác thực không tồn tại', 'error');
    }
  };

  const submitSuggestion = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string }>('/public/suggestions', {
        method: 'POST',
        body: JSON.stringify({
          category: sugCategory,
          isAnonymous: sugAnon,
          senderName: sugName,
          senderUnit: sugUnit,
          content: sugContent,
        }),
      });
      notify(res.message);
      setSugContent('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không gửi được góp ý', 'error');
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 mx-auto rounded-full border-4 border-red-700 border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            Đang tải Cổng thông tin Liên đội...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-6 px-3 sm:px-6 py-3">
          <button
            type="button"
            onClick={() => setPage('home')}
            className="min-w-0 truncate text-left text-sm sm:text-lg font-extrabold tracking-tight text-red-700 dark:text-red-400"
          >
            {unitName}
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {[
              { key: 'home', label: 'Trang chủ' },
              { key: 'news', label: 'Tin tức' },
              { key: 'announcements', label: 'Thông báo' },
              { key: 'emulation', label: 'Thi đua' },
              { key: 'schedule', label: 'Lịch hoạt động' },
              { key: 'library', label: 'Thư viện' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setPage(item.key as PublicPage)}
                className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
                  page === item.key
                    ? 'text-red-700 dark:text-red-400 font-semibold border-b-2 border-red-700 dark:border-red-400'
                    : 'hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenLogin}
              className="inline-flex items-center gap-1.5 sm:gap-2 rounded-lg bg-red-700 px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white hover:bg-red-800 transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Đăng nhập hệ thống</span>
              <span className="sm:hidden">Đăng nhập</span>
            </button>
            <button
              type="button"
              aria-label="Mở menu điều hướng"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-700 dark:text-slate-200 shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-3 flex flex-wrap gap-2">
            {[
              { key: 'home', label: 'Trang chủ' },
              { key: 'news', label: 'Tin tức' },
              { key: 'announcements', label: 'Thông báo' },
              { key: 'emulation', label: 'Thi đua' },
              { key: 'schedule', label: 'Lịch hoạt động' },
              { key: 'about', label: 'Giới thiệu' },
              { key: 'library', label: 'Thư viện' },
              { key: 'lookup', label: 'Tra cứu điểm' },
              { key: 'forms', label: 'Đăng ký & Khảo sát' },
              { key: 'tests', label: 'Kiểm tra trực tuyến' },
              { key: 'verify', label: 'Xác minh chứng nhận' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setPage(item.key as PublicPage);
                  setMobileMenuOpen(false);
                }}
                className="rounded-lg px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Secondary Utility Strip (Theme, Subpages, PWA Install) */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-2 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => setPage('about')} className="hover:text-red-700 dark:hover:text-red-400 font-medium">
              Giới thiệu Liên đội
            </button>
            <button type="button" onClick={() => setPage('lookup')} className="hover:text-red-700 dark:hover:text-red-400 font-medium">
              Tra cứu kết quả hội thi
            </button>
            <button type="button" onClick={() => setPage('forms')} className="hover:text-red-700 dark:hover:text-red-400 font-medium">
              Đăng ký & Khảo sát
            </button>
            <button type="button" onClick={() => setPage('tests')} className="hover:text-red-700 dark:hover:text-red-400 font-medium">
              Kiểm tra trực tuyến
            </button>
            <button type="button" onClick={loadWishesPage} className="hover:text-red-700 dark:hover:text-red-400 font-medium">
              Lời chúc Đại hội
            </button>
            <button type="button" onClick={() => setPage('verify')} className="hover:text-red-700 dark:hover:text-red-400 font-medium">
              Xác minh giấy chứng nhận
            </button>
          </div>
          <div className="flex items-center gap-2">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onToggleDark}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Giao diện sáng' : 'Giao diện tối'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* MAIN VIEWPORT */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-8 space-y-12">
        {page === 'home' && (
          <>
            {/* Hero Section */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                <div className="text-xs font-semibold text-red-700 dark:text-red-400">
                  Năm học {data?.currentYear?.name || '2026 - 2027'} · Đội TNTP Hồ Chí Minh
                </div>
                <h1
                  className="font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight"
                  style={{ fontSize: 'clamp(1.85rem, 3.6vw, 3rem)', textWrap: 'balance' }}
                >
                  {siteName}
                </h1>
                <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  Chủ điểm: “{data?.currentYear?.theme || settings.school_year_theme}”. Nền tảng số hóa công tác Đội, theo dõi thi đua công khai, tổ chức hội thi và Đại hội Liên đội Trường THCS Hậu Giang.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setPage('lookup')}
                    className="rounded-lg bg-red-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800 transition-colors"
                  >
                    Tra cứu kết quả hội thi
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage('emulation')}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    Xem bảng thi đua tuần
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="text-2xl font-bold tabular-nums text-red-700 dark:text-red-400">
                      {data?.stats.memberCount ?? 0}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Đội viên sinh hoạt</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {data?.stats.teamCount ?? 0}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Chi đội khối 6 - 9</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                      {data?.contests.length ?? 0}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Hội thi năm học</div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-full min-h-[280px] overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800">
                  <img
                    src={themeBanner}
                    alt="Liên đội Trường THCS Hậu Giang"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex flex-col justify-end p-6">
                    <div className="text-xs font-medium text-amber-300">
                      Sẵn sàng cho tuổi trẻ số · Chuyên cần · Tự quản
                    </div>
                    <div className="mt-1 text-lg font-bold text-white">
                      Chào mừng năm học mới cùng Liên đội THCS Hậu Giang
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Pinned Announcements & Latest Emulation */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    Thông báo quan trọng
                  </h2>
                  <button
                    type="button"
                    onClick={() => setPage('announcements')}
                    className="text-xs font-semibold text-red-700 dark:text-red-400 hover:underline inline-flex items-center gap-1"
                  >
                    Xem tất cả <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  {(data?.posts ?? [])
                    .filter((p) => p.post_type === 'Thông báo')
                    .slice(0, 4)
                    .map((post) => (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => openPostDetail(post.id)}
                        className="w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {post.is_pinned === 1 ? 'Ghim quan trọng · ' : ''}
                          {post.category} · {post.published_at?.slice(0, 10)}
                        </div>
                        <div className="mt-1 font-semibold text-slate-900 dark:text-white">
                          {post.title}
                        </div>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                          {post.summary}
                        </p>
                      </button>
                    ))}
                </div>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    {latestPub?.title || 'Bảng xếp hạng thi đua công khai'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setPage('emulation')}
                    className="text-xs font-semibold text-red-700 dark:text-red-400 hover:underline inline-flex items-center gap-1"
                  >
                    Chi tiết thi đua <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <table className="w-full text-sm text-left">
                    <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="px-4 py-3">Hạng</th>
                        <th className="px-4 py-3">Chi đội</th>
                        <th className="px-4 py-3 text-right">Tổng điểm</th>
                        <th className="px-4 py-3">Xếp loại</th>
                        <th className="px-4 py-3 text-right">Danh hiệu tuần</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(latestPub?.rankings ?? []).slice(0, 8).map((row) => (
                        <tr key={row.teamId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-2.5 font-bold tabular-nums text-slate-900 dark:text-white">
                            #{row.rank}
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">
                            Chi đội {row.teamName}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-red-700 dark:text-red-400">
                            {row.totalScore.toFixed(2)}
                          </td>
                          <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                            {row.classification}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {row.hasFlag ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                                <Flag className="w-3.5 h-3.5" /> Cờ thi đua
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            {/* Contests & Upcoming Schedule */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  Các hội thi & Hoạt động nổi bật
                </h2>
                <button
                  type="button"
                  onClick={() => setPage('forms')}
                  className="text-xs font-semibold text-red-700 dark:text-red-400 hover:underline"
                >
                  Biểu mẫu đăng ký trực tuyến
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {(data?.contests ?? []).slice(0, 3).map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  >
                    <div className="aspect-[16/9] bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <img
                        src={c.banner_url || '/src/assets/images/contest_chihuy_doi_1796967644538.jpg'}
                        alt={c.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex-1 p-5 flex flex-col justify-between space-y-4">
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {c.category} · {c.mode} · {c.status}
                        </div>
                        <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                          {c.title}
                        </h3>
                        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                          {c.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => setRegContest(c)}
                          className="flex-1 rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white hover:bg-red-800"
                        >
                          Đăng ký dự thi
                        </button>
                        {c.results_published === 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setLookupContestId(c.id);
                              setPage('lookup');
                            }}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Tra cứu điểm
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Latest News & Gallery & Suggestion Box */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    Tin tức hoạt động Liên đội
                  </h2>
                  <button
                    type="button"
                    onClick={() => setPage('news')}
                    className="text-xs font-semibold text-red-700 dark:text-red-400 hover:underline"
                  >
                    Xem thêm tin tức
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(data?.posts ?? [])
                    .filter((p) => p.post_type === 'Tin tức')
                    .slice(0, 4)
                    .map((post) => (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => openPostDetail(post.id)}
                        className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-red-300 dark:hover:border-red-800 transition-colors"
                      >
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {post.category} · {post.views} lượt xem
                        </div>
                        <h3 className="mt-1.5 font-bold text-slate-900 dark:text-white line-clamp-2">
                          {post.title}
                        </h3>
                        <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                          {post.summary}
                        </p>
                      </button>
                    ))}
                </div>
              </div>

              <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-red-700 dark:text-red-400" />
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Hộp thư góp ý & Đề xuất hoạt động
                  </h2>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Học sinh có thể gửi ý kiến ẩn danh trực tiếp đến Ban Chỉ huy Liên đội và Tổng phụ trách.
                </p>
                <form className="space-y-3" onSubmit={submitSuggestion}>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label="Phân loại góp ý"
                      value={sugCategory}
                      onChange={(e) => setSugCategory(e.target.value)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    >
                      <option>Đề xuất hoạt động</option>
                      <option>Góp ý nề nếp - thi đua</option>
                      <option>Ý kiến cơ sở vật chất</option>
                    </select>
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 px-2">
                      <input
                        type="checkbox"
                        checked={sugAnon}
                        onChange={(e) => setSugAnon(e.target.checked)}
                      />
                      Gửi ẩn danh
                    </label>
                  </div>
                  {!sugAnon && (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={sugName}
                        onChange={(e) => setSugName(e.target.value)}
                        placeholder="Họ tên học sinh"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={sugUnit}
                        onChange={(e) => setSugUnit(e.target.value)}
                        placeholder="Chi đội (VD: 7A1)"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                      />
                    </div>
                  )}
                  <textarea
                    rows={3}
                    required
                    value={sugContent}
                    onChange={(e) => setSugContent(e.target.value)}
                    placeholder="Nhập ý kiến hoặc đề xuất hoạt động..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
                  >
                    <Send className="w-3.5 h-3.5" /> Gửi góp ý bảo mật
                  </button>
                </form>
              </div>
            </section>
          </>
        )}

        {/* NEWS & ANNOUNCEMENTS PAGE */}
        {(page === 'news' || page === 'announcements') && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                  {page === 'news' ? 'Tin tức hoạt động Đội' : 'Thông báo chính thức Liên đội'}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Cập nhật thông tin phong trào, hội thi, gương người tốt việc tốt và lịch tập huấn
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={newsSearch}
                    onChange={(e) => setNewsSearch(e.target.value)}
                    placeholder="Tìm kiếm bài viết..."
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm"
                  />
                </div>
                <select
                  aria-label="Lọc chuyên mục"
                  value={newsCategory}
                  onChange={(e) => setNewsCategory(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  <option>Tất cả</option>
                  <option>Hoạt động Liên đội</option>
                  <option>Hoạt động Chi đội</option>
                  <option>Thông báo hội thi</option>
                  <option>Thông báo kết quả</option>
                  <option>Gương người tốt, việc tốt</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {newsPosts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => openPostDetail(post.id)}
                  className="text-left flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden hover:border-red-300 transition-colors"
                >
                  {post.cover_url && (
                    <div className="aspect-[16/9] bg-slate-200 dark:bg-slate-800">
                      <img
                        src={post.cover_url}
                        alt={post.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {post.is_pinned === 1 ? 'Ghim · ' : ''}
                        {post.category} · {post.published_at?.slice(0, 10)}
                      </div>
                      <h3 className="mt-1 font-bold text-slate-900 dark:text-white">{post.title}</h3>
                      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 line-clamp-3">
                        {post.summary}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span>{post.author_name}</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Eye className="w-3.5 h-3.5" /> {post.views}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
              {newsPosts.length === 0 && (
                <div className="col-span-full py-12 text-center text-slate-500">
                  Không có bài viết nào phù hợp với bộ lọc hiện tại.
                </div>
              )}
            </div>
          </section>
        )}

        {/* PUBLIC EMULATION LEADERBOARD PAGE */}
        {page === 'emulation' && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                  Bảng xếp hạng thi đua công khai
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Công khai kết quả thi đua tập thể các Chi đội (bảo mật thông tin vi phạm cá nhân học sinh)
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
                {(['all', 6, 7, 8, 9] as const).map((g) => (
                  <button
                    key={String(g)}
                    type="button"
                    onClick={() => setEmuGradeFilter(g)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      emuGradeFilter === g
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {g === 'all' ? 'Toàn trường' : `Khối ${g}`}
                  </button>
                ))}
              </div>
            </div>

            {filteredRankings.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {filteredRankings.slice(0, 3).map((top, idx) => (
                  <div
                    key={top.teamId}
                    className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-white dark:bg-slate-900 p-5 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                        Hạng {idx + 1} · {top.classification}
                      </div>
                      <div className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
                        Chi đội {top.teamName}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">Nhóm: {top.emulationGroup}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-extrabold font-mono tabular-nums text-red-700 dark:text-red-400">
                        {top.totalScore.toFixed(2)}
                      </div>
                      {top.hasFlag && (
                        <div className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                          Đạt Cờ thi đua
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold">
                  <tr>
                    <th className="px-4 py-3">Hạng</th>
                    <th className="px-4 py-3">Chi đội</th>
                    <th className="px-4 py-3 text-right">Sổ đầu bài</th>
                    <th className="px-4 py-3 text-right">Điểm cộng</th>
                    <th className="px-4 py-3 text-right">Điểm trừ</th>
                    <th className="px-4 py-3 text-right">Tổng điểm</th>
                    <th className="px-4 py-3">Xếp loại</th>
                    <th className="px-4 py-3 text-right">Biến động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredRankings.map((r) => (
                    <tr key={r.teamId}>
                      <td className="px-4 py-3 font-bold tabular-nums">#{r.rank}</td>
                      <td className="px-4 py-3 font-semibold">
                        Chi đội {r.teamName} {r.hasFlag ? '· 🚩 Cờ thi đua' : ''}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{r.soDauBaiScore}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        +{(r.goodDeedBonus + r.movementBonus + r.manualBonus).toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-red-600 dark:text-red-400">
                        -{(r.violationDeduction + r.manualDeduction).toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-red-700 dark:text-red-400">
                        {r.totalScore.toFixed(2)}
                      </td>
                      <td className="px-4 py-3">{r.classification}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-xs">
                        {r.rankDelta === null
                          ? '—'
                          : r.rankDelta > 0
                            ? `▲ +${r.rankDelta}`
                            : r.rankDelta < 0
                              ? `▼ ${r.rankDelta}`
                              : '● 0'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* SCHEDULE PAGE */}
        {page === 'schedule' && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                Lịch hoạt động Liên đội
              </h1>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
                {(['all', 'week', 'month'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setScheduleRange(r)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                      scheduleRange === r ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {r === 'all' ? 'Tất cả' : r === 'week' ? 'Theo tuần' : 'Theo tháng'}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(data?.events ?? []).map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2"
                >
                  <div className="text-xs font-semibold text-red-700 dark:text-red-400">
                    {ev.event_type} · {ev.status}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{ev.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{ev.description}</p>
                  <div className="pt-2 text-xs text-slate-500 flex flex-wrap gap-4">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" /> {ev.start_at}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {ev.location}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ABOUT PAGE */}
        {page === 'about' && (
          <section className="space-y-8">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-4">
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                Giới thiệu Liên đội Trường THCS Hậu Giang
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Liên đội Trường THCS Hậu Giang nhiều năm liền đạt danh hiệu Liên đội Xuất sắc, tiên phong trong ứng dụng chuyển đổi số công tác Đội, rèn luyện đội viên theo chương trình Rèn luyện đội viên sửa đổi và tổ chức các sân chơi học thuật, văn nghệ, thể thao bổ ích.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-red-700" /> {settings.address}
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-red-700" /> {settings.email}
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-red-700" /> {settings.phone}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Users className="w-5 h-5 text-red-700" /> Ban Chỉ huy Liên đội
                </h2>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(data?.bchMembers ?? []).map((m, idx) => (
                    <div key={idx} className="py-2.5 flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-900 dark:text-white">{m.full_name}</span>
                      <span className="text-xs text-slate-500">
                        {m.position} · Chi đội {m.team_name}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-600" /> Các Câu lạc bộ Đội
                </h2>
                <div className="space-y-3">
                  {(data?.clubs ?? []).map((clb) => (
                    <div key={clb.id} className="border-b border-slate-100 dark:border-slate-800 pb-2.5 last:border-0">
                      <div className="font-semibold text-slate-900 dark:text-white">{clb.name}</div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{clb.description}</div>
                      <div className="text-xs text-slate-500 mt-1">
                        {clb.schedule_text} · Phụ trách: {clb.lead_name}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* LIBRARY PAGE */}
        {page === 'library' && (
          <section className="space-y-8">
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Thư viện hình ảnh & Tài liệu Đội
            </h1>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {(data?.media ?? []).map((m) => (
                <div
                  key={m.id}
                  className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                >
                  <div className="aspect-[16/10] bg-slate-200 dark:bg-slate-800">
                    <img src={m.url} alt={m.title} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                  </div>
                  <div className="p-4">
                    <div className="text-xs text-slate-500">{m.album_name}</div>
                    <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{m.title}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <FileText className="w-5 h-5 text-red-700" /> Tài liệu, văn bản & Biểu mẫu tải xuống
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {(data?.documents ?? []).map((doc) => (
                  <div key={doc.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs text-slate-500">
                        {doc.folder} · {doc.doc_type}
                      </div>
                      <div className="font-semibold text-sm text-slate-900 dark:text-white">{doc.title}</div>
                      <div className="text-xs text-slate-500">{doc.description}</div>
                    </div>
                    <a
                      href={doc.file_url}
                      download
                      onClick={(e) => {
                        if (triggerSampleDocumentDownload(doc.file_url, doc.title)) {
                          e.preventDefault();
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Download className="w-3.5 h-3.5" /> Tải xuống
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* SECURE CONTEST LOOKUP PAGE */}
        {page === 'lookup' && (
          <section className="max-w-2xl mx-auto space-y-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                Tra cứu điểm thi & Kết quả hội thi
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Để bảo vệ quyền riêng tư thí sinh, hệ thống chỉ cho phép tra cứu khi nhập đúng <strong>Số báo danh</strong> và <strong>Mã tra cứu riêng</strong>. (Ví dụ thử nghiệm: SBD <span className="font-mono font-semibold">CHD001</span> · Mã <span className="font-mono font-semibold">HG1001</span>)
              </p>
              <form className="space-y-4" onSubmit={handleLookup}>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Chọn hội thi
                  </label>
                  <select
                    value={lookupContestId || data?.contests?.[0]?.id || ''}
                    onChange={(e) => setLookupContestId(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  >
                    {(data?.contests ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Số báo danh (SBD)
                    </label>
                    <input
                      type="text"
                      required
                      value={lookupSbd}
                      onChange={(e) => setLookupSbd(e.target.value)}
                      placeholder="VD: CHD001"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm uppercase font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Mã tra cứu riêng
                    </label>
                    <input
                      type="text"
                      required
                      value={lookupCode}
                      onChange={(e) => setLookupCode(e.target.value)}
                      placeholder="VD: HG1001"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm uppercase font-mono"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
                >
                  Tra cứu kết quả
                </button>
              </form>

              {lookupResult && (
                <div className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
                  <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {lookupResult.contestTitle}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-lg font-extrabold text-slate-900 dark:text-white">
                        {lookupResult.candidate.full_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        SBD: {lookupResult.candidate.sbd} · {lookupResult.candidate.unit_name} · {lookupResult.candidate.group_name}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-extrabold font-mono tabular-nums text-red-700 dark:text-red-400">
                        {lookupResult.candidate.final_score ?? '—'} điểm
                      </div>
                      <div className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                        {lookupResult.candidate.prize || `Hạng #${lookupResult.candidate.final_rank ?? '—'}`}
                      </div>
                    </div>
                  </div>
                  {lookupResult.roundScores.map((rs, idx) => (
                    <div key={idx} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 text-xs space-y-1">
                      <div className="font-semibold">
                        {rs.roundName}: <span className="font-mono">{rs.totalScore} điểm</span>
                      </div>
                      {rs.comment && <div className="text-slate-600 dark:text-slate-300">Nhận xét BGK: {rs.comment}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* FORMS & SURVEYS PAGE */}
        {page === 'forms' && (
          <section className="space-y-6">
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Biểu mẫu đăng ký & Khảo sát trực tuyến
            </h1>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {(data?.forms ?? []).map((f) => (
                <div
                  key={f.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="text-xs text-slate-500">
                      {f.form_type} · Đối tượng: {f.target_scope}
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white">{f.title}</h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{f.description}</p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-mono text-xs text-slate-500">Mã: {f.share_code}</span>
                    <button
                      type="button"
                      onClick={() => openFormByCode(f.share_code)}
                      className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
                    >
                      Mở biểu mẫu
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ONLINE TESTS PAGE */}
        {page === 'tests' && (
          <section className="space-y-6">
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              Bài kiểm tra kiến thức Đội & Chuyên hiệu trực tuyến
            </h1>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {(data?.tests ?? []).map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
                >
                  <div className="text-xs text-slate-500">
                    {t.topic} · Thời gian: {t.duration_minutes} phút · Tối đa {t.max_attempts} lượt
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{t.title}</h3>
                  <button
                    type="button"
                    onClick={() => openTestByCode(t.test_code)}
                    className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
                  >
                    Bắt đầu làm bài
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* CONGRESS WISHES PAGE */}
        {page === 'wishes' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Heart className="w-5 h-5 text-red-700" /> Gửi lời chúc Đại hội Liên đội
              </h1>
              <p className="text-xs text-slate-500">
                {data?.activeCongress?.title} · {data?.activeCongress?.term}
              </p>
              <form className="space-y-3" onSubmit={submitWish}>
                <input
                  type="text"
                  required
                  value={wishName}
                  onChange={(e) => setWishName(e.target.value)}
                  placeholder="Tên người gửi hoặc tập thể Chi đội"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={wishUnit}
                  onChange={(e) => setWishUnit(e.target.value)}
                  placeholder="Chi đội / Đơn vị (VD: 8A1)"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
                <textarea
                  rows={4}
                  required
                  value={wishMsg}
                  onChange={(e) => setWishMsg(e.target.value)}
                  placeholder="Viết lời chúc mừng Đại hội..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
                >
                  Gửi lời chúc
                </button>
              </form>
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-4">
                <QrCodeImage value={`${window.location.origin}/?page=wishes`} size={92} />
                <div className="text-xs text-slate-500">
                  Quét mã QR để mở trang gửi lời chúc Đại hội trực tuyến trên điện thoại.
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Bảng lời chúc đã duyệt trình chiếu
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {approvedWishes.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-white dark:bg-slate-900 p-4 space-y-2"
                  >
                    <p className="text-sm text-slate-800 dark:text-slate-100">“{w.message}”</p>
                    <div className="text-xs font-semibold text-red-700 dark:text-red-400">
                      — {w.sender_name} {w.sender_unit ? `(${w.sender_unit})` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* CERTIFICATE VERIFICATION PAGE */}
        {page === 'verify' && (
          <section className="max-w-lg mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h1 className="text-xl font-extrabold flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-red-700" /> Xác minh Giấy chứng nhận / Giấy khen
            </h1>
            <form className="flex gap-2" onSubmit={verifyCertificate}>
              <input
                type="text"
                required
                value={certCode}
                onChange={(e) => setCertCode(e.target.value)}
                placeholder="Nhập mã xác thực (VD: CN-HG-2026-001)"
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono uppercase"
              />
              <button
                type="submit"
                className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
              >
                Kiểm tra
              </button>
            </form>
            {certResult && (
              <div
                className={`rounded-lg p-4 text-sm ${
                  certResult.valid
                    ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-200'
                }`}
              >
                {certResult.valid && certResult.certificate ? (
                  <div className="space-y-1">
                    <div className="font-bold">Chứng nhận hợp lệ · {certResult.certificate.cert_type}</div>
                    <div>Họ tên: {certResult.certificate.recipient_name} ({certResult.certificate.recipient_unit})</div>
                    <div>Thành tích: {certResult.certificate.achievement_title}</div>
                    <div className="text-xs">Ngày cấp: {certResult.certificate.issued_date}</div>
                  </div>
                ) : (
                  <div>Giấy chứng nhận không tồn tại hoặc đã bị thu hồi.</div>
                )}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-6 text-xs text-slate-500 dark:text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div>
            © 2026 {unitName} · {settings.address || 'Trường THCS Hậu Giang'}
          </div>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => setPage('about')} className="hover:text-slate-800 dark:hover:text-white">
              Liên hệ
            </button>
            <button type="button" onClick={onRefresh} className="hover:text-slate-800 dark:hover:text-white">
              Làm mới dữ liệu
            </button>
            <button type="button" onClick={onOpenLogin} className="font-semibold text-red-700 dark:text-red-400 hover:underline">
              Khu vực quản trị nội bộ
            </button>
          </div>
        </div>
      </footer>

      {/* Reading Article Modal */}
      <Modal
        open={Boolean(readingPost)}
        title={readingPost?.post.title || ''}
        onClose={() => setReadingPost(null)}
        maxWidth="max-w-2xl"
      >
        {readingPost && (
          <div className="space-y-4">
            <div className="text-xs text-slate-500">
              {readingPost.post.category} · {readingPost.post.author_name} · {readingPost.post.views} lượt xem
            </div>
            {readingPost.post.cover_url && (
              <img
                src={readingPost.post.cover_url}
                alt={readingPost.post.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-64 object-cover rounded-lg"
              />
            )}
            <div className="text-sm leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-line">
              {readingPost.post.content}
            </div>
            {readingPost.related.length > 0 && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-xs font-bold text-slate-500">Bài viết liên quan</div>
                {readingPost.related.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => openPostDetail(rel.id)}
                    className="block text-left text-sm font-medium text-red-700 dark:text-red-400 hover:underline"
                  >
                    {rel.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Contest Registration Modal */}
      <Modal
        open={Boolean(regContest)}
        title={`Đăng ký dự thi: ${regContest?.title || ''}`}
        onClose={() => setRegContest(null)}
      >
        <form className="space-y-4" onSubmit={handleContestRegister}>
          <div>
            <label className="block text-xs font-semibold mb-1">Họ và tên thí sinh / Tên đội</label>
            <input
              type="text"
              required
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Chi đội</label>
            <input
              type="text"
              required
              value={regUnit}
              onChange={(e) => setRegUnit(e.target.value)}
              placeholder="VD: Chi đội 7A1"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Mã học sinh (nếu có)</label>
            <input
              type="text"
              value={regStudentCode}
              onChange={(e) => setRegStudentCode(e.target.value)}
              placeholder="VD: HG260001"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
          >
            Gửi đăng ký & Nhận SBD
          </button>
        </form>
      </Modal>

      {/* Public Form Submission Modal */}
      <Modal
        open={Boolean(activeForm)}
        title={activeForm?.title || ''}
        onClose={() => setActiveForm(null)}
      >
        {activeForm && (
          <form className="space-y-4" onSubmit={submitPublicForm}>
            {!activeForm.is_anonymous && (
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={formResponderName}
                  onChange={(e) => setFormResponderName(e.target.value)}
                  placeholder="Họ tên học sinh"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={formResponderUnit}
                  onChange={(e) => setFormResponderUnit(e.target.value)}
                  placeholder="Chi đội"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            )}
            {activeForm.fields.map((f) => (
              <div key={f.id}>
                <label className="block text-xs font-semibold mb-1">
                  {f.label} {f.required ? '*' : ''}
                </label>
                {f.type === 'long_text' ? (
                  <textarea
                    rows={3}
                    required={f.required}
                    value={String(formAnswers[f.id] || '')}
                    onChange={(e) => setFormAnswers((p) => ({ ...p, [f.id]: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                ) : f.type === 'dropdown' ? (
                  <select
                    required={f.required}
                    value={String(formAnswers[f.id] || '')}
                    onChange={(e) => setFormAnswers((p) => ({ ...p, [f.id]: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  >
                    <option value="">-- Chọn --</option>
                    {(f.options || []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : f.type === 'multiple_choice' ? (
                  <div className="space-y-1.5">
                    {(f.options || []).map((opt) => (
                      <label key={opt} className="flex items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name={f.id}
                          checked={formAnswers[f.id] === opt}
                          onChange={() => setFormAnswers((p) => ({ ...p, [f.id]: opt }))}
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                ) : (
                  <input
                    type="text"
                    required={f.required}
                    value={String(formAnswers[f.id] || '')}
                    onChange={(e) => setFormAnswers((p) => ({ ...p, [f.id]: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                )}
              </div>
            ))}
            <button
              type="submit"
              className="w-full rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
            >
              Gửi biểu mẫu
            </button>
          </form>
        )}
      </Modal>

      {/* Public Online Test Modal */}
      <Modal
        open={Boolean(activeTest)}
        title={activeTest?.title || ''}
        onClose={() => setActiveTest(null)}
        maxWidth="max-w-2xl"
      >
        {activeTest && (
          <form className="space-y-4" onSubmit={submitPublicTest}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={testStudentCode}
                onChange={(e) => setTestStudentCode(e.target.value)}
                placeholder="Mã học sinh (VD: HG260001)"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={testStudentName}
                onChange={(e) => setTestStudentName(e.target.value)}
                placeholder="Họ và tên *"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={testUnitName}
                onChange={(e) => setTestUnitName(e.target.value)}
                placeholder="Chi đội"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>

            {activeTest.questions.map((q, idx) => (
              <div key={q.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                <div className="text-sm font-semibold">
                  Câu {idx + 1} ({q.points} điểm): {q.prompt}
                </div>
                {q.type === 'essay' ? (
                  <textarea
                    rows={3}
                    value={testAnswers[q.id] || ''}
                    onChange={(e) => setTestAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                ) : (
                  <div className="space-y-1.5">
                    {q.options.map((opt) => (
                      <label key={opt} className="flex items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name={`q_${q.id}`}
                          checked={testAnswers[q.id] === opt}
                          onChange={() => setTestAnswers((p) => ({ ...p, [q.id]: opt }))}
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {testOutcome && (
              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 p-3 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                {testOutcome}
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
            >
              Nộp bài kiểm tra
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
};
