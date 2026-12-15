/**
 * «مجتمع شام» — one place for the community hub: sign-in / sign-up, «سوشيال شام» (the Facebook-style home of the
 * merchant's AI Studio design: stories, posts, the discussion salon, news, profiles, the docked chat box), the
 * messenger, «بريد شام», «بوابتي», «بوابة التجار» and «متاجر شام». Loaded on demand from App.tsx for every
 * `#community…` address; `route` is the part after `community/`.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Calendar, Coffee, Film, Home, Layers, LayoutGrid, LogOut, Mail, MessageCircle, Radio, Search, Store, User, Users, Wrench } from 'lucide-react';
import HubAuth from './HubAuth';
import CommunityDirectory from './CommunityDirectory';
import Mailbox from './Mailbox';
import MerchantPortal from './MerchantPortal';
import Messenger from './Messenger';
import { FriendsPage, NotificationsPage, PostPage, SocialFeed } from './SocialPortal';
import { ProfilePage } from './ProfilePage';
import { DiscussionsPage } from './DiscussionsPage';
import { SharePage } from './SharePage';
import { readShareDraft } from './share';
import { FloatingMessengerDock } from './FloatingMessengerDock';
import { GeneralNewsPeriodic } from './GeneralNewsPeriodic';
import { StoreDirectory, StorePage } from './Stores';
import UserPortal from './UserPortal';
import { signOut, useSession } from './session';
import { Avatar, Badge, Btn, Card, Empty, Spinner, Toast, resolveCommunityLanguage, tx, type Lang } from './ui';
import { cx, type PublicUser } from './api';
// «جديد من جوجل استوديو»: المجموعات والفعاليات ومشاهدة «ريلز» المعمل + مكالمات الماسنجر والبث الحي.
import { GroupsPage } from './GroupsPage';
import { EventsPage } from './EventsPage';
import { WatchPage } from './WatchPage';
import { IncomingCallBanner, LiveCallStage } from './LiveCallModal';
import { GoLiveLauncherModal, LiveStreamStudio } from './LiveStreamStudio';
import { useMessengerCall } from './useMessengerCall';
import './community-layout.css';

export default function CommunityApp({ lang: siteLang, route, navigate, onSignedIn }: { lang: string; route: string; navigate: (tab: string) => void; onSignedIn?: () => void }) {
  const lang: Lang = resolveCommunityLanguage(siteLang);
  const t = tx(lang);
  const session = useSession();
  const [toast, setToast] = useState('');
  const [dockUser, setDockUser] = useState<string | null>(null);
  // «جديد من جوجل استوديو»: مكالمات الماسنجر الصوتية/المرئية + غرف البث الحي (WebRTC عبر /ws/messenger-calls).
  const call = useMessengerCall(session, lang, setToast);
  const [goLiveOpts, setGoLiveOpts] = useState<{ conversationId?: string | null; conversationTitle?: string } | null>(null);
  /** `go('')` = the feed; `go('../tab')` leaves the community for another tab of the site (a calculator, Shaheen…). */
  const go = useCallback((r: string) => {
    if (r.startsWith('../')) navigate(r.slice(3));
    else navigate(r ? `community/${r}` : 'community');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [navigate]);
  const parts = route.split('/').filter(Boolean);
  const [page, a] = parts;
  const member = session.status === 'member' && session.me;
  useEffect(() => { if (member) onSignedIn?.(); }, [member, onSignedIn]);
  // The site's floating helpers (Shaheen, «مساعد شام») would cover the message box while chatting.
  useEffect(() => {
    if (page !== 'messenger' && !dockUser) return;
    document.body.dataset.shamFocus = 'messenger';
    return () => { delete document.body.dataset.shamFocus; };
  }, [page, dockUser]);
  useEffect(() => { if (page === 'messenger') setDockUser(null); }, [page]);

  const openChat = useCallback((userId: string) => {
    if (!member) { go('login'); return; }
    if (userId === member.id) return;
    setDockUser(userId);
  }, [member, go]);

  const pulse = session.pulse;
  const tabs: { id: string; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'menu', label: t('كل الأقسام', 'All sections'), icon: <LayoutGrid className="h-5 w-5" /> },
    { id: 'social', label: t('الرئيسية', 'Home'), icon: <Home className="h-5 w-5" /> },
    { id: 'discussions', label: t('مجلس النقاش', 'Discussions'), icon: <Coffee className="h-5 w-5" /> },
    // «جديد من جوجل استوديو»: الفيديو والمجموعات والفعاليات.
    { id: 'watch', label: t('فيديو', 'Watch'), icon: <Film className="h-5 w-5" /> },
    { id: 'groups', label: t('المجموعات', 'Groups'), icon: <Layers className="h-5 w-5" /> },
    { id: 'events', label: t('الفعاليات', 'Events'), icon: <Calendar className="h-5 w-5" /> },
    { id: 'news', label: t('أخبار العطور', 'Perfume news'), icon: <Radio className="h-5 w-5" /> },
    { id: 'friends', label: t('الأصدقاء', 'Friends'), icon: <Users className="h-5 w-5" />, badge: pulse?.requests },
    { id: 'messenger', label: t('الماسنجر', 'Messenger'), icon: <MessageCircle className="h-5 w-5" />, badge: pulse?.messages },
    { id: 'mail', label: t('بريد شام', 'Sham Mail'), icon: <Mail className="h-5 w-5" />, badge: pulse?.mail },
    { id: 'notifications', label: t('الإشعارات', 'Notifications'), icon: <Bell className="h-5 w-5" />, badge: pulse?.notifications },
    { id: 'me', label: t('بوابتي', 'My portal'), icon: <User className="h-5 w-5" /> },
    { id: 'merchant', label: t('بوابة التجار', 'Merchants'), icon: <Wrench className="h-5 w-5" /> },
  ];
  const active = !page ? 'social' : page === 'u' || page === 'post' || page === 'share' ? 'social' : page === 'store' ? 'stores' : page;
  const isPublic = page === 'stores' || page === 'store' || page === 'news';

  let body: React.ReactNode;
  if (session.status === 'loading') body = <Spinner />;
  else if (session.status === 'disabled' || session.status === 'offline') body = <NotReady lang={lang} offline={session.status === 'offline'} />;
  else if (page === 'stores') body = <StoreDirectory lang={lang} go={go} />;
  else if (page === 'store' && a) body = <StorePage lang={lang} go={go} slug={a} toast={setToast} />;
  else if (page === 'news') body = <GeneralNewsPeriodic lang={lang} go={go} toast={setToast} />;
  // «جديد من جوجل استوديو»: صفحات المجموعات والفعاليات ومشاهدة الفيديو — عامة للزوار مثل المتاجر والأخبار.
  else if (page === 'watch') body = <WatchPage lang={lang} go={go} toast={setToast} />;
  else if (page === 'groups') body = <GroupsPage lang={lang} session={session} groupId={a} go={go} toast={setToast} onOpenMessenger={openChat} />;
  else if (page === 'events') body = <EventsPage lang={lang} session={session} go={go} toast={setToast} />;
  else if (!member) body = (
    <>
      {page === 'share' && readShareDraft() && (
        <div className="mx-auto mb-3 max-w-md rounded-2xl border border-amber-200 bg-amber-50 p-3 text-center text-xs font-bold text-amber-900" data-testid="share-login-note">
          {t('سجّل دخولك أو اعمل حساب، واللي عايز تشاركه هيفضل مستنيك.', 'Sign in or join — what you want to share stays waiting for you.')}
        </div>
      )}
      <HubAuth lang={lang} initial={page === 'join' ? 'register' : 'login'} onDone={(merchant) => go(readShareDraft() ? 'share' : merchant ? 'merchant' : 'social')} />
    </>
  );
  else if (page === 'share') body = <SharePage lang={lang} go={go} toast={setToast} />;
  else if (page === 'menu') body = <CommunityDirectory lang={lang} go={go} search={<PeopleSearch lang={lang} go={go} expanded />} />;
  else if (page === 'messenger') body = (
    <Messenger
      lang={lang} session={session} chatId={a} go={go} toast={setToast}
      onStartCall={(id, mode, peer, meta) => void call.startCall(id, mode, peer, meta)}
      onOpenGoLive={(opts) => setGoLiveOpts(opts || {})}
      subscribeChatEvent={call.subscribeChatEvent}
    />
  );
  else if (page === 'mail') body = <Mailbox lang={lang} session={session} route={parts.slice(1).join('/')} go={go} toast={setToast} />;
  else if (page === 'me') body = <UserPortal lang={lang} session={session} section={a} go={go} toast={setToast} />;
  else if (page === 'merchant') body = <MerchantPortal lang={lang} session={session} section={a} go={go} toast={setToast} />;
  else if (page === 'notifications') body = <NotificationsPage lang={lang} go={go} />;
  else if (page === 'friends') body = <FriendsPage lang={lang} go={go} toast={setToast} onOpenMessenger={openChat} />;
  else if (page === 'discussions') body = <DiscussionsPage lang={lang} go={go} toast={setToast} onOpenMessenger={openChat} threadId={a} />;
  else if (page === 'post' && a) body = <PostPage id={a} lang={lang} go={go} toast={setToast} onOpenMessenger={openChat} />;
  else if (page === 'u' && a) body = <ProfilePage handle={a} lang={lang} go={go} toast={setToast} onOpenMessenger={openChat} />;
  else body = <SocialFeed key={page === 'saved' ? 'saved' : 'feed'} initialScope={page === 'saved' ? 'saved' : 'all'} lang={lang} session={session} go={go} toast={setToast} onOpenMessenger={openChat} />;

  const showChrome = Boolean(member) || isPublic;
  return (
    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-h-[70vh] bg-stone-100/70 pb-16">
      {showChrome && (
        <header className="sham-community-app-header sticky z-30 border-b border-stone-200 bg-white/95 shadow-sm backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center gap-2 px-2 py-1.5 sm:px-4">
            <button type="button" onClick={() => go('')} className="flex shrink-0 items-center gap-2 font-black text-stone-900 cursor-pointer">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-600 to-amber-900 text-white shadow-sm shadow-amber-900/20"><Users className="h-5 w-5" /></span>
              <span className="hidden text-start leading-tight xl:block">
                <span className="block text-sm font-black">{t('مجتمع شام', 'Sham Community')}</span>
                <span className="block text-[10px] font-semibold text-amber-800">{t('ملتقى صناع العطور', 'The perfumers’ hub')}</span>
              </span>
            </button>
            {member && <PeopleSearch lang={lang} go={go} />}
            <nav className="flex min-w-0 flex-1 items-center justify-start gap-0.5 overflow-x-auto no-scrollbar lg:justify-center">
              {tabs.filter(() => member).map((tab) => (
                <button key={tab.id} type="button" title={tab.label} aria-label={tab.label} aria-current={active === tab.id ? 'page' : undefined} onClick={() => go(tab.id === 'social' ? '' : tab.id)}
                  className={`relative flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 transition cursor-pointer sm:px-4 ${active === tab.id ? 'bg-amber-50/70 text-amber-900 shadow-[inset_0_-3px_0_0_#d97706]' : 'text-stone-500 hover:bg-stone-100 hover:text-stone-900'}`}>
                  {tab.icon}<Badge n={tab.badge} />
                </button>
              ))}
            </nav>
            <button type="button" onClick={() => go('stores')}
              className={`hidden shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer sm:flex ${active === 'stores' ? 'bg-amber-700 text-white' : 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'}`}>
              <Store className="h-4 w-4" />{t('سوق التجار', 'Merchants’ market')}
            </button>
            {member ? (
              <div className="flex shrink-0 items-center gap-1">
                <button type="button" onClick={() => go(`u/${member.handle}`)} className="flex items-center gap-2 rounded-full p-1 hover:bg-stone-100 cursor-pointer lg:pe-2" title={member.name}>
                  <Avatar user={member} size={32} ring /><span className="hidden text-xs font-bold text-stone-800 2xl:inline">{member.name.split(' ')[0]}</span>
                </button>
                <button type="button" title={t('تسجيل الخروج', 'Sign out')} onClick={() => void signOut().then(() => go(''))} className="rounded-full p-2 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"><LogOut className="h-4 w-4" /></button>
              </div>
            ) : <Btn small onClick={() => go('login')}>{t('دخول / حساب جديد', 'Sign in / Join')}</Btn>}
          </div>
        </header>
      )}
      <main className={showChrome ? 'mx-auto max-w-7xl px-2 py-4 sm:px-4' : ''}>{body}</main>
      {member && dockUser && (
        <FloatingMessengerDock lang={lang} userId={dockUser} toast={setToast} onClose={() => setDockUser(null)}
          onExpand={(id) => { setDockUser(null); go(`messenger/${id}`); }} />
      )}
      {/* «جديد من جوجل استوديو»: بانر المكالمة الواردة + مسرح المكالمة الجارية + مشغل البث الحي. */}
      {call.incomingCall && (
        <IncomingCallBanner lang={lang} call={call.incomingCall}
          onAccept={(mode) => void call.acceptIncomingCall(mode)} onDecline={call.declineIncomingCall} />
      )}
      {call.activeCall && (
        <LiveCallStage lang={lang} call={call.activeCall} connStats={call.connStats} localAudioLevel={call.localAudioLevel}
          videoQuality={call.videoQuality} onChangeQuality={call.setVideoQuality} devices={call.devices}
          selectedCameraId={call.selectedCameraId} selectedMicId={call.selectedMicId} onSwitchDevice={call.switchMediaDevice}
          onSendReaction={call.sendCallReaction} onSendChat={call.sendCallChat} onEnd={call.endCall}
          onToggleMute={call.toggleMute} onToggleCamera={call.toggleCamera} onToggleScreenShare={call.toggleScreenShare} />
      )}
      {goLiveOpts && (
        <GoLiveLauncherModal lang={lang} conversationId={goLiveOpts.conversationId} conversationTitle={goLiveOpts.conversationTitle}
          onClose={() => setGoLiveOpts(null)} onStart={(opts) => call.startLiveBroadcast(opts)} />
      )}
      {call.activeLive && (
        <LiveStreamStudio lang={lang} live={call.activeLive} connStats={call.connStats} localAudioLevel={call.localAudioLevel}
          videoQuality={call.videoQuality} onChangeQuality={call.setVideoQuality} devices={call.devices}
          selectedCameraId={call.selectedCameraId} selectedMicId={call.selectedMicId} onSwitchDevice={call.switchMediaDevice}
          onLeave={call.leaveLiveStream} onSendComment={call.sendLiveComment} onSendReaction={call.sendLiveReaction}
          onToggleHandRaise={call.toggleLiveHandRaise} onAdmitGuest={call.admitLiveGuest} onPinFormula={call.pinLiveFormula}
          onToggleMute={call.toggleLiveMute} onToggleCamera={call.toggleLiveCamera} onToggleScreenShare={call.toggleLiveScreenShare} />
      )}
      {toast && <Toast text={toast} onDone={() => setToast('')} />}
    </div>
  );
}

/** The top bar's member search (name or @handle), with a dropdown of real members. */
function PeopleSearch({ lang, go, expanded = false }: { lang: Lang; go: (r: string) => void; expanded?: boolean }) {
  const t = tx(lang);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<PublicUser[] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setFound(null); return; }
    let cancelled = false;
    setFound(null);
    const id = setTimeout(() => { void cx<PublicUser[]>(`/community/people?q=${encodeURIComponent(q.trim())}`).then(users => { if (!cancelled) setFound(users); }).catch(() => { if (!cancelled) setFound([]); }); }, 250);
    return () => { cancelled = true; clearTimeout(id); };
  }, [q]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setFound(null); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return (
    <div ref={box} className={expanded ? "relative w-full max-w-lg" : "relative hidden w-48 shrink-0 md:block lg:w-60"}>
      <Search className="absolute inset-y-0 start-3 my-auto h-4 w-4 text-stone-400" />
      <input type="search" aria-label={t('ابحث عن عضو', 'Search members')} onKeyDown={e => { if (e.key === 'Escape') setFound(null); }} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('ابحث عن عضو…', 'Search members…')}
        className="w-full rounded-full border border-stone-200 bg-stone-100/80 py-2 pe-3 ps-9 text-xs text-stone-900 outline-none transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-200" />
      {found && (
        <div className="absolute start-0 top-full z-50 mt-1.5 w-80 max-w-[calc(100vw-3rem)] overflow-hidden rounded-2xl border border-stone-200 bg-white p-2 shadow-2xl">
          {!found.length ? <p className="p-3 text-center text-xs text-stone-500">{t('مفيش أعضاء بالاسم ده', 'No members found')}</p> : found.map((u) => (
            <button key={u.id} type="button" onClick={() => { go(`u/${u.handle}`); setQ(''); setFound(null); }} className="flex w-full items-center gap-2.5 rounded-xl p-2 text-start hover:bg-stone-50 cursor-pointer">
              <Avatar user={u} size={34} />
              <span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-stone-900">{u.name}</span><span className="block truncate text-[10px] text-stone-400">@{u.handle}</span></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function NotReady({ lang, offline }: { lang: Lang; offline: boolean }) {
  const t = tx(lang);
  return (
    <div className="mx-auto max-w-2xl px-3 py-12">
      <Card className="p-8 text-center border-amber-200 bg-gradient-to-b from-amber-50/40 to-white shadow-lg">
        <Empty icon={<Users className="h-14 w-14 text-amber-700 animate-pulse" />}
          title={offline ? t('مفيش اتصال بالسيرفر دلوقتي', 'Cannot reach the server right now') : t('مجتمع شام بيتجهّز للظهور الكبير', 'Sham Community is preparing for its grand launch')}
          body={offline ? t('تأكد من اتصالك بالإنترنت وجرب تراجع الصفحة تاني.', 'Check your connection and try refreshing the page.')
            : t('المجتمع والماسنجر وأروقة العطارين بيجهزوا بكل قوة. تقدر دلوقتي تستمتع بكل حاسبات العطور ومعمل التصميم ومتجر شام العالمي بكل حرية!', 'The community, messenger and perfumers lounges are preparing with full force. You can meanwhile enjoy all perfume calculators, the design lab and the global store freely!')}
          action={<div className="flex justify-center gap-3 mt-4"><Btn variant="soft" onClick={() => window.location.reload()}>{t('تحديث الصفحة', 'Refresh page')}</Btn></div>} />
      </Card>
    </div>
  );
}
