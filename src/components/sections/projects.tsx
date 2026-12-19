'use client';

import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {ArrowUpRight, ChevronDown, Star, GitFork} from 'lucide-react';
import {FaGithub} from 'react-icons/fa';
import {projects, githubProfileUrl, publicRepoCount} from '@/lib/data';
import type {Project} from '@/lib/data';
import {SectionHeading} from '@/components/ui/section-heading';
import {ProjectCover} from '@/components/project-cover';

function projectDescription(project: Project, t: (key: string) => string) {
  return project.descriptionKey ? t(project.descriptionKey) : project.description ?? t('noDescription');
}

export function Projects() {
  const t = useTranslations('projects');
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState<number | null>(null);
  const current = projects[Math.min(active, Math.max(0, projects.length - 1))];

  // On phones a first tap expands the row in place; a second tap follows the
  // link. On desktop the row stays a normal link and hover drives the preview.
  function onRowClick(event: React.MouseEvent<HTMLAnchorElement>, index: number, hasUrl: boolean) {
    const isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    if (!isTouch && window.innerWidth >= 1024) return;
    if (!hasUrl) {
      event.preventDefault();
      setExpanded((value) => (value === index ? null : index));
      return;
    }
    if (expanded !== index) {
      event.preventDefault();
      setExpanded(index);
    }
  }

  return (
    <section id="projects" className="py-14 md:py-20">
      <div className="shell">
        <SectionHeading title={t('heading')} subtitle={t('subtitle')} />

        {projects.length === 0 ? (
          <div className="flex flex-col items-center gap-3 border-y border-white/10 py-16 text-center">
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
              <ol className="border-y border-white/10">
                {projects.map((project, i) => {
                  const isExpanded = expanded === i;
                  return (
                    <li key={project.title} className="border-b border-white/10 last:border-b-0">
                      <a
                        href={project.url ?? undefined}
                        target={project.url ? '_blank' : undefined}
                        rel={project.url ? 'noopener noreferrer' : undefined}
                        onClick={(event) => onRowClick(event, i, !!project.url)}
                        onMouseEnter={() => setActive(i)}
                        onFocus={() => setActive(i)}
                        onPointerDown={() => setActive(i)}
                        className="group block py-5 transition-transform duration-200 active:scale-[0.995] md:py-6"
                      >
                        <div className="grid grid-cols-[2rem_1fr_auto] items-baseline gap-3 md:grid-cols-[2.5rem_1fr_5.5rem_auto] md:gap-4">
                          <span className="font-mono text-[11px] text-white/30">{String(i + 1).padStart(2, '0')}</span>
                          <span className="min-w-0">
                            <span className="block truncate text-2xl tracking-tight transition-[color,transform] duration-300 group-hover:translate-x-1 group-hover:text-brand-400 md:text-3xl">
                              {project.title}
                            </span>
                            <span className="mt-1 block font-mono text-[11px] text-white/40 md:hidden">
                              {project.language ?? 'code'}
                              {isExpanded ? '' : t('tapToExpand')}
                            </span>
                          </span>
                          <span className="hidden font-mono text-[11px] text-white/40 md:block">
                            {project.language ?? 'code'}
                          </span>
                          <span className="flex h-5 w-5 items-center justify-center">
                            <ChevronDown
                              className={`h-4 w-4 text-white/35 transition-transform duration-300 lg:hidden ${isExpanded ? 'rotate-180' : ''}`}
                            />
                            <ArrowUpRight className="hidden h-4 w-4 text-white/30 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-400 lg:block" />
                          </span>
                        </div>

                        <div
                          className={`grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 lg:hidden ${
                            isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                          }`}
                        >
                          <div className="min-h-0">
                            <div className="mt-4 flex gap-4 border-t border-white/10 pt-4">
                              <ProjectCover title={project.title} className="h-16 w-24 shrink-0 text-brand-400/60" />
                              <div className="min-w-0 flex-1">
                                <p className="text-[13px] leading-relaxed text-white/55">
                                  {projectDescription(project, t)}
                                </p>
                                <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[10px] text-white/40">
                                  <span className="inline-flex items-center gap-1">
                                    <Star className="h-3 w-3" />
                                    {project.stars}
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <GitFork className="h-3 w-3" />
                                    {project.forks}
                                  </span>
                                  {project.tech.slice(0, 3).map((tech) => (
                                    <span key={tech}>{tech}</span>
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
                    </li>
                  );
                })}
              </ol>

              <a
                href={githubProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group mt-8 flex flex-wrap items-center justify-between gap-3 border border-white/10 px-4 py-3 transition-colors hover:border-brand-400/40 active:scale-[0.995]"
              >
                <span className="inline-flex items-center gap-2 font-mono text-[11px] text-white/65 transition-colors group-hover:text-brand-400">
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
                <div className="relative aspect-[4/3] overflow-hidden border border-white/10 bg-gradient-to-br from-brand-500/[0.07] to-transparent">
                  <div className="absolute inset-0 flex items-center justify-center p-8">
                    <ProjectCover
                      key={current.title}
                      title={current.title}
                      className="project-cover-in h-full w-full text-brand-400/45"
                    />
                  </div>
                  <div key={current.title} className="preview-info-in absolute inset-x-0 bottom-0 border-t border-white/10 bg-black/75 p-5 backdrop-blur-sm">
                    <p className="font-mono text-[11px] text-brand-400/80">{current.language ?? 'code'}</p>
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
