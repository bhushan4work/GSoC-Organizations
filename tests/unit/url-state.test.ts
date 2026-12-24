import { describe, expect, it } from 'vitest';
import {
  parseFilterState,
  serializeFilterState,
} from '../../src/lib/url-state';

describe('URL state', () => {
  it('round-trips shareable filters', () => {
    const state = parseFilterState(
      '?q=rust&firstTime=1&year=2026&technology=Rust&sort=projects',
    );
    expect(state.query).toBe('rust');
    expect(state.firstTime).toBe(true);
    expect(state.years).toEqual([2026]);
    expect(parseFilterState(serializeFilterState(state))).toEqual(state);
  });

  it('recovers from malformed and outdated values', () => {
    const state = parseFilterState(
      '?filters=%7Bnot-json%7D&year=hello&year=1890&sort=unknown',
    );
    expect(state.years).toEqual([]);
    expect(state.sort).toBe('recent');
  });

  it('keeps tag punctuation and deduplicates reviewed aliases in old links', () => {
    const state = parseFilterState(
      '?year=2026,2025&technology=c%2B%2B&technology=cpp&technology=postgres&technology=postgresql&topic=AI%2C&topic=postgres',
    );
    expect(state.years).toEqual([2026, 2025]);
    expect(state.technologies).toEqual(['C++', 'PostgreSQL']);
    expect(state.topics).toEqual(['AI,', 'PostgreSQL']);
    expect(parseFilterState(serializeFilterState(state))).toEqual(state);
  });

  it('restores older composite technology filters as canonical selections', () => {
    const state = parseFilterState(
      '?technology=c%2Fc%2B%2B&technology=cpp&technology=python+3&technology=HTML%2FCSS%2FJS&topic=ai%2Fml',
    );
    expect(state.technologies).toEqual([
      'C',
      'C++',
      'Python',
      'HTML',
      'CSS',
      'JavaScript',
    ]);
    expect(state.topics).toEqual(['AI', 'machine learning']);
    expect(parseFilterState(serializeFilterState(state))).toEqual(state);
  });
});
