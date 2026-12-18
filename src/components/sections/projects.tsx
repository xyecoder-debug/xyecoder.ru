'use client';

import {useState, useRef, useEffect} from 'react';
import {createPortal} from 'react-dom';
import {useTranslations} from 'next-intl';
import {motion, AnimatePresence, LayoutGroup} from 'framer-motion';
import {ArrowUpRight, ArrowRight, ChevronDown, ChevronUp, Star, GitFork, Terminal} from 'lucide-react';
import {projects, githubProfileUrl, githubUsername, publicRepoCount} from '@/lib/data';
import type {Project} from '@/lib/data';
import {useCountUp} from '@/hooks/use-count-up';
import {Badge} from '@/components/ui/badge';
import {SectionHeading} from '@/components/ui/section-heading';
import {BlueprintBackground} from '@/components/blueprint-background';
import {InteractiveDots} from '@/components/interactive-dots';
import {ProjectCover} from '@/components/project-cover';

const EASE = [0.25, 0.1, 0.25, 1] as const;

const featuredProjects = projects.slice(0, 6);
const hiddenProjects = projects.slice(6);

function TechTags({tech}: {tech: string[]}) {
  const measureRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const [maxVisible, setMaxVisible] = useState(tech.length);
  const [tooltip, setTooltip] = useState<{x: number; y: number} | null>(null);

  useEffect(() => {
    const container = measureRef.current;
    if (!container) return;

    const calculate = () => {
      const children = Array.from(container.children) as HTMLElement[];
      if (children.length === 0) return;

      const overflowBadge = children[children.length - 1];
      const containerWidth = container.clientWidth;
      const gap = 4;
      const overflowWidth = overflowBadge.offsetWidth;

      let totalWidth = 0;
      let fits = 0;

      for (let i = 0; i < tech.length; i++) {
        const tagWidth = children[i].offsetWidth;
        const widthWithTag = totalWidth + (fits > 0 ? gap : 0) + tagWidth;
        const needsOverflow = i < tech.length - 1;
        const widthWithOverflow = widthWithTag + gap + overflowWidth;

        if (needsOverflow && widthWithOverflow > containerWidth) break;
        if (!needsOverflow && widthWithTag > containerWidth) break;

        totalWidth = widthWithTag;
        fits++;
      }

      setMaxVisible(Math.max(1, fits));
    };

    calculate();
    const observer = new ResizeObserver(calculate);
    observer.observe(container);
    return () => observer.disconnect();
  }, [tech]);

  const hiddenCount = tech.length - maxVisible;
  const hiddenTech = tech.slice(maxVisible);

  useEffect(() => {
    const el = badgeRef.current;
    if (!el) return;

    const show = () => {
      const rect = el.getBoundingClientRect();
      setTooltip({x: rect.left + rect.width / 2, y: rect.top - 8});
    };
    const hide = () => setTooltip(null);

    el.addEventListener('pointerenter', show);
    el.addEventListener('pointerleave', hide);
    return () => {
      el.removeEventListener('pointerenter', show);
      el.removeEventListener('pointerleave', hide);
    };
  }, [maxVisible]);

  if (tech.length === 0) return null;

  return (
    <>
      <div ref={measureRef} aria-hidden className="flex gap-1 items-center h-0 invisible pointer-events-none overflow-hidden">
        {tech.map((t) => (
          <Badge key={t} variant="sm" className="shrink-0">{t}</Badge>
        ))}
        <Badge variant="sm" className="shrink-0">+{tech.length}</Badge>
      </div>

      <div className="flex gap-1 mb-3 items-center">
        {tech.slice(0, maxVisible).map((techItem) => (
          <Badge
            key={techItem}
            variant="sm"
            className="group-hover:border-brand-500/20 group-hover:text-white/50 transition-colors duration-300 shrink-0"
          >
            {techItem}
          </Badge>
        ))}
        {hiddenCount > 0 && (
          <Badge
            ref={badgeRef}
            variant="sm"
            className="group-hover:border-brand-500/20 group-hover:text-white/50 transition-colors duration-300 shrink-0 cursor-default"
          >
            +{hiddenCount}
          </Badge>
        )}
      </div>

      {tooltip && createPortal(
        <div
          className="pointer-events-none fixed z-[9999] px-2.5 py-1.5 rounded-md bg-zinc-900 border border-white/10 shadow-lg text-[10px] font-mono text-white/60 whitespace-nowrap"
          style={{left: tooltip.x, top: tooltip.y, transform: 'translate(-50%, -100%)'}}
        >
          {hiddenTech.join(' В· ')}
        </div>,
        document.body
      )}
    </>
  );
}

const LAYOUT_TRANSITION = {layout: {duration: 0.4, ease: EASE}};

function ProjectCard({project, index, isRevealed}: {project: Project; index: number; isRevealed?: boolean}) {
  const t = useTranslations('projects');

  return (
    <motion.a
      layout
      {...(project.url
        ? {href: project.url, target: '_blank', rel: 'noopener noreferrer'}
        : {'aria-label': project.title})}
      initial={{opacity: 0, y: 20}}
      {...(isRevealed
        ? {animate: {opacity: 1, y: 0}, exit: {opacity: 0, y: -10, transition: {duration: 0.2}}}
        : {whileInView: {opacity: 1, y: 0}, viewport: {once: true, margin: '0px 0px 80px 0px'}}
      )}
      transition={isRevealed
        ? {duration: 0.3, delay: (index - featuredProjects.length) * 0.06, ease: EASE, ...LAYOUT_TRANSITION}
        : {duration: 0.35, delay: index * 0.05, ease: EASE, ...LAYOUT_TRANSITION}
      }
      className="animated-border group block border border-white/[0.08] bg-gradient-to-b from-white/[0.06] to-transparent hover:from-white/[0.1] hover:border-transparent transition-[background,border-color,box-shadow] duration-500 hover:shadow-lg hover:shadow-brand-500/5"
      data-spotlight
    >
      <div className="relative z-0 w-full aspect-video bg-gradient-to-br from-brand-500/10 to-cyan-500/5 overflow-hidden">
        <BlueprintBackground className="absolute inset-0 opacity-40 group-hover:opacity-60 transition-opacity duration-700" />
        <div className="relative flex h-full w-full items-center justify-center">
          <ProjectCover
            title={project.title}
            className="h-[68%] w-[68%] text-brand-400/35 transition-all duration-700 group-hover:text-brand-400/60 group-hover:scale-105"
          />
        </div>

        <div className="absolute bottom-0 inset-x-0 flex items-center justify-center py-2 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          {project.url && (
            <span className="flex items-center gap-1.5 text-sm font-medium text-white/90">
              {t('viewProject')}
              <ArrowUpRight className="w-4 h-4" />
            </span>
          )}
        </div>
      </div>

      <div className="p-5">
        <div className="flex items-baseline justify-between gap-2 mb-1.5">
          <h3 className="text-lg font-semibold group-hover:text-brand-400 transition-colors">
            {project.title}
          </h3>
          {project.date && (
            <span className="text-xs font-mono tabular-nums text-white/50 shrink-0">
              {project.date}
            </span>
          )}
        </div>

        <div className="mb-2.5 flex items-center gap-3 text-[11px] font-mono text-white/45">
          {project.language && <span className="text-brand-400/70">{project.language}</span>}
          {project.github && (
            <>
              <span className="inline-flex items-center gap-1"><Star className="h-3 w-3" />{project.stars}</span>
              <span className="inline-flex items-center gap-1"><GitFork className="h-3 w-3" />{project.forks}</span>
              {project.fork && <span>{t('fork')}</span>}
              {project.archived && <span>{t('archived')}</span>}
            </>
          )}
        </div>

        <TechTags tech={project.tech} />

        <p className="text-sm text-white/65 leading-relaxed line-clamp-4">
          {project.descriptionKey ? t(project.descriptionKey) : project.description ?? t('noDescription')}
        </p>
      </div>
    </motion.a>
  );
}

function MoreProjectsCard({className}: {className?: string}) {
  const t = useTranslations('projects');
  const {count, ref} = useCountUp(publicRepoCount, 1200);

  return (
    <motion.div
      layout
      layoutId="more-projects"
      ref={ref}
      initial={{opacity: 0, y: 20}}
      whileInView={{opacity: 1, y: 0}}
      viewport={{once: true, margin: '0px 0px 80px 0px'}}
      transition={{duration: 0.35, ease: EASE, ...LAYOUT_TRANSITION}}
      className={`animated-border relative flex flex-col items-center justify-center border border-white/[0.08] overflow-hidden p-10 ${className ?? ''}`}
    >
      <InteractiveDots className="absolute inset-0" />
      <div className="absolute inset-0 z-[1] bg-gradient-to-br from-brand-500/[0.06] via-transparent to-cyan-500/[0.04] pointer-events-none" />
      <div className="absolute inset-0 z-[1] bg-[radial-gradient(ellipse_at_center,rgba(var(--accent-rgb),0.08),transparent_70%)] pointer-events-none" />
      <span className="relative z-10 text-6xl font-bold text-white/25 mb-3 tabular-nums tracking-tight">{count}</span>
      <span className="relative z-10 text-sm text-white/50 text-center leading-relaxed max-w-[220px]">{t('repoCountLabel')}</span>
    </motion.div>
  );
}

function EmptyProjectsCard() {
  const t = useTranslations('projects');

  return (
    <motion.div
      initial={{opacity: 0, y: 20}}
      whileInView={{opacity: 1, y: 0}}
      viewport={{once: true, margin: '0px 0px 80px 0px'}}
      transition={{duration: 0.35, ease: EASE}}
      className="animated-border relative overflow-hidden border border-white/[0.08] md:col-span-2 lg:col-span-3"
    >
      <BlueprintBackground className="absolute inset-0 opacity-50" />
      <InteractiveDots className="absolute inset-0" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/70 to-transparent" />
      <div className="relative flex flex-col items-center justify-center gap-3 p-10 text-center min-h-[220px]">
        <Terminal className="h-5 w-5 text-brand-400/80" />
        <p className="font-mono text-sm text-white/50">
          <span className="text-brand-400">$</span> gh repo list {githubUsername}
        </p>
        <p className="font-mono text-sm text-white/35">{t('emptyCommand')}</p>
        <p className="max-w-md text-sm text-white/55 leading-relaxed">{t('emptyText')}</p>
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
    </motion.div>
  );
}

const COLS = 3;

export function Projects() {
  const t = useTranslations('projects');
  const [showAll, setShowAll] = useState(false);

  const visibleCount = showAll ? projects.length : featuredProjects.length;
  const remainingAfterProjects = (COLS - (visibleCount % COLS)) % COLS;
  const moreColSpan =
    projects.length === 0
      ? 'hidden'
      : remainingAfterProjects === 0
        ? 'md:col-span-2 lg:col-span-3'
        : remainingAfterProjects === 2
          ? 'md:col-span-2'
          : '';

  return (
    <section id="projects" className="py-24 px-4">
      <div className="max-w-6xl mx-auto">
        <SectionHeading title={t('heading')} subtitle={t('subtitle')} />

        <LayoutGroup>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.length === 0 && <EmptyProjectsCard />}

            {featuredProjects.map((project, i) => (
              <ProjectCard key={project.title} project={project} index={i} />
            ))}

            <AnimatePresence>
              {showAll && hiddenProjects.map((project, i) => (
                <ProjectCard
                  key={project.title}
                  project={project}
                  index={featuredProjects.length + i}
                  isRevealed
                />
              ))}
            </AnimatePresence>

            {projects.length > 0 && <MoreProjectsCard className={moreColSpan} />}

            <motion.a
              layout
              layoutId="cta"
              href={githubProfileUrl}
              target="_blank"
              rel="noopener noreferrer"
              initial={{opacity: 0, y: 20}}
              whileInView={{opacity: 1, y: 0}}
              viewport={{once: true, margin: '0px 0px 80px 0px'}}
              transition={{duration: 0.35, ease: EASE, ...LAYOUT_TRANSITION}}
              className="animated-border group relative block border border-white/[0.08] bg-gradient-to-b from-brand-500/[0.04] to-transparent hover:from-brand-500/[0.08] hover:border-transparent transition-[background,border-color] duration-500 overflow-hidden md:col-span-2 lg:col-span-3"
            >
              <BlueprintBackground className="absolute inset-0 opacity-60 group-hover:opacity-80 transition-opacity duration-500" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/60 to-transparent" />

              <div className="relative flex flex-col items-center justify-center p-8 min-h-[180px]">
                <h3 className="text-lg font-semibold mb-1.5 text-brand-400 group-hover:text-brand-300 transition-colors">
                  {t('ctaHeading')}
                </h3>
                <p className="text-sm text-white/65 mb-3">{t('ctaDescription')}</p>
                <span className="text-sm text-brand-400 inline-flex items-center gap-1">
                  {t('ctaCta')}
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1" />
                </span>
              </div>
            </motion.a>
          </div>
        </LayoutGroup>

        {hiddenProjects.length > 0 && (
          <motion.div
            initial={{opacity: 0, y: 12}}
            whileInView={{opacity: 1, y: 0}}
            viewport={{once: true, margin: '0px 0px 40px 0px'}}
            transition={{duration: 0.3, delay: 0.15, ease: EASE}}
            className="flex justify-center mt-8"
          >
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="flex items-center gap-2 text-sm text-white/60 hover:text-white transition-colors cursor-pointer"
            >
              {showAll ? (
                <>
                  {t('showLess')}
                  <ChevronUp className="w-4 h-4" />
                </>
              ) : (
                <>
                  {t('showAll')}
                  <ChevronDown className="w-4 h-4" />
                </>
              )}
            </button>
          </motion.div>
        )}
      </div>
    </section>
  );
}
