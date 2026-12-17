import React, { useState, useEffect, useCallback } from 'react';

export const COURSE_FILTER_STORAGE_KEY = 'pod_selected_course_filter';

const ALL_VALID_COURSES = ['ALL', 'OR1', 'OR2', 'OM'];
const STRICT_COURSES = ['OR1', 'OR2', 'OM'];

const normalizeCourse = (value) => (value ? String(value).trim().toUpperCase() : '');

/**
 * Shared course filter hook backed by sessionStorage so students focusing
 * on one course keep their selected filter across hub and history views.
 */
export const useCourseFilter = ({ includeAll = true, initialCourse = null } = {}) => {
  const validCourses = includeAll ? ALL_VALID_COURSES : STRICT_COURSES;
  const fallbackCourse = includeAll ? 'ALL' : 'OR1';

  const isValid = useCallback(
    (candidate) => validCourses.includes(normalizeCourse(candidate)),
    // validCourses is static per includeAll boolean
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [includeAll]
  );

  const [course, setCourseState] = useState(() => {
    const normInitial = normalizeCourse(initialCourse);
    if (normInitial && validCourses.includes(normInitial)) {
      return normInitial;
    }
    try {
      const stored = normalizeCourse(sessionStorage.getItem(COURSE_FILTER_STORAGE_KEY));
      if (stored && validCourses.includes(stored)) {
        return stored;
      }
    } catch {
      // ignore sessionStorage access issues
    }
    return fallbackCourse;
  });

  useEffect(() => {
    const normInitial = normalizeCourse(initialCourse);
    if (normInitial && isValid(normInitial)) {
      setCourseState(normInitial);
      try {
        sessionStorage.setItem(COURSE_FILTER_STORAGE_KEY, normInitial);
      } catch {
        // ignore sessionStorage access issues
      }
    }
  }, [initialCourse, isValid]);

  const setCourse = useCallback(
    (nextCourse) => {
      const normNext = normalizeCourse(nextCourse);
      if (!isValid(normNext)) return;
      setCourseState(normNext);
      try {
        sessionStorage.setItem(COURSE_FILTER_STORAGE_KEY, normNext);
      } catch {
        // ignore sessionStorage access issues
      }
    },
    [isValid]
  );

  return [course, setCourse];
};

/**
 * Shared accessible pill filter-chip bar reusing .visual-filter-bar / .visual-filter-chip
 * across Solver, Daily Challenge, History, and Visuals hubs.
 */
const CourseFilterBar = ({
  value,
  onChange,
  options = [],
  ariaLabel = 'Course filter',
  compact = false,
  className = '',
}) => {
  const barClasses = [
    'visual-filter-bar',
    compact ? 'visual-filter-bar--compact' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={barClasses} role="tablist" aria-label={ariaLabel}>
      {options.map((opt) => {
        const isActive = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(opt.id)}
            className={`visual-filter-chip ${isActive ? 'is-active' : ''}`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
};

export default CourseFilterBar;
