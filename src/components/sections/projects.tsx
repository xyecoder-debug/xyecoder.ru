'use client';

import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {ArrowUpRight, Star, GitFork} from 'lucide-react';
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
  const current = projects[Math.min(active, Math.max(0, projects.length - 1))];

  return (
    <section id="projects" className="py-16 md:py-24">
      <div className="shell">
        <SectionHeading index="02" title={t('heading')} subtitle={t('subtitle')} />

        {projects.length === 0 ? (
          <div className="flex flex-col items-center gap-3 border-y border-white/10 py-16 text-center">
            <p className="font-mono text-sm text-white/50">
              <span className="text-brand-400">$</span> gh repo list
            </p>
            <p className="font-mono text-sm text-white/35">{t('emptyCommand')}</p>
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
                {projects.map((project, i) => (
                  <li key={project.title} className="border-b border-white/10 last:border-b-0">
                    <a
                      href={project.url ?? undefined}
                      target={project.url ? '_blank' : undefined}
                      rel={project.url ? 'noopener noreferrer' : undefined}
                      onMouseEnter={() => setActive(i)}
                      onFocus={() => setActive(i)}
                      className="group grid grid-cols-[2rem_1fr_auto] items-baseline gap-3 py-6 md:grid-cols-[2.5rem_1fr_5.5rem_auto] md:gap-4"
                    >
                      <span className="font-mono text-[10px] text-white/25">{String(i + 1).padStart(2, '0')}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-2xl tracking-tight transition-colors group-hover:text-brand-400 md:text-3xl">
                          {project.title}
                        </span>
                        <span className="mt-2 flex items-start gap-3 md:hidden">
                          <ProjectCover title={project.title} className="mt-0.5 h-8 w-14 shrink-0 text-brand-400/60" />
                          <span className="min-w-0">
                            <span className="mb-1 block font-mono text-[9px] uppercase tracking-[0.16em] text-brand-400/70">
                              {project.language ?? 'code'}
                            </span>
                            <span className="line-clamp-3 text-[13px] leading-relaxed text-white/45">
                              {projectDescription(project, t)}
                            </span>
                          </span>
                        </span>
                      </span>
                      <span className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-white/30 md:block">
                        {project.language ?? 'code'}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-white/25 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-400" />
                    </a>
                  </li>
                ))}
              </ol>

              <a
                href={githubProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group mt-8 flex flex-wrap items-center justify-between gap-3 border border-white/10 px-4 py-3 transition-colors hover:border-brand-400/40"
              >
                <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-white/60 transition-colors group-hover:text-brand-400">
                  <FaGithub className="h-3.5 w-3.5" />
                  {t('ctaCta')}
                </span>
                <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-white/30">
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
                      className="h-full w-full text-brand-400/45 transition-colors duration-500"
                    />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 border-t border-white/10 bg-black/75 p-5 backdrop-blur-sm">
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-brand-400/80">
                      {current.language ?? 'code'}
                    </p>
                    <p className="mt-1 text-lg font-semibold tracking-tight text-white">{current.title}</p>
                    <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-white/60">
                      {projectDescription(current, t)}
                    </p>
                    <div className="mt-3 flex items-center gap-4 font-mono text-[10px] text-white/35">
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3 w-3" />
                        {current.stars}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <GitFork className="h-3 w-3" />
                        {current.forks}
                      </span>
                      {current.tech.slice(0, 3).map((tech) => (
                        <span key={tech} className="truncate text-white/25">
                          {tech}
                        </span>
                      ))}
                    </div>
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
