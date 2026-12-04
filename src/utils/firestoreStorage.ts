import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ensureActiveDb, getActiveDb, handleFirestoreError, OperationType } from '../firebase';
import { RawSldhDetailRow } from '../data/khanhSonSldhData';
import {
  DailySldhSnapshot,
  ReportingPeriodMode,
  TomTatRow,
} from './sldhParserAndAggregator';
import { DriveSyncConfig } from './driveAppsScriptSync';

export interface WorkspaceSettingsDoc {
  activeSnapshotId: string;
  periodMode: ReportingPeriodMode;
  driveSyncConfig: DriveSyncConfig;
  seededInitialSnapshots: boolean;
}

export interface DirectiveRecord {
  id: string;
  code: string;
  codeRef: string;
  pillar: string;
  title: string;
  currentDiagnosis: string;
  quantitativeTarget: string;
  actionPlan: string;
  assignedUnit: string;
  deadline: string;
  priority: 'Trọng tâm cấp bách' | 'Ưu tiên cao' | 'Theo dõi định kỳ';
  status: 'Đang triển khai' | 'Đạt tiến độ' | 'Cần đôn đốc';
}

const sanitizeId = (raw: string, fallback = 'item'): string => {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  return cleaned || fallback;
};

const clampStr = (val: string | null | undefined, maxLen: number, fallback = ''): string => {
  const s = typeof val === 'string' ? val : fallback;
  return s.slice(0, maxLen);
};

const sanitizeDetailRows = (rows: RawSldhDetailRow[]): RawSldhDetailRow[] =>
  rows.slice(0, 1500).map((r, idx) => ({
    rowIndex: Number.isInteger(r.rowIndex) ? r.rowIndex : idx + 1,
    code: clampStr(r.code, 64),
    tt: clampStr(r.tt, 32),
    chiTieu: clampStr(r.chiTieu, 300),
    khanhSon: typeof r.khanhSon === 'number' && Number.isFinite(r.khanhSon) ? r.khanhSon : 0,
    khanhSonText: clampStr(r.khanhSonText, 64, '0'),
    toanTinh: typeof r.toanTinh === 'number' && Number.isFinite(r.toanTinh) ? r.toanTinh : 0,
    toanTinhText: clampStr(r.toanTinhText, 64, '0'),
    isPercent: Boolean(r.isPercent),
  }));

const sanitizeTomTatRows = (rows: TomTatRow[]): TomTatRow[] =>
  rows.slice(0, 100).map((r, idx) => {
    const out: TomTatRow = {
      id: sanitizeId(r.id || `tt-${idx + 1}`),
      stt: Number.isInteger(r.stt) ? r.stt : idx + 1,
      codeRef: clampStr(r.codeRef, 64),
      chiTieuChuyenMon: clampStr(r.chiTieuChuyenMon, 200, 'Chỉ tiêu'),
      unit: r.unit,
      ngayHomNay: Number.isFinite(r.ngayHomNay) ? r.ngayHomNay : 0,
      soHomTruoc: Number.isFinite(r.soHomTruoc) ? r.soHomTruoc : 0,
      soDauThangAbs: Number.isFinite(r.soDauThangAbs) ? r.soDauThangAbs : 0,
      soDauThangPct: Number.isFinite(r.soDauThangPct) ? r.soDauThangPct : 0,
      soDauNamAbs: Number.isFinite(r.soDauNamAbs) ? r.soDauNamAbs : 0,
      soDauNamPct: Number.isFinite(r.soDauNamPct) ? r.soDauNamPct : 0,
      soKeHoachQuyPct: Number.isFinite(r.soKeHoachQuyPct) ? r.soKeHoachQuyPct : 0,
      soKeHoachNamPct: Number.isFinite(r.soKeHoachNamPct) ? r.soKeHoachNamPct : 0,
      khQuyNay: Number.isFinite(r.khQuyNay) ? r.khQuyNay : 0,
      khThangNay: Number.isFinite(r.khThangNay) ? r.khThangNay : 0,
      khNamNay: Number.isFinite(r.khNamNay) ? r.khNamNay : 0,
      thNamTruoc: Number.isFinite(r.thNamTruoc) ? r.thNamTruoc : 0,
      thQuyTruoc: Number.isFinite(r.thQuyTruoc) ? r.thQuyTruoc : 0,
      thThangTruoc: Number.isFinite(r.thThangTruoc) ? r.thThangTruoc : 0,
    };
    if (typeof r.isPercentRow === 'boolean') {
      out.isPercentRow = r.isPercentRow;
    }
    if (typeof r.inverseGood === 'boolean') {
      out.inverseGood = r.inverseGood;
    }
    return out;
  });

const sanitizeDriveConfig = (cfg: DriveSyncConfig): DriveSyncConfig => ({
  scriptUrl: clampStr(cfg.scriptUrl, 500),
  apiToken: clampStr(cfg.apiToken, 256),
  autoSyncEnabled: Boolean(cfg.autoSyncEnabled),
  autoSyncTime: clampStr(cfg.autoSyncTime, 16, '07:30'),
  driveFolderPath: clampStr(cfg.driveFolderPath, 128, 'SOLIEU') || 'SOLIEU',
  lastSyncAt: cfg.lastSyncAt ? clampStr(cfg.lastSyncAt, 64) : null,
  lastSyncedFileName: cfg.lastSyncedFileName ? clampStr(cfg.lastSyncedFileName, 200) : null,
});

const parseReportDateValue = (reportDate: string): number => {
  const m = reportDate.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return 0;
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime();
};

export const subscribeSnapshots = (
  uid: string,
  onData: (snapshots: DailySldhSnapshot[]) => void,
  onError: (err: unknown) => void
): Unsubscribe => {
  const path = 'snapshots';
  const q = query(collection(getActiveDb(), path), where('ownerUid', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: DailySldhSnapshot[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          fileName: String(data.fileName || ''),
          reportDate: String(data.reportDate || ''),
          titleLine: String(data.titleLine || ''),
          fxLine: String(data.fxLine || ''),
          syncedAt: String(data.syncedAt || ''),
          sourcePath: String(data.sourcePath || ''),
          detailRows: Array.isArray(data.detailRows) ? (data.detailRows as RawSldhDetailRow[]) : [],
          tomTatRows: Array.isArray(data.tomTatRows) ? (data.tomTatRows as TomTatRow[]) : [],
        };
      });
      items.sort((a, b) => parseReportDateValue(b.reportDate) - parseReportDateValue(a.reportDate));
      onData(items);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
};

export const saveSnapshotToFirestore = async (
  uid: string,
  snap: DailySldhSnapshot
): Promise<void> => {
  await ensureActiveDb();
  const safeId = sanitizeId(snap.id, `sldh-${Date.now()}`);
  const docPath = `snapshots/${safeId}`;
  const docRef = doc(getActiveDb(), 'snapshots', safeId);

  const payloadBase = {
    fileName: clampStr(snap.fileName, 200, 'sldh.xlsx'),
    reportDate: clampStr(snap.reportDate, 32, '01/01/2026'),
    titleLine: clampStr(snap.titleLine, 300),
    fxLine: clampStr(snap.fxLine, 200),
    syncedAt: clampStr(snap.syncedAt, 64),
    sourcePath: clampStr(snap.sourcePath, 300),
    detailRows: sanitizeDetailRows(snap.detailRows),
    tomTatRows: sanitizeTomTatRows(snap.tomTatRows),
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      await updateDoc(docRef, payloadBase);
    } else {
      await setDoc(docRef, {
        id: safeId,
        ownerUid: uid,
        ...payloadBase,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
};

export const updateSnapshotTomTatInFirestore = async (
  snapshotId: string,
  tomTatRows: TomTatRow[]
): Promise<void> => {
  const safeId = sanitizeId(snapshotId);
  const docPath = `snapshots/${safeId}`;
  try {
    await updateDoc(doc(getActiveDb(), 'snapshots', safeId), {
      tomTatRows: sanitizeTomTatRows(tomTatRows),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
};

export const updateSnapshotDetailsInFirestore = async (
  snapshotId: string,
  detailRows: RawSldhDetailRow[],
  tomTatRows: TomTatRow[]
): Promise<void> => {
  const safeId = sanitizeId(snapshotId);
  const docPath = `snapshots/${safeId}`;
  try {
    await updateDoc(doc(getActiveDb(), 'snapshots', safeId), {
      detailRows: sanitizeDetailRows(detailRows),
      tomTatRows: sanitizeTomTatRows(tomTatRows),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
};

export const deleteSnapshotFromFirestore = async (snapshotId: string): Promise<void> => {
  await ensureActiveDb();
  const safeId = sanitizeId(snapshotId);
  const docPath = `snapshots/${safeId}`;
  try {
    await deleteDoc(doc(getActiveDb(), 'snapshots', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
};

export const subscribeWorkspaceSettings = (
  uid: string,
  onData: (settings: WorkspaceSettingsDoc | null) => void,
  onError: (err: unknown) => void
): Unsubscribe => {
  const path = 'workspace_settings';
  const q = query(collection(getActiveDb(), path), where('ownerUid', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const mainDoc = snapshot.docs.find((d) => d.id === 'main') || snapshot.docs[0];
      if (!mainDoc) {
        onData(null);
        return;
      }
      const data = mainDoc.data();
      onData({
        activeSnapshotId: String(data.activeSnapshotId || 'none'),
        periodMode: (data.periodMode as ReportingPeriodMode) || 'NGAY',
        driveSyncConfig: data.driveSyncConfig as DriveSyncConfig,
        seededInitialSnapshots: Boolean(data.seededInitialSnapshots),
      });
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
};

export const initializeWorkspaceAndSeedIfNeeded = async (
  uid: string,
  initialSnapshots: DailySldhSnapshot[],
  defaultSettings: WorkspaceSettingsDoc
): Promise<void> => {
  await ensureActiveDb();
  const settingsRef = doc(getActiveDb(), 'workspace_settings', 'main');
  try {
    const snap = await getDoc(settingsRef);
    if (snap.exists() && snap.data()?.seededInitialSnapshots === true) {
      return;
    }

    const existingSnapQuery = await getDocs(
      query(collection(getActiveDb(), 'snapshots'), where('ownerUid', '==', uid))
    );
    const existingIds = new Set(existingSnapQuery.docs.map((d) => d.id));

    const batch = writeBatch(getActiveDb());
    for (const item of initialSnapshots) {
      const safeId = sanitizeId(item.id);
      if (!existingIds.has(safeId)) {
        const itemRef = doc(getActiveDb(), 'snapshots', safeId);
        batch.set(itemRef, {
          id: safeId,
          ownerUid: uid,
          fileName: clampStr(item.fileName, 200),
          reportDate: clampStr(item.reportDate, 32),
          titleLine: clampStr(item.titleLine, 300),
          fxLine: clampStr(item.fxLine, 200),
          syncedAt: clampStr(item.syncedAt, 64),
          sourcePath: clampStr(item.sourcePath, 300),
          detailRows: sanitizeDetailRows(item.detailRows),
          tomTatRows: sanitizeTomTatRows(item.tomTatRows),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (!snap.exists()) {
      batch.set(settingsRef, {
        ownerUid: uid,
        activeSnapshotId: sanitizeId(defaultSettings.activeSnapshotId, 'none'),
        periodMode: defaultSettings.periodMode,
        driveSyncConfig: sanitizeDriveConfig(defaultSettings.driveSyncConfig),
        seededInitialSnapshots: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(settingsRef, {
        seededInitialSnapshots: true,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'workspace_settings/main');
  }
};

export const saveWorkspaceSettingsPatch = async (
  uid: string,
  patch: Partial<WorkspaceSettingsDoc>,
  fallbackFull: WorkspaceSettingsDoc
): Promise<void> => {
  await ensureActiveDb();
  const settingsRef = doc(getActiveDb(), 'workspace_settings', 'main');
  const docPath = 'workspace_settings/main';
  try {
    const existing = await getDoc(settingsRef);
    if (!existing.exists()) {
      const merged: WorkspaceSettingsDoc = {
        ...fallbackFull,
        ...patch,
      };
      await setDoc(settingsRef, {
        ownerUid: uid,
        activeSnapshotId: sanitizeId(merged.activeSnapshotId, 'none'),
        periodMode: merged.periodMode,
        driveSyncConfig: sanitizeDriveConfig(merged.driveSyncConfig),
        seededInitialSnapshots: merged.seededInitialSnapshots,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const updatePayload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.activeSnapshotId !== undefined) {
      updatePayload.activeSnapshotId = sanitizeId(patch.activeSnapshotId, 'none');
    }
    if (patch.periodMode !== undefined) {
      updatePayload.periodMode = patch.periodMode;
    }
    if (patch.driveSyncConfig !== undefined) {
      updatePayload.driveSyncConfig = sanitizeDriveConfig(patch.driveSyncConfig);
    }
    if (patch.seededInitialSnapshots !== undefined) {
      updatePayload.seededInitialSnapshots = patch.seededInitialSnapshots;
    }
    await updateDoc(settingsRef, updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
};

export const subscribeDirectives = (
  uid: string,
  onData: (directives: DirectiveRecord[]) => void,
  onError: (err: unknown) => void
): Unsubscribe => {
  const path = 'directives';
  const q = query(collection(getActiveDb(), path), where('ownerUid', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: DirectiveRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          code: String(data.code || ''),
          codeRef: String(data.codeRef || ''),
          pillar: String(data.pillar || ''),
          title: String(data.title || ''),
          currentDiagnosis: String(data.currentDiagnosis || ''),
          quantitativeTarget: String(data.quantitativeTarget || ''),
          actionPlan: String(data.actionPlan || ''),
          assignedUnit: String(data.assignedUnit || ''),
          deadline: String(data.deadline || ''),
          priority: (data.priority as DirectiveRecord['priority']) || 'Trọng tâm cấp bách',
          status: (data.status as DirectiveRecord['status']) || 'Đang triển khai',
        };
      });
      onData(items);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
};

export const createDirectiveInFirestore = async (
  uid: string,
  dir: DirectiveRecord
): Promise<void> => {
  const safeId = sanitizeId(dir.id, `ks-dir-${Date.now()}`);
  const docPath = `directives/${safeId}`;
  try {
    await setDoc(doc(getActiveDb(), 'directives', safeId), {
      id: safeId,
      ownerUid: uid,
      code: clampStr(dir.code, 32, 'ĐH-01'),
      codeRef: clampStr(dir.codeRef, 64),
      pillar: clampStr(dir.pillar, 120),
      title: clampStr(dir.title, 300, 'Chỉ đạo điều hành'),
      currentDiagnosis: clampStr(dir.currentDiagnosis, 2000),
      quantitativeTarget: clampStr(dir.quantitativeTarget, 1000),
      actionPlan: clampStr(dir.actionPlan, 2000),
      assignedUnit: clampStr(dir.assignedUnit, 200),
      deadline: clampStr(dir.deadline, 32),
      priority: dir.priority,
      status: dir.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
};

export const seedDirectivesIfNeeded = async (
  uid: string,
  initialDirectives: DirectiveRecord[],
  existingIds: Set<string>
): Promise<void> => {
  const batch = writeBatch(getActiveDb());
  let hasWrites = false;
  for (const dir of initialDirectives) {
    const safeId = sanitizeId(dir.id);
    if (!existingIds.has(safeId)) {
      hasWrites = true;
      batch.set(doc(getActiveDb(), 'directives', safeId), {
        id: safeId,
        ownerUid: uid,
        code: clampStr(dir.code, 32, 'ĐH-01'),
        codeRef: clampStr(dir.codeRef, 64),
        pillar: clampStr(dir.pillar, 120),
        title: clampStr(dir.title, 300),
        currentDiagnosis: clampStr(dir.currentDiagnosis, 2000),
        quantitativeTarget: clampStr(dir.quantitativeTarget, 1000),
        actionPlan: clampStr(dir.actionPlan, 2000),
        assignedUnit: clampStr(dir.assignedUnit, 200),
        deadline: clampStr(dir.deadline, 32),
        priority: dir.priority,
        status: dir.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }
  if (!hasWrites) return;
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'directives');
  }
};

export const updateDirectiveStatusInFirestore = async (
  directiveId: string,
  status: DirectiveRecord['status']
): Promise<void> => {
  const safeId = sanitizeId(directiveId);
  const docPath = `directives/${safeId}`;
  try {
    await updateDoc(doc(getActiveDb(), 'directives', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
};

export const updateDirectiveInFirestore = async (
  dir: DirectiveRecord
): Promise<void> => {
  const safeId = sanitizeId(dir.id);
  const docPath = `directives/${safeId}`;
  try {
    await updateDoc(doc(getActiveDb(), 'directives', safeId), {
      code: clampStr(dir.code, 32, 'ĐH-01'),
      codeRef: clampStr(dir.codeRef, 64),
      pillar: clampStr(dir.pillar, 120),
      title: clampStr(dir.title, 300, 'Chỉ đạo điều hành'),
      currentDiagnosis: clampStr(dir.currentDiagnosis, 2000),
      quantitativeTarget: clampStr(dir.quantitativeTarget, 1000),
      actionPlan: clampStr(dir.actionPlan, 2000),
      assignedUnit: clampStr(dir.assignedUnit, 200),
      deadline: clampStr(dir.deadline, 32),
      priority: dir.priority,
      status: dir.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
};

export const deleteDirectiveFromFirestore = async (directiveId: string): Promise<void> => {
  const safeId = sanitizeId(directiveId);
  const docPath = `directives/${safeId}`;
  try {
    await deleteDoc(doc(getActiveDb(), 'directives', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
};
