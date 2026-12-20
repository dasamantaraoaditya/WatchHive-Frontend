import React, { useState, useRef, useCallback, useEffect } from 'react';
import apiClient from '../services/api';
import { isAbortError } from '../services/search.service';

export interface TmdbSearchResult {
    id: number;
    title?: string;
    name?: string;
    media_type?: string;
    poster_path: string | null;
    backdrop_path?: string | null;
    release_date?: string;
    first_air_date?: string;
    overview?: string;
    vote_average?: number;
}

interface UseMediaSearchOptions {
    limit?: number;
    minLength?: number;
    debounceMs?: number;
    initialQuery?: string;
    onResults?: (results: TmdbSearchResult[], query: string) => void;
    onClear?: () => void;
    onError?: (error: string) => void;
}

/**
 * Shared debounced TMDB multi-search hook with AbortController cancellation,
 * sequence-number stale-response protection, query trimming, and preservation
 * of backend smart ranking order.
 */
export function useMediaSearch({
    limit = 8,
    minLength = 2,
    debounceMs = 350,
    initialQuery = '',
    onResults,
    onClear,
    onError,
}: UseMediaSearchOptions = {}) {
    const [searchQuery, setSearchQuery] = useState(initialQuery);
    const [searchResults, setSearchResults] = useState<TmdbSearchResult[]>([]);
    const [correctedQuery, setCorrectedQuery] = useState<string | null>(null);
    const [isSearching, setIsSearching] = useState(false);
    const [searchError, setSearchError] = useState<string | null>(null);

    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const abortControllerRef = useRef<AbortController | null>(null);
    const requestSeqRef = useRef(0);
    const onResultsRef = useRef(onResults);
    const onClearRef = useRef(onClear);
    const onErrorRef = useRef(onError);

    useEffect(() => {
        onResultsRef.current = onResults;
        onClearRef.current = onClear;
        onErrorRef.current = onError;
    }, [onResults, onClear, onError]);

    const cancelPending = useCallback(() => {
        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
            debounceRef.current = null;
        }
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            abortControllerRef.current = null;
        }
        requestSeqRef.current += 1;
    }, []);

    const clearResults = useCallback(() => {
        cancelPending();
        setSearchResults([]);
        setCorrectedQuery(null);
        setIsSearching(false);
        setSearchError(null);
        onClearRef.current?.();
    }, [cancelPending]);

    useEffect(() => {
        return () => {
            cancelPending();
        };
    }, [cancelPending]);

    const doSearch = useCallback(
        async (rawQuery: string) => {
            const cleanQuery = rawQuery.trim();
            if (cleanQuery.length < minLength) {
                clearResults();
                return;
            }

            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
            }
            const controller = new AbortController();
            abortControllerRef.current = controller;
            const seq = ++requestSeqRef.current;

            setIsSearching(true);
            setSearchError(null);

            try {
                const data: any = await apiClient.get(
                    `/tmdb/search/multi?query=${encodeURIComponent(cleanQuery)}`,
                    { signal: controller.signal }
                );
                if (seq !== requestSeqRef.current) return;

                const results: TmdbSearchResult[] = (data?.results || [])
                    .filter((r: any) => r.media_type === 'movie' || r.media_type === 'tv')
                    .slice(0, limit);

                setSearchResults(results);
                setCorrectedQuery(
                    data?.isSmartCorrected && typeof data?.correctedQuery === 'string'
                        ? data.correctedQuery
                        : null
                );
                onResultsRef.current?.(results, cleanQuery);
            } catch (err) {
                if (isAbortError(err) || seq !== requestSeqRef.current) return;
                const message = 'Search failed. Please try again.';
                setSearchResults([]);
                setCorrectedQuery(null);
                setSearchError(message);
                onErrorRef.current?.(message);
            } finally {
                if (seq === requestSeqRef.current) {
                    setIsSearching(false);
                }
            }
        },
        [clearResults, limit, minLength]
    );

    const handleSearchChange = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            const q = e.target.value;
            setSearchQuery(q);

            if (debounceRef.current) {
                clearTimeout(debounceRef.current);
                debounceRef.current = null;
            }

            if (q.trim().length < minLength) {
                clearResults();
                return;
            }

            debounceRef.current = setTimeout(() => {
                doSearch(q);
            }, debounceMs);
        },
        [clearResults, debounceMs, doSearch, minLength]
    );

    const resetSearch = useCallback(
        (nextQuery = '') => {
            cancelPending();
            setSearchQuery(nextQuery);
            setSearchResults([]);
            setCorrectedQuery(null);
            setIsSearching(false);
            setSearchError(null);
        },
        [cancelPending]
    );

    return {
        searchQuery,
        setSearchQuery,
        searchResults,
        setSearchResults,
        correctedQuery,
        isSearching,
        searchError,
        handleSearchChange,
        resetSearch,
        cancelPending,
    };
}
