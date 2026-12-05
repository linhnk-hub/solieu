import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  LogOut,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  buildTomTatFromDetailRows,
  DailySldhSnapshot,
  getInitialSnapshots,
  parseDailySldhExcelBuffer,
  ReportingPeriodMode,
  TomTatRow,
} from './utils/sldhParserAndAggregator';
import {
  DriveSyncConfig,
  fetchAllSldhFromAppsScript,
  hasDriveConfigPendingSync,
  loadCachedDriveSnapshots,
  loadDeletedSnapshotIds,
  loadDriveSyncConfig,
  markSnapshotDeletedLocally,
  saveCachedDriveSnapshots,
  saveDriveSyncConfig,
  setDriveConfigPendingSync,
  unmarkSnapshotDeletedLocally,
} from './utils/driveAppsScriptSync';
import { getDayOfWeekInfo, normalizeVnDate, parseVnDate } from './utils/dateUtils';
import {
  ALLOWED_ADMIN_EMAIL,
  auth,
  ensureActiveDb,
  getFirestoreConnectionIssue,
  isAuthorizedUser,
} from './firebase';
import {
  createDirectiveInFirestore,
  deleteDirectiveFromFirestore,
  deleteSnapshotFromFirestore,
  initializeWorkspaceAndSeedIfNeeded,
  saveSnapshotToFirestore,
  saveWorkspaceSettingsPatch,
  seedDirectivesIfNeeded,
  subscribeDirectives,
  subscribeSnapshots,
  subscribeWorkspaceSettings,
  updateDirectiveInFirestore,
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
import {
  SaveConfigResult,
  SolieuSyncCenter,
  SyncDriveResult,
} from './components/SolieuSyncCenter';
import { AuthGateScreen } from './components/AuthGateScreen';
import { WeeklyDateSelector } from './components/WeeklyDateSelector';
import {
  IncomingConfirmationState,
  IncomingDataConfirmModal,
  IncomingFlaggedItem,
} from './components/IncomingDataConfirmModal';

type ActiveTab = 'TOMTAT' | 'CHITIET' | 'PLANNING' | 'SOLIEU_SYNC';

const getMergedInitialSnapshots = (): DailySldhSnapshot[] => {
  const deletedIds = loadDeletedSnapshotIds();
  const cachedDrive = loadCachedDriveSnapshots();
  const initial = getInitialSnapshots();
  const seen = new Set<string>();
  const merged: DailySldhSnapshot[] = [];
  for (const snap of [...cachedDrive, ...initial]) {
    if (!deletedIds.has(snap.id) && !seen.has(snap.id)) {
      seen.add(snap.id);
      merged.push(snap);
    }
  }
  merged.sort((a, b) => {
    const ta = parseVnDate(a.reportDate)?.getTime() || 0;
    const tb = parseVnDate(b.reportDate)?.getTime() || 0;
    return tb - ta;
  });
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
    return 'Chưa có quyền ghi/đọc Firestore trên database "solieu" (project "solieudh"). Hãy vào Firebase Console → Firestore Database → chọn database "solieu" → tab Rules (hoặc Security), dán nội dung file firestore.rules và bấm Publish.';
  }
  if (lower.includes('not-found') || lower.includes('does not exist') || lower.includes('client is offline')) {
    return 'Không kết nối được cơ sở dữ liệu Firestore "solieu" trên project "solieudh". Hãy kiểm tra database "solieu" (Standard edition) và kết nối mạng.';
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
    const merged = getMergedInitialSnapshots();
    return merged[0]?.id || 'none';
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('TOMTAT');
  const [periodMode, setPeriodMode] = useState<ReportingPeriodMode>('NGAY');
  const [highlightedCode, setHighlightedCode] = useState<string | null>(null);
  const [directives, setDirectives] = useState<KhanhSonDirective[]>(INITIAL_KHANHSON_DIRECTIVES);
  const [isHydratedFromCloud, setIsHydratedFromCloud] = useState<boolean>(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [isExportingType, setIsExportingType] = useState<'excel' | 'pdf' | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileExportMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);

  const [driveSyncConfig, setDriveSyncConfig] = useState<DriveSyncConfig>(() =>
    loadDriveSyncConfig()
  );
  const [isAutoSyncingDrive, setIsAutoSyncingDrive] = useState<boolean>(false);
  const [pendingConfirmation, setPendingConfirmation] =
    useState<IncomingConfirmationState | null>(null);

  const snapshotsRef = useRef<DailySldhSnapshot[]>(snapshots);
  snapshotsRef.current = snapshots;

  const pendingCommitContextRef = useRef<{
    items: IncomingFlaggedItem[];
    config: DriveSyncConfig;
  } | null>(null);

  const hasAutoSyncedRef = useRef<boolean>(false);
  const lastScheduledSlotRef = useRef<string>('');
  const seededDirectivesRef = useRef<boolean>(false);
  const cloudSeededRef = useRef<boolean>(false);
  const driveSyncAbortRef = useRef<AbortController | null>(null);
  const hasUserSelectedSnapshotInSessionRef = useRef<boolean>(false);

  // Firebase Google Authentication listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        const freshMerged = getMergedInitialSnapshots();
        setFirebaseUser(null);
        setSnapshots(freshMerged);
        setActiveSnapshotId(freshMerged[0]?.id || 'none');
        setIsHydratedFromCloud(false);
        setCloudWarning(null);
        hasAutoSyncedRef.current = false;
        seededDirectivesRef.current = false;
        cloudSeededRef.current = false;
        hasUserSelectedSnapshotInSessionRef.current = false;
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
    const unDeletedInitial = getInitialSnapshots().filter(
      (s) => !loadDeletedSnapshotIds().has(s.id)
    );
    const defaultSettings: WorkspaceSettingsDoc = {
      activeSnapshotId: unDeletedInitial[0]?.id || 'none',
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
          const deletedIds = loadDeletedSnapshotIds();
          for (const item of items) {
            if (deletedIds.has(item.id)) {
              void deleteSnapshotFromFirestore(item.id).catch(() => {});
            }
          }
          const visibleItems = items.filter((item) => !deletedIds.has(item.id));
          if (visibleItems.length > 0 || cloudSeededRef.current || deletedIds.size > 0) {
            setSnapshots(visibleItems);
            saveCachedDriveSnapshots(visibleItems);
            if (!hasUserSelectedSnapshotInSessionRef.current) {
              setActiveSnapshotId(visibleItems[0]?.id || 'none');
            }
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
          if (settings.periodMode) {
            setPeriodMode(settings.periodMode);
          }
          if (settings.driveSyncConfig) {
            if (hasDriveConfigPendingSync()) {
              // Keep user's locally saved config and push it to Firestore instead of reverting
              const localCfg = loadDriveSyncConfig();
              setDriveSyncConfig(localCfg);
              void saveWorkspaceSettingsPatch(
                uid,
                { driveSyncConfig: localCfg },
                {
                  activeSnapshotId: settings.activeSnapshotId || 'none',
                  periodMode: settings.periodMode || 'NGAY',
                  driveSyncConfig: localCfg,
                  seededInitialSnapshots: true,
                }
              )
                .then(() => {
                  setDriveConfigPendingSync(false);
                })
                .catch(() => {
                  // Retain pending flag until Firestore write succeeds
                });
            } else {
              setDriveSyncConfig(settings.driveSyncConfig);
              saveDriveSyncConfig(settings.driveSyncConfig);
            }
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
          setDirectives(cloudDirs);
        },
        (err) => {
          setCloudWarning(formatFirestoreWarning(err));
        }
      );

      void initializeWorkspaceAndSeedIfNeeded(
        uid,
        unDeletedInitial,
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

  const commitIncomingBatch = async (
    incomingSnapshots: DailySldhSnapshot[],
    cfg: DriveSyncConfig,
    duplicateIdsToReplace: string[] = [],
    updateDriveMeta = true
  ): Promise<void> => {
    if (incomingSnapshots.length === 0) return;

    const sortedIncoming = [...incomingSnapshots].sort((a, b) => {
      const ta = parseVnDate(a.reportDate)?.getTime() || 0;
      const tb = parseVnDate(b.reportDate)?.getTime() || 0;
      return tb - ta;
    });
    const newestSnapshot = sortedIncoming[0];

    let updatedCfg = cfg;
    if (updateDriveMeta) {
      const now = new Date();
      updatedCfg = {
        ...cfg,
        lastSyncAt: `${now.toLocaleDateString('vi-VN')} ${now.toTimeString().slice(0, 8)}`,
        lastSyncedFileName:
          sortedIncoming.length > 1
            ? `${sortedIncoming.length} file (${newestSnapshot.fileName})`
            : newestSnapshot.fileName,
      };
      saveDriveSyncConfig(updatedCfg);
      setDriveConfigPendingSync(true);
      setDriveSyncConfig(updatedCfg);
    }
    setActiveSnapshotId(newestSnapshot.id);

    const incomingIdSet = new Set(sortedIncoming.map((s) => s.id));
    for (const snap of sortedIncoming) {
      unmarkSnapshotDeletedLocally(snap.id);
    }
    const cleanDuplicateIdsToReplace = duplicateIdsToReplace.filter(
      (id) => !incomingIdSet.has(id)
    );
    for (const oldId of cleanDuplicateIdsToReplace) {
      markSnapshotDeletedLocally(oldId);
    }

    const replaceSet = new Set(cleanDuplicateIdsToReplace);
    setSnapshots((prev) => {
      const filtered = prev.filter(
        (s) => !incomingIdSet.has(s.id) && !replaceSet.has(s.id)
      );
      const next = [...sortedIncoming, ...filtered].sort((a, b) => {
        const ta = parseVnDate(a.reportDate)?.getTime() || 0;
        const tb = parseVnDate(b.reportDate)?.getTime() || 0;
        return tb - ta;
      });
      saveCachedDriveSnapshots(next);
      return next;
    });

    if (firebaseUser) {
      try {
        for (const oldId of cleanDuplicateIdsToReplace) {
          await deleteSnapshotFromFirestore(oldId);
        }
        const FIRESTORE_CHUNK_SIZE = 5;
        for (let i = 0; i < sortedIncoming.length; i += FIRESTORE_CHUNK_SIZE) {
          const chunk = sortedIncoming.slice(i, i + FIRESTORE_CHUNK_SIZE);
          await Promise.all(
            chunk.map((snap) => saveSnapshotToFirestore(firebaseUser.uid, snap))
          );
        }
        await saveWorkspaceSettingsPatch(
          firebaseUser.uid,
          updateDriveMeta
            ? { activeSnapshotId: newestSnapshot.id, driveSyncConfig: updatedCfg }
            : { activeSnapshotId: newestSnapshot.id },
          getFallbackSettingsDoc()
        );
        if (updateDriveMeta) {
          setDriveConfigPendingSync(false);
        }
        setCloudWarning(null);
      } catch (err) {
        setCloudWarning(formatFirestoreWarning(err));
      }
    }
  };

  const processIncomingSnapshots = async (
    fetchedSnapshots: DailySldhSnapshot[],
    cfg: DriveSyncConfig,
    source: 'manual' | 'auto',
    isLegacySingleFile: boolean,
    skippedFiles: string[],
    updateDriveMeta: boolean
  ): Promise<SyncDriveResult> => {
    const sortedFetched = [...fetchedSnapshots].sort((a, b) => {
      const ta = parseVnDate(a.reportDate)?.getTime() || 0;
      const tb = parseVnDate(b.reportDate)?.getTime() || 0;
      return tb - ta;
    });

    const deletedIds = loadDeletedSnapshotIds();
    const workingSnapshots = [...snapshotsRef.current];
    const cleanToApply: DailySldhSnapshot[] = [];
    const flaggedItems: IncomingFlaggedItem[] = [];

    for (const snap of sortedFetched) {
      if (source === 'auto' && deletedIds.has(snap.id)) {
        continue;
      }

      const normalizedIncomingDate = normalizeVnDate(snap.reportDate);
      const duplicateMatches = workingSnapshots.filter(
        (s) => normalizeVnDate(s.reportDate) === normalizedIncomingDate
      );
      const isDuplicateDate = duplicateMatches.length > 0;
      const dayInfo = getDayOfWeekInfo(snap.reportDate);
      const isWeekend = dayInfo.isWeekend;

      const isSameAlreadySyncedFile = duplicateMatches.some(
        (s) => s.id === snap.id || s.fileName === snap.fileName
      );

      if (source === 'auto' && !isWeekend && isSameAlreadySyncedFile) {
        continue;
      }

      if (isDuplicateDate || isWeekend) {
        const duplicateIdsToReplace = duplicateMatches
          .map((d) => d.id)
          .filter((id) => id !== snap.id);
        flaggedItems.push({
          snapshot: snap,
          isDuplicateDate,
          duplicateFiles: duplicateMatches.map((d) => d.fileName),
          isWeekend,
          dayLabel: dayInfo.dayLabel,
          duplicateIdsToReplace,
        });
      } else {
        cleanToApply.push(snap);
        workingSnapshots.push(snap);
      }
    }

    if (cleanToApply.length > 0) {
      await commitIncomingBatch(cleanToApply, cfg, [], updateDriveMeta);
    }

    if (flaggedItems.length > 0) {
      pendingCommitContextRef.current = {
        items: flaggedItems,
        config: cfg,
      };
      setPendingConfirmation({
        items: flaggedItems,
        isSaving: false,
      });
    }

    return {
      totalFetched: sortedFetched.length,
      appliedCount: cleanToApply.length,
      appliedSnapshots: cleanToApply,
      flaggedCount: flaggedItems.length,
      isLegacySingleFile,
      skippedFiles,
    };
  };

  const handleCancelDriveSync = () => {
    driveSyncAbortRef.current?.abort();
    driveSyncAbortRef.current = null;
    setIsAutoSyncingDrive(false);
  };

  const handleSyncFromDrive = async (
    overrideConfig?: DriveSyncConfig,
    source: 'manual' | 'auto' = 'manual'
  ): Promise<SyncDriveResult> => {
    const cfg = overrideConfig || driveSyncConfig;
    driveSyncAbortRef.current?.abort();
    const controller = new AbortController();
    driveSyncAbortRef.current = controller;
    setIsAutoSyncingDrive(true);
    try {
      const skipSnapshotIds = source === 'auto' ? loadDeletedSnapshotIds() : undefined;
      const skipFileNames =
        source === 'auto'
          ? new Set(snapshotsRef.current.map((s) => s.fileName.trim()).filter(Boolean))
          : undefined;

      const {
        snapshots: fetchedSnapshots,
        isLegacySingleFile,
        skippedFiles,
      } = await fetchAllSldhFromAppsScript(
        cfg.scriptUrl,
        cfg.apiToken,
        cfg.driveFolderPath,
        {
          signal: controller.signal,
          skipSnapshotIds,
          skipFileNames,
        }
      );

      if (controller.signal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      if (fetchedSnapshots.length === 0) {
        return {
          totalFetched: 0,
          appliedCount: 0,
          appliedSnapshots: [],
          flaggedCount: 0,
          isLegacySingleFile,
          skippedFiles,
        };
      }

      return await processIncomingSnapshots(
        fetchedSnapshots,
        cfg,
        source,
        isLegacySingleFile,
        skippedFiles,
        true
      );
    } finally {
      if (driveSyncAbortRef.current === controller) {
        driveSyncAbortRef.current = null;
        setIsAutoSyncingDrive(false);
      }
    }
  };

  const handleImportLocalFiles = async (files: File[]): Promise<SyncDriveResult> => {
    const parsedSnapshots: DailySldhSnapshot[] = [];
    const skippedFiles: string[] = [];

    for (let idx = 0; idx < files.length; idx++) {
      const file = files[idx];
      try {
        const buffer = await file.arrayBuffer();
        const parsed = parseDailySldhExcelBuffer(buffer, file.name);
        const normalizedKey = file.name
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 80);
        parsedSnapshots.push({
          ...parsed,
          id: `sldh-upload-${normalizedKey || `${Date.now()}-${idx}`}`,
          sourcePath: `Tải lên / ${file.name}`,
        });
      } catch {
        skippedFiles.push(file.name);
      }
    }

    if (parsedSnapshots.length === 0) {
      throw new Error('Không đọc được file Excel nào trong danh sách đã chọn.');
    }

    return await processIncomingSnapshots(
      parsedSnapshots,
      driveSyncConfig,
      'manual',
      false,
      skippedFiles,
      false
    );
  };

  const handleConfirmPendingIncoming = async (selectedIds: string[]) => {
    const ctx = pendingCommitContextRef.current;
    if (!ctx) return;
    const selectedSet = new Set(selectedIds);
    const chosenItems = ctx.items.filter((item) => selectedSet.has(item.snapshot.id));
    if (chosenItems.length === 0) {
      pendingCommitContextRef.current = null;
      setPendingConfirmation(null);
      return;
    }

    setPendingConfirmation((prev) => (prev ? { ...prev, isSaving: true } : prev));
    try {
      const chosenSnapshots = chosenItems.map((i) => i.snapshot);
      const duplicateIds = Array.from(
        new Set(chosenItems.flatMap((i) => i.duplicateIdsToReplace))
      );
      await commitIncomingBatch(chosenSnapshots, ctx.config, duplicateIds);
    } finally {
      pendingCommitContextRef.current = null;
      setPendingConfirmation(null);
    }
  };

  const handleCancelPendingIncoming = () => {
    pendingCommitContextRef.current = null;
    setPendingConfirmation(null);
  };

  // Auto-sync from Google Drive once right after cloud hydration (or short timeout fallback)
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

    const triggerOnce = () => {
      if (hasAutoSyncedRef.current) return;
      hasAutoSyncedRef.current = true;
      handleSyncFromDrive(driveSyncConfig, 'auto').catch(() => {
        // Silent background failure on auto-sync; user can retry with details in Dữ liệu tab
      });
    };

    if (isHydratedFromCloud) {
      triggerOnce();
      return;
    }

    const fallbackTimer = window.setTimeout(triggerOnce, 3000);
    return () => window.clearTimeout(fallbackTimer);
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
        handleSyncFromDrive(driveSyncConfig, 'auto').catch(() => {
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

  const handleUpdateDriveSyncConfig = async (
    nextConfig: DriveSyncConfig
  ): Promise<SaveConfigResult> => {
    saveDriveSyncConfig(nextConfig);
    setDriveConfigPendingSync(true);
    setDriveSyncConfig(nextConfig);

    if (!firebaseUser) {
      return { cloudSaved: true };
    }

    try {
      await saveWorkspaceSettingsPatch(
        firebaseUser.uid,
        { driveSyncConfig: nextConfig },
        getFallbackSettingsDoc()
      );
      setDriveConfigPendingSync(false);
      setCloudWarning(null);
      return { cloudSaved: true };
    } catch (err) {
      const warningMsg = formatFirestoreWarning(err);
      setCloudWarning(warningMsg);
      return {
        cloudSaved: false,
        errorMessage: warningMsg,
      };
    }
  };

  useEffect(() => {
    if (!isExportMenuOpen) return;
    const handleOutside = (ev: MouseEvent) => {
      const target = ev.target as Node;
      const inDesktop = exportMenuRef.current?.contains(target) ?? false;
      const inMobile = mobileExportMenuRef.current?.contains(target) ?? false;
      if (!inDesktop && !inMobile) {
        setIsExportMenuOpen(false);
      }
    };
    const handleEscape = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setIsExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isExportMenuOpen]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleOutside = (ev: MouseEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(ev.target as Node)) {
        setIsMobileMenuOpen(false);
      }
    };
    const handleEscape = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setIsMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isMobileMenuOpen]);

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
    hasUserSelectedSnapshotInSessionRef.current = true;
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
    markSnapshotDeletedLocally(snapshotId);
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

  const handleAddDirectivesBatch = (items: KhanhSonDirective[]) => {
    if (items.length === 0) return;
    setDirectives((prev) => [...items, ...prev]);
    if (firebaseUser) {
      void Promise.all(
        items.map((item) => createDirectiveInFirestore(firebaseUser.uid, item))
      ).catch((err) => setCloudWarning(formatFirestoreWarning(err)));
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

  const handleUpdateDirective = (updated: KhanhSonDirective) => {
    setDirectives((prev) =>
      prev.map((d) => (d.id === updated.id ? updated : d))
    );
    if (firebaseUser) {
      void updateDirectiveInFirestore(updated).catch((err) =>
        setCloudWarning(formatFirestoreWarning(err))
      );
    }
  };

  const handleDeleteDirective = (id: string) => {
    setDirectives((prev) => prev.filter((d) => d.id !== id));
    if (firebaseUser) {
      void deleteDirectiveFromFirestore(id).catch((err) =>
        setCloudWarning(formatFirestoreWarning(err))
      );
    }
  };

  const handleJumpToDetailCode = (code: string) => {
    setHighlightedCode(code);
    setActiveTab('CHITIET');
  };

  const exportBaseName = (() => {
    const raw = activeSnapshot?.reportDate || '';
    const m = raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return `solieu_${m[1].padStart(2, '0')}${m[2].padStart(2, '0')}${m[3]}`;
    const digits = raw.replace(/\D/g, '');
    return `solieu_${digits || 'baocao'}`;
  })();

  const handleExportExcel = async () => {
    if (!activeSnapshot || isExportingType) return;
    setIsExportMenuOpen(false);
    setIsExportingType('excel');
    try {
      const { exportStyledSldhExcel } = await import('./utils/reportExporter');
      await exportStyledSldhExcel(activeSnapshot, periodMode, snapshots);
    } finally {
      setIsExportingType(null);
    }
  };

  const handleExportPdf = async () => {
    if (!activeSnapshot || isExportingType) return;
    setIsExportMenuOpen(false);
    setIsExportingType('pdf');
    try {
      const { exportStyledSldhPdf } = await import('./utils/reportExporter');
      await exportStyledSldhPdf(activeSnapshot, periodMode, snapshots, directives);
    } finally {
      setIsExportingType(null);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-neutral-900">
      {/* Top Bar */}
      <header className="bg-[#A61C3C] text-white border-b border-[#8C1531]">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4 px-4 sm:px-6 py-3 sm:py-4">
          {/* Desktop & Tablet Nav */}
          <div className="hidden sm:flex items-center gap-6">
            <a
              href="#tongquan"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('TOMTAT');
              }}
              aria-label="Trang chủ Tổng quan"
              className="shrink-0 block p-0 m-0 leading-none"
            >
              <img
                src={`${import.meta.env.BASE_URL}logo_solieu.png`}
                alt="SO LIEU"
                className="h-10 w-10 block p-0 m-0 object-contain"
              />
            </a>
            <nav className="flex items-center gap-6 text-sm font-medium text-white/90">
              <a
                href="#tongquan"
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
                href="#phantich"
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
                Phân tích
              </a>
              <a
                href="#dulieu"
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
          </div>

          {/* Mobile Nav (iPhone / small screens) */}
          <div className="flex sm:hidden items-center gap-2 relative" ref={mobileMenuRef}>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-expanded={isMobileMenuOpen}
              className="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-2.5 py-1.5 rounded-lg border border-white/20 transition-all cursor-pointer"
            >
              <img
                src={`${import.meta.env.BASE_URL}logo_solieu.png`}
                alt="SO LIEU"
                className="h-7 w-7 object-contain shrink-0"
              />
              <span className="text-xs font-semibold text-white whitespace-nowrap">
                {activeTab === 'TOMTAT' && 'Tổng quan'}
                {activeTab === 'CHITIET' && 'Chi tiết'}
                {activeTab === 'PLANNING' && 'Phân tích'}
                {activeTab === 'SOLIEU_SYNC' && 'Dữ liệu'}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 text-white/80 transition-transform duration-200 ${isMobileMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {isMobileMenuOpen && (
              <div className="absolute left-0 top-full mt-2 w-48 bg-white text-neutral-900 border border-neutral-200 rounded-xl shadow-xl py-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('TOMTAT');
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full px-4 py-2.5 text-left text-xs font-medium flex items-center justify-between transition-colors ${
                    activeTab === 'TOMTAT' ? 'bg-[#A61C3C]/10 text-[#A61C3C] font-bold' : 'hover:bg-neutral-50 text-neutral-800'
                  }`}
                >
                  <span>Tổng quan</span>
                  {activeTab === 'TOMTAT' && <span className="w-1.5 h-1.5 rounded-full bg-[#A61C3C]" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('CHITIET');
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full px-4 py-2.5 text-left text-xs font-medium flex items-center justify-between transition-colors ${
                    activeTab === 'CHITIET' ? 'bg-[#A61C3C]/10 text-[#A61C3C] font-bold' : 'hover:bg-neutral-50 text-neutral-800'
                  }`}
                >
                  <span>Chi tiết</span>
                  {activeTab === 'CHITIET' && <span className="w-1.5 h-1.5 rounded-full bg-[#A61C3C]" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('PLANNING');
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full px-4 py-2.5 text-left text-xs font-medium flex items-center justify-between transition-colors ${
                    activeTab === 'PLANNING' ? 'bg-[#A61C3C]/10 text-[#A61C3C] font-bold' : 'hover:bg-neutral-50 text-neutral-800'
                  }`}
                >
                  <span>Phân tích</span>
                  {activeTab === 'PLANNING' && <span className="w-1.5 h-1.5 rounded-full bg-[#A61C3C]" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('SOLIEU_SYNC');
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full px-4 py-2.5 text-left text-xs font-medium flex items-center justify-between transition-colors ${
                    activeTab === 'SOLIEU_SYNC' ? 'bg-[#A61C3C]/10 text-[#A61C3C] font-bold' : 'hover:bg-neutral-50 text-neutral-800'
                  }`}
                >
                  <span>Dữ liệu</span>
                  {activeTab === 'SOLIEU_SYNC' && <span className="w-1.5 h-1.5 rounded-full bg-[#A61C3C]" />}
                </button>
              </div>
            )}
          </div>

          {/* Desktop & Tablet Actions */}
          <div className="hidden sm:flex items-center gap-2.5 shrink-0">
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setIsExportMenuOpen((prev) => !prev)}
                disabled={!activeSnapshot || isExportingType !== null}
                aria-expanded={isExportMenuOpen}
                aria-haspopup="menu"
                className="px-4 py-2 text-xs font-semibold text-[#A61C3C] bg-white hover:bg-neutral-100 disabled:opacity-60 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>
                  {isExportingType === 'excel'
                    ? 'Đang xuất Excel...'
                    : isExportingType === 'pdf'
                      ? 'Đang xuất PDF...'
                      : 'Xuất file'}
                </span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {isExportMenuOpen && activeSnapshot && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-64 bg-white text-neutral-900 border border-neutral-200 rounded-xl shadow-xl py-1.5 z-50"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleExportExcel()}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[#F8F9FA] flex items-start gap-3 transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#0E7C47] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-neutral-900">
                        Xuất file Excel (.xlsx)
                      </div>
                      <div className="text-[11px] font-mono text-neutral-500 truncate">
                        {exportBaseName}.xlsx
                      </div>
                    </div>
                  </button>

                  <div className="my-1 border-t border-neutral-100" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleExportPdf()}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[#F8F9FA] flex items-start gap-3 transition-colors cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-[#A61C3C] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-neutral-900">
                        Xuất báo cáo PDF (.pdf)
                      </div>
                      <div className="text-[11px] font-mono text-neutral-500 truncate">
                        {exportBaseName}.pdf
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="px-3.5 py-2 text-xs font-medium text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>

          {/* Mobile Actions (Icons for Export & Logout) */}
          <div className="flex sm:hidden items-center gap-2 shrink-0">
            <div className="relative" ref={mobileExportMenuRef}>
              <button
                type="button"
                onClick={() => setIsExportMenuOpen((prev) => !prev)}
                disabled={!activeSnapshot || isExportingType !== null}
                aria-label="Xuất file"
                title="Xuất file"
                className="p-2 text-[#A61C3C] bg-white hover:bg-neutral-100 disabled:opacity-60 rounded-lg transition-colors inline-flex items-center justify-center cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
              </button>

              {isExportMenuOpen && activeSnapshot && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-64 bg-white text-neutral-900 border border-neutral-200 rounded-xl shadow-xl py-1.5 z-50"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleExportExcel()}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[#F8F9FA] flex items-start gap-3 transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#0E7C47] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-neutral-900">
                        Xuất file Excel (.xlsx)
                      </div>
                      <div className="text-[11px] font-mono text-neutral-500 truncate">
                        {exportBaseName}.xlsx
                      </div>
                    </div>
                  </button>

                  <div className="my-1 border-t border-neutral-100" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleExportPdf()}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[#F8F9FA] flex items-start gap-3 transition-colors cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-[#A61C3C] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-neutral-900">
                        Xuất báo cáo PDF (.pdf)
                      </div>
                      <div className="text-[11px] font-mono text-neutral-500 truncate">
                        {exportBaseName}.pdf
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Đăng xuất"
              title="Đăng xuất"
              className="p-2 text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-lg transition-colors inline-flex items-center justify-center cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Sub-Toolbar below the Top Bar */}
      <div className="bg-white border-b border-neutral-200">
        <div className="max-w-[1440px] mx-auto px-6 py-2.5 text-xs">
          <WeeklyDateSelector
            snapshots={snapshots}
            activeSnapshot={activeSnapshot}
            onSelectSnapshot={handleSelectSnapshot}
          />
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
                Chưa có số liệu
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
                Chưa có số liệu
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
              onAddDirectivesBatch={handleAddDirectivesBatch}
              onUpdateDirectiveStatus={handleUpdateDirectiveStatus}
              onUpdateDirective={handleUpdateDirective}
              onDeleteDirective={handleDeleteDirective}
            />
          ) : (
            <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center space-y-3">
              <div className="text-sm font-semibold text-neutral-800">
                Chưa có số liệu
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
            onUpdateDriveSyncConfig={handleUpdateDriveSyncConfig}
            onSyncFromDrive={handleSyncFromDrive}
            onCancelDriveSync={handleCancelDriveSync}
            onImportLocalFiles={handleImportLocalFiles}
          />
        )}
      </main>

      <footer className="bg-white border-t border-neutral-200 mt-auto">
        <div className="max-w-[1440px] mx-auto px-6 py-4 text-center text-xs text-neutral-500">
          © 2026 solieu.online
        </div>
      </footer>

      <IncomingDataConfirmModal
        pending={pendingConfirmation}
        onConfirmSelected={(selectedIds) => void handleConfirmPendingIncoming(selectedIds)}
        onCancel={handleCancelPendingIncoming}
      />
    </div>
  );
}
