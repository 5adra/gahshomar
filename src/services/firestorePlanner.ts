import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type { PlannerItem, RecurrenceRule, Subtask } from '../types/planner';

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_TIME_RE = /^\d{2}:\d{2}$/;

export function makeSafeId(prefix = 'item'): string {
  const raw =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  return VALID_ID_RE.test(cleaned) ? cleaned : `${prefix}_${Date.now()}`;
}

function sanitizeSubtasks(subtasks?: Subtask[]): Subtask[] | undefined {
  if (!subtasks || subtasks.length === 0) return [];
  return subtasks
    .slice(0, 30)
    .map((s) => ({
      id: VALID_ID_RE.test(s.id) ? s.id : makeSafeId('sub'),
      title: s.title.trim().slice(0, 200),
      done: Boolean(s.done),
    }))
    .filter((s) => s.title.length > 0);
}

function sanitizeRecurrence(rec?: RecurrenceRule): RecurrenceRule | undefined {
  if (!rec || rec.frequency === 'none') {
    return { frequency: 'none' };
  }
  const clean: RecurrenceRule = { frequency: rec.frequency };
  if (
    (rec.frequency === 'weekly' || rec.frequency === 'biweekly') &&
    Array.isArray(rec.daysOfWeek)
  ) {
    const validDays = Array.from(
      new Set(
        rec.daysOfWeek
          .map((d) => Math.trunc(d))
          .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6),
      ),
    ).slice(0, 7);
    if (validDays.length > 0) {
      clean.daysOfWeek = validDays;
    }
  }
  if (rec.untilDateKey && VALID_DATE_KEY_RE.test(rec.untilDateKey)) {
    clean.untilDateKey = rec.untilDateKey;
  }
  return clean;
}

function sanitizeCompletedKeys(keys?: string[]): string[] {
  if (!keys || keys.length === 0) return [];
  return Array.from(new Set(keys.filter((k) => VALID_DATE_KEY_RE.test(k)))).slice(-200);
}

function buildSanitizedFirestoreFields(item: PlannerItem, uid: string) {
  const safeId = VALID_ID_RE.test(item.id) ? item.id : makeSafeId('item');
  const safeDateKey = VALID_DATE_KEY_RE.test(item.dateKey) ? item.dateKey : '1405-01-01';
  const safeStart = item.startTime && VALID_TIME_RE.test(item.startTime) ? item.startTime : '';
  const safeEnd = item.endTime && VALID_TIME_RE.test(item.endTime) ? item.endTime : '';
  const safePostponed =
    item.postponedFromDateKey && VALID_DATE_KEY_RE.test(item.postponedFromDateKey)
      ? item.postponedFromDateKey
      : '';
  const safeFocused =
    typeof item.focusedMinutes === 'number' && Number.isFinite(item.focusedMinutes)
      ? Math.max(0, Math.min(100000, Math.round(item.focusedMinutes)))
      : 0;
  const safeReminder =
    typeof item.reminderMinutesBefore === 'number' && Number.isFinite(item.reminderMinutesBefore)
      ? Math.max(-1, Math.min(10080, Math.round(item.reminderMinutesBefore)))
      : -1;

  return {
    id: safeId,
    userId: uid,
    kind: item.kind,
    title: item.title.trim().slice(0, 200) || 'بدون عنوان',
    dateKey: safeDateKey,
    startTime: safeStart,
    endTime: safeEnd,
    completed: Boolean(item.completed),
    category: item.category,
    priority: item.priority,
    notes: (item.notes ?? '').trim().slice(0, 2000),
    recurrence: sanitizeRecurrence(item.recurrence) ?? { frequency: 'none' },
    completedOccurrenceKeys: sanitizeCompletedKeys(item.completedOccurrenceKeys),
    subtasks: sanitizeSubtasks(item.subtasks) ?? [],
    focusedMinutes: safeFocused,
    postponedFromDateKey: safePostponed,
    reminderMinutesBefore: safeReminder,
  };
}

function toIsoString(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString();
  }
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
}

function mapDocToPlannerItem(data: Record<string, unknown>, docId: string): PlannerItem {
  const startTime = typeof data.startTime === 'string' && data.startTime ? data.startTime : undefined;
  const endTime = typeof data.endTime === 'string' && data.endTime ? data.endTime : undefined;
  const notes = typeof data.notes === 'string' && data.notes ? data.notes : undefined;
  const postponedFromDateKey =
    typeof data.postponedFromDateKey === 'string' && data.postponedFromDateKey
      ? data.postponedFromDateKey
      : undefined;
  const rawRec = data.recurrence as RecurrenceRule | undefined;
  const recurrence =
    rawRec && rawRec.frequency && rawRec.frequency !== 'none' ? rawRec : undefined;

  return {
    id: typeof data.id === 'string' ? data.id : docId,
    userId: typeof data.userId === 'string' ? data.userId : undefined,
    kind: data.kind === 'task' ? 'task' : 'event',
    title: typeof data.title === 'string' ? data.title : '',
    dateKey: typeof data.dateKey === 'string' ? data.dateKey : '1405-01-01',
    startTime,
    endTime,
    completed: Boolean(data.completed),
    category: (data.category as PlannerItem['category']) ?? 'work',
    priority: (data.priority as PlannerItem['priority']) ?? 'normal',
    notes,
    recurrence,
    completedOccurrenceKeys: Array.isArray(data.completedOccurrenceKeys)
      ? (data.completedOccurrenceKeys as string[])
      : undefined,
    subtasks: Array.isArray(data.subtasks) && data.subtasks.length > 0
      ? (data.subtasks as Subtask[])
      : undefined,
    focusedMinutes: typeof data.focusedMinutes === 'number' ? data.focusedMinutes : 0,
    postponedFromDateKey,
    reminderMinutesBefore:
      typeof data.reminderMinutesBefore === 'number' && data.reminderMinutesBefore >= -1
        ? Math.round(data.reminderMinutesBefore)
        : undefined,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

/**
 * Ensures /users/{uid} exists before any subcollection write (Master Gate).
 */
export async function ensureUserProfile(user: User): Promise<void> {
  const profilePath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    const displayName = (user.displayName ?? 'کاربر گاه‌شمار').slice(0, 120);
    const email = (user.email ?? '').slice(0, 200);
    const photoURL = (user.photoURL ?? '').slice(0, 600);

    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        email,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export function subscribeUserItems(
  uid: string,
  onData: (items: PlannerItem[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const collectionPath = `users/${uid}/items`;
  const q = query(collection(db, 'users', uid, 'items'), where('userId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapDocToPlannerItem(d.data() as Record<string, unknown>, d.id),
      );
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, collectionPath);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    },
  );
}

export async function createCloudItem(uid: string, item: PlannerItem): Promise<void> {
  const fields = buildSanitizedFirestoreFields(item, uid);
  const path = `users/${uid}/items/${fields.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'items', fields.id), {
      ...fields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudItem(uid: string, item: PlannerItem): Promise<void> {
  const fields = buildSanitizedFirestoreFields(item, uid);
  const path = `users/${uid}/items/${fields.id}`;
  const { id: _id, userId: _userId, ...mutableFields } = fields;
  try {
    await updateDoc(doc(db, 'users', uid, 'items', fields.id), {
      ...mutableFields,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudItem(uid: string, itemId: string): Promise<void> {
  const path = `users/${uid}/items/${itemId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'items', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
