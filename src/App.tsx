import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Calendar, LogOut, X } from 'lucide-react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  buildTomTatFromDetailRows,
  DailySldhSnapshot,
  exportTwoSheetSldhWorkbook,
  getInitialSnapshots,
  ReportingPeriodMode,
  TomTatRow,
} from './utils/sldhParserAndAggregator';
import {
  DriveSyncConfig,
  fetchLatestSldhFromAppsScript,
  loadCachedDriveSnapshots,
  loadDriveSyncConfig,
  saveCachedDriveSnapshots,
  saveDriveSyncConfig,
} from './utils/driveAppsScriptSync';
import {
  ALLOWED_ADMIN_EMAIL,
  auth,
  ensureActiveDb,
  getFirestoreConnectionIssue,
  isAuthorizedUser,
} from './firebase';
import {
  createDirectiveInFirestore,
  deleteSnapshotFromFirestore,
  initializeWorkspaceAndSeedIfNeeded,
  saveSnapshotToFirestore,
  saveWorkspaceSettingsPatch,
  seedDirectivesIfNeeded,
  subscribeDirectives,
  subscribeSnapshots,
  subscribeWorkspaceSettings,
  updateDirectiveStatusInFirestore,
  updateSnapshotDetailsInFirestore,
  updateSnapshotTomTatInFirestore,
  WorkspaceSettingsDoc,
} from './utils/firestoreStorage';
import { ExecutiveOverview } from './components/ExecutiveOverview';
import { DetailedOperationsTable } from './components/DetailedOperationsTable';
import {
  FinancialPlanningAdvisory,
  INITIAL_KHANHSON_DIRECTIVES,
  KhanhSonDirective,
} from './components/FinancialPlanningAdvisory';
import { SolieuSyncCenter } from './components/SolieuSyncCenter';
import { AuthGateScreen } from './components/AuthGateScreen';

type ActiveTab = 'TOMTAT' | 'CHITIET' | 'PLANNING' | 'SOLIEU_SYNC';

const getMergedInitialSnapshots = (): DailySldhSnapshot[] => {
  const cachedDrive = loadCachedDriveSnapshots();
  const initial = getInitialSnapshots();
  const seen = new Set<string>();
  const merged: DailySldhSnapshot[] = [];
  for (const snap of [...cachedDrive, ...initial]) {
    if (!seen.has(snap.id)) {
      seen.add(snap.id);
      merged.push(snap);
    }
  }
  return merged;
};

const formatFirestoreWarning = (err: unknown): string => {
  const raw = err instanceof Error ? err.message : String(err);
  let extracted = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed?.error) extracted = parsed.error;
  } catch {
    // plain message
  }
  const lower = extracted.toLowerCase();
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return 'Chưa có quyền ghi/đọc Firestore trên project "solieudh". Hãy vào Firebase Console → Firestore Database → Rules, dán nội dung file firestore.rules và bấm Publish.';
  }
  if (lower.includes('not-found') || lower.includes('does not exist') || lower.includes('client is offline')) {
    return 'Không kết nối được cơ sở dữ liệu Firestore trên project "solieudh". Hãy kiểm tra bạn đã tạo database "(default)" trên Firestore chưa (hoặc gửi tên database bạn đã tạo).';
  }
  return `Lỗi đồng bộ Firestore: ${extracted}`;
};

export default function App() {
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudWarning, setCloudWarning] = useState<string | null>(null);

  const [snapshots, setSnapshots] = useState<DailySldhSnapshot[]>(() =>
    getMergedInitialSnapshots()
  );
  const [activeSnapshotId, setActiveSnapshotId] = useState<string>(() => {
    const cachedDrive = loadCachedDriveSnapshots();
    return cachedDrive[0]?.id || 'sldh-301126';
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('TOMTAT');
  const [periodMode, setPeriodMode] = useState<ReportingPeriodMode>('NGAY');
  const [highlightedCode, setHighlightedCode] = useState<string | null>(null);
  const [directives, setDirectives] = useState<KhanhSonDirective[]>(INITIAL_KHANHSON_DIRECTIVES);
  const [isHydratedFromCloud, setIsHydratedFromCloud] = useState<boolean>(false);

  const [driveSyncConfig, setDriveSyncConfig] = useState<DriveSyncConfig>(() =>
    loadDriveSyncConfig()
  );
  const [isAutoSyncingDrive, setIsAutoSyncingDrive] = useState<boolean>(false);
  const hasAutoSyncedRef = useRef<boolean>(false);
  const lastScheduledSlotRef = useRef<string>('');
  const seededDirectivesRef = useRef<boolean>(false);
  const cloudSeededRef = useRef<boolean>(false);

  // Firebase Google Authentication listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setFirebaseUser(null);
        setSnapshots(getMergedInitialSnapshots());
        setIsHydratedFromCloud(false);
        setCloudWarning(null);
        hasAutoSyncedRef.current = false;
        seededDirectivesRef.current = false;
        cloudSeededRef.current = false;
        setAuthReady(true);
        return;
      }

      if (!isAuthorizedUser(user)) {
        const attemptedEmail = user.email || 'không xác định';
        await signOut(auth);
        setFirebaseUser(null);
        setAuthError(
          `Tài khoản ${attemptedEmail} không được phép truy cập. Vui lòng đăng nhập bằng tài khoản Gmail ${ALLOWED_ADMIN_EMAIL}.`
        );
        setAuthReady(true);
        return;
      }

      setAuthError(null);
      setFirebaseUser(user);
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  // Non-blocking Firestore subscriptions & background cloud seeding
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      return;
    }

    const uid = firebaseUser.uid;
    const defaultSettings: WorkspaceSettingsDoc = {
      activeSnapshotId: 'sldh-301126',
      periodMode: 'NGAY',
      driveSyncConfig: loadDriveSyncConfig(),
      seededInitialSnapshots: true,
    };

    let disposed = false;
    let unsubSnapshots: (() => void) | undefined;
    let unsubSettings: (() => void) | undefined;
    let unsubDirectives: (() => void) | undefined;

    void ensureActiveDb().then(() => {
      if (disposed) return;

      const connIssue = getFirestoreConnectionIssue();
      if (connIssue) {
        setCloudWarning(connIssue);
        return;
      }

      unsubSnapshots = subscribeSnapshots(
        uid,
        (items) => {
          setCloudWarning(null);
          setIsHydratedFromCloud(true);
          if (items.length > 0 || cloudSeededRef.current) {
            setSnapshots(items);
          }
        },
        (err) => {
          setCloudWarning(formatFirestoreWarning(err));
        }
      );

      unsubSettings = subscribeWorkspaceSettings(
        uid,
        (settings) => {
          if (!settings) return;
          if (settings.seededInitialSnapshots) {
            cloudSeededRef.current = true;
          }
          if (settings.activeSnapshotId) {
            setActiveSnapshotId(settings.activeSnapshotId);
          }
          if (settings.periodMode) {
            setPeriodMode(settings.periodMode);
          }
          if (settings.driveSyncConfig) {
            setDriveSyncConfig(settings.driveSyncConfig);
            saveDriveSyncConfig(settings.driveSyncConfig);
          }
        },
        (err) => {
          setCloudWarning(formatFirestoreWarning(err));
        }
      );

      unsubDirectives = subscribeDirectives(
        uid,
        (cloudDirs) => {
          if (!seededDirectivesRef.current) {
            seededDirectivesRef.current = true;
            if (cloudDirs.length === 0) {
              void seedDirectivesIfNeeded(uid, INITIAL_KHANHSON_DIRECTIVES, new Set()).catch(
                (err) => setCloudWarning(formatFirestoreWarning(err))
              );
              return;
            }
          }
          if (cloudDirs.length > 0) {
            setDirectives(cloudDirs);
          }
        },
        (err) => {
          setCloudWarning(formatFirestoreWarning(err));
        }
      );

      void initializeWorkspaceAndSeedIfNeeded(
        uid,
        getInitialSnapshots(),
        defaultSettings
      )
        .then(() => {
          cloudSeededRef.current = true;
        })
        .catch((err) => {
          setCloudWarning(formatFirestoreWarning(err));
        });
    });

    return () => {
      disposed = true;
      unsubSnapshots?.();
      unsubSettings?.();
      unsubDirectives?.();
    };
  }, [authReady, firebaseUser]);

  const getFallbackSettingsDoc = (): WorkspaceSettingsDoc => ({
    activeSnapshotId: activeSnapshotId || 'none',
    periodMode,
    driveSyncConfig,
    seededInitialSnapshots: true,
  });

  const handleSyncFromDrive = async (
    overrideConfig?: DriveSyncConfig
  ): Promise<DailySldhSnapshot> => {
    const cfg = overrideConfig || driveSyncConfig;
    setIsAutoSyncingDrive(true);
    try {
      const { snapshot } = await fetchLatestSldhFromAppsScript(
        cfg.scriptUrl,
        cfg.apiToken,
        cfg.driveFolderPath
      );

      const now = new Date();
      const updatedCfg: DriveSyncConfig = {
        ...cfg,
        lastSyncAt: `${now.toLocaleDateString('vi-VN')} ${now.toTimeString().slice(0, 8)}`,
        lastSyncedFileName: snapshot.fileName,
      };
      saveDriveSyncConfig(updatedCfg);
      setDriveSyncConfig(updatedCfg);
      setActiveSnapshotId(snapshot.id);

      setSnapshots((prev) => {
        const filtered = prev.filter((s) => s.id !== snapshot.id);
        const next = [snapshot, ...filtered];
        saveCachedDriveSnapshots(next);
        return next;
      });

      if (firebaseUser) {
        try {
          await saveSnapshotToFirestore(firebaseUser.uid, snapshot);
          await saveWorkspaceSettingsPatch(
            firebaseUser.uid,
            { activeSnapshotId: snapshot.id, driveSyncConfig: updatedCfg },
            getFallbackSettingsDoc()
          );
          setCloudWarning(null);
        } catch (err) {
          setCloudWarning(formatFirestoreWarning(err));
        }
      }

      return snapshot;
    } finally {
      setIsAutoSyncingDrive(false);
    }
  };

  // Auto-sync from Google Drive once right after sign-in when configured
  useEffect(() => {
    if (!firebaseUser) {
      return;
    }
    if (
      hasAutoSyncedRef.current ||
      !driveSyncConfig.autoSyncEnabled ||
      !driveSyncConfig.scriptUrl.trim() ||
      !driveSyncConfig.apiToken.trim()
    ) {
      return;
    }
    hasAutoSyncedRef.current = true;
    handleSyncFromDrive(driveSyncConfig).catch(() => {
      // Silent background failure on auto-sync; user can retry with details in Dữ liệu tab
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser, isHydratedFromCloud]);

  // Scheduled daily auto-sync timer while workspace is open
  useEffect(() => {
    if (
      !firebaseUser ||
      !driveSyncConfig.autoSyncEnabled ||
      !driveSyncConfig.scriptUrl.trim() ||
      !driveSyncConfig.apiToken.trim()
    ) {
      return;
    }
    const timerId = window.setInterval(() => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentSlot = `${now.toISOString().slice(0, 10)}_${hh}:${mm}`;
      if (`${hh}:${mm}` === driveSyncConfig.autoSyncTime && lastScheduledSlotRef.current !== currentSlot) {
        lastScheduledSlotRef.current = currentSlot;
        handleSyncFromDrive(driveSyncConfig).catch(() => {
          // Silent retry on next scheduled check or manual trigger
        });
      }
    }, 30000);

    return () => window.clearInterval(timerId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    firebaseUser,
    driveSyncConfig.autoSyncEnabled,
    driveSyncConfig.autoSyncTime,
    driveSyncConfig.scriptUrl,
    driveSyncConfig.apiToken,
  ]);

  const handleUpdateDriveSyncConfig = (nextConfig: DriveSyncConfig) => {
    saveDriveSyncConfig(nextConfig);
    setDriveSyncConfig(nextConfig);
    if (firebaseUser) {
      void saveWorkspaceSettingsPatch(
        firebaseUser.uid,
        { driveSyncConfig: nextConfig },
        getFallbackSettingsDoc()
      ).catch((err) => setCloudWarning(formatFirestoreWarning(err)));
    }
  };

  if (!authReady) {
    return <AuthGateScreen isCheckingSession />;
  }

  if (!firebaseUser) {
    return (
      <AuthGateScreen
        externalError={authError}
        onAuthErrorClear={() => setAuthError(null)}
      />
    );
  }

  const activeSnapshot =
    snapshots.find((s) => s.id === activeSnapshotId) || snapshots[0] || null;

  const handleSelectSnapshot = (snap: DailySldhSnapshot) => {
    setSnapshots((prev) => {
      const exists = prev.some((s) => s.id === snap.id);
      return exists ? prev.map((s) => (s.id === snap.id ? snap : s)) : [snap, ...prev];
    });
    setActiveSnapshotId(snap.id);
    if (firebaseUser) {
      void saveWorkspaceSettingsPatch(
        firebaseUser.uid,
        { activeSnapshotId: snap.id },
        getFallbackSettingsDoc()
      ).catch((err) => setCloudWarning(formatFirestoreWarning(err)));
    }
  };

  const handleDeleteSnapshot = async (snapshotId: string) => {
    const remaining = snapshots.filter((s) => s.id !== snapshotId);
    const nextActiveId =
      activeSnapshotId === snapshotId
        ? remaining[0]?.id || 'none'
        : activeSnapshotId;

    setSnapshots(remaining);
    saveCachedDriveSnapshots(remaining);
    if (nextActiveId !== activeSnapshotId) {
      setActiveSnapshotId(nextActiveId);
    }

    try {
      await deleteSnapshotFromFirestore(snapshotId);
      if (firebaseUser && nextActiveId !== activeSnapshotId) {
        await saveWorkspaceSettingsPatch(
          firebaseUser.uid,
          { activeSnapshotId: nextActiveId },
          getFallbackSettingsDoc()
        );
      }
      setCloudWarning(null);
    } catch (err) {
      setCloudWarning(formatFirestoreWarning(err));
    }
  };

  const handleRestoreInitialSnapshots = async (initialList: DailySldhSnapshot[]) => {
    setSnapshots((prev) => {
      const seen = new Set(initialList.map((i) => i.id));
      const extras = prev.filter((p) => !seen.has(p.id));
      return [...initialList, ...extras];
    });
    const targetId = initialList[0]?.id || 'sldh-301126';
    setActiveSnapshotId(targetId);

    if (!firebaseUser) return;
    try {
      for (const item of initialList) {
        await saveSnapshotToFirestore(firebaseUser.uid, item);
      }
      await saveWorkspaceSettingsPatch(
        firebaseUser.uid,
        { activeSnapshotId: targetId, seededInitialSnapshots: true },
        getFallbackSettingsDoc()
      );
      setCloudWarning(null);
    } catch (err) {
      setCloudWarning(formatFirestoreWarning(err));
    }
  };

  const handleChangePeriodMode = (nextMode: ReportingPeriodMode) => {
    setPeriodMode(nextMode);
    if (firebaseUser) {
      void saveWorkspaceSettingsPatch(
        firebaseUser.uid,
        { periodMode: nextMode },
        getFallbackSettingsDoc()
      ).catch((err) => setCloudWarning(formatFirestoreWarning(err)));
    }
  };

  const handleUpdateTomTatRow = (updatedRow: TomTatRow) => {
    if (!activeSnapshot) return;
    const updatedRows = activeSnapshot.tomTatRows.map((r) =>
      r.id === updatedRow.id ? updatedRow : r
    );
    setSnapshots((prev) =>
      prev.map((snap) =>
        snap.id === activeSnapshot.id ? { ...snap, tomTatRows: updatedRows } : snap
      )
    );
    void updateSnapshotTomTatInFirestore(activeSnapshot.id, updatedRows).catch((err) =>
      setCloudWarning(formatFirestoreWarning(err))
    );
  };

  const handleUpdateDetailRow = (
    rowIndex: number,
    newKsValue: number,
    newKsText: string
  ) => {
    if (!activeSnapshot) return;
    const updatedDetails = activeSnapshot.detailRows.map((r) =>
      r.rowIndex === rowIndex
        ? { ...r, khanhSon: newKsValue, khanhSonText: newKsText }
        : r
    );
    const updatedTomTat = buildTomTatFromDetailRows(updatedDetails);
    setSnapshots((prev) =>
      prev.map((snap) =>
        snap.id === activeSnapshot.id
          ? { ...snap, detailRows: updatedDetails, tomTatRows: updatedTomTat }
          : snap
      )
    );
    void updateSnapshotDetailsInFirestore(
      activeSnapshot.id,
      updatedDetails,
      updatedTomTat
    ).catch((err) => setCloudWarning(formatFirestoreWarning(err)));
  };

  const handleAddDirective = (item: KhanhSonDirective) => {
    setDirectives((prev) => [item, ...prev]);
    if (firebaseUser) {
      void createDirectiveInFirestore(firebaseUser.uid, item).catch((err) =>
        setCloudWarning(formatFirestoreWarning(err))
      );
    }
  };

  const handleUpdateDirectiveStatus = (
    id: string,
    status: KhanhSonDirective['status']
  ) => {
    setDirectives((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status } : d))
    );
    void updateDirectiveStatusInFirestore(id, status).catch((err) =>
      setCloudWarning(formatFirestoreWarning(err))
    );
  };

  const handleJumpToDetailCode = (code: string) => {
    setHighlightedCode(code);
    setActiveTab('CHITIET');
  };

  const handleExportExcel = () => {
    if (!activeSnapshot) return;
    exportTwoSheetSldhWorkbook(activeSnapshot, periodMode, snapshots);
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-neutral-900">
      {/* Top Bar */}
      <header className="bg-[#A61C3C] text-white border-b border-[#8C1531]">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-8 px-6 py-4">
          <nav className="flex items-center gap-6 text-sm font-medium text-white/90 overflow-x-auto">
            <a
              href="#tomtat"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('TOMTAT');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'TOMTAT'
                  ? 'border-white text-white font-semibold'
                  : 'border-transparent hover:text-white hover:border-white/50'
              }`}
            >
              Tổng quan
            </a>
            <a
              href="#chitiet"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('CHITIET');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'CHITIET'
                  ? 'border-white text-white font-semibold'
                  : 'border-transparent hover:text-white hover:border-white/50'
              }`}
            >
              Chi tiết
            </a>
            <a
              href="#planning"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('PLANNING');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'PLANNING'
                  ? 'border-white text-white font-semibold'
                  : 'border-transparent hover:text-white hover:border-white/50'
              }`}
            >
              Phân tích &amp; kế hoạch
            </a>
            <a
              href="#solieu"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('SOLIEU_SYNC');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'SOLIEU_SYNC'
                  ? 'border-white text-white font-semibold'
                  : 'border-transparent hover:text-white hover:border-white/50'
              }`}
            >
              Dữ liệu
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={!activeSnapshot}
              className="px-4 py-2 text-xs font-semibold text-[#A61C3C] bg-white hover:bg-neutral-100 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Xuất file
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Sub-Toolbar below the Top Bar */}
      <div className="bg-white border-b border-neutral-200">
        <div className="max-w-[1440px] mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-neutral-600">
            <span className="font-medium text-neutral-700">
              {firebaseUser.email}
            </span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="px-2 py-0.5 text-[11px] font-medium text-neutral-600 hover:text-[#A61C3C] bg-neutral-100 hover:bg-neutral-200 rounded transition-colors inline-flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              <span>Đăng xuất</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-neutral-500 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>Ngày số liệu:</span>
            </span>
            <select
              value={activeSnapshot?.id || ''}
              disabled={snapshots.length === 0}
              onChange={(e) => {
                const found = snapshots.find((s) => s.id === e.target.value);
                if (found) handleSelectSnapshot(found);
              }}
              className="px-2.5 py-1 text-xs font-mono bg-[#F8F9FA] border border-neutral-300 rounded-md text-neutral-900 cursor-pointer disabled:opacity-60"
            >
              {snapshots.length === 0 ? (
                <option value="">Chưa có dữ liệu</option>
              ) : (
                snapshots.map((snap) => (
                  <option key={snap.id} value={snap.id}>
                    {snap.reportDate} — {snap.fileName}
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              onClick={() => setActiveTab('SOLIEU_SYNC')}
              className="px-2.5 py-1 text-xs font-medium text-[#A61C3C] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lấy số liệu
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Container (1440px Desktop Baseline) */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-8 space-y-6">
        {cloudWarning && (
          <div className="p-4 bg-[#D97706]/10 border border-[#D97706]/30 rounded-xl flex items-start justify-between gap-4 text-xs text-[#92400E]">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
              <span className="leading-relaxed font-medium">{cloudWarning}</span>
            </div>
            <button
              type="button"
              onClick={() => setCloudWarning(null)}
              className="text-neutral-500 hover:text-neutral-800 shrink-0 cursor-pointer"
              aria-label="Đóng thông báo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeTab === 'TOMTAT' && (
          activeSnapshot ? (
            <ExecutiveOverview
              snapshot={activeSnapshot}
              allSnapshots={snapshots}
              periodMode={periodMode}
              onChangePeriodMode={handleChangePeriodMode}
              onUpdateTomTatRow={handleUpdateTomTatRow}
              onJumpToDetailCode={handleJumpToDetailCode}
              onOpenSyncTab={() => setActiveTab('SOLIEU_SYNC')}
              onExportExcel={handleExportExcel}
            />
          ) : (
            <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center space-y-3">
              <div className="text-sm font-semibold text-neutral-800">
                Chưa có kỳ số liệu nào trong kho lưu trữ
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('SOLIEU_SYNC')}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#A61C3C] hover:bg-[#8C1531] rounded-lg cursor-pointer"
              >
                Chuyển sang Quản lý dữ liệu
              </button>
            </div>
          )
        )}

        {activeTab === 'CHITIET' && (
          activeSnapshot ? (
            <DetailedOperationsTable
              snapshot={activeSnapshot}
              allSnapshots={snapshots}
              periodMode={periodMode}
              highlightedCode={highlightedCode}
              onClearHighlight={() => setHighlightedCode(null)}
              onUpdateDetailRow={handleUpdateDetailRow}
            />
          ) : (
            <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center space-y-3">
              <div className="text-sm font-semibold text-neutral-800">
                Chưa có kỳ số liệu nào trong kho lưu trữ
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('SOLIEU_SYNC')}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#A61C3C] hover:bg-[#8C1531] rounded-lg cursor-pointer"
              >
                Chuyển sang Quản lý dữ liệu
              </button>
            </div>
          )
        )}

        {activeTab === 'PLANNING' && (
          activeSnapshot ? (
            <FinancialPlanningAdvisory
              snapshot={activeSnapshot}
              directives={directives}
              onAddDirective={handleAddDirective}
              onUpdateDirectiveStatus={handleUpdateDirectiveStatus}
            />
          ) : (
            <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center space-y-3">
              <div className="text-sm font-semibold text-neutral-800">
                Chưa có kỳ số liệu nào trong kho lưu trữ
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('SOLIEU_SYNC')}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#A61C3C] hover:bg-[#8C1531] rounded-lg cursor-pointer"
              >
                Chuyển sang Quản lý dữ liệu
              </button>
            </div>
          )
        )}

        {activeTab === 'SOLIEU_SYNC' && (
          <SolieuSyncCenter
            snapshots={snapshots}
            activeSnapshotId={activeSnapshot?.id || ''}
            driveSyncConfig={driveSyncConfig}
            isAutoSyncingDrive={isAutoSyncingDrive}
            onSelectSnapshot={handleSelectSnapshot}
            onDeleteSnapshot={handleDeleteSnapshot}
            onRestoreInitialSnapshots={handleRestoreInitialSnapshots}
            onUpdateDriveSyncConfig={handleUpdateDriveSyncConfig}
            onSyncFromDrive={handleSyncFromDrive}
          />
        )}
      </main>
    </div>
  );
}
