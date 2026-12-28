import React, { useState, useEffect, useRef, useCallback } from 'react';
import { mapTMDBItem, mapSearchResults, normalizeType, catalogKey, metadataType, routeType, matchesMetadata } from './catalog.js';
import { SocialFeed, TitleSocial, ShareSettings, ProfileDialog } from './Social.jsx';
import { useLibrary } from './useLibrary.js';
import { resolvePlayback, isAnimeTitle } from './playbackOverride.js';

// The approved film/TV player is the default; the anime player remains separate.
// The previous test configuration also works as a rollback switch.
const PRIMARY_PLAYER_ORIGIN = import.meta.env.VITE_AUTHORIZED_PLAYER_ORIGIN ?? import.meta.env.VITE_AUTHORIZED_TV_TEST_ORIGIN ?? 'https://bingeapi.st';

// --- SVGs ---
const Search = ({ className }) => (<svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>);
const Play = ({ className, fill }) => (<svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={fill || "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>);
const X = ({ className }) => (<svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>);
const Film = ({ className }) => (<svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"></rect><line x1="7" y1="2" x2="7" y2="22"></line><line x1="17" y1="2" x2="17" y2="22"></line><line x1="2" y1="12" x2="22" y2="12"></line><line x1="2" y1="7" x2="7" y2="7"></line><line x1="2" y1="17" x2="7" y2="17"></line><line x1="17" y1="17" x2="22" y2="17"></line><line x1="17" y1="7" x2="22" y2="7"></line></svg>);
const AlertCircle = ({ className }) => (<svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>);
const ChevronDown = ({ className }) => (<svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>);
const ArrowUp = ({ className }) => (<svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="19" x2="12" y2="5"></line><polyline points="5 12 12 5 19 12"></polyline></svg>);
const Star = ({ className }) => (<svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>);
const CheckCircle = ({ className }) => (<svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>);
const Clock = ({ className }) => (<svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>);
const ShareIcon = ({ className }) => (<svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>);
const TvIcon = ({ className }) => (<svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="15" rx="2" ry="2"></rect><polyline points="17 2 12 7 7 2"></polyline></svg>);
const ZapIcon = ({ className }) => (<svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>);

// --- TMDB Constants ---
const TMDB_API_KEY = '81869d2e8c49e784b4958d77802dd1f3';
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p/w342';

const EN_GENRES = { 'Action': 28, 'Comedy': 35, 'Sci-Fi': 878, 'Horror': 27, 'Romance': 10749, 'Thriller': 53, 'Drama': 18, 'Animation': 16, 'Crime': 80, 'Mystery': 9648 };
const EN_TV_GENRES = { 'Action & Adventure': 10759, 'Comedy': 35, 'Sci-Fi & Fantasy': 10765, 'Drama': 18, 'Animation': 16, 'Crime': 80, 'Mystery': 9648 };
const EN_ANIME_GENRES = { 'Action': 10759, 'Comedy': 35, 'Sci-Fi & Fantasy': 10765, 'Drama': 18, 'Mystery': 9648 };

function useInfiniteScroll(callback, hasMore, loading) {
  const observer = useRef();
  const lastElementRef = useCallback(node => {
    if (observer.current) observer.current.disconnect();
    if (loading || !node) return;
    observer.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) callback();
    }, { rootMargin: '400px' }); 
    if (node) observer.current.observe(node);
  }, [loading, hasMore, callback]);
  useEffect(() => () => observer.current?.disconnect(), []);
  return lastElementRef;
}

export default function App() {
  const [introFinished, setIntroFinished] = useState(false);
  const [isHome, setIsHome] = useState(true);
  const [browseContext, setBrowseContext] = useState('search'); 
  const [activeGenre, setActiveGenre] = useState(null); 
  
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [searchType, setSearchType] = useState('all');
  const searchInputRef = useRef(null); 
  const [movies, setMovies] = useState([]);
  const [homeData, setHomeData] = useState([]);
  const [homeGrid, setHomeGrid] = useState([]); 
  
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingHome, setLoadingHome] = useState(true);
  const [homeHasMore, setHomeHasMore] = useState(false);
  const [homePage, setHomePage] = useState(1);
  const [loadingHomeGrid, setLoadingHomeGrid] = useState(false);
  const homeGridBusy = useRef(false);
  const [error, setError] = useState(null);

  const selectionRequest = useRef(0);
  const episodeRequest = useRef(0);
  const routeRequest = useRef(0);
  const searchEdit = useRef(false);
  const listRequest = useRef(0);
  const [selectedMovie, setSelectedMovie] = useState(null);
  const [movieDetails, setMovieDetails] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [showEpisodes, setShowEpisodes] = useState([]);
  const [showSeasons, setShowSeasons] = useState([]);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [loadingEpisodes, setLoadingEpisodes] = useState(false);
  const [selectedEpisodeData, setSelectedEpisodeData] = useState(null); 
  const [animeAudio, setAnimeAudio] = useState('sub');
  
  const [isBrowseOpen, setIsBrowseOpen] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [shareText, setShareText] = useState('Share');

  const library = useLibrary();
  const [socialProfile, setSocialProfile] = useState(null);
  const [socialTitleError, setSocialTitleError] = useState('');
  const socialRequest = useRef(0);
  useEffect(() => { setSocialProfile(null); }, [library.user?.uid]);
  const watchedHistory = library.history;
  const markWatched = item => library.mutate('markHistory', item);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [playerAttempt, setPlayerAttempt] = useState(0);
  const isSaved = item => library.watchlist.some(entry => catalogKey(entry) === catalogKey(item));

  const isWatched = (item, epId = null) => {
     const safeHistory = Array.isArray(watchedHistory) ? watchedHistory : [];
     return safeHistory.some(m => catalogKey(m) === catalogKey(item) && (!epId || m.epId === epId));
  }

  const updateURL = (params) => {
    const url = new URL(window.location);
    url.search = '';
    Object.keys(params).forEach(key => { if (params[key]) url.searchParams.set(key, params[key]); });
    window.history.pushState({}, '', url);
  };

  const invalidateSelection = () => {
    selectionRequest.current += 1;
    episodeRequest.current += 1;
  };

  const goHome = (skipUrlUpdate = false) => {
    routeRequest.current += 1;
    listRequest.current += 1;
    searchEdit.current = false;
    invalidateSelection();
    setIsBrowseOpen(false);
    setIsHome(true); setSelectedMovie(null); setQuery(''); setDebouncedQuery(''); setActiveGenre(null);
    setAnimeAudio('sub');
    if (!skipUrlUpdate) updateURL({});
  };

  useEffect(() => {
    const handleUrlChange = async () => {
      const routeToken = ++routeRequest.current;
      invalidateSelection();
      listRequest.current += 1;
      searchEdit.current = false;
      const params = new URLSearchParams(window.location.search);
      const v = params.get('v');
      const q = params.get('q');
      const g = params.get('g');
      const requestedType = params.get('type');
      const type = q && (!requestedType || requestedType === 'all') ? 'all' : requestedType === 'anime' ? 'anime' : !v && !g && !q ? 'all' : normalizeType(requestedType);
      
      setSearchType(type);

      if (v) {
        setSelectedMovie(null); setMovieDetails(null); setSelectedEpisodeData(null);
        try {
          const res = await fetch(`${TMDB_BASE_URL}/${metadataType(type)}/${v}?api_key=${TMDB_API_KEY}&language=en-US`);
          const m = await res.json();
          if (routeRequest.current === routeToken && res.ok && matchesMetadata({ id: v, Type: type }, m)) playMovie(mapTMDBItem(m, type), true);
        } catch (e) {}
      } else if (q) {
        setQuery(q); setDebouncedQuery(q); setIsHome(false); setBrowseContext('search');
        setActiveGenre(null); setSelectedMovie(null); setPage(1); fetchSearch(1, type, q, true);
      } else if (g) {
        selectGenre(type, g, true);
      } else {
        goHome(true);
      }
    };

    window.addEventListener('popstate', handleUrlChange);
    if (introFinished) handleUrlChange();
    return () => window.removeEventListener('popstate', handleUrlChange);
  }, [introFinished]);

  useEffect(() => {
    if (!introFinished || !searchEdit.current) return;
    const timer = setTimeout(() => {
       if (!searchEdit.current) return;
       searchEdit.current = false;
       const value = query.trim();
       setDebouncedQuery(value);
       if (!value) { goHome(); return; }
       setIsHome(false); setBrowseContext('search'); setActiveGenre(null); setPage(1);
       setSelectedMovie(null); invalidateSelection();
       updateURL({ q: value, type: searchType });
       fetchSearch(1, searchType, value, true);
    }, 500);
    return () => clearTimeout(timer);
  }, [query, searchType, introFinished]);

  useEffect(() => {
     const handleScroll = () => setShowBackToTop(window.scrollY > 500);
     window.addEventListener('scroll', handleScroll);
     return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleSearchInput = (event) => {
    const value = event.target.value;
    searchEdit.current = true;
    listRequest.current += 1;
    if (selectedMovie || browseContext === 'genre' || new URLSearchParams(window.location.search).has('v')) {
      routeRequest.current += 1;
      invalidateSelection();
      setSelectedMovie(null); setBrowseContext('search'); setActiveGenre(null);
      setIsHome(!value.trim()); updateURL({});
    }
    setQuery(value);
  };

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  useEffect(() => {
    const timer = setTimeout(() => setIntroFinished(true), window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 4000); 
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (introFinished && isHome && !selectedMovie) {
       fetchHomeData();
       if (!homeGridBusy.current) loadHomeGridData(1, true);
    }
  }, [introFinished, isHome]);

  const fetchHomeData = async () => {
    setLoadingHome(true);
    try {
      const [trendingMov, trendingTv, trendingAnime] = await Promise.all([
        fetch(`${TMDB_BASE_URL}/trending/movie/week?api_key=${TMDB_API_KEY}&language=en-US`).then(r => r.json()),
        fetch(`${TMDB_BASE_URL}/trending/tv/week?api_key=${TMDB_API_KEY}&language=en-US`).then(r => r.json()),
        fetch(`${TMDB_BASE_URL}/discover/tv?api_key=${TMDB_API_KEY}&language=en-US&with_genres=16&with_original_language=ja&sort_by=popularity.desc`).then(r => r.json())
      ]);

      setHomeData([
        { title: 'Trending Movies', movies: trendingMov.results.map(m => mapTMDBItem(m, 'movie')).filter(m => !m.isAnime) },
        { title: 'Trending TV Shows', movies: trendingTv.results.map(s => mapTMDBItem(s, 'series')).filter(s => !s.isAnime) },
        { title: 'Trending Anime', movies: trendingAnime.results.map(s => mapTMDBItem(s, 'series')) }
      ]);
    } catch (err) { console.error(err); } finally { setLoadingHome(false); }
  };

  const loadHomeGridData = async (pageNum, isNew = false) => {
     if (homeGridBusy.current) return;
     homeGridBusy.current = true; setLoadingHomeGrid(true);
     if (isNew) { setHomeGrid([]); setHomeHasMore(false); setHomePage(1); }
     try {
        const res = await fetch(`${TMDB_BASE_URL}/discover/movie?api_key=${TMDB_API_KEY}&language=en-US&sort_by=popularity.desc&page=${pageNum}&without_keywords=210024`);
        const data = await res.json();
        if (data.results) {
           const newItems = data.results.map(m => mapTMDBItem(m, 'movie')).filter(m => !m.isAnime);
           setHomeGrid(prev => isNew ? newItems : [...prev, ...newItems]);
           setHomePage(pageNum);
           setHomeHasMore(pageNum < data.total_pages);
        }
     } catch (err) {} finally { homeGridBusy.current = false; setLoadingHomeGrid(false); }
  };

  const fetchSearch = async (pageNum, typeParam, qParam, isNew = false) => {
    const request = ++listRequest.current;
    setLoading(true);
    if (isNew) setMovies([]);
    setError(null);
    try {
      const endpt = typeParam === 'all' ? 'search/multi' : (typeParam === 'series' || typeParam === 'anime') ? 'search/tv' : 'search/movie';
      const response = await fetch(`${TMDB_BASE_URL}/${endpt}?api_key=${TMDB_API_KEY}&language=en-US&query=${encodeURIComponent(qParam)}&page=${pageNum}`);
      const data = await response.json();
      if (listRequest.current !== request) return;

      if (data.results && data.results.length > 0) {
        const newItems = mapSearchResults(data.results, typeParam);
        
        setMovies(prev => isNew ? newItems : [...prev, ...newItems]);
        setHasMore(pageNum < data.total_pages); 
      } else {
        if (isNew) { setMovies([]); setError('No Titles Found.'); setHasMore(false); } 
        else { setHasMore(false); }
      }
    } catch (err) {
      if (listRequest.current === request && isNew) setError('Failed to fetch data.');
    } finally { if (listRequest.current === request) setLoading(false); }
  };

  const loadGenreData = async (pageNum, typeParam, genreName, isNew = false) => {
     const request = ++listRequest.current;
     setLoading(true);
     if (isNew) setMovies([]);
     setError(null);
     try {
        let url;
        if (typeParam === 'anime') {
           let genreId = '';
           if (genreName !== 'All Anime') {
              genreId = EN_ANIME_GENRES[genreName] ? `,${EN_ANIME_GENRES[genreName]}` : '';
           }
           url = `${TMDB_BASE_URL}/discover/tv?api_key=${TMDB_API_KEY}&language=en-US&with_genres=16${genreId}&with_original_language=ja&page=${pageNum}&sort_by=popularity.desc`;
        } else {
           const genresDict = typeParam === 'series' ? EN_TV_GENRES : EN_GENRES;
           const genreId = genresDict[genreName];
           const endpt = typeParam === 'series' ? 'discover/tv' : 'discover/movie';
           url = `${TMDB_BASE_URL}/${endpt}?api_key=${TMDB_API_KEY}&language=en-US&with_genres=${genreId}&page=${pageNum}&sort_by=popularity.desc&without_keywords=210024`;
        }
        
        const res = await fetch(url);
        const data = await res.json();
        if (listRequest.current !== request) return;
        
        let newItems = [];
        if (data.results && data.results.length > 0) {
           newItems = data.results.map(m => mapTMDBItem(m, typeParam === 'anime' ? 'series' : typeParam));
           if (typeParam === 'anime') newItems = newItems.filter(m => m.isAnime);
           else newItems = newItems.filter(m => !m.isAnime);
        }

        if (pageNum === 1 && typeParam === 'anime' && (genreName === 'Action' || genreName === 'All Anime')) {
           if (!newItems.some(m => m.id === 119)) {
               newItems.unshift({
                  id: 119, Title: 'Cory in the House', Year: '2007',
                  Poster: 'https://m.media-amazon.com/images/M/MV5BMTM2ODUzMDU1MV5BMl5BanBnXkFtZTcwNjY4NzY1MQ@@._V1_FMjpg_UX1000_.jpg',
                  Type: 'series', imdbRating: '10.0', Overview: 'Cory Baxter moves to the White House, instantly initiating the greatest anime arc in history.',
                  isAnime: true
               });
           }
        }

        if (newItems.length > 0) {
           setMovies(prev => isNew ? newItems : [...prev, ...newItems]);
           setHasMore(pageNum < (data.total_pages || 1));
        } else {
           if (isNew) setError('No titles found for this genre.');
           setHasMore(false);
        }
     } catch (err) {
        if (listRequest.current === request && isNew) setError('Failed to fetch titles.');
     } finally { if (listRequest.current === request) setLoading(false); }
  };

  const selectGenre = (type, genre, skipUrlUpdate = false) => {
      routeRequest.current += 1; invalidateSelection(); searchEdit.current = false;
     setIsBrowseOpen(false); setIsHome(false); setBrowseContext('genre');
     setActiveGenre({ type, genre }); setSearchType(type);
     setQuery(''); setDebouncedQuery(''); setSelectedMovie(null); setPage(1);
     if (!skipUrlUpdate) updateURL({ g: genre, type: type });
     loadGenreData(1, type, genre, true);
  };

  const loadMoreData = useCallback(() => {
     if (isHome) {
        if (!loadingHomeGrid && homeHasMore && !homeGridBusy.current) loadHomeGridData(homePage + 1, false);
        return;
     }
     if (loading || !hasMore) return;
     const nextPage = page + 1;
     setPage(nextPage);

     if (browseContext === 'search') {
        fetchSearch(nextPage, searchType, debouncedQuery, false);
     } else if (browseContext === 'genre') {
        loadGenreData(nextPage, activeGenre.type, activeGenre.genre, false);
     }
  }, [page, loading, hasMore, isHome, browseContext, activeGenre, debouncedQuery, searchType, homePage, homeHasMore, loadingHomeGrid]);

  const lastElementRef = useInfiniteScroll(loadMoreData, isHome ? homeHasMore : hasMore, isHome ? loadingHomeGrid : loading);

  const playMovie = (rawMovie, skipUrlUpdate = false) => {
    routeRequest.current += 1;
    searchEdit.current = false;
    const token = ++selectionRequest.current;
    episodeRequest.current += 1;
    const movie = { ...rawMovie, isAnime: isAnimeTitle(rawMovie), Type: normalizeType(rawMovie.Type) };
    const legacyEpisode = movie.epId && movie.Title?.match(/ \(S(\d+) E(\d+)\)$/);
    const resumeSeason = Number(movie.seasonNumber || legacyEpisode?.[1]) || null;
    const resumeEpisode = movie.epId || null;
    if (legacyEpisode) movie.Title = movie.Title.replace(/ \(S\d+ E\d+\)$/, '');
    delete movie.epId; delete movie.seasonNumber; delete movie.episodeNumber;
    setSelectedMovie(movie); setIsHome(false); setSelectedEpisodeData(null); setAnimeAudio('sub');
    setMovieDetails(null); setRecommendations([]); setShowEpisodes([]); setShowSeasons([]);
    setSelectedSeason(1); setLoadingEpisodes(movie.Type === 'series'); setIsBrowseOpen(false);

    if (movie.Type !== 'series' && resolvePlayback(movie, null, PRIMARY_PLAYER_ORIGIN).url) { markWatched(movie); }
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (!skipUrlUpdate) updateURL({ v: movie.id, type: routeType(movie) });

    fetchMovieDetails(movie, token);
    if (movie.Type === 'series') fetchTVSeasons(movie.id, token, resumeSeason, resumeEpisode);
  };

  const openSocialTitle = async entry => {
    if (!entry.movieType || !/^\d+$/.test(String(entry.movieId))) return;
    const sequence = ++socialRequest.current;
    const startSelection = selectionRequest.current;
    const startRoute = routeRequest.current;
    setSocialTitleError('');
    try {
      const type = normalizeType(entry.movieType);
      const response = await fetch(`${TMDB_BASE_URL}/${metadataType(type)}/${entry.movieId}?api_key=${TMDB_API_KEY}&language=en-US`);
      const data = await response.json();
      if (sequence !== socialRequest.current || startSelection !== selectionRequest.current || startRoute !== routeRequest.current) return;
      if (!response.ok || !matchesMetadata({id:entry.movieId,Type:type},data)) throw Error('Title unavailable');
      setSocialProfile(null);
      playMovie(mapTMDBItem(data,type));
    } catch {
      if (sequence === socialRequest.current && startSelection === selectionRequest.current && startRoute === routeRequest.current) setSocialTitleError('Could not open this title. Please try again.');
    }
  };

  const fetchMovieDetails = async (movie, token) => {
     try {
        const endpoint = metadataType(movie.Type);
        const [detailsRes, recsRes] = await Promise.all([
           fetch(`${TMDB_BASE_URL}/${endpoint}/${movie.id}?api_key=${TMDB_API_KEY}&language=en-US&append_to_response=credits`),
           fetch(`${TMDB_BASE_URL}/${endpoint}/${movie.id}/recommendations?api_key=${TMDB_API_KEY}&language=en-US`)
        ]);
        const details = await detailsRes.json();
        const recs = await recsRes.json();
        if (selectionRequest.current !== token) return;
        if (detailsRes.ok && matchesMetadata(movie, details)) setMovieDetails(details);
        if (recsRes.ok && Array.isArray(recs.results)) setRecommendations(recs.results.slice(0, 15).map(m => mapTMDBItem(m, movie.Type)));
     } catch(e) {}
  };

  const fetchTVSeasons = async (tmdbID, token, resumeSeason = null, resumeEpisode = null) => {
    setLoadingEpisodes(true);
    try {
      const showDataRes = await fetch(`${TMDB_BASE_URL}/tv/${tmdbID}?api_key=${TMDB_API_KEY}&language=en-US`);
      const showData = await showDataRes.json();
      if (selectionRequest.current !== token) return;
      const validSeasons = (showDataRes.ok && Number(showData.id) === Number(tmdbID) && Array.isArray(showData.seasons) ? showData.seasons : []).filter(s => s.season_number > 0);
      setShowSeasons(validSeasons.map(s => s.season_number));
      if (validSeasons.length > 0) {
         const firstSeason = validSeasons.some(s => s.season_number === resumeSeason) ? resumeSeason : validSeasons[0].season_number;
         setSelectedSeason(firstSeason);
         await fetchSeasonEpisodes(tmdbID, firstSeason, token, resumeEpisode);
      } else {
         setLoadingEpisodes(false);
      }
    } catch (err) {
      if (selectionRequest.current === token) { setShowEpisodes([]); setLoadingEpisodes(false); }
    }
  };

  const fetchSeasonEpisodes = async (tmdbID, seasonNum, token = selectionRequest.current, resumeEpisode = null) => {
     const request = ++episodeRequest.current;
     const isCurrent = () => selectionRequest.current === token && episodeRequest.current === request;
     setLoadingEpisodes(true); setShowEpisodes([]);
     try {
        const res = await fetch(`${TMDB_BASE_URL}/tv/${tmdbID}/season/${seasonNum}?api_key=${TMDB_API_KEY}&language=en-US`);
        const data = await res.json();
        if (isCurrent() && res.ok) {
          const episodes = (data.episodes || []).filter(ep => ep.season_number === seasonNum);
          setShowEpisodes(episodes);
          const resume = resumeEpisode && episodes.find(ep => String(ep.id) === String(resumeEpisode));
          if (resume) setSelectedEpisodeData(resume);
        }
     } catch(e){} finally { if (isCurrent()) setLoadingEpisodes(false); }
  };

  const handleSeasonChange = (e) => {
     const sNum = Number(e.target.value);
     setSelectedSeason(sNum);
     setSelectedEpisodeData(null);
     if (selectedMovie) fetchSeasonEpisodes(selectedMovie.id, sNum);
  };

  const playEpisode = (episode) => {
     if (!selectedMovie) return;
     if (!resolvePlayback(selectedMovie, episode, PRIMARY_PLAYER_ORIGIN, animeAudio).url) return;
     setSelectedEpisodeData(episode);
     markWatched({ ...selectedMovie, Title: `${selectedMovie.Title} (S${episode.season_number} E${episode.episode_number})`, epId: episode.id, seasonNumber: episode.season_number, episodeNumber: episode.episode_number });
     window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closePlayer = () => {
    routeRequest.current += 1; invalidateSelection();
    setSelectedMovie(null); setSelectedEpisodeData(null); setMovieDetails(null); setRecommendations([]);
    setAnimeAudio('sub');
    if (browseContext === 'search' && debouncedQuery) {
       updateURL({ q: debouncedQuery, type: searchType });
    } else if (browseContext === 'genre' && activeGenre) {
       updateURL({ g: activeGenre.genre, type: activeGenre.type });
    } else { goHome(); }
  };

  const handleShare = async () => {
     if (!selectedMovie) return;
     const url = window.location.href;
     const title = `Watch ${selectedMovie.Title} on AlanFlix`;
     if (navigator.share) {
        try { await navigator.share({ title: title, url: url }); } catch(e){}
     } else {
        try {
           const textArea = document.createElement("textarea");
           textArea.value = url; document.body.appendChild(textArea); textArea.select(); document.execCommand("copy"); document.body.removeChild(textArea);
           setShareText('Copied!'); setTimeout(() => setShareText('Share'), 2000);
        } catch(e){}
     }
  };

  const selectedPlayback = resolvePlayback(selectedMovie, selectedEpisodeData, PRIMARY_PLAYER_ORIGIN, animeAudio);
  const selectedPlaybackHold = selectedPlayback.reason;
  const currentMovieGenres = Object.keys(EN_GENRES);
  const currentTvGenres = Object.keys(EN_TV_GENRES);
  const currentAnimeGenres = Object.keys(EN_ANIME_GENRES);

  return (
    <React.Fragment>
      {!introFinished && (
        <div className="intro-overlay">
          <div className="intro-light-beam"></div>
          <div className="intro-particles"></div>
          <div className="intro-text-container"><h1 className="intro-text">ALANFLIX</h1></div>
        </div>
      )}

      <div className={`min-h-screen bg-zinc-950 transition-opacity duration-1000 ${introFinished ? 'opacity-100' : 'opacity-0 h-0 overflow-hidden'}`}>
        
        {isBrowseOpen && <div className="fixed inset-0 z-40" onClick={() => setIsBrowseOpen(false)}></div>}

        <nav className="site-nav relative w-full z-50 glass-nav px-4 sm:px-6 pb-4 pt-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center justify-between w-full md:w-auto">
             <div className="flex items-center gap-2 cursor-pointer" onClick={() => goHome()}>
               <Film className="text-red-600 w-7 h-7 sm:w-8 sm:h-8" />
               <span className="font-['Bebas_Neue'] text-2xl sm:text-3xl tracking-wide text-red-600 drop-shadow-[0_0_10px_rgba(229,9,20,0.5)]">ALANFLIX</span>
             </div>
             <div className="flex items-center gap-2 md:hidden">
                <button onClick={() => setIsBrowseOpen(!isBrowseOpen)} aria-expanded={isBrowseOpen} className="flex items-center gap-1 text-white text-xs font-bold bg-red-600 px-3 min-h-[44px] rounded-lg shadow-lg relative z-50">
                   Browse <ChevronDown className="w-3 h-3" />
                </button>
             </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4 w-full md:w-auto relative z-50">
            <div className="hidden md:flex items-center gap-3">
               <button onClick={() => setIsBrowseOpen(!isBrowseOpen)} aria-expanded={isBrowseOpen} className="flex items-center gap-2 text-white font-semibold bg-zinc-900/90 px-5 py-2.5 border border-zinc-800 rounded-full hover:bg-zinc-800 hover:border-zinc-600 transition-all shadow-lg">
                  Browse <ChevronDown className={`w-4 h-4 transition-transform duration-300 text-red-500 ${isBrowseOpen ? '-rotate-180' : ''}`} />
               </button>
            </div>

            <div className={`browse-menu absolute top-full left-0 md:left-auto right-0 md:right-[350px] mt-2 w-full md:w-[500px] bg-zinc-900 border border-zinc-800 rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.9)] transition-all duration-200 flex flex-col overflow-y-auto overscroll-contain backdrop-blur-xl ${isBrowseOpen ? 'opacity-100 visible translate-y-0' : 'opacity-0 invisible -translate-y-2'}`}>
               <div className="grid grid-cols-2 md:grid-cols-3">
                  <div className="border-r border-b md:border-b-0 border-zinc-800 p-2 bg-black/20">
                     <div className="text-[10px] font-black text-red-600 mb-2 px-3 pt-2 uppercase tracking-widest">Movies</div>
                     {currentMovieGenres.map(g => (<button key={`mov-${g}`} onClick={() => selectGenre('movie', g)} className="block w-full text-left px-3 py-2 text-sm font-medium text-zinc-300 hover:bg-red-600 hover:text-white rounded-lg transition-colors">{g}</button>))}
                  </div>
                  <div className="border-b md:border-b-0 md:border-r border-zinc-800 p-2 bg-black/20">
                     <div className="text-[10px] font-black text-blue-500 mb-2 px-3 pt-2 uppercase tracking-widest">TV Shows</div>
                     {currentTvGenres.map(g => (<button key={`tv-${g}`} onClick={() => selectGenre('series', g)} className="block w-full text-left px-3 py-2 text-sm font-medium text-zinc-300 hover:bg-blue-600 hover:text-white rounded-lg transition-colors">{g}</button>))}
                  </div>
                  <div className="col-span-2 md:col-span-1 p-2 bg-zinc-950/50">
                     <div className="text-[10px] font-black text-yellow-500 mb-2 px-3 pt-2 uppercase tracking-widest">Anime</div>
                     <button onClick={() => selectGenre('anime', 'All Anime')} className="block w-full text-left px-3 py-2 text-sm font-bold text-yellow-500 hover:bg-yellow-500 hover:text-black rounded-lg transition-colors mb-2 border border-yellow-500/30 bg-yellow-500/10">All Anime</button>
                     {currentAnimeGenres.map(g => (<button key={`ani-${g}`} onClick={() => selectGenre('anime', g)} className="block w-full text-left px-3 py-2 text-sm font-medium text-zinc-300 hover:bg-yellow-500 hover:text-black rounded-lg transition-colors">{g}</button>))}
                  </div>
               </div>
            </div>

            <div className="flex w-full md:w-[400px] bg-zinc-900/80 border border-zinc-800 rounded-full shadow-inner overflow-hidden">
               <button onClick={() => { if (query.trim()) { searchEdit.current = true; listRequest.current += 1; } setSearchType(prev => prev === 'all' ? 'movie' : prev === 'movie' ? 'series' : prev === 'series' ? 'anime' : 'all'); }} className="flex items-center justify-center gap-1.5 px-3 min-w-[85px] text-xs font-bold text-zinc-300 bg-zinc-800/50 hover:bg-zinc-700 transition-colors border-r border-zinc-800 shrink-0">
                  {searchType === 'all' && <><Search className="w-3.5 h-3.5" /> All</>}
                  {searchType === 'movie' && <><Film className="w-3.5 h-3.5 text-red-500" /> Movie</>}
                  {searchType === 'series' && <><TvIcon className="w-3.5 h-3.5 text-blue-500" /> TV</>}
                  {searchType === 'anime' && <><ZapIcon className="w-3.5 h-3.5 text-yellow-500" /> Anime</>}
               </button>
               <div className="relative flex-1 min-w-0">
                  <input ref={searchInputRef} type="text" value={query} onChange={handleSearchInput} placeholder="Search..." className="w-full bg-transparent text-white py-2.5 pl-4 pr-10 focus:outline-none placeholder-zinc-500 text-base md:text-sm" aria-label="Search titles"/>
                  {query && <button onClick={() => { setQuery(''); setDebouncedQuery(''); goHome(); }} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-white"><X className="w-4 h-4" /></button>}
                  {!query && <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />}
               </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-center">
            <button onClick={() => setLibraryOpen(v => !v)} className="px-3 min-h-[44px] rounded-lg bg-zinc-800 text-white text-sm font-bold" aria-expanded={libraryOpen}>My Library</button>
            {library.user ? <button disabled={library.busy} onClick={library.signOut} className="px-3 min-h-[44px] text-sm text-zinc-300">Sign out</button> :
              <button disabled={library.busy || !['guest'].includes(library.status)} onClick={library.signIn} className="px-3 min-h-[44px] rounded-lg bg-red-600 text-white text-sm font-bold disabled:opacity-50">Sign in</button>}
          </div>
        </nav>
        {library.error && <div role="alert" className="mx-4 my-2 p-3 rounded-lg bg-zinc-900 border border-yellow-500/40 text-sm text-yellow-200">{library.error} {['offline','error'].includes(library.status) && <button onClick={library.retry} className="underline ml-2">Retry</button>}</div>}
        <section hidden={!libraryOpen} className="mx-auto max-w-screen-2xl px-4 sm:px-6 py-5 border-b border-zinc-800">
          <div className="flex items-center justify-between mb-4 gap-3">
            <div><h2 className="text-xl font-bold">My Library</h2><p className="text-sm text-zinc-400">{library.user ? library.user.displayName || 'Signed in' : 'Guest library — sign in to sync your account'}</p></div>
            <button aria-label="Close library" onClick={() => setLibraryOpen(false)} className="p-3"><X className="w-5 h-5" /></button>
          </div>
          {library.user && <div className="mb-3"><button className="text-sm underline text-zinc-300" onClick={()=>setSocialProfile({userId:library.user.uid,username:library.user.displayName,userPhoto:library.user.photoURL})}>View my social profile</button></div>}
          <ShareSettings library={library}/>
          {['connecting','loading'].includes(library.status) && <p role="status" className="text-zinc-400">Loading account…</p>}
          {library.user && library.status === 'error' && <p className="text-zinc-400">Your library has not been loaded. Retry the connection above.</p>}
          {(!library.user || library.status === 'ready') && [[ 'Watchlist', library.watchlist, 'toggleWatchlist' ], [ 'Recently Watched', watchedHistory, 'removeHistory' ]].map(([label, entries, operation]) => (
            <div key={label} className="mb-5"><h3 className="text-lg font-bold mb-3">{label}</h3>
              {entries.length === 0 ? <p className="text-sm text-zinc-400">{label === 'Watchlist' && !library.user ? 'Sign in to access your saved titles.' : 'No titles to show.'}</p> :
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                {entries.map((item, i) => <article key={catalogKey(item) + ':' + (item.epId ?? '') + ':' + i} className="rounded-lg bg-zinc-900 overflow-hidden ring-1 ring-zinc-800">
                  <button onClick={() => { setLibraryOpen(false); playMovie(item); }} className="w-full text-left">
                    {item.Poster && item.Poster !== 'N/A' && <img src={item.Poster} alt="" loading="lazy" className="w-full aspect-[2/3] object-cover" />}
                    <span className="block p-2 text-sm font-semibold">{item.Title}</span>
                  </button>
                  <button disabled={library.user && library.status !== 'ready'} onClick={() => library.mutate(operation, item)} className="w-full px-2 py-2 text-xs text-zinc-400 hover:text-white border-t border-zinc-800">Remove</button>
                </article>)}
              </div>}
            </div>
          ))}
        </section>

        {socialTitleError && <p role="alert" className="mx-4 p-3 text-yellow-200">{socialTitleError}</p>}
        {socialProfile && library.user && <ProfileDialog key={socialProfile.userId} entry={socialProfile} user={library.user} onClose={()=>setSocialProfile(null)} onProfile={setSocialProfile} onTitle={openSocialTitle} onItem={playMovie}/>}
        <main className="max-w-[100vw] overflow-x-hidden mx-auto relative pt-6 md:pt-16 pb-12">
          
          {selectedMovie && (
            <div className="w-full max-w-7xl mx-auto mb-16 animate-in fade-in slide-in-from-bottom-8 duration-700 relative z-10 px-4 sm:px-6 lg:px-12">
              
              {(selectedMovie.Backdrop || selectedMovie.Poster !== 'N/A') && (
                 <div className="hidden md:block absolute inset-0 -z-20 scale-110 blur-3xl opacity-30 pointer-events-none">
                    <img src={selectedMovie.Backdrop || selectedMovie.Poster} className="w-full h-full object-cover" alt="glow" />
                 </div>
              )}

              <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 mb-6">
                <h2 className="text-2xl sm:text-4xl font-bold text-white flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 leading-tight">
                  <div className="flex items-center gap-3">
                    <span className="w-2 h-8 sm:h-10 bg-red-600 rounded-full shrink-0"></span>
                    {selectedMovie.Title} 
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-zinc-400 font-medium text-lg sm:text-2xl mt-1 sm:mt-0">
                    ({selectedMovie.Year})
                    <div className="flex items-center gap-1.5 bg-yellow-500/10 text-yellow-500 px-2.5 py-0.5 rounded-md text-sm sm:text-lg border border-yellow-500/20 shadow-sm ml-2">
                       <Star className="w-4 h-4 sm:w-5 sm:h-5" /> {selectedMovie.imdbRating}
                    </div>
                    {selectedEpisodeData && <span className="ml-2 text-red-500 font-bold bg-red-950/50 px-3 py-1 rounded-full text-base sm:text-lg whitespace-nowrap">S{selectedEpisodeData.season_number} E{selectedEpisodeData.episode_number}</span>}
                  </div>
                </h2>
                <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
                   <button disabled={library.status !== 'ready'} onClick={() => library.mutate('toggleWatchlist', selectedMovie)} className="flex items-center gap-2 px-4 py-2.5 bg-zinc-800 text-white rounded-full border border-zinc-700 disabled:opacity-50" aria-pressed={isSaved(selectedMovie)}>
                     {isSaved(selectedMovie) ? '✓ In Watchlist' : '+ Watchlist'}
                   </button>
                   <button onClick={handleShare} className="flex items-center justify-center gap-2 px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-full transition-colors whitespace-nowrap font-medium border border-zinc-700 shadow-lg">
                     <ShareIcon className="w-4 h-4" /> <span>{shareText}</span>
                   </button>
                   <button onClick={closePlayer} className="flex items-center justify-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-full transition-colors whitespace-nowrap font-medium shadow-[0_0_20px_rgba(229,9,20,0.4)]">
                     <X className="w-5 h-5" /> <span>Close</span>
                   </button>
                </div>
              </div>

              {selectedPlaybackHold && (
                <div role="status" className="mb-8 rounded-2xl border border-yellow-500/30 bg-zinc-900 p-5 sm:p-8">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-6 h-6 shrink-0 text-yellow-500" />
                    <div>
                      <h3 className="text-lg font-bold text-white">Playback temporarily unavailable</h3>
                      <p className="mt-2 text-sm sm:text-base text-zinc-300">{selectedPlaybackHold}</p>
                      {selectedMovie.Type === 'series' && <p className="mt-2 text-sm text-zinc-400">Episode information is still available below.</p>}
                    </div>
                  </div>
                </div>
              )}
              {!selectedPlaybackHold && selectedPlayback.url && (
                <>
                  {selectedMovie.isAnime && (
                     <div className="relative z-10 mb-4 flex items-center gap-2 bg-zinc-900/60 p-1.5 rounded-xl border border-white/5 backdrop-blur-md w-fit">
                        <div className="px-2 flex items-center gap-1.5">
                           <ZapIcon className="w-4 h-4 text-yellow-500" />
                           <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">Audio</span>
                        </div>
                        <div className="flex bg-zinc-950 rounded-lg p-1">
                           <button onClick={() => setAnimeAudio('sub')} className={`px-4 py-1 rounded-md text-sm font-bold transition-all ${animeAudio === 'sub' ? 'bg-yellow-500 text-black shadow-sm' : 'text-zinc-500 hover:text-white'}`}>SUB</button>
                           <button onClick={() => setAnimeAudio('dub')} className={`px-4 py-1 rounded-md text-sm font-bold transition-all ${animeAudio === 'dub' ? 'bg-yellow-500 text-black shadow-sm' : 'text-zinc-500 hover:text-white'}`}>DUB</button>
                        </div>
                     </div>
                  )}
                  
                  <div className="relative w-full max-w-5xl mx-auto aspect-video bg-black rounded-lg sm:rounded-2xl overflow-hidden md:shadow-[0_0_80px_rgba(229,9,20,0.15)] ring-1 ring-zinc-800 mb-8">
                    <div className="absolute inset-0 flex items-center justify-center -z-10 bg-zinc-950">
                       <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
                    </div>
                    
                     <iframe
                       key={selectedPlayback.url + ":" + playerAttempt}
                       src={selectedPlayback.url}
                       className="absolute inset-0 w-full h-full border-0"
                       allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                       allowFullScreen
                       title={`Video player: ${selectedMovie.Title}`}
                     />
                   </div>
                   <div className="flex flex-wrap items-center justify-between gap-2 mb-6 px-1">
                     <p className="text-xs text-zinc-400">If the video is stuck loading, try reloading the player.</p>
                     <button onClick={() => setPlayerAttempt(n => n + 1)} className="rounded-lg bg-zinc-800 px-4 py-2 text-sm text-white min-h-[44px]">Reload player</button>
                   </div>
                </>
              )}

              <TitleSocial key={catalogKey(selectedMovie)} item={selectedMovie} user={library.user} onProfile={setSocialProfile}/>
              {movieDetails && (
                 <div className="bg-zinc-900/80 rounded-3xl p-6 sm:p-8 border border-zinc-800/80 backdrop-blur-xl shadow-xl mb-10">
                    <div className="flex flex-col lg:flex-row gap-8">
                       <div className="flex-1">
                          <h3 className="text-xl font-bold text-white mb-3">Synopsis</h3>
                          <p className="text-zinc-400 leading-relaxed text-sm sm:text-base">{movieDetails.overview || 'No overview available.'}</p>
                          <div className="flex flex-wrap items-center gap-4 mt-6">
                             {movieDetails.genres && movieDetails.genres.map(g => (<span key={g.id} className="bg-zinc-800 text-zinc-300 px-3 py-1 rounded-md text-xs font-bold tracking-wider uppercase border border-zinc-700">{g.name}</span>))}
                             {movieDetails.runtime > 0 && <span className="text-zinc-500 text-sm font-medium flex items-center gap-1.5"><Clock className="w-4 h-4" /> {movieDetails.runtime} min</span>}
                          </div>
                       </div>

                       {movieDetails.credits && movieDetails.credits.cast && movieDetails.credits.cast.length > 0 && (
                          <div className="w-full lg:w-[400px] shrink-0">
                             <h3 className="text-xl font-bold text-white mb-4">Top Cast</h3>
                             <div className="grid grid-cols-2 gap-4">
                                {movieDetails.credits.cast.slice(0, 4).map(actor => (
                                   <div key={actor.id} className="flex items-center gap-3 bg-zinc-950/50 p-2 rounded-lg border border-zinc-800/50">
                                      {actor.profile_path ? (
                                         <img src={`${TMDB_IMG_BASE}${actor.profile_path}`} alt={actor.name} className="w-12 h-12 rounded-full object-cover shrink-0" loading="lazy" />
                                      ) : (<div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center shrink-0"><span className="text-zinc-600 text-xs">N/A</span></div>)}
                                      <div className="min-w-0">
                                         <p className="text-white text-sm font-bold truncate" title={actor.name}>{actor.name}</p>
                                         <p className="text-zinc-500 text-xs truncate" title={actor.character}>{actor.character}</p>
                                      </div>
                                   </div>
                                ))}
                             </div>
                          </div>
                       )}
                    </div>
                 </div>
              )}

              {selectedMovie.Type === 'series' && (
                 <div className="bg-zinc-900/80 rounded-3xl p-6 sm:p-8 border border-zinc-800/80 backdrop-blur-xl shadow-2xl mb-10">
                    {loadingEpisodes ? (
                       <div className="flex flex-col items-center justify-center py-20">
                          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mb-4"></div>
                          <span className="text-zinc-500 font-medium tracking-widest uppercase text-sm">Loading TV Data...</span>
                       </div>
                    ) : showEpisodes.length > 0 ? (
                       <>
                          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 gap-4">
                            <h3 className="text-2xl font-black text-white flex items-center gap-3"><Film className="w-6 h-6 text-red-500" /> EPISODES</h3>
                            <div className="relative w-full sm:w-auto min-w-[200px]">
                              <select className="w-full appearance-none bg-zinc-950 border-2 border-zinc-800 text-white py-3 pl-5 pr-12 rounded-xl focus:outline-none focus:border-red-600 focus:ring-1 focus:ring-red-600 cursor-pointer font-bold text-lg shadow-inner transition-colors" value={selectedSeason} onChange={handleSeasonChange}>
                                {showSeasons.map(season => (<option key={season} value={season}>Season {season}</option>))}
                              </select>
                              <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400 pointer-events-none" />
                            </div>
                          </div>

                          <div className="space-y-4 md:max-h-[700px] md:overflow-y-auto md:pr-3 custom-scrollbar">
                             {showEpisodes.map(episode => {
                                const hasWatched = isWatched(selectedMovie, episode.id);
                                return (
                                <div key={episode.id} onClick={selectedPlaybackHold ? undefined : () => playEpisode(episode)}
                                  className={`flex flex-col md:flex-row gap-5 p-4 sm:p-5 rounded-2xl ${selectedPlaybackHold ? 'cursor-default' : 'cursor-pointer'} transition-all duration-300 ${selectedEpisodeData?.id === episode.id ? 'bg-zinc-800 ring-2 ring-red-500 shadow-[0_10px_30px_rgba(229,9,20,0.2)] transform scale-[1.01]' : hasWatched ? 'bg-zinc-950/50 hover:bg-zinc-800/80 border border-zinc-800/50 opacity-80' : 'bg-zinc-950/80 hover:bg-zinc-800 border border-transparent hover:border-zinc-700'}`}
                                >
                                  <div className="w-full md:w-64 aspect-video bg-zinc-900 rounded-xl overflow-hidden shrink-0 relative group shadow-md">
                                    {episode.still_path ? (<img src={`${TMDB_IMG_BASE}${episode.still_path}`} alt={episode.name} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity duration-300" loading="lazy" />) : (<div className="w-full h-full flex flex-col items-center justify-center text-zinc-700 bg-zinc-950"><Film className="w-8 h-8 mb-2" /><span className="text-xs font-bold uppercase">No Image</span></div>)}
                                    {!selectedPlaybackHold && <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity duration-300 backdrop-blur-[2px]">
                                       <div className="w-12 h-12 bg-red-600 rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(229,9,20,0.8)] transform scale-90 group-hover:scale-100 transition-transform"><Play className="w-6 h-6 text-white ml-1" fill="currentColor" /></div>
                                    </div>}
                                  </div>

                                  <div className="flex-1 min-w-0 flex flex-col justify-center">
                                     <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-4 mb-2">
                                        <h4 className={`font-black text-xl sm:text-2xl truncate flex items-center gap-2 ${selectedEpisodeData?.id === episode.id ? 'text-red-500' : 'text-white'}`}>
                                          {episode.episode_number}. {episode.name}
                                          {hasWatched && <CheckCircle className="w-5 h-5 text-green-500 inline-block" title="Watched" />}
                                        </h4>
                                        <span className="text-zinc-500 font-bold text-sm bg-zinc-900 px-3 py-1 rounded-md shrink-0 self-start">{episode.air_date ? new Date(episode.air_date).getFullYear() : 'TBA'}</span>
                                     </div>
                                     <p className="text-zinc-400 text-sm sm:text-base line-clamp-3 leading-relaxed font-medium">{episode.overview || 'No description available for this episode.'}</p>
                                  </div>
                                </div>
                             )})}
                          </div>
                       </>
                    ) : (
                       <div className="text-center py-20 text-zinc-600"><AlertCircle className="w-16 h-16 mx-auto mb-4 opacity-30" /><p className="text-lg font-medium">No episode data available for this series.</p></div>
                    )}
                 </div>
              )}
            </div>
          )}

          {!isHome && !selectedMovie && (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
              {!loading && movies.length > 0 && (
                <h3 className="text-2xl font-medium text-zinc-400 mb-8 flex items-center gap-2">
                  {browseContext === 'search' ? (<>Results for <span className="text-white font-bold">"{debouncedQuery}"</span></>) : (<>Browsing <span className="text-white font-bold">{activeGenre.type === 'anime' ? (activeGenre.genre === 'All Anime' ? 'Anime Catalog' : `${activeGenre.genre} Anime`) : `${activeGenre.genre} ${activeGenre.type === 'movie' ? 'Movies' : 'TV Shows'}`}</span></>)}
                </h3>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-6 gap-y-5 sm:gap-y-10">
                {movies.map((movie, index) => (
                  <div key={`${catalogKey(movie)}-${index}`} className="movie-card relative group cursor-pointer rounded-xl overflow-hidden bg-zinc-900 shadow-lg ring-1 ring-zinc-800" onClick={() => playMovie(movie)}>
                    <div className="aspect-[2/3] w-full relative">
                      {movie.Poster !== 'N/A' ? (<img src={movie.Poster} alt={movie.Title} className="w-full h-full object-cover" loading="lazy" />) : (<div className="w-full h-full flex flex-col items-center justify-center bg-zinc-950 text-zinc-700 p-4 text-center"><Film className="w-12 h-12 mb-2 opacity-30" /><span className="text-xs font-bold tracking-widest">NO POSTER</span></div>)}
                      <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md px-2 py-1 rounded-md flex items-center gap-1 border border-white/10 z-10 shadow-lg"><Star className="w-3.5 h-3.5 text-yellow-500" /><span className="text-white text-xs font-bold">{movie.imdbRating}</span></div>
                      {isWatched(movie) && (<div className="absolute top-2 left-2 bg-black/60 backdrop-blur-md p-1.5 rounded-full border border-green-500/30 z-10 shadow-lg" title="Watched"><CheckCircle className="w-4 h-4 text-green-500" /></div>)}
                      <div className="poster-overlay absolute inset-0 flex flex-col items-center justify-center backdrop-blur-[2px]"><div className="w-14 h-14 bg-red-600 rounded-full flex items-center justify-center transform scale-50 group-hover:scale-100 transition-transform duration-300 shadow-[0_0_30px_rgba(229,9,20,0.8)]"><Play className="w-6 h-6 text-white ml-1 pl-0.5" fill="currentColor" /></div></div>
                    </div>
                    <div className="p-2 sm:p-4 bg-zinc-900">
                      <h4 className="text-white font-bold line-clamp-2 text-sm mb-1" title={movie.Title}>{movie.Title}</h4>
                      <div className="flex items-center justify-between"><p className="text-zinc-400 text-xs font-medium">{movie.Year}</p><span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-sm ${movie.isAnime ? 'bg-yellow-900/50 text-yellow-500' : movie.Type === 'series' ? 'bg-blue-900/50 text-blue-400' : 'bg-red-900/50 text-red-400'}`}>{movie.isAnime ? 'Anime' : movie.Type === 'series' ? 'TV' : 'Movie'}</span></div>
                    </div>
                  </div>
                ))}
              </div>
              {hasMore && !selectedMovie && (<div ref={lastElementRef} className="py-16 flex flex-col items-center justify-center"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-red-600 mb-4"></div><span className="text-zinc-500 font-bold tracking-widest uppercase text-xs">Loading More...</span></div>)}
            </div>
          )}

          {loading && movies.length === 0 && !isHome && !selectedMovie && (<div className="flex flex-col items-center justify-center py-32"><div className="relative w-20 h-20"><div className="absolute inset-0 border-4 border-zinc-800 rounded-full"></div><div className="absolute inset-0 border-4 border-red-600 rounded-full border-t-transparent animate-spin"></div></div><p className="mt-6 text-zinc-400 font-bold tracking-widest uppercase text-sm">Fetching DB...</p></div>)}

          {error && !loading && movies.length === 0 && !isHome && !selectedMovie && (<div className="flex flex-col items-center justify-center py-24 text-center"><AlertCircle className="w-20 h-20 text-zinc-800 mb-6" /><h3 className="text-3xl font-black text-white mb-3">No Titles Found</h3><p className="text-zinc-500 font-medium max-w-md">{error}</p></div>)}

          {isHome && !selectedMovie && (
            <div className="pb-12 max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-12">
              <SocialFeed user={library.user} onProfile={setSocialProfile} onTitle={openSocialTitle}/>
              {loadingHome ? (
                 <div className="flex flex-col items-center justify-center py-32"><div className="animate-spin rounded-full h-16 w-16 border-b-4 border-red-600 mb-6"></div><p className="text-zinc-400 font-bold tracking-widest uppercase">Building Library...</p></div>
              ) : (
                 <div className="space-y-10 sm:space-y-14 mt-4 sm:mt-8">
                   
                   {watchedHistory.length > 0 && (
                      <div className="w-full mb-4">
                         <h3 className="text-xl sm:text-2xl font-black text-white mb-4 sm:mb-6 flex items-center gap-3 pl-2 sm:pl-4 border-l-4 border-red-600">Continue Watching</h3>
                         <div className="flex gap-4 sm:gap-5 overflow-x-auto pb-6 px-2 sm:px-4 snap-x snap-mandatory custom-scrollbar">
                           {watchedHistory.map((movie, index) => (
                             <div key={`hist-${catalogKey(movie)}-${index}`} className="movie-card flex-none w-44 sm:w-56 md:w-64 relative group cursor-pointer rounded-xl overflow-hidden bg-zinc-900 snap-start shadow-lg ring-1 ring-zinc-800" onClick={() => playMovie(movie)}>
                               <div className="aspect-[16/9] w-full relative">
                                 {movie.Poster !== 'N/A' ? (<img src={movie.Poster} alt={movie.Title} className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity" loading="lazy" />) : (<div className="w-full h-full flex flex-col items-center justify-center bg-zinc-950 text-zinc-700 p-4"><Film className="w-10 h-10 mb-2 opacity-30" /></div>)}
                                 <div className="absolute inset-0 flex flex-col justify-end p-3 bg-gradient-to-t from-black via-black/50 to-transparent"><h4 className="text-white font-bold truncate text-sm sm:text-base drop-shadow-md">{movie.Title}</h4><p className="text-zinc-300 text-xs font-medium flex items-center gap-1 mt-1"><Play className="w-3 h-3 text-red-500" fill="currentColor" /> {movie.isAnime ? 'Anime' : movie.Type === 'series' ? 'TV' : 'Movie'}</p></div>
                                 <button aria-label={`Remove ${movie.Title} from history`} onClick={event => { event.stopPropagation(); library.mutate('removeHistory', movie); }} className="absolute right-2 top-2 z-20 rounded-full bg-black/80 p-2 text-white"><X className="w-4 h-4" /></button>
                                 <div className="poster-overlay absolute inset-0 flex flex-col items-center justify-center backdrop-blur-[2px]"><div className="w-14 h-14 bg-red-600 rounded-full flex items-center justify-center transform scale-50 group-hover:scale-100 transition-transform duration-300 shadow-[0_0_30px_rgba(229,9,20,0.8)]"><Play className="w-6 h-6 text-white ml-1" fill="currentColor" /></div></div>
                               </div>
                             </div>
                           ))}
                         </div>
                       </div>
                   )}

                   {homeData.map((category, idx) => (
                     category.movies?.length > 0 && (
                       <div key={idx} className="w-full">
                         <h3 className="text-xl sm:text-2xl font-black text-white mb-4 sm:mb-6 flex items-center gap-3 pl-2 sm:pl-4 border-l-4 border-red-600">{category.title}</h3>
                         <div className="flex gap-4 sm:gap-5 overflow-x-auto pb-6 px-2 sm:px-4 snap-x snap-mandatory custom-scrollbar">
                           {category.movies.map((movie, index) => (
                             <div key={`trend-${catalogKey(movie)}-${index}`} className="movie-card flex-none w-36 sm:w-44 md:w-48 lg:w-56 relative group cursor-pointer rounded-xl overflow-hidden bg-zinc-900 snap-start shadow-lg ring-1 ring-zinc-800" onClick={() => playMovie(movie)}>
                               <div className="aspect-[2/3] w-full relative">
                                 {movie.Poster !== 'N/A' ? (<img src={movie.Poster} alt={movie.Title} className="w-full h-full object-cover" loading="lazy" />) : (<div className="w-full h-full flex flex-col items-center justify-center bg-zinc-950 text-zinc-700 p-4"><Film className="w-10 h-10 mb-2 opacity-30" /></div>)}
                                 <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md px-2 py-1 rounded-md flex items-center gap-1 border border-white/10 z-10 shadow-lg"><Star className="w-3.5 h-3.5 text-yellow-500" /><span className="text-white text-xs font-bold">{movie.imdbRating}</span></div>
                                 {isWatched(movie) && (<div className="absolute top-2 left-2 bg-black/60 backdrop-blur-md p-1.5 rounded-full border border-green-500/30 z-10 shadow-lg" title="Watched"><CheckCircle className="w-4 h-4 text-green-500" /></div>)}
                                 <div className="poster-overlay absolute inset-0 flex flex-col items-center justify-center backdrop-blur-[2px]"><div className="w-12 h-12 bg-red-600 rounded-full flex items-center justify-center transform scale-50 group-hover:scale-100 transition-transform duration-300 shadow-[0_0_30px_rgba(229,9,20,0.8)]"><Play className="w-5 h-5 text-white ml-1" fill="currentColor" /></div></div>
                               </div>
                               <div className="p-3 sm:p-4 bg-zinc-900">
                                 <h4 className="text-white font-bold line-clamp-2 text-xs sm:text-sm mb-1">{movie.Title}</h4>
                                 <div className="flex items-center justify-between"><p className="text-zinc-500 text-[10px] sm:text-xs font-medium">{movie.Year}</p><span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-sm ${movie.isAnime ? 'bg-yellow-900/50 text-yellow-500' : movie.Type === 'series' ? 'bg-blue-900/50 text-blue-400' : 'bg-red-900/50 text-red-400'}`}>{movie.isAnime ? 'Anime' : movie.Type === 'series' ? 'TV' : 'Movie'}</span></div>
                               </div>
                             </div>
                           ))}
                         </div>
                       </div>
                     )
                   ))}

                   {homeGrid.length > 0 && (
                      <div className="w-full pt-8 border-t border-zinc-900">
                         <h3 className="text-xl sm:text-2xl font-black text-white mb-6 flex items-center gap-3 pl-2 sm:pl-4 border-l-4 border-red-600">Discover Feed</h3>
                         <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-6 gap-y-5 sm:gap-y-10 px-2 sm:px-4">
                            {homeGrid.map((movie, index) => (
                               <div key={`disc-${catalogKey(movie)}-${index}`} className="movie-card relative group cursor-pointer rounded-xl overflow-hidden bg-zinc-900 shadow-lg ring-1 ring-zinc-800" onClick={() => playMovie(movie)}>
                                 <div className="aspect-[2/3] w-full relative">
                                   {movie.Poster !== 'N/A' ? (<img src={movie.Poster} alt={movie.Title} className="w-full h-full object-cover" loading="lazy" />) : (<div className="w-full h-full flex flex-col items-center justify-center bg-zinc-950 text-zinc-700 p-4"><Film className="w-10 h-10 mb-2 opacity-30" /></div>)}
                                   <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md px-2 py-1 rounded-md flex items-center gap-1 border border-white/10 z-10 shadow-lg"><Star className="w-3.5 h-3.5 text-yellow-500" /><span className="text-white text-xs font-bold">{movie.imdbRating}</span></div>
                                   {isWatched(movie) && (<div className="absolute top-2 left-2 bg-black/60 backdrop-blur-md p-1.5 rounded-full border border-green-500/30 z-10 shadow-lg" title="Watched"><CheckCircle className="w-4 h-4 text-green-500" /></div>)}
                                   <div className="poster-overlay absolute inset-0 flex flex-col items-center justify-center backdrop-blur-[2px]"><div className="w-12 h-12 bg-red-600 rounded-full flex items-center justify-center transform scale-50 group-hover:scale-100 transition-transform duration-300 shadow-[0_0_30px_rgba(229,9,20,0.8)]"><Play className="w-5 h-5 text-white ml-1" fill="currentColor" /></div></div>
                                 </div>
                                 <div className="p-3 sm:p-4 bg-zinc-900">
                                   <h4 className="text-white font-bold line-clamp-2 text-xs sm:text-sm mb-1">{movie.Title}</h4>
                                   <div className="flex items-center justify-between"><p className="text-zinc-500 text-[10px] sm:text-xs font-medium">{movie.Year}</p></div>
                                 </div>
                               </div>
                            ))}
                         </div>
                         {homeHasMore && (<div ref={lastElementRef} className="py-16 flex flex-col items-center justify-center"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-red-600 mb-4"></div><span className="text-zinc-500 font-bold tracking-widest uppercase text-xs">Loading More...</span></div>)}
                      </div>
                   )}
                 </div>
              )}
            </div>
          )}
        </main>

        {!selectedMovie && <nav aria-label="Mobile navigation" className="md:hidden fixed inset-x-0 bottom-0 z-40 bg-zinc-950 border-t border-zinc-800 flex justify-around mobile-bottom-nav">
          <button className="min-h-[52px] flex-1 grid place-content-center gap-1 text-xs" onClick={()=>{setLibraryOpen(false);goHome();scrollToTop();}}><Film className="w-5 h-5 mx-auto"/>Home</button>
          <button className="min-h-[52px] flex-1 grid place-content-center gap-1 text-xs" onClick={()=>{setLibraryOpen(false);window.scrollTo({top:0,behavior:'instant'});searchInputRef.current?.focus();}}><Search className="w-5 h-5 mx-auto"/>Search</button>
          <button className="min-h-[52px] flex-1 grid place-content-center gap-1 text-xs" aria-expanded={libraryOpen} onClick={()=>{setLibraryOpen(v=>!v);window.scrollTo({top:0,behavior:'instant'});}}><Clock className="w-5 h-5 mx-auto"/>Library</button>
        </nav>}
        {showBackToTop && (
           <button onClick={scrollToTop} className="fixed right-6 p-4 bg-red-600 text-white rounded-full shadow-[0_0_20px_rgba(229,9,20,0.5)] hover:bg-red-700 hover:scale-110 transition-all z-50 animate-in fade-in zoom-in duration-300 safe-fab" style={{ bottom: !selectedMovie && window.innerWidth < 768 ? 'calc(4.75rem + env(safe-area-inset-bottom))' : 'max(1.5rem, env(safe-area-inset-bottom))' }} title="Back to top">
              <ArrowUp className="w-6 h-6" />
           </button>
        )}
      </div>
    </React.Fragment>
  );
}