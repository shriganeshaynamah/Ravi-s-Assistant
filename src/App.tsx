import React, { useState, useEffect, useRef } from 'react';
import type { User } from 'firebase/auth';
import {
  initAuth,
  googleSignIn,
  logout,
  getSavedUser,
  fetchMasterWorkspaceFromFirestore,
  saveMasterWorkspaceToFirestore,
  subscribeToMasterWorkspaceFirestore,
} from './services/firebase';
import {
  getStoredData,
  setStoredData,
  autoSaveToCloud,
  hydrateFromPersistentDB,
  STORAGE_KEYS,
  defaultMilestones,
  defaultLoans,
  defaultInvestments,
  defaultNotifications,
  defaultKeepNotes,
  defaultExpensesList,
  defaultDinacharyaLogs,
  defaultHabits,
  defaultJournalEntries,
  defaultTasksList,
  defaultEventsList,
  syncExpensesToMonthlyArchive,
} from './services/storage';
import type {
  CalendarEvent,
  NoteItem,
  ChecklistTask,
  ExpenseRecord,
  LoanItem,
  InvestmentItem,
  RoadmapMilestone,
  AppNotification,
  DinacharyaLog,
  HabitItem,
  JournalEntry,
} from './types';

// Components
import { AppHeader } from './components/AppHeader';
import { AppFooter } from './components/AppFooter';
import { HamburgerDrawer, type FeatureTab } from './components/HamburgerDrawer';
import { NotificationsModal } from './components/NotificationsModal';
import { HomeExploreView } from './components/HomeExploreView';
import { ExpenseManagerView } from './components/ExpenseManagerView';
import { RoadmapJourneyView } from './components/RoadmapJourneyView';
import { KeepNotesView } from './components/KeepNotesView';
import { KeepToDoView } from './components/KeepToDoView';
import { ToolsView } from './components/ToolsView';
import { CalendarView } from './components/CalendarView';
import { HabitTrackerView } from './components/HabitTrackerView';
import { JourneyCornersView } from './components/JourneyCornersView';
import { CloudSyncModal } from './components/CloudSyncModal';
import { FloatingAIAssistant } from './components/FloatingAIAssistant';
import { RaviAssistantView } from './components/RaviAssistantView';
import { MedicosCodeExplorerView } from './components/MedicosCodeExplorerView';
import { PWASplashScreen } from './components/PWASplashScreen';
import { OfflineIndicator } from './components/PWAInstallButton';
import {
  evaluateAndDispatchSmartNotifications,
  sendDevicePushNotification,
  ensurePushServiceWorker,
} from './services/pushNotifications';

export default function App() {
  const [user, setUser] = useState<User | null>(() => getSavedUser());

  // Day (Light) or Night (Dark) mode toggle
  const [isDark, setIsDark] = useState<boolean>(() => {
    return getStoredData<boolean>(STORAGE_KEYS.THEME, false);
  });

  const [activeFeature, setActiveFeature] = useState<FeatureTab>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab') as FeatureTab | null;
      if (
        tab &&
        [
          'home',
          'assistant',
          'keeptodo',
          'expense',
          'loans',
          'investments',
          'roadmap',
          'notes',
          'calendar',
          'tools',
          'dinacharya',
          'corners',
          'medicos_code',
        ].includes(tab)
      ) {
        return tab;
      }
    }
    return 'home';
  });
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isCloudSyncOpen, setIsCloudSyncOpen] = useState(false);

  // Core Data States
  const [milestones, setMilestones] = useState<RoadmapMilestone[]>(() =>
    getStoredData(STORAGE_KEYS.MILESTONES, defaultMilestones)
  );

  const [loans, setLoans] = useState<LoanItem[]>(() => {
    const stored = getStoredData<LoanItem[]>(STORAGE_KEYS.LOANS, defaultLoans);
    return (stored || []).filter((l) => l.id !== 'loan-1' && l.id !== 'loan-2');
  });

  const [investments, setInvestments] = useState<InvestmentItem[]>(() => {
    const stored = getStoredData<InvestmentItem[]>(STORAGE_KEYS.INVESTMENTS, defaultInvestments);
    return (stored || []).filter((inv) => inv.id !== 'inv-1' && inv.id !== 'inv-2');
  });

  const [expenses, setExpenses] = useState<ExpenseRecord[]>(() => {
    const stored = getStoredData<ExpenseRecord[]>(STORAGE_KEYS.EXPENSES, defaultExpensesList);
    return (stored || []).filter(
      (e) => e.id !== 'exp-1' && e.id !== 'exp-2' && e.id !== 'exp-3' && e.id !== 'exp-4'
    );
  });

  const [notes, setNotes] = useState<NoteItem[]>(() =>
    getStoredData(STORAGE_KEYS.NOTES, defaultKeepNotes)
  );

  const [tasks, setTasks] = useState<ChecklistTask[]>(() =>
    getStoredData(STORAGE_KEYS.CHECKLISTS, defaultTasksList)
  );

  const [events, setEvents] = useState<CalendarEvent[]>(() =>
    getStoredData(STORAGE_KEYS.EVENTS, defaultEventsList)
  );

  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    getStoredData(STORAGE_KEYS.NOTIFICATIONS, defaultNotifications)
  );

  const [dinacharyaLogs, setDinacharyaLogs] = useState<DinacharyaLog[]>(() =>
    getStoredData(STORAGE_KEYS.DINACHARYA, defaultDinacharyaLogs)
  );

  const [habits, setHabits] = useState<HabitItem[]>(() =>
    getStoredData(STORAGE_KEYS.HABITS, defaultHabits)
  );

  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(() =>
    getStoredData(STORAGE_KEYS.JOURNAL, defaultJournalEntries)
  );

  // Real-Time Cloud Firestore Sync guards
  const isApplyingRemoteRef = useRef(false);
  const isFirestoreHydratedRef = useRef(false);
  const lastSyncedTimestampRef = useRef<number>(0);
  const firestoreAutoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyRemoteWorkspaceData = (data: any) => {
    if (!data || typeof data !== 'object') return;
    isApplyingRemoteRef.current = true;
    if (typeof data.updatedAtMs === 'number') {
      lastSyncedTimestampRef.current = data.updatedAtMs;
    }
    if (Array.isArray(data.milestones)) {
      setMilestones(data.milestones);
      setStoredData(STORAGE_KEYS.MILESTONES, data.milestones);
    }
    if (Array.isArray(data.loans)) {
      setLoans(data.loans);
      setStoredData(STORAGE_KEYS.LOANS, data.loans);
    }
    if (Array.isArray(data.investments)) {
      setInvestments(data.investments);
      setStoredData(STORAGE_KEYS.INVESTMENTS, data.investments);
    }
    if (Array.isArray(data.expenses)) {
      setExpenses(data.expenses);
      setStoredData(STORAGE_KEYS.EXPENSES, data.expenses);
      syncExpensesToMonthlyArchive(data.expenses);
    }
    if (Array.isArray(data.notes)) {
      setNotes(data.notes);
      setStoredData(STORAGE_KEYS.NOTES, data.notes);
    }
    if (Array.isArray(data.tasks)) {
      setTasks(data.tasks);
      setStoredData(STORAGE_KEYS.CHECKLISTS, data.tasks);
    }
    if (Array.isArray(data.events)) {
      setEvents(data.events);
      setStoredData(STORAGE_KEYS.EVENTS, data.events);
    }
    if (Array.isArray(data.notifications)) {
      setNotifications(data.notifications);
      setStoredData(STORAGE_KEYS.NOTIFICATIONS, data.notifications);
    }
    if (Array.isArray(data.dinacharyaLogs)) {
      setDinacharyaLogs(data.dinacharyaLogs);
      setStoredData(STORAGE_KEYS.DINACHARYA, data.dinacharyaLogs);
    }
    if (Array.isArray(data.habits)) {
      setHabits(data.habits);
      setStoredData(STORAGE_KEYS.HABITS, data.habits);
    }
    if (Array.isArray(data.journalEntries)) {
      setJournalEntries(data.journalEntries);
      setStoredData(STORAGE_KEYS.JOURNAL, data.journalEntries);
    }
    autoSaveToCloud({
      milestones: Array.isArray(data.milestones) ? data.milestones : milestones,
      loans: Array.isArray(data.loans) ? data.loans : loans,
      investments: Array.isArray(data.investments) ? data.investments : investments,
      expenses: Array.isArray(data.expenses) ? data.expenses : expenses,
      notes: Array.isArray(data.notes) ? data.notes : notes,
      tasks: Array.isArray(data.tasks) ? data.tasks : tasks,
      events: Array.isArray(data.events) ? data.events : events,
      notifications: Array.isArray(data.notifications) ? data.notifications : notifications,
      dinacharyaLogs: Array.isArray(data.dinacharyaLogs) ? data.dinacharyaLogs : dinacharyaLogs,
      habits: Array.isArray(data.habits) ? data.habits : habits,
      journalEntries: Array.isArray(data.journalEntries) ? data.journalEntries : journalEntries,
    });
    setTimeout(() => {
      isApplyingRemoteRef.current = false;
      isFirestoreHydratedRef.current = true;
    }, 300);
  };

  // Sync Auth, Hydrate Persistent IndexedDB & Pull Latest Firebase Cloud Storage Data on Launch
  useEffect(() => {
    const unsub = initAuth(
      (u) => {
        setUser(u);
      },
      () => {
        const saved = getSavedUser();
        setUser(saved);
        // Whenever email is not connected yet, ask first to connect email (once per session, not every time once connected)
        if (!saved) {
          try {
            if (!sessionStorage.getItem('ayurlife_asked_connect_once')) {
              sessionStorage.setItem('ayurlife_asked_connect_once', '1');
              setIsCloudSyncOpen(true);
            }
          } catch {
            setIsCloudSyncOpen(true);
          }
        }
      }
    );

    hydrateFromPersistentDB((snap) => {
      if (isFirestoreHydratedRef.current) return;
      if (snap.milestones) setMilestones(snap.milestones);
      if (snap.loans) setLoans(snap.loans);
      if (snap.investments) setInvestments(snap.investments);
      if (snap.expenses) setExpenses(snap.expenses);
      if (snap.notes) setNotes(snap.notes);
      if (snap.tasks) setTasks(snap.tasks);
      if (snap.events) setEvents(snap.events);
      if (snap.notifications) setNotifications(snap.notifications);
      if (snap.dinacharyaLogs) setDinacharyaLogs(snap.dinacharyaLogs);
      if (snap.habits) setHabits(snap.habits);
      if (snap.journalEntries) setJournalEntries(snap.journalEntries);
    });

    // 1. Pull latest saved data from Firebase Cloud Firestore immediately on launch
    fetchMasterWorkspaceFromFirestore()
      .then((res) => {
        if (res.status === 'found' && res.data) {
          applyRemoteWorkspaceData(res.data);
        } else if (res.status === 'not_found') {
          // First time initializing Firebase Cloud Firestore with current data
          isFirestoreHydratedRef.current = true;
          saveMasterWorkspaceToFirestore({
            milestones,
            loans,
            investments,
            expenses,
            notes,
            tasks,
            events,
            notifications,
            dinacharyaLogs,
            habits,
            journalEntries,
          })
            .then((ts) => {
              lastSyncedTimestampRef.current = ts;
            })
            .catch(() => {});
        } else {
          isFirestoreHydratedRef.current = true;
        }
      })
      .catch(() => {
        isFirestoreHydratedRef.current = true;
      });

    // 2. Real-time subscription across all devices (Website, Vercel, Phone, Tablet, APK)
    let unsubFirestore = () => {};
    try {
      unsubFirestore = subscribeToMasterWorkspaceFirestore((remoteDoc) => {
        const remoteTs = Number(remoteDoc?.updatedAtMs || 0);
        if (remoteTs > lastSyncedTimestampRef.current) {
          applyRemoteWorkspaceData(remoteDoc);
        }
      });
    } catch {
      // ignore if offline
    }

    ensurePushServiceWorker();

    const handleNavigateTab = (e: Event) => {
      const customEvt = e as CustomEvent<FeatureTab>;
      if (customEvt.detail) {
        setActiveFeature(customEvt.detail);
      }
    };

    const handleServiceWorkerMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'NOTIFICATION_CLICK' && event.data.tab) {
        setActiveFeature(event.data.tab as FeatureTab);
      }
    };

    window.addEventListener('ravi_navigate_tab', handleNavigateTab);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage);
    }

    return () => {
      unsub();
      unsubFirestore();
      window.removeEventListener('ravi_navigate_tab', handleNavigateTab);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleServiceWorkerMessage);
      }
    };
  }, []);

  // Automatically evaluate Loan EMI Due, Keep To-Do, and Calendar notifications & dispatch Push Alerts
  useEffect(() => {
    const timer = setTimeout(() => {
      evaluateAndDispatchSmartNotifications({
        loans,
        tasks,
        events,
        existingNotifications: notifications,
      }).then((merged) => {
        if (merged.length !== notifications.length) {
          setNotifications(merged);
        }
      });
    }, 1500);
    return () => clearTimeout(timer);
  }, [loans, tasks, events]);

  // Save theme preference
  useEffect(() => {
    setStoredData(STORAGE_KEYS.THEME, isDark);
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  // Automatically save every data change to localStorage, IndexedDB & Firebase Cloud Firestore
  useEffect(() => {
    const fullSnapshot = {
      milestones,
      loans,
      investments,
      expenses,
      notes,
      tasks,
      events,
      notifications,
      dinacharyaLogs,
      habits,
      journalEntries,
    };

    if (isFirestoreHydratedRef.current) {
      setStoredData(STORAGE_KEYS.MILESTONES, milestones);
      setStoredData(STORAGE_KEYS.LOANS, loans);
      setStoredData(STORAGE_KEYS.INVESTMENTS, investments);
      setStoredData(STORAGE_KEYS.EXPENSES, expenses);
      syncExpensesToMonthlyArchive(expenses);
      setStoredData(STORAGE_KEYS.NOTES, notes);
      setStoredData(STORAGE_KEYS.CHECKLISTS, tasks);
      setStoredData(STORAGE_KEYS.EVENTS, events);
      setStoredData(STORAGE_KEYS.NOTIFICATIONS, notifications);
      setStoredData(STORAGE_KEYS.DINACHARYA, dinacharyaLogs);
      setStoredData(STORAGE_KEYS.HABITS, habits);
      setStoredData(STORAGE_KEYS.JOURNAL, journalEntries);
      autoSaveToCloud(fullSnapshot);
    }

    // ALWAYS AUTO-SAVE CHANGES MADE IN WEBSITE / APP TO FIREBASE CLOUD FIRESTORE (Real-time cross-device sync)
    if (!isApplyingRemoteRef.current && isFirestoreHydratedRef.current) {
      if (firestoreAutoSaveTimerRef.current) {
        clearTimeout(firestoreAutoSaveTimerRef.current);
      }
      const mutationTs = Date.now();
      lastSyncedTimestampRef.current = mutationTs;
      firestoreAutoSaveTimerRef.current = setTimeout(() => {
        saveMasterWorkspaceToFirestore(fullSnapshot, mutationTs).catch((err) => {
          console.warn('Firestore background sync note:', err);
        });
      }, 250);
    }

    const handlePersistOnHide = () => {
      if (isFirestoreHydratedRef.current && !isApplyingRemoteRef.current) {
        autoSaveToCloud(fullSnapshot);
        saveMasterWorkspaceToFirestore(fullSnapshot, Date.now()).catch(() => {});
      }
    };
    window.addEventListener('pagehide', handlePersistOnHide);
    document.addEventListener('visibilitychange', handlePersistOnHide);
    return () => {
      if (firestoreAutoSaveTimerRef.current) {
        clearTimeout(firestoreAutoSaveTimerRef.current);
      }
      window.removeEventListener('pagehide', handlePersistOnHide);
      document.removeEventListener('visibilitychange', handlePersistOnHide);
    };
  }, [
    milestones,
    loans,
    investments,
    expenses,
    notes,
    tasks,
    events,
    notifications,
    dinacharyaLogs,
    habits,
    journalEntries,
  ]);

  const handleToggleTheme = () => {
    setIsDark((prev) => !prev);
  };

  // Notification handlers
  const handleMarkNotificationAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
  };

  const handleClearAllNotifications = () => {
    setNotifications([]);
  };

  const unreadNotificationsCount = notifications.filter((n) => !n.isRead).length;

  // Task toggle
  const handleToggleTask = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, isCompleted: !t.isCompleted } : t))
    );
  };

  // Cloud sync helpers
  const getAllCurrentData = () => ({
    milestones,
    loans,
    investments,
    expenses,
    notes,
    tasks,
    events,
    notifications,
    dinacharyaLogs,
    habits,
    journalEntries,
  });

  const handleRestoreData = (data: any) => {
    if (Array.isArray(data.milestones)) setMilestones(data.milestones);
    if (Array.isArray(data.loans)) setLoans(data.loans);
    if (Array.isArray(data.investments)) setInvestments(data.investments);
    if (Array.isArray(data.expenses)) setExpenses(data.expenses);
    if (Array.isArray(data.notes)) setNotes(data.notes);
    if (Array.isArray(data.tasks)) setTasks(data.tasks);
    if (Array.isArray(data.events)) setEvents(data.events);
    if (Array.isArray(data.notifications)) setNotifications(data.notifications);
    if (Array.isArray(data.dinacharyaLogs)) setDinacharyaLogs(data.dinacharyaLogs);
    if (Array.isArray(data.habits)) setHabits(data.habits);
    if (Array.isArray(data.journalEntries)) setJournalEntries(data.journalEntries);
  };

  return (
    <div
      className={`min-h-screen flex flex-col font-sans transition-colors ${
        isDark ? 'bg-slate-950 text-slate-100 dark' : 'bg-[#F8F9FA] text-slate-800'
      }`}
    >
      {/* PWA Cold Launch Splash Screen */}
      <PWASplashScreen />

      {/* Offline Status Banner */}
      <OfflineIndicator />

      {/* App Header (Structured with Dr. Ravi Shankar brand & live Firebase auto-save) */}
      <AppHeader
        onOpenDrawer={() => setIsDrawerOpen(true)}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenCloudSync={() => setIsCloudSyncOpen(true)}
        unreadNotificationsCount={unreadNotificationsCount}
        user={user}
        isDark={isDark}
      />

      {/* Main Content Area - pb-32 ensures bottom is never hidden behind footer */}
      <main className="flex-1 px-3 sm:px-6 py-4 pb-32 max-w-4xl mx-auto w-full overflow-y-auto">
        {activeFeature === 'home' && (
          <HomeExploreView
            onNavigate={(tab) => {
              if (tab === 'cloud') setIsCloudSyncOpen(true);
              else setActiveFeature(tab);
            }}
            milestones={milestones}
            loans={loans}
            investments={investments}
            expenses={expenses}
            notes={notes}
            tasks={tasks}
            onToggleTask={handleToggleTask}
            isDark={isDark}
          />
        )}

        {(activeFeature === 'expense' || activeFeature === 'loans' || activeFeature === 'investments') && (
          <ExpenseManagerView
            expenses={expenses}
            loans={loans}
            investments={investments}
            initialTab={
              activeFeature === 'loans'
                ? 'loans'
                : activeFeature === 'investments'
                ? 'investments'
                : 'expenses'
            }
            onAddExpense={(e) => setExpenses((prev) => [e, ...prev])}
            onDeleteExpense={(id) => setExpenses((prev) => prev.filter((e) => e.id !== id))}
            onAddLoan={(l) => {
              setLoans((prev) => [l, ...prev]);
              sendDevicePushNotification(`💳 Loan Added: ${l.title}`, {
                body: `Lender: ${l.lender} • EMI Due Day: ${l.dueDateDay || 5}th of every month.`,
                tag: `loan-created-${l.id}`,
                tab: 'loans',
                force: true,
              });
            }}
            onUpdateLoan={(l) => setLoans((prev) => prev.map((item) => (item.id === l.id ? l : item)))}
            onDeleteLoan={(id) => setLoans((prev) => prev.filter((l) => l.id !== id))}
            onAddInvestment={(i) => setInvestments((prev) => [i, ...prev])}
            onUpdateInvestment={(i) => setInvestments((prev) => prev.map((item) => (item.id === i.id ? i : item)))}
            onDeleteInvestment={(id) => setInvestments((prev) => prev.filter((i) => i.id !== id))}
            user={user}
            onRequireAuth={() => setIsCloudSyncOpen(true)}
            isDark={isDark}
          />
        )}

        {activeFeature === 'roadmap' && (
          <RoadmapJourneyView
            milestones={milestones}
            onUpdateMilestone={(m) => setMilestones((prev) => prev.map((item) => (item.id === m.id ? m : item)))}
            onAddMilestone={(m) => setMilestones((prev) => [...prev, m])}
            onDeleteMilestone={(id) => setMilestones((prev) => prev.filter((m) => m.id !== id))}
            isDark={isDark}
          />
        )}

        {activeFeature === 'assistant' && (
          <RaviAssistantView
            loans={loans}
            investments={investments}
            expenses={expenses}
            habits={habits}
            dinacharyaLogs={dinacharyaLogs}
            milestones={milestones}
            tasks={tasks}
            onNavigate={(tab) => setActiveFeature(tab)}
            isDark={isDark}
          />
        )}

        {activeFeature === 'keeptodo' && (
          <KeepToDoView
            tasks={tasks}
            onAddTask={(t) => {
              setTasks((prev) => [t, ...prev]);
              sendDevicePushNotification(`✅ Keep To-Do Added: ${t.text}`, {
                body: `Due: ${t.dueDate || 'Today'} • Priority: ${t.priority.toUpperCase()}`,
                tag: `todo-created-${t.id}`,
                tab: 'keeptodo',
                force: true,
              });
            }}
            onToggleTask={handleToggleTask}
            onUpdateTask={(t) => setTasks((prev) => prev.map((item) => (item.id === t.id ? t : item)))}
            onDeleteTask={(id) => setTasks((prev) => prev.filter((item) => item.id !== id))}
            onNavigateToNotes={() => setActiveFeature('notes')}
            isDark={isDark}
          />
        )}

        {activeFeature === 'notes' && (
          <KeepNotesView
            notes={notes}
            onAddNote={(n) => setNotes((prev) => [n, ...prev])}
            onUpdateNote={(n) => setNotes((prev) => prev.map((item) => (item.id === n.id ? n : item)))}
            onDeleteNote={(id) => setNotes((prev) => prev.filter((n) => n.id !== id))}
            onNavigateToKeepToDo={() => setActiveFeature('keeptodo')}
            isDark={isDark}
          />
        )}

        {activeFeature === 'tools' && <ToolsView isDark={isDark} />}

        {activeFeature === 'calendar' && (
          <CalendarView
            events={events}
            user={user}
            onAddEvent={(e) => {
              setEvents((prev) => [e, ...prev]);
              sendDevicePushNotification(`📅 Calendar Event Scheduled: ${e.title}`, {
                body: `Starts: ${e.startDate.replace('T', ' ')}${e.location ? ` • ${e.location}` : ''}`,
                tag: `cal-created-${e.id}`,
                tab: 'calendar',
                force: true,
              });
            }}
            onDeleteEvent={(id) => setEvents((prev) => prev.filter((e) => e.id !== id))}
            onUpdateEvent={(e) => setEvents((prev) => prev.map((item) => (item.id === e.id ? e : item)))}
            onRequireAuth={() => setIsCloudSyncOpen(true)}
            isDark={isDark}
          />
        )}

        {activeFeature === 'dinacharya' && (
          <HabitTrackerView
            habits={habits}
            onAddHabit={(h) => setHabits((prev) => [h, ...prev])}
            onUpdateHabit={(h) => setHabits((prev) => prev.map((item) => (item.id === h.id ? h : item)))}
            onDeleteHabit={(id) => setHabits((prev) => prev.filter((item) => item.id !== id))}
            dinacharyaLogs={dinacharyaLogs}
            onSaveDinacharyaLog={(log) => {
              setDinacharyaLogs((prev) => {
                const idx = prev.findIndex((l) => l.date === log.date);
                let copy: DinacharyaLog[];
                if (idx >= 0) {
                  copy = [...prev];
                  copy[idx] = log;
                } else {
                  copy = [log, ...prev];
                }
                setStoredData(STORAGE_KEYS.DINACHARYA, copy);
                return copy;
              });
            }}
            isDark={isDark}
          />
        )}

        {activeFeature === 'corners' && (
          <JourneyCornersView
            entries={journalEntries}
            onAddEntry={(entry) => setJournalEntries((prev) => [entry, ...prev])}
            onUpdateEntry={(entry) => setJournalEntries((prev) => prev.map((e) => (e.id === entry.id ? entry : e)))}
            onDeleteEntry={(id) => setJournalEntries((prev) => prev.filter((e) => e.id !== id))}
            isDark={isDark}
          />
        )}

        {activeFeature === 'medicos_code' && (
          <MedicosCodeExplorerView isDark={isDark} />
        )}
      </main>

      {/* Floating AI Assistant & Notifications Bot (above bottom footer) */}
      <FloatingAIAssistant
        loans={loans}
        investments={investments}
        expenses={expenses}
        habits={habits}
        journalEntries={journalEntries}
        dinacharyaLogs={dinacharyaLogs}
        milestones={milestones}
        tasks={tasks}
        onNavigate={(tab) => {
          if (tab === 'cloud') setIsCloudSyncOpen(true);
          else setActiveFeature(tab);
        }}
        isDark={isDark}
      />

      {/* App Footer Navigation Bar (Home, Expense, Roadmap, Tools, Notes) */}
      <AppFooter
        activeTab={activeFeature}
        onSelectTab={(tab) => setActiveFeature(tab)}
        isDark={isDark}
      />

      {/* Slide-out Hamburger Drawer with Day/Night toggle */}
      <HamburgerDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        activeFeature={activeFeature}
        onSelectFeature={(feat) => {
          if (feat === 'cloud') {
            setIsCloudSyncOpen(true);
          } else {
            setActiveFeature(feat);
          }
        }}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        user={user}
        onSignIn={async () => {
          try {
            const res = await googleSignIn();
            if (res?.user) {
              setUser(res.user);
            }
          } catch {
            setIsCloudSyncOpen(true);
          }
        }}
        onSignOut={async () => {
          await logout();
          setUser(null);
        }}
      />

      {/* Short, clear Alerts Modal */}
      <NotificationsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        onMarkAsRead={handleMarkNotificationAsRead}
        onClearAll={handleClearAllNotifications}
        loans={loans}
        tasks={tasks}
        events={events}
        onNavigate={(tab) => setActiveFeature(tab)}
        isDark={isDark}
      />

      {/* Cloud Sync Modal with Firebase Cloud Storage, Google Drive & Google Calendar */}
      <CloudSyncModal
        isOpen={isCloudSyncOpen}
        onClose={() => setIsCloudSyncOpen(false)}
        user={user}
        onUserChange={setUser}
        getAllData={getAllCurrentData}
        onRestoreData={handleRestoreData}
        events={events}
        expenses={expenses}
        onUpdateEvent={(event) =>
          setEvents((prev) => prev.map((e) => (e.id === event.id ? event : e)))
        }
        isDark={isDark}
      />
    </div>
  );
}
