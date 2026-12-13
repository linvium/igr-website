import * as React from 'react';
import { createClient } from '@sanity/client';
import { createImageUrlBuilder } from '@sanity/image-url';
import type { Language } from './lang';

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'zqdw4srh';
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production';
const apiVersion = process.env.NEXT_PUBLIC_SANITY_API_VERSION || '2024-01-01';

// API CDN is ON by default in production: reads then count against the API CDN quota
// (1M/month) instead of the much smaller uncached API quota (250k/month).
// Set NEXT_PUBLIC_SANITY_USE_CDN=false only for debugging.
const useCdn =
  process.env.NODE_ENV === 'production' &&
  process.env.NEXT_PUBLIC_SANITY_USE_CDN !== 'false';

export const sanityClient = createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn,
});

// React `cache` exists only in the server (RSC) build; fall back to a passthrough elsewhere.
type AnyFn = (...args: never[]) => unknown;
const reactCache = (React as unknown as { cache?: <F extends AnyFn>(fn: F) => F })
  .cache;
const dedupe: <F extends AnyFn>(fn: F) => F =
  typeof reactCache === 'function' ? reactCache : (fn) => fn;

const fetchDeduped = dedupe(
  (query: string, paramsKey: string): Promise<unknown> =>
    sanityClient.fetch(query, JSON.parse(paramsKey)),
);

/**
 * Use this instead of `sanityClient.fetch` for all reads.
 * Identical query + params within one server render (layout, generateMetadata, page)
 * result in a single request to Sanity instead of one per caller.
 */
export function sanityFetch<T>(
  query: string,
  params: Record<string, unknown> = {},
): Promise<T> {
  return fetchDeduped(query, JSON.stringify(params)) as Promise<T>;
}

export const imageBuilder = createImageUrlBuilder({ projectId, dataset });

export function urlForImage(
  source: { asset?: { _ref?: string } } | string | null | undefined,
): string {
  if (!source) return '';
  if (typeof source === 'string') return source;
  const ref = source.asset?._ref;
  if (!ref) return '';
  return imageBuilder.image(source).auto('format').fit('max').url();
}

/**
 * Map portal Language to Sanity locale object key
 */
export function sanityLocaleKey(lang: Language): 'en' | 'sr' | 'srCyr' {
  switch (lang) {
    case 'en':
      return 'en';
    case 'sr-lat':
      return 'sr';
    case 'sr-cy':
      return 'srCyr';
    default:
      return 'sr';
  }
}

/**
 * Pick string from locale object by language (fallback: en -> sr -> srCyr)
 */
export function pickLocaleString(
  locale:
    | { en?: string | null; sr?: string | null; srCyr?: string | null }
    | null
    | undefined,
  lang: Language,
): string {
  if (!locale) return '';
  const key = sanityLocaleKey(lang);
  const value = locale[key] ?? locale.en ?? locale.sr ?? locale.srCyr;
  return value ?? '';
}

/**
 * Pick text from locale object
 */
export function pickLocaleText(
  locale:
    | { en?: string | null; sr?: string | null; srCyr?: string | null }
    | null
    | undefined,
  lang: Language,
): string {
  return pickLocaleString(locale, lang);
}

/**
 * Pick portable text blocks from locale object (body / detaljan opis)
 */
export function pickLocaleBlocks(
  locale:
    | { en?: unknown[]; sr?: unknown[]; srCyr?: unknown[] }
    | null
    | undefined,
  lang: Language,
): unknown[] {
  if (!locale) return [];
  const key = sanityLocaleKey(lang);
  const value = locale[key] ?? locale.en ?? locale.sr ?? locale.srCyr;
  return Array.isArray(value) ? value : [];
}
