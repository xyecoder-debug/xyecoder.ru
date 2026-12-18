'use client';

import {useTranslations} from 'next-intl';
import {motion} from 'framer-motion';
import {Button} from '@/components/ui/button';
import {ArrowUpRight} from 'lucide-react';
import {SectionHeading} from '@/components/ui/section-heading';
import {PixelCat} from '@/components/pixel-cat';
import {Parallax} from '@/components/parallax';
import {siteConfig} from '@/config/site';

function Mascot() {
  return (
    <motion.div
      initial={{opacity: 0, y: 16}}
      whileInView={{opacity: 1, y: 0}}
      viewport={{once: true, margin: '0px 0px 80px 0px'}}
      transition={{duration: 0.5}}
      className="relative mx-auto w-[200px] sm:w-[230px] md:w-[260px]"
    >
      <Parallax speed={0.06}>
        <PixelCat />
      </Parallax>
    </motion.div>
  );
}

export function About() {
  const t = useTranslations('about');

  return (
    <section id="about" className="py-24 px-4">
      <div className="max-w-6xl mx-auto">
        <SectionHeading title={t('heading')} />

        <div className="grid md:grid-cols-[minmax(0,1fr)_auto] gap-10 md:gap-12 lg:gap-20 items-center">
          <div className="order-2 md:order-1 space-y-6 min-w-0">
            {(['p1', 'p2', 'p3'] as const).map((key, i) => (
              <motion.p
                key={key}
                initial={{opacity: 0, y: 12}}
                whileInView={{opacity: 1, y: 0}}
                viewport={{once: true, margin: '0px 0px 80px 0px'}}
                transition={{duration: 0.4, delay: 0.1 + i * 0.1}}
                className={
                  i === 0
                    ? 'text-xl md:text-2xl text-white/85 leading-snug'
                    : 'text-base md:text-lg text-white/55 leading-relaxed'
                }
              >
                {t(key)}
              </motion.p>
            ))}

            <motion.div
              className="flex flex-wrap gap-2 pt-1"
              initial={{opacity: 0, y: 10}}
              whileInView={{opacity: 1, y: 0}}
              viewport={{once: true}}
              transition={{delay: 0.3}}
            >
              {(['interestSystems', 'interestOs', 'interestNetworks', 'interestSecurity', 'interestWeb'] as const).map(
                (key) => (
                  <span
                    key={key}
                    className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[11px] text-white/55"
                  >
                    {t(key)}
                  </span>
                ),
              )}
            </motion.div>

            <motion.div
              className="pt-2"
              initial={{opacity: 0, y: 10}}
              whileInView={{opacity: 1, y: 0}}
              viewport={{once: true}}
              transition={{delay: 0.4}}
            >
              <Button
                asChild
                className="bg-brand-500 hover:bg-brand-600 text-black font-semibold gap-1.5"
              >
                <a href={siteConfig.social.github} target="_blank" rel="noopener noreferrer">
                  {t('cta')}
                  <ArrowUpRight className="w-4 h-4 rtl:rotate-[-90deg]" />
                </a>
              </Button>
            </motion.div>
          </div>

          <div className="order-1 md:order-2">
            <Mascot />
          </div>
        </div>
      </div>
    </section>
  );
}
