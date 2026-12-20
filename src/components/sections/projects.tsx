'use client';

import {useEffect, useRef, useState} from 'react';
import {useTranslations} from 'next-intl';
import {AnimatePresence, motion} from 'framer-motion';
import {ArrowUpRight, ChevronDown, Star, GitFork} from 'lucide-react';
import {FaGithub} from 'react-icons/fa';
import {projects, githubProfileUrl, githubUsername, publicRepoCount} from '@/lib/data';
import type {Project} from '@/lib/data';
import {SectionHeading} from '@/components/ui/section-heading';
import {ProjectCover} from '@/components/project-cover';
import {useMotion} from '@/hooks/use-motion';
import {MOTION_DURATIONS, MOTION_EASE, motionDuration, revealTransition} from '@/lib/motion';

function projectDescription(project: Project, t: (key: string) => string) {
  return project.descriptionKey ? t(project.descriptionKey) : project.description ?? t('noDescription');
}

function LanguageChip({language}: {language: string | null}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] leading-none text-white/50">
      <span aria-hidden className="h-1 w-1 rounded-full bg-brand-400/70" />
      {language ?? 'code'}
    </span>
  );
}

export function Projects() {
  const t = useTranslations('projects');
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState<number | null>(null);
  const current = projects[Math.min(active, Math.max(0, projects.length - 1))];
  const previewIndex = Math.min(active, Math.max(0, projects.length - 1));
  const {reduced, durationScale} = useMotion();
  const swapDuration = motionDuration(
    reduced ? MOTION_DURATIONS.micro : MOTION_DURATIONS.base,
    durationScale,
  );
  const infoExitDuration = motionDuration(MOTION_DURATIONS.fast, durationScale);

  // Decode every real preview once, up front: the preview panel swaps under
  // the pointer and must never flash an empty frame while an image loads.
  const preloaded = useRef<HTMLImageElement[]>([]);
  useEffect(() => {
    preloaded.current = projects
      .map((project) => project.preview)
      .filter((src): src is string => Boolean(src))
      .map((src) => {
        const image = new Image();
        image.decoding = 'async';
        image.src = src;
        return image;
      });
  }, []);

  // On phones a first tap expands the row in place; a second tap follows the
  // link. On desktop the row stays a normal link and hover drives the preview.
  function onRowClick(event: React.MouseEvent<HTMLAnchorElement>, index: number, hasUrl: boolean) {
    const isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    if (!hasUrl) {
      event.preventDefault();
      setExpanded((value) => (value === index ? null : index));
      return;
    }
    if (!isTouch && window.innerWidth >= 1024) return;
    if (expanded !== index) {
      event.preventDefault();
      setExpanded(index);
    }
  }

  return (
    <section id="projects" className="relative isolate py-14 md:py-20">
      <div className="shell relative z-10">
        <SectionHeading title={t('heading')} subtitle={t('subtitle')} />

        {projects.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.02] py-16 text-center">
            <p className="font-mono text-sm text-white/50">
              <span className="text-brand-400">$</span> gh repo list
            </p>
            <p className="font-mono text-sm text-white/40">{t('emptyCommand')}</p>
            <p className="max-w-md text-sm leading-relaxed text-white/55">{t('emptyText')}</p>
            <a
              href={githubProfileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-brand-400 transition-colors hover:text-brand-300"
            >
              {t('emptyCta')}
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        ) : (
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-7">
              <ol className="space-y-2.5">
                {projects.map((project, i) => {
                  const isExpanded = expanded === i;
                  const isActive = active === i;
                  return (
                    <motion.li
                      key={project.title}
                      initial={reduced ? false : {opacity: 0, y: 10}}
                      whileInView={reduced ? undefined : {opacity: 1, y: 0}}
                      viewport={{once: true, margin: '0px 0px -60px 0px'}}
                      transition={revealTransition(i, durationScale)}
                      className="reveal-item"
                    >
                      <a
                        href={project.url ?? undefined}
                        target={project.url ? '_blank' : undefined}
                        rel={project.url ? 'noopener noreferrer' : undefined}
                        role={project.url ? undefined : 'button'}
                        tabIndex={project.url ? undefined : 0}
                        aria-expanded={project.url ? undefined : isExpanded}
                        aria-controls={project.url ? undefined : `project-panel-${i}`}
                        onClick={(event) => onRowClick(event, i, !!project.url)}
                        onKeyDown={(event) => {
                          if (project.url) return;
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            setExpanded((value) => (value === i ? null : i));
                          }
                        }}
                        onMouseEnter={() => setActive(i)}
                        onFocus={() => setActive(i)}
                        onPointerDown={() => setActive(i)}
                        className={`row-focus group relative block overflow-hidden rounded-xl border px-4 py-4 transition-all duration-300 active:scale-[0.995] md:px-5 md:py-5 ${
                          isActive
                            ? 'border-brand-400/25 bg-white/[0.05] shadow-[0_0_48px_-24px_rgba(16,185,129,0.55)]'
                            : 'border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="grid grid-cols-[2rem_1fr_auto] items-center gap-3 md:grid-cols-[2.5rem_1fr_auto] md:gap-4">
                          <span
                            className={`font-mono text-[10px] tabular-nums tracking-[0.08em] transition-colors ${
                              isActive ? 'text-brand-400' : 'text-white/30'
                            }`}
                          >
                            {String(i + 1).padStart(2, '0')}
                          </span>

                          <span className="min-w-0">
                            <span
                              className={`block truncate text-xl tracking-tight transition-[color,transform] duration-300 group-hover:translate-x-1 md:text-2xl ${
                                isActive ? 'text-brand-400' : 'text-white/90'
                              }`}
                            >
                              {project.title}
                            </span>
                            <span className="mt-1.5 flex items-center gap-2 md:hidden">
                              <LanguageChip language={project.language} />
                              {!isExpanded && (
                                <span className="whitespace-nowrap font-mono text-[10px] text-white/35">{t('tapToExpand')}</span>
                              )}
                            </span>
                          </span>

                          <span className="hidden items-center gap-4 md:flex">
                            <LanguageChip language={project.language} />
                            <ArrowUpRight className="h-4 w-4 text-white/30 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-400" />
                          </span>

                          <span className="flex h-5 w-5 items-center justify-center md:hidden">
                            <ChevronDown
                              className={`h-4 w-4 text-white/35 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}
                            />
                          </span>
                        </div>

                        <div
                          id={`project-panel-${i}`}
                          className={`grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ${
                            isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                          }`}
                        >
                          <div className="min-h-0">
                            <div className="mt-4 flex flex-col gap-4 border-t border-white/10 pt-4 sm:flex-row">
                              <div className="h-28 w-full shrink-0 overflow-hidden rounded-md border border-white/10 sm:h-16 sm:w-24">
                                <ProjectCover project={project} index={i} variant="thumb" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-[13px] leading-relaxed text-white/55">
                                  {projectDescription(project, t)}
                                </p>
                                <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[10px] text-white/40">
                                  <span className="inline-flex items-center gap-1">
                                    <Star className="h-3 w-3" />
                                    {project.stars}
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <GitFork className="h-3 w-3" />
                                    {project.forks}
                                  </span>
                                  {project.tech.slice(0, 3).map((tech) => (
                                    <span key={tech} className="rounded-full border border-white/10 px-1.5 py-0.5">
                                      {tech}
                                    </span>
                                  ))}
                                </div>
                                {project.url && (
                                  <span className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] text-brand-400">
                                    {t('viewProject')}
                                    <ArrowUpRight className="h-3 w-3" />
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </a>
                    </motion.li>
                  );
                })}
              </ol>

              <a
                href={githubProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-5 py-4 transition-colors hover:border-brand-400/30 hover:bg-white/[0.04] active:scale-[0.995]"
              >
                <span className="inline-flex min-w-0 items-center gap-2.5 font-mono text-[11px] text-white/65 transition-colors group-hover:text-brand-400">
                  <span
                    aria-hidden
                    className="relative grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-md border border-white/10 bg-white/[0.02]"
                  >
                    <span
                      className="absolute inset-0"
                      style={{
                        backgroundImage:
                          'linear-gradient(to right, var(--hairline) 1px, transparent 1px), linear-gradient(to bottom, var(--hairline) 1px, transparent 1px)',
                        backgroundSize: '8px 8px',
                        WebkitMaskImage: 'radial-gradient(100% 100% at 30% 20%, #000 20%, transparent 85%)',
                        maskImage: 'radial-gradient(100% 100% at 30% 20%, #000 20%, transparent 85%)',
                      }}
                    />
                    <span className="relative font-sans leading-none text-white/85">
                      <span className="text-[8px] text-brand-400">@</span>
                      <span className="text-xl">{githubUsername.charAt(0).toUpperCase()}</span>
                    </span>
                    <span className="absolute inset-x-1 bottom-1 h-px bg-brand-400/60" />
                  </span>
                  <FaGithub className="h-3.5 w-3.5" />
                  {t('ctaCta')}
                </span>
                <span className="inline-flex items-center gap-2 font-mono text-[11px] text-white/40">
                  {t('repoCountLabel')}: {publicRepoCount}
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
              </a>
            </div>

            <div className="hidden lg:col-span-5 lg:block">
              <div className="sticky top-24">
                <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-br from-brand-500/[0.07] to-transparent" />
                    {/* Continuous swap: the outgoing layer keeps full opacity
                        underneath (its exit only drifts scale) while the new
                        layer fades in on top, so no frame is ever empty. */}
                    <AnimatePresence initial={false}>
                      <motion.div
                        key={current.title}
                        className="absolute inset-0"
                        initial={{opacity: 0, scale: reduced ? 1 : 1.02}}
                        animate={{
                          opacity: 1,
                          scale: 1,
                          transition: {duration: swapDuration, ease: MOTION_EASE},
                        }}
                        exit={{
                          opacity: 1,
                          scale: reduced ? 1 : 1.025,
                          // Outlives the enter on purpose: the old layer is
                          // only dropped after the new one is fully opaque.
                          transition: {duration: swapDuration * 1.15, ease: 'linear'},
                        }}
                      >
                        <ProjectCover project={current} index={previewIndex} variant="preview" />
                      </motion.div>
                    </AnimatePresence>
                  </div>
                  <div className="grid border-t border-white/10 p-5">
                    <AnimatePresence initial={false}>
                      <motion.div
                        key={current.title}
                        className="col-start-1 row-start-1"
                        initial={{opacity: 0, y: reduced ? 0 : 8}}
                        animate={{
                          opacity: 1,
                          y: 0,
                          transition: {duration: swapDuration, ease: MOTION_EASE},
                        }}
                        exit={{
                          opacity: 0,
                          y: reduced ? 0 : -6,
                          transition: {duration: infoExitDuration, ease: MOTION_EASE},
                        }}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-brand-400/80">
                            {current.language ?? 'code'}
                          </p>
                          <span className="font-mono text-[10px] tabular-nums text-white/30">
                            {String(previewIndex + 1).padStart(2, '0')} /{' '}
                            {String(projects.length).padStart(2, '0')}
                          </span>
                        </div>
                        <p className="mt-1 text-lg font-semibold tracking-tight text-white">{current.title}</p>
                        <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-white/60">
                          {projectDescription(current, t)}
                        </p>
                        <div className="mt-3 flex items-center gap-4 font-mono text-[10px] text-white/40">
                          <span className="inline-flex items-center gap-1">
                            <Star className="h-3 w-3" />
                            {current.stars}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <GitFork className="h-3 w-3" />
                            {current.forks}
                          </span>
                          {current.tech.slice(0, 3).map((tech) => (
                            <span key={tech} className="truncate text-white/30">
                              {tech}
                            </span>
                          ))}
                        </div>
                        {current.url && (
                          <a
                            href={current.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-3 inline-flex items-center gap-1 font-mono text-[11px] text-brand-400 transition-colors hover:text-brand-300"
                          >
                            {t('viewProject')}
                            <ArrowUpRight className="h-3 w-3" />
                          </a>
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
