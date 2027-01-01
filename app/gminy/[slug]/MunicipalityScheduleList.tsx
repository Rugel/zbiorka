'use client';

import { useEffect, useRef, useState } from 'react';
import type { LocationSchedule } from '../../lib/locationSchedule';
import styles from './schedule.module.css';

type Props = {
  municipalitySlug: string;
  locations: string[];
};

type ScheduleResult = {
  location: string;
  schedules: LocationSchedule[];
};

function scrollElementToCenter(element: HTMLElement, animationFrameRef: { current: number | null }) {
  if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current);

  const startY = window.scrollY;
  const elementTop = startY + element.getBoundingClientRect().top;
  const targetY = Math.min(
    document.documentElement.scrollHeight - window.innerHeight,
    Math.max(0, elementTop - (window.innerHeight - element.offsetHeight) / 2),
  );

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.scrollTo(0, targetY);
    animationFrameRef.current = null;
    return;
  }

  const distance = targetY - startY;
  const startTime = performance.now();
  const duration = 800;

  const animate = (currentTime: number) => {
    const progress = Math.min((currentTime - startTime) / duration, 1);
    const easedProgress = 1 - (1 - progress) ** 3;
    window.scrollTo(0, startY + distance * easedProgress);

    if (progress < 1) {
      animationFrameRef.current = requestAnimationFrame(animate);
    } else {
      animationFrameRef.current = null;
    }
  };

  animationFrameRef.current = requestAnimationFrame(animate);
}

export default function MunicipalityScheduleList({ municipalitySlug, locations }: Props) {
  const [selectedLocation, setSelectedLocation] = useState<string | null>(null);
  const [scheduleResult, setScheduleResult] = useState<ScheduleResult | null>(null);
  const [loadingLocation, setLoadingLocation] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const selectedButtonRef = useRef<HTMLButtonElement | null>(null);
  const scheduleSectionRef = useRef<HTMLElement | null>(null);
  const scrollAnimationRef = useRef<number | null>(null);

  useEffect(() => {
    if (!selectedLocation) return;

    const controller = new AbortController();
    setScheduleResult(null);
    setError(null);
    setLoadingLocation(selectedLocation);

    fetch(
      `/api/municipality-schedule?municipality=${encodeURIComponent(municipalitySlug)}&location=${encodeURIComponent(selectedLocation)}`,
      { signal: controller.signal },
    )
      .then(async (response) => {
        if (!response.ok) throw new Error('Nie udało się pobrać harmonogramu.');
        return response.json() as Promise<{ schedules: LocationSchedule[] }>;
      })
      .then(({ schedules }) => setScheduleResult({ location: selectedLocation, schedules }))
      .catch((requestError: unknown) => {
        if (requestError instanceof Error && requestError.name === 'AbortError') return;
        setError(requestError instanceof Error ? requestError.message : 'Nie udało się pobrać harmonogramu.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingLocation(null);
      });

    return () => controller.abort();
  }, [municipalitySlug, selectedLocation]);

  useEffect(() => {
    if (!selectedLocation) return;

    const selectedButton = selectedButtonRef.current;
    if (!selectedButton) return;

    selectedButton.focus({ preventScroll: true });
    scrollElementToCenter(selectedButton, scrollAnimationRef);
  }, [selectedLocation]);

  useEffect(() => () => {
    if (scrollAnimationRef.current !== null) cancelAnimationFrame(scrollAnimationRef.current);
  }, []);

  useEffect(() => {
    if (!scheduleResult || scheduleResult.location !== selectedLocation) return;

    const scheduleSection = scheduleSectionRef.current;
    if (!scheduleSection) return;

    scheduleSection.focus({ preventScroll: true });
    scrollElementToCenter(scheduleSection, scrollAnimationRef);
  }, [scheduleResult, selectedLocation]);

  return (
    <ul className={styles.locationList}>
      {locations.map((location) => {
        const isSelected = selectedLocation === location;
        const isLoading = loadingLocation === location;
        const result = scheduleResult?.location === location ? scheduleResult : null;

        return (
          <li key={location} className={styles.locationItem}>
            <button
              type="button"
              className={styles.locationButton}
              aria-expanded={isSelected}
              aria-controls={`schedule-${municipalitySlug}`}
              onClick={(event) => {
                selectedButtonRef.current = event.currentTarget;
                event.currentTarget.focus();
                setScheduleResult(null);
                setError(null);
                setSelectedLocation(isSelected ? null : location);
              }}
            >
              {location}
            </button>
            {isSelected && (
              <section
                ref={scheduleSectionRef}
                id={`schedule-${municipalitySlug}`}
                className={styles.locationSchedule}
                aria-live="polite"
                aria-labelledby={`schedule-heading-${municipalitySlug}`}
                aria-busy={isLoading}
                tabIndex={-1}
              >
                <h3 id={`schedule-heading-${municipalitySlug}`}>{location}</h3>
                {isLoading && (
                  <div className={styles.loadingState} role="status">
                    <span className={styles.spinner} aria-hidden="true" />
                    <span>Ładowanie harmonogramu…</span>
                  </div>
                )}
                {error && <p role="alert">{error}</p>}
                {!isLoading && !error && result && (
                  <>
                    {result.schedules.length > 0 ? (
                      <div className={styles.scheduleList}>
                        {result.schedules.map((schedule) => {
                          const years = Array.from(new Set(
                            schedule.categories.flatMap((category) => category.dates.map((date) => date.slice(0, 4))),
                          )).sort();
                          const yearDescription = years.length === 1
                            ? `Harmonogram na ${years[0]} r.`
                            : `Lata harmonogramu: ${years.join(', ')}.`;

                          return (
                            <section className={styles.scheduleCard} key={schedule.postalCode}>
                              <header className={styles.scheduleHeader}>
                                <div>
                                  <p className={styles.cardEyebrow}>Kod pocztowy</p>
                                  <h4>{schedule.postalCode}</h4>
                                </div>
                                <p className={styles.year}>{yearDescription}</p>
                              </header>
                              <ul className={styles.categoryList}>
                                {schedule.categories.map((category) => (
                                  <li className={styles.category} key={category.category}>
                                    <h5>{category.label}</h5>
                                    {category.dates.length > 0 ? (
                                      <ul className={styles.dateList} aria-label={`Terminy odbioru: ${category.label}`}>
                                        {category.dates.map((date) => (
                                          <li key={date}>{`${date.slice(8, 10)}.${date.slice(5, 7)}`}</li>
                                        ))}
                                      </ul>
                                    ) : (
                                      <p className={styles.noDates}>Brak zaplanowanych terminów.</p>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </section>
                          );
                        })}
                      </div>
                    ) : (
                      <p className={styles.emptyState}>Brak opublikowanych terminów dla tej lokalizacji.</p>
                    )}
                    <p className={styles.actionIntro}>Możesz otrzymywać bezpłatne powiadomienia e-mail o terminach odbioru odpadów lub dodać harmonogram do kalendarza.</p>
                    <div className={styles.actions}>
                      <a className="button" href="/subscribe">Włącz powiadomienia</a>
                      <a className="button" href="/calendar">Dodaj do kalendarza</a>
                    </div>
                  </>
                )}
              </section>
            )}
          </li>
        );
      })}
    </ul>
  );
}
