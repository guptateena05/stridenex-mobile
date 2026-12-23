import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  activateSkillEnrollment,
  completeSkillAssessment,
  getSkillEnrollment,
  getStudentSkillEnrollments,
  SkillEnrollment,
  SkillEnrollmentStatus,
  SkillLevel,
  toggleSkillPoint,
  updateSkillEnrollmentStatus,
} from '@/api/student.services';
import { ToastOptions, ToastType } from '@/context/ToastContext';
import { parseBackendError } from '@/utils/error.utils';

type ShowToast = (message: string, type?: ToastType, options?: ToastOptions) => void;

const STATUS_PRIORITY: SkillEnrollmentStatus[] = ['Active', 'Paused', 'Completed'];

export const isPointDone = (status?: string) => (status || '').toLowerCase() === 'completed';

export const isEnrollmentVerified = (e?: SkillEnrollment | null) =>
  !!e && (e.status === 'Completed' || Number(e.assessment_passed) === 1);

export const isAssessmentReady = (e: SkillEnrollment) =>
  e.status === 'Active' && (Number(e.assessment_unlocked) === 1 || Number(e.total_points) === 0);

/** Show unsaved ticks on top of the server's data. The test stays locked until they are saved. */
const applyPending = (e: SkillEnrollment, pending: Record<string, boolean>): SkillEnrollment => {
  const points = e.learning_points;
  if (!points?.some((p) => p.name in pending)) return e;
  const next = points.map((p) =>
    p.name in pending ? { ...p, status: pending[p.name] ? 'Completed' : 'Not Started' } : p
  );
  const done = next.filter((p) => isPointDone(p.status)).length;
  return {
    ...e,
    learning_points: next,
    completed_points: done,
    completion_percent: next.length > 0 ? (done / next.length) * 100 : 0,
    assessment_unlocked: 0,
  };
};

/** The student's single-skill enrollments, and every action on them. */
export function useSkillEnrollments(showToast: ShowToast) {
  const [items, setItems] = useState<SkillEnrollment[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  // Unsaved ticks: learning point row id -> wanted state.
  const [pendingPoints, setPendingPoints] = useState<Record<string, boolean>>({});

  const inFlight = useRef(new Set<string>());
  const queues = useRef(new Map<string, Promise<unknown>>());
  // When each enrollment last changed, so a slower list response can't overwrite newer data.
  const clock = useRef(0);
  const changedAt = useRef(new Map<string, number>());

  const upsert = useCallback((e: SkillEnrollment) => {
    changedAt.current.set(e.name, ++clock.current);
    setItems((prev) =>
      prev.some((p) => p.name === e.name)
        ? prev.map((p) => (p.name === e.name ? { ...p, ...e } : p))
        : [e, ...prev]
    );
  }, []);

  /** Run requests for one enrollment in order: the backend saves the whole document each time. */
  const enqueue = useCallback(<T,>(name: string, task: () => Promise<T>): Promise<T> => {
    const run = (queues.current.get(name) ?? Promise.resolve()).then(task);
    queues.current.set(name, run.catch(() => undefined));
    return run;
  }, []);

  const refresh = useCallback(async () => {
    const startedAt = ++clock.current;
    try {
      const list = await getStudentSkillEnrollments();
      const isNewer = (name: string) => (changedAt.current.get(name) ?? 0) > startedAt;
      setItems((prev) => {
        const local = new Map(prev.map((p) => [p.name, p]));
        const listed = new Set(list.map((e) => e.name));
        return [
          ...prev.filter((p) => !listed.has(p.name) && isNewer(p.name)),
          ...list.map((e) => {
            const existing = local.get(e.name);
            return existing && isNewer(e.name) ? existing : { ...existing, ...e };
          }),
        ];
      });
      setStatus('ready');
    } catch (err) {
      console.error('Failed to fetch skill enrollments:', err);
      setStatus((prev) => (prev === 'ready' ? prev : 'error'));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const loadDetail = useCallback(
    (name: string) => enqueue(name, async () => upsert(await getSkillEnrollment(name))),
    [enqueue, upsert]
  );

  const activate = useCallback(
    async (skill: string, level: SkillLevel, careerPath?: string): Promise<SkillEnrollment | null> => {
      const key = `activate:${skill.trim().toLowerCase()}`;
      if (inFlight.current.has(key)) return null;
      inFlight.current.add(key);
      try {
        const { enrollment } = await activateSkillEnrollment(skill, level, careerPath);
        upsert(enrollment);
        return enrollment;
      } catch (err) {
        console.error('Failed to activate skill:', err);
        showToast(parseBackendError(err, 'Failed to activate skill.'), 'error');
        return null;
      } finally {
        inFlight.current.delete(key);
      }
    },
    [showToast, upsert]
  );

  const togglePoint = useCallback(
    async (enrollmentName: string, pointName: string, completed: boolean) => {
      if (inFlight.current.has(pointName)) return;
      inFlight.current.add(pointName);
      setPendingPoints((prev) => ({ ...prev, [pointName]: completed }));
      try {
        upsert(
          await enqueue(enrollmentName, () => toggleSkillPoint(enrollmentName, pointName, completed))
        );
      } catch (err) {
        console.error('Failed to update learning point:', err);
        showToast(parseBackendError(err, 'Failed to update topic.'), 'error');
      } finally {
        inFlight.current.delete(pointName);
        setPendingPoints((prev) => {
          const next = { ...prev };
          delete next[pointName];
          return next;
        });
      }
    },
    [enqueue, showToast, upsert]
  );

  const changeStatus = useCallback(
    async (
      enrollment: SkillEnrollment,
      next: 'active' | 'paused' | 'abandoned'
    ): Promise<boolean> => {
      try {
        const updated = await enqueue(enrollment.name, () =>
          updateSkillEnrollmentStatus(enrollment.name, next)
        );
        const label = { active: 'Active', paused: 'Paused', abandoned: 'Abandoned' } as const;
        upsert({ ...enrollment, ...updated, status: label[next] });
        return true;
      } catch (err) {
        console.error('Failed to update skill status:', err);
        showToast(parseBackendError(err, 'Failed to update skill.'), 'error');
        return false;
      }
    },
    [enqueue, showToast, upsert]
  );

  /** Link a passed test to the enrollment. True only once the backend reports the skill as verified. */
  const completeAssessment = useCallback(
    async (enrollmentName: string, skillTest: string): Promise<boolean> => {
      let failure: unknown = null;
      try {
        const updated = await enqueue(enrollmentName, () =>
          completeSkillAssessment(enrollmentName, skillTest)
        );
        if (updated) upsert(updated);
      } catch (err) {
        failure = err;
      }
      // The test flow can complete the enrollment by itself, so the saved record decides.
      try {
        const latest = await enqueue(enrollmentName, () => getSkillEnrollment(enrollmentName));
        upsert(latest);
        if (isEnrollmentVerified(latest)) return true;
      } catch (err) {
        if (!failure) failure = err;
      }
      console.error('Failed to complete skill assessment:', failure);
      const errDetail = failure ? parseBackendError(failure, '') : '';
      showToast(
        `You passed, but the skill could not be verified yet${errDetail ? `: ${errDetail}` : '.'}`,
        'error'
      );
      return false;
    },
    [enqueue, showToast, upsert]
  );

  const enrollments = useMemo(
    () => items.map((e) => applyPending(e, pendingPoints)),
    [items, pendingPoints]
  );

  const findBySkill = useCallback(
    (skill: string) => {
      const key = skill.trim().toLowerCase();
      const matches = enrollments.filter((e) => e.skill.trim().toLowerCase() === key);
      for (const wanted of STATUS_PRIORITY) {
        const match = matches.find((e) => e.status === wanted);
        if (match) return match;
      }
      return undefined;
    },
    [enrollments]
  );

  return {
    enrollments,
    status,
    pendingPoints,
    refresh,
    loadDetail,
    activate,
    togglePoint,
    changeStatus,
    completeAssessment,
    findBySkill,
  };
}
