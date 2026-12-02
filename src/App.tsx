import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Lock } from 'lucide-react';
import {
  buildTomTatFromDetailRows,
  DailySldhSnapshot,
  exportTwoSheetSldhWorkbook,
  getInitialSnapshots,
  PERIOD_MODE_LABELS,
  ReportingPeriodMode,
  TomTatRow,
} from './utils/sldhParserAndAggregator';
import {
  checkSessionStillUnlocked,
  hasActiveAuthRequirement,
  loadLocalSecurityConfig,
  LocalSecurityConfig,
  lockSessionNow,
  markSessionUnlocked,
  saveLocalSecurityConfig,
} from './utils/securityCrypto';
import {
  DriveSyncConfig,
  fetchLatestSldhFromAppsScript,
  loadCachedDriveSnapshots,
  loadDriveSyncConfig,
  saveCachedDriveSnapshots,
  saveDriveSyncConfig,
} from './utils/driveAppsScriptSync';
import { ExecutiveOverview } from './components/ExecutiveOverview';
import { DetailedOperationsTable } from './components/DetailedOperationsTable';
import { FinancialPlanningAdvisory } from './components/FinancialPlanningAdvisory';
import { SolieuSyncCenter } from './components/SolieuSyncCenter';
import { AuthGateScreen } from './components/AuthGateScreen';
import { SecuritySettingsPanel } from './components/SecuritySettingsPanel';

type ActiveTab = 'TOMTAT' | 'CHITIET' | 'PLANNING' | 'SOLIEU_SYNC' | 'SETTINGS';

export default function App() {
  const [securityConfig, setSecurityConfig] = useState<LocalSecurityConfig>(() =>
    loadLocalSecurityConfig()
  );
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() =>
    checkSessionStillUnlocked(loadLocalSecurityConfig())
  );
  const lastActivityRef = useRef<number>(Date.now());

  const [snapshots, setSnapshots] = useState<DailySldhSnapshot[]>(() => {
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
  });
  const [activeSnapshotId, setActiveSnapshotId] = useState<string>(() => {
    const cachedDrive = loadCachedDriveSnapshots();
    return cachedDrive[0]?.id || 'sldh-301126';
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('TOMTAT');
  const [periodMode, setPeriodMode] = useState<ReportingPeriodMode>('NGAY');
  const [highlightedCode, setHighlightedCode] = useState<string | null>(null);

  // Google Drive Apps Script auto-sync settings
  const [driveSyncConfig, setDriveSyncConfig] = useState<DriveSyncConfig>(() =>
    loadDriveSyncConfig()
  );
  const [isAutoSyncingDrive, setIsAutoSyncingDrive] = useState<boolean>(false);
  const hasAutoSyncedOnUnlockRef = useRef<boolean>(false);
  const lastScheduledSlotRef = useRef<string>('');

  const authRequired = hasActiveAuthRequirement(securityConfig);

  useEffect(() => {
    if (!authRequired || !isUnlocked || securityConfig.autoLockMinutes <= 0) {
      return;
    }

    let lastSavedTouch = Date.now();
    const recordActivity = () => {
      const now = Date.now();
      lastActivityRef.current = now;
      if (now - lastSavedTouch > 15000) {
        lastSavedTouch = now;
        markSessionUnlocked();
      }
    };

    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, recordActivity, { passive: true }));

    const intervalId = window.setInterval(() => {
      const idleMs = Date.now() - lastActivityRef.current;
      if (idleMs >= securityConfig.autoLockMinutes * 60 * 1000) {
        lockSessionNow();
        setIsUnlocked(false);
      }
    }, 15000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, recordActivity));
      window.clearInterval(intervalId);
    };
  }, [authRequired, isUnlocked, securityConfig.autoLockMinutes]);

  const handleUpdateSecurityConfig = (nextConfig: LocalSecurityConfig) => {
    saveLocalSecurityConfig(nextConfig);
    setSecurityConfig(nextConfig);
    if (hasActiveAuthRequirement(nextConfig) && isUnlocked) {
      lastActivityRef.current = Date.now();
      markSessionUnlocked();
    } else if (!hasActiveAuthRequirement(nextConfig)) {
      setIsUnlocked(true);
    }
  };

  const handleUnlockSuccess = () => {
    lastActivityRef.current = Date.now();
    markSessionUnlocked();
    setIsUnlocked(true);
  };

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

      setSnapshots((prev) => {
        const filtered = prev.filter((s) => s.id !== snapshot.id);
        const next = [snapshot, ...filtered];
        saveCachedDriveSnapshots(next);
        return next;
      });
      setActiveSnapshotId(snapshot.id);

      const now = new Date();
      const updatedCfg: DriveSyncConfig = {
        ...cfg,
        lastSyncAt: `${now.toLocaleDateString('vi-VN')} ${now.toTimeString().slice(0, 8)}`,
        lastSyncedFileName: snapshot.fileName,
      };
      saveDriveSyncConfig(updatedCfg);
      setDriveSyncConfig(updatedCfg);

      return snapshot;
    } finally {
      setIsAutoSyncingDrive(false);
    }
  };

  // Auto-sync from Google Drive once right after unlock when configured
  useEffect(() => {
    if (!isUnlocked) {
      hasAutoSyncedOnUnlockRef.current = false;
      return;
    }
    if (
      hasAutoSyncedOnUnlockRef.current ||
      !driveSyncConfig.autoSyncEnabled ||
      !driveSyncConfig.scriptUrl.trim() ||
      !driveSyncConfig.apiToken.trim()
    ) {
      return;
    }
    hasAutoSyncedOnUnlockRef.current = true;
    handleSyncFromDrive(driveSyncConfig).catch(() => {
      // Silent background failure on auto-sync; user can retry with details in Dữ liệu tab
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isUnlocked]);

  // Scheduled daily auto-sync timer while workspace is open
  useEffect(() => {
    if (
      !isUnlocked ||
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
          // Silent retry on next manual trigger or reload
        });
      }
    }, 30000);

    return () => window.clearInterval(timerId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isUnlocked, driveSyncConfig.autoSyncEnabled, driveSyncConfig.autoSyncTime, driveSyncConfig.scriptUrl, driveSyncConfig.apiToken]);

  const handleUpdateDriveSyncConfig = (nextConfig: DriveSyncConfig) => {
    saveDriveSyncConfig(nextConfig);
    setDriveSyncConfig(nextConfig);
  };

  const handleLockNow = () => {
    lockSessionNow();
    setIsUnlocked(false);
  };

  if (authRequired && !isUnlocked) {
    return (
      <AuthGateScreen
        config={securityConfig}
        onUnlockSuccess={handleUnlockSuccess}
      />
    );
  }

  const activeSnapshot =
    snapshots.find((s) => s.id === activeSnapshotId) || snapshots[0];

  const handleSelectSnapshot = (snap: DailySldhSnapshot) => {
    setSnapshots((prev) => {
      const exists = prev.some((s) => s.id === snap.id);
      return exists ? prev.map((s) => (s.id === snap.id ? snap : s)) : [snap, ...prev];
    });
    setActiveSnapshotId(snap.id);
  };

  const handleUploadSnapshotSuccess = (newSnap: DailySldhSnapshot) => {
    setSnapshots((prev) => [newSnap, ...prev]);
    setActiveSnapshotId(newSnap.id);
    setActiveTab('TOMTAT');
  };

  const handleUpdateTomTatRow = (updatedRow: TomTatRow) => {
    setSnapshots((prev) =>
      prev.map((snap) => {
        if (snap.id !== activeSnapshot.id) return snap;
        return {
          ...snap,
          tomTatRows: snap.tomTatRows.map((r) =>
            r.id === updatedRow.id ? updatedRow : r
          ),
        };
      })
    );
  };

  const handleUpdateDetailRow = (
    rowIndex: number,
    newKsValue: number,
    newKsText: string
  ) => {
    setSnapshots((prev) =>
      prev.map((snap) => {
        if (snap.id !== activeSnapshot.id) return snap;
        const updatedDetails = snap.detailRows.map((r) =>
          r.rowIndex === rowIndex
            ? { ...r, khanhSon: newKsValue, khanhSonText: newKsText }
            : r
        );
        return {
          ...snap,
          detailRows: updatedDetails,
          tomTatRows: buildTomTatFromDetailRows(updatedDetails),
        };
      })
    );
  };

  const handleJumpToDetailCode = (code: string) => {
    setHighlightedCode(code);
    setActiveTab('CHITIET');
  };

  const handleExportExcel = () => {
    exportTwoSheetSldhWorkbook(activeSnapshot, periodMode, snapshots);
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
            <a
              href="#caidat"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('SETTINGS');
              }}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'SETTINGS'
                  ? 'border-white text-white font-semibold'
                  : 'border-transparent hover:text-white hover:border-white/50'
              }`}
            >
              Cài đặt
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-4 py-2 text-xs font-semibold text-[#A61C3C] bg-white hover:bg-neutral-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
            <span>
              Kỳ tổng hợp:{' '}
              <strong className="text-[#0E7C47]">{PERIOD_MODE_LABELS[periodMode]}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-neutral-500 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>Ngày số liệu:</span>
            </span>
            <select
              value={activeSnapshot.id}
              onChange={(e) => {
                const found = snapshots.find((s) => s.id === e.target.value);
                if (found) setActiveSnapshotId(found.id);
              }}
              className="px-2.5 py-1 text-xs font-mono bg-[#F8F9FA] border border-neutral-300 rounded-md text-neutral-900 cursor-pointer"
            >
              {snapshots.map((snap) => (
                <option key={snap.id} value={snap.id}>
                  {snap.reportDate} — {snap.fileName}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setActiveTab('SOLIEU_SYNC')}
              className="px-2.5 py-1 text-xs font-medium text-[#A61C3C] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Nạp file SLDH mới
            </button>
            {authRequired && (
              <button
                type="button"
                onClick={handleLockNow}
                className="px-2.5 py-1 text-xs font-medium text-neutral-700 hover:text-[#A61C3C] border border-neutral-300 rounded-md flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                title="Khóa màn hình và yêu cầu đăng nhập lại"
              >
                <Lock className="w-3 h-3" />
                <span>Khóa</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Container (1440px Desktop Baseline) */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-8">
        {activeTab === 'TOMTAT' && (
          <ExecutiveOverview
            snapshot={activeSnapshot}
            allSnapshots={snapshots}
            periodMode={periodMode}
            onChangePeriodMode={setPeriodMode}
            onUpdateTomTatRow={handleUpdateTomTatRow}
            onJumpToDetailCode={handleJumpToDetailCode}
            onOpenSyncTab={() => setActiveTab('SOLIEU_SYNC')}
            onExportExcel={handleExportExcel}
          />
        )}

        {activeTab === 'CHITIET' && (
          <DetailedOperationsTable
            snapshot={activeSnapshot}
            allSnapshots={snapshots}
            periodMode={periodMode}
            highlightedCode={highlightedCode}
            onClearHighlight={() => setHighlightedCode(null)}
            onUpdateDetailRow={handleUpdateDetailRow}
            onExportExcel={handleExportExcel}
          />
        )}

        {activeTab === 'PLANNING' && (
          <FinancialPlanningAdvisory snapshot={activeSnapshot} />
        )}

        {activeTab === 'SOLIEU_SYNC' && (
          <SolieuSyncCenter
            snapshots={snapshots}
            activeSnapshotId={activeSnapshot.id}
            driveSyncConfig={driveSyncConfig}
            isAutoSyncingDrive={isAutoSyncingDrive}
            onSelectSnapshot={handleSelectSnapshot}
            onUploadSnapshotSuccess={handleUploadSnapshotSuccess}
            onUpdateDriveSyncConfig={handleUpdateDriveSyncConfig}
            onSyncFromDrive={handleSyncFromDrive}
            onExportTwoSheetExcel={handleExportExcel}
          />
        )}

        {activeTab === 'SETTINGS' && (
          <SecuritySettingsPanel
            config={securityConfig}
            onUpdateConfig={handleUpdateSecurityConfig}
            onLockNow={handleLockNow}
          />
        )}
      </main>
    </div>
  );
}
