import {describe, it, expect} from 'vitest';
import {getAllThoughts, getThoughtBySlug, getThoughtsCount} from '@/lib/thoughts';

describe('thoughts rendering', () => {
  it('renders every note to HTML with headings', async () => {
    const thoughts = await getAllThoughts('ru');
    expect(thoughts.length).toBeGreaterThan(0);

    for (const meta of thoughts) {
      const thought = await getThoughtBySlug(meta.slug, 'ru');
      expect(thought, `${meta.slug} should resolve`).not.toBeNull();
      expect(thought!.html, `${meta.slug} should produce HTML`).toBeTruthy();
      expect(thought!.html, `${meta.slug} should contain headings`).toContain('<h2');
    }
  });

  it('serves Russian and English versions of the same note', async () => {
    const ru = await getThoughtBySlug('terminal-hero', 'ru');
    const en = await getThoughtBySlug('terminal-hero', 'en');

    expect(ru).not.toBeNull();
    expect(en).not.toBeNull();
    expect(ru!.title).toContain('Терминал');
    expect(en!.title).toContain('terminal');
    expect(ru!.title).not.toBe(en!.title);
  });

  it('returns null for a non-existent slug', async () => {
    const thought = await getThoughtBySlug('does-not-exist');
    expect(thought).toBeNull();
  });

  it('getThoughtsCount matches getAllThoughts length', async () => {
    const thoughts = await getAllThoughts('ru');
    expect(getThoughtsCount('ru')).toBe(thoughts.length);
  });
});
