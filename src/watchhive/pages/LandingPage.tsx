import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import whLogo from '../assets/images/watchhive-logo.png';
import { showInstallPrompt, isInstallPromptReady } from '../../serviceWorkerRegistration';
import { LegalDisclaimerModal } from '../components/legal/LegalDisclaimerModal';
import { searchService } from '../services/search.service';

/* ── TMDb poster image base URL ── */
const TMDB_IMG = 'https://image.tmdb.org/t/p';

/* ── Curated Iconic & Modern Catalog (36+ items across Movies, Series, Anime & K-Dramas) ── */
interface ShowcaseItem {
    id?: number;
    title: string;
    path: string;
    year: string;
    rating: string;
    category: 'movie' | 'tv' | 'anime';
    genre: string;
}

const CURATED_SHOWCASE: ShowcaseItem[] = [
    { title: "Dune: Part Two", path: "/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg", year: "2024", rating: "8.8", category: "movie", genre: "Sci-Fi / Epic" },
    { title: "Past Lives", path: "/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg", year: "2023", rating: "8.4", category: "movie", genre: "Drama / Romance" },
    { title: "Interstellar", path: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg", year: "2014", rating: "8.7", category: "movie", genre: "Sci-Fi / Adventure" },
    { title: "Spirited Away", path: "/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg", year: "2001", rating: "8.6", category: "anime", genre: "Animation / Fantasy" },
    { title: "Silo", path: "/1r8tmhpomfW4jLMRdFj2S97vTz9.jpg", year: "2023", rating: "8.1", category: "tv", genre: "Dystopian / Sci-Fi" },
    { title: "Severance", path: "/p4hH1mC64o3jV8712a524e93c1.jpg", year: "2022", rating: "8.7", category: "tv", genre: "Psychological Thriller" },
    { title: "The Shawshank Redemption", path: "/9cqNxx0GxF0bflZmeSMuL5tnGzr.jpg", year: "1994", rating: "9.3", category: "movie", genre: "Drama / Classic" },
    { title: "Blade Runner 2049", path: "/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg", year: "2017", rating: "8.0", category: "movie", genre: "Cyberpunk / Sci-Fi" },
    { title: "Parasite", path: "/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg", year: "2019", rating: "8.5", category: "movie", genre: "Thriller / Drama" },
    { title: "Inception", path: "/xlaY2zyzMfkhk0HSC5VUwzoZPU1.jpg", year: "2010", rating: "8.8", category: "movie", genre: "Sci-Fi / Action" },
    { title: "Oppenheimer", path: "/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg", year: "2023", rating: "8.9", category: "movie", genre: "Biography / Drama" },
    { title: "Succession", path: "/7HXSFZdnvBDcT0bX668pX2X99w3.jpg", year: "2018", rating: "8.9", category: "tv", genre: "Satire / Drama" },
    { title: "Pulp Fiction", path: "/vQWk5YBFWF4bZaofAbv0tShwBvQ.jpg", year: "1994", rating: "8.9", category: "movie", genre: "Crime / Cult" },
    { title: "The Truman Show", path: "/vuza0WqY239cuGhKVYhaioGjjmj.jpg", year: "1998", rating: "8.2", category: "movie", genre: "Satire / Sci-Fi" },
    { title: "Spider-Man: Across the Spider-Verse", path: "/8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg", year: "2023", rating: "8.9", category: "movie", genre: "Animation / Action" },
    { title: "La La Land", path: "/uDO8zWDhfWwoFdKS4fzkVJb0Rf0.jpg", year: "2016", rating: "8.0", category: "movie", genre: "Musical / Romance" },
    { title: "The Godfather", path: "/3bhkrj58Vtu7enYsRolD1fZdja1.jpg", year: "1972", rating: "9.2", category: "movie", genre: "Crime / Drama" },
    { title: "Fight Club", path: "/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg", year: "1999", rating: "8.8", category: "movie", genre: "Drama / Thriller" },
    { title: "The Dark Knight", path: "/qJ2tW6WMUDux911r6m7haRef0WH.jpg", year: "2008", rating: "9.0", category: "movie", genre: "Action / Noir" },
    { title: "Whiplash", path: "/7fn624j5lj3xTme2SgiLCeuedmO.jpg", year: "2014", rating: "8.5", category: "movie", genre: "Drama / Music" },
    { title: "Everything Everywhere All at Once", path: "/w3LxiVYPqRLexP07dwWManRmiNt.jpg", year: "2022", rating: "8.2", category: "movie", genre: "Sci-Fi / Multiverse" },
    { title: "The Batman", path: "/74xTEgt7R36Fpooo50r9T25onhq.jpg", year: "2022", rating: "7.9", category: "movie", genre: "Crime / Mystery" },
    { title: "Shogun", path: "/7O4iVfOMQmdCSxhOg1WNzG1AgYT.jpg", year: "2024", rating: "8.7", category: "tv", genre: "Historical / Drama" },
    { title: "Arcane", path: "/fqldf2t8ztc9aiwn39kjks2.jpg", year: "2021", rating: "9.0", category: "anime", genre: "Animation / Sci-Fi" },
    { title: "The Bear", path: "/u3vQvjUe3u92t9b5G3w4R3a9.jpg", year: "2022", rating: "8.6", category: "tv", genre: "Drama / Culinary" },
    { title: "Princess Mononoke", path: "/cMYCDADoLKLbB83gpevFe7K2d4W.jpg", year: "1997", rating: "8.4", category: "anime", genre: "Fantasy / Adventure" },
    { title: "Your Name", path: "/q719jXXEzOoYaps6babgKnONONX.jpg", year: "2016", rating: "8.4", category: "anime", genre: "Romance / Fantasy" },
    { title: "Poor Things", path: "/kCGlIMHnOm8JPXq3rXM6c5wMxcT.jpg", year: "2023", rating: "7.9", category: "movie", genre: "Surreal / Comedy" },
    { title: "Arrival", path: "/x2O0m22972990666016641.jpg", year: "2016", rating: "8.0", category: "movie", genre: "Sci-Fi / Mystery" },
    { title: "Stranger Things", path: "/49WJfeN0moxb9IPfGn8AIqMGskD.jpg", year: "2016", rating: "8.7", category: "tv", genre: "Horror / 80s Nostalgia" },
    { title: "Attack on Titan", path: "/hTP1KgWAGGRPrVHQz59m99E0xad.jpg", year: "2013", rating: "9.1", category: "anime", genre: "Dark Fantasy / Action" },
    { title: "Fallout", path: "/AnsZu1W8XbF8hD13L10R457n47.jpg", year: "2024", rating: "8.4", category: "tv", genre: "Post-Apocalyptic" },
    { title: "Dark", path: "/apbrAkCGcowVNv29mggEpZvDp9Z.jpg", year: "2017", rating: "8.7", category: "tv", genre: "Time Travel / Mystery" },
    { title: "Cyberpunk: Edgerunners", path: "/7o6mJ9vG4qB26U3Q3L7Yf5uJ4yU.jpg", year: "2022", rating: "8.3", category: "anime", genre: "Cyberpunk / Action" },
    { title: "Crash Landing on You", path: "/w39a1h1UqM6jG7E9a5W8R4xG6aX.jpg", year: "2019", rating: "8.7", category: "tv", genre: "Romance / K-Drama" },
    { title: "Demon Slayer", path: "/xUfRZu2mi8jH69hmVvvbuY3x90e.jpg", year: "2019", rating: "8.7", category: "anime", genre: "Action / Shonen" }
];

/* Helper to shuffle array for randomized experience on each visit */
function shuffleShowcase<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

export const LandingPage: React.FC = () => {
    const [navSolid, setNavSolid] = useState(false);
    const [scrollPercent, setScrollPercent] = useState(0);
    const [isInstallReady, setIsInstallReady] = useState(false);
    const [isInstalled, setIsInstalled] = useState(false);
    const [showInstallHint, setShowInstallHint] = useState(false);
    const [isLegalModalOpen, setIsLegalModalOpen] = useState(false);

    // ── Dynamic & Random Movie Showcase State (> 20 titles) ──
    const [showcaseMovies, setShowcaseMovies] = useState<ShowcaseItem[]>(() => shuffleShowcase(CURATED_SHOWCASE));
    const [posterFilter, setPosterFilter] = useState<'all' | 'movie' | 'tv' | 'anime'>('all');

    // Fetch live TMDb trending items and merge to ensure freshness
    useEffect(() => {
        let mounted = true;
        async function fetchLiveTrending() {
            try {
                const liveItems = await searchService.getTrending('all', 'week');
                if (mounted && liveItems && liveItems.length > 0) {
                    const mapped: ShowcaseItem[] = liveItems
                        .filter(item => Boolean(item.posterPath))
                        .map(item => ({
                            id: item.id,
                            title: item.title,
                            path: item.posterPath as string,
                            year: item.year || '2024',
                            rating: item.voteAverage ? item.voteAverage.toFixed(1) : '8.2',
                            category: item.mediaType === 'tv' ? 'tv' : 'movie',
                            genre: item.mediaType === 'tv' ? 'Series' : 'Feature Film'
                        }));

                    // Combine live items with curated favorites and shuffle
                    const combined = [...mapped, ...CURATED_SHOWCASE];
                    const uniqueTitles = new Map<string, ShowcaseItem>();
                    combined.forEach(m => {
                        if (!uniqueTitles.has(m.title.toLowerCase())) {
                            uniqueTitles.set(m.title.toLowerCase(), m);
                        }
                    });
                    const finalItems = shuffleShowcase(Array.from(uniqueTitles.values()));
                    setShowcaseMovies(finalItems);
                }
            } catch (err) {
                // Keep curated fallback
                console.warn('Using curated landing posters:', err);
            }
        }
        fetchLiveTrending();
        return () => { mounted = false; };
    }, []);

    // ── Futuristic Cockpit Navigation State ──
    const [activeCockpitTab, setActiveCockpitTab] = useState<'mindlens' | 'suggestions' | 'stacks' | 'feed' | 'episodes'>('mindlens');

    // ── Widget 1: MindLens Holographic Radar State ──
    const [mindLensMood, setMindLensMood] = useState<'existential' | 'comfort' | 'dopamine'>('existential');
    const mindLensConfigs = {
        existential: {
            icon: "🌌",
            mood: "Cosmic & Philosophical Depth",
            persona: "The Cosmic Visionary",
            entropy: "0.96 bits",
            status: "High Existential Resonance",
            summary: "Craving sweeping timelines, philosophical horizons, and human connection across dimensional barriers.",
            radarPolygon: "150,30 240,80 220,200 130,230 60,180 80,70",
            recentTitles: ["Interstellar", "Arrival", "Blade Runner 2049", "Dark"],
            traits: [
                { name: "Existential Weight", val: 98, color: "bg-amber-500" },
                { name: "Visual Artistry", val: 94, color: "bg-stone-800" },
                { name: "Emotional Resonance", val: 91, color: "bg-emerald-600" },
                { name: "Kinetic Adrenaline", val: 64, color: "bg-amber-400" },
            ]
        },
        comfort: {
            icon: "🌿",
            mood: "Soul Sanctuary & Wholesome Healing",
            persona: "The Nostalgic Sanctuary Keeper",
            entropy: "0.92 bits",
            status: "High Emotional Nourishment",
            summary: "Searching for hand-drawn beauty, quiet domestic poetry, and comforting narratives that cure mental fatigue.",
            radarPolygon: "150,60 210,110 190,210 150,220 90,210 70,110",
            recentTitles: ["Spirited Away", "Past Lives", "My Neighbor Totoro", "The Truman Show"],
            traits: [
                { name: "Existential Weight", val: 78, color: "bg-amber-500" },
                { name: "Visual Artistry", val: 96, color: "bg-stone-800" },
                { name: "Emotional Resonance", val: 99, color: "bg-emerald-600" },
                { name: "Kinetic Adrenaline", val: 42, color: "bg-amber-400" },
            ]
        },
        dopamine: {
            icon: "⚡",
            mood: "Mythic Velocity & High Thrill",
            persona: "The Mythic Seeker",
            entropy: "0.98 bits",
            status: "High Kinetic Drive & IMAX Scale",
            summary: "Craving intense narrative friction, thunderous percussion, and legendary worldbuilding with high stakes.",
            radarPolygon: "150,40 250,60 240,180 140,240 80,190 60,80",
            recentTitles: ["Dune: Part Two", "Oppenheimer", "The Batman", "Attack on Titan"],
            traits: [
                { name: "Existential Weight", val: 88, color: "bg-amber-500" },
                { name: "Visual Artistry", val: 95, color: "bg-stone-800" },
                { name: "Emotional Resonance", val: 84, color: "bg-emerald-600" },
                { name: "Kinetic Adrenaline", val: 97, color: "bg-amber-400" },
            ]
        }
    };

    // ── Widget 2: SmartSuggest Live Friend Recommendation State ──
    const [selectedFriend, setSelectedFriend] = useState<'maya' | 'karan' | 'elena'>('maya');
    const [cheerCounts, setCheerCounts] = useState<Record<string, number>>({ maya: 34, karan: 27, elena: 41 });
    const [friendCheerPopup, setFriendCheerPopup] = useState<string | null>(null);

    const friendProfiles = {
        maya: {
            name: "Maya Chen",
            username: "cinephile_maya",
            avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80",
            movieTitle: "Past Lives",
            year: "2023",
            rating: "8.4",
            poster: "/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg",
            tag: "To Heal Your Heart",
            personalNote: "You mentioned having a contemplative week. Put your phone in another room and let this film breathe. It touched parallel versions of my own life.",
            hitRate: "94% Resonance Match",
            history: "15 of 16 suggestions loved"
        },
        karan: {
            name: "Karan Mehta",
            username: "scifi_karan",
            avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80",
            movieTitle: "Interstellar",
            year: "2014",
            rating: "8.7",
            poster: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
            tag: "Cosmic Odyssey",
            personalNote: "Turn up your speakers for Zimmer's organ score. Whenever the modern world feels small, this reminds me that love and curiosity cross dimensions.",
            hitRate: "98% Cosmic Architect",
            history: "19 of 20 suggestions loved"
        },
        elena: {
            name: "Elena Rostova",
            username: "cinema_elena",
            avatarUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120&auto=format&fit=crop&q=80",
            movieTitle: "Spirited Away",
            year: "2001",
            rating: "8.6",
            poster: "/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg",
            tag: "Instant Comfort",
            personalNote: "Hand-drawn perfection. Whenever work burnout sets in, this whimsical world grounds my spirit with pure childhood tenderness.",
            hitRate: "100% Sanctuary Hit",
            history: "12 of 12 suggestions loved"
        }
    };

    // ── Widget 3: Cinematic Stacks (Reorderable Personal Canon) ──
    const [stackItems, setStackItems] = useState([
        {
            id: '1',
            rank: 1,
            tier: 'S-TIER',
            title: 'Interstellar',
            year: '2014',
            rating: '9.8',
            poster: '/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
            reflection: 'Watched with my father before relocating across continents. Proved that love is the only dimensional constant.'
        },
        {
            id: '2',
            rank: 2,
            tier: 'SOUL-ANCHOR',
            title: 'Past Lives',
            year: '2023',
            rating: '9.5',
            poster: '/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg',
            reflection: 'Helped me make peace with the parallel versions of myself left behind in earlier chapters of life.'
        },
        {
            id: '3',
            rank: 3,
            tier: 'MASTERPIECE',
            title: 'Dune: Part Two',
            year: '2024',
            rating: '9.4',
            poster: '/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg',
            reflection: 'The absolute zenith of cinema as a physical, auditory force. Shook my chest cavity in IMAX 70mm.'
        }
    ]);

    const moveStack = (index: number, dir: -1 | 1) => {
        const target = index + dir;
        if (target < 0 || target >= stackItems.length) return;
        const copy = [...stackItems];
        const temp = copy[index];
        copy[index] = copy[target];
        copy[target] = temp;
        setStackItems(copy);
    };

    // ── Widget 4: Live Co-Watching ("Watched With") & Feed Card ──
    const [feedLiked, setFeedLiked] = useState(false);
    const [feedBuzzCount, setFeedBuzzCount] = useState(52);

    // ── Widget 5: Granular Episode Tracker State ──
    const [checkedEpisodes, setCheckedEpisodes] = useState<number[]>([1, 2, 3, 4, 5, 6, 7, 8]);
    const toggleEpisode = (ep: number) => {
        setCheckedEpisodes(prev =>
            prev.includes(ep) ? prev.filter(e => e !== ep) : [...prev, ep].sort((a, b) => a - b)
        );
    };

    // ── Scroll & PWA Event Handlers ──
    useEffect(() => {
        const handleScroll = () => {
            const top = window.scrollY;
            const docHeight = document.documentElement.scrollHeight - window.innerHeight;
            setNavSolid(top > 40);
            if (docHeight > 0) {
                setScrollPercent(Math.min(100, Math.max(0, (top / docHeight) * 100)));
            }
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    useEffect(() => {
        const handleBeforeInstall = () => setIsInstallReady(true);
        const handleAppInstalled = () => { setIsInstalled(true); setIsInstallReady(false); };
        window.addEventListener('beforeinstallprompt', handleBeforeInstall);
        window.addEventListener('appinstalled', handleAppInstalled);

        const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone === true;
        if (isStandalone) setIsInstalled(true);
        setIsInstallReady(isInstallPromptReady());

        return () => {
            window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
            window.removeEventListener('appinstalled', handleAppInstalled);
        };
    }, []);

    const handleInstallClick = async () => {
        if (isInstallPromptReady() || isInstallReady) {
            await showInstallPrompt();
        } else {
            setShowInstallHint(h => !h);
        }
    };

    // Filtered Showcase Ribbons
    const filteredMovies = posterFilter === 'all'
        ? showcaseMovies
        : showcaseMovies.filter(m => m.category === posterFilter);

    // Divide into 3 distinct running ribbons (each > 12 items for endless seamless loop)
    const ribbon1 = filteredMovies.slice(0, Math.ceil(filteredMovies.length / 3));
    const ribbon2 = filteredMovies.slice(Math.ceil(filteredMovies.length / 3), Math.ceil((filteredMovies.length * 2) / 3));
    const ribbon3 = filteredMovies.slice(Math.ceil((filteredMovies.length * 2) / 3));

    const currentFriend = friendProfiles[selectedFriend];
    const currentMindLens = mindLensConfigs[mindLensMood];

    return (
        <div className="min-h-screen bg-[#FFF9F0] text-stone-900 font-sans overflow-x-hidden selection:bg-[#ffb700] selection:text-stone-900 relative">

            {/* ── Futuristic Neon Scroll Progress Beam ────────────────── */}
            <div
                className="fixed top-0 left-0 h-[3.5px] bg-gradient-to-r from-amber-500 via-[#ffb700] to-amber-400 z-[100] transition-all duration-75 shadow-[0_0_12px_rgba(255,183,0,0.8)]"
                style={{ width: `${scrollPercent}%` }}
            />

            {/* ── Futuristic Animations & Custom Glass Styles ─────────── */}
            <style>{`
                @keyframes marquee-stream-left { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }
                @keyframes marquee-stream-right { 0% { transform: translateX(-50%); } 100% { transform: translateX(0); } }
                @keyframes float-hologram { 0%, 100% { transform: translateY(0px) rotate(0deg); } 50% { transform: translateY(-7px) rotate(0.4deg); } }
                @keyframes glow-pulse { 0%, 100% { opacity: 0.6; filter: blur(40px); } 50% { opacity: 0.95; filter: blur(55px); } }
                @keyframes radar-scan { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }

                .stream-left { animation: marquee-stream-left 65s linear infinite; }
                .stream-right { animation: marquee-stream-right 60s linear infinite; }
                .stream-left-fast { animation: marquee-stream-left 45s linear infinite; }
                .stream-left:hover, .stream-right:hover, .stream-left-fast:hover { animation-play-state: paused; }

                .anim-hologram { animation: float-hologram 6s ease-in-out infinite; }
                .honey-glow { animation: glow-pulse 4s ease-in-out infinite; }
                .radar-beam { animation: radar-scan 8s linear infinite; transform-origin: 150px 150px; }

                .glass-panel {
                    background: rgba(255, 255, 255, 0.85);
                    backdrop-filter: blur(16px);
                    -webkit-backdrop-filter: blur(16px);
                    border: 1px solid rgba(255, 183, 0, 0.4);
                }
                .glass-cockpit {
                    background: rgba(255, 255, 255, 0.92);
                    backdrop-filter: blur(20px);
                    -webkit-backdrop-filter: blur(20px);
                    border: 1.5px solid rgba(255, 183, 0, 0.45);
                    box-shadow: 0 20px 60px -15px rgba(255, 183, 0, 0.15), 0 0 0 1px rgba(255, 218, 64, 0.2);
                }
                .honey-pattern {
                    background-image: radial-gradient(rgba(255, 183, 0, 0.15) 1.5px, transparent 1.5px);
                    background-size: 24px 24px;
                }
            `}</style>

            {/* ── Background Honey Aura Glows ────────────────────────── */}
            <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
                <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[550px] bg-[#ffb700]/20 rounded-full blur-[130px] honey-glow" />
                <div className="absolute top-[40%] -left-40 w-[600px] h-[600px] bg-amber-300/15 rounded-full blur-[140px]" />
                <div className="absolute top-[75%] -right-40 w-[650px] h-[650px] bg-[#ffb700]/15 rounded-full blur-[140px]" />
                <div className="absolute inset-0 honey-pattern opacity-40" />
            </div>

            {/* ── Top Navigation Bar ───────────────────────────────── */}
            <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${navSolid ? 'bg-[#FFF9F0]/90 backdrop-blur-md shadow-xs border-b border-amber-300/60 py-3.5' : 'bg-transparent py-5'}`}>
                <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 w-full flex items-center justify-between">
                    <Link to="/watch-hive" className="flex items-center gap-3 group">
                        <div className="w-10 h-10 rounded-2xl bg-white border border-amber-300 p-2 shadow-xs flex items-center justify-center transition-transform group-hover:scale-105">
                            <img src={whLogo} alt="WatchersHive" className="w-full h-full object-contain" />
                        </div>
                        <div className="flex flex-col text-left">
                            <span className="text-xl font-black tracking-tight text-stone-900 flex items-center gap-1.5">
                                Watchers<span className="text-amber-600">Hive</span>
                            </span>
                            <span className="text-[10px] font-extrabold text-amber-900 tracking-wider uppercase -mt-1 hidden sm:block">
                                The Cinephile Collective
                            </span>
                        </div>
                    </Link>

                    {/* Futuristic Navigation Anchors */}
                    <div className="hidden lg:flex items-center gap-6 font-extrabold text-xs tracking-wider uppercase text-stone-800">
                        <a href="#cockpit" className="hover:text-amber-700 transition-colors flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                            <span>Interactive Cockpit</span>
                        </a>
                        <a href="#streams" className="hover:text-amber-700 transition-colors">Cinema Streams</a>
                        <a href="#mobile" className="hover:text-amber-700 transition-colors">iOS & Android</a>
                        <a href="#open-source" className="hover:text-amber-700 transition-colors">Open Source</a>
                    </div>

                    <div className="flex items-center gap-3">
                        <Link to="/watch-hive/login" className="text-xs sm:text-sm font-extrabold text-stone-900 hover:text-amber-700 transition-colors px-3 py-1.5">
                            Sign In
                        </Link>
                        <Link
                            to="/watch-hive/signup"
                            className="bg-[#ffb700] hover:bg-amber-400 text-stone-900 text-xs sm:text-sm font-black tracking-wide px-5 py-2.5 rounded-full shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex items-center gap-1.5"
                        >
                            <span>Join Free</span>
                            <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                        </Link>
                    </div>
                </div>
            </nav>

            {/* ── Hero Section (Pictorial Advertising Focus) ───────── */}
            <section className="relative pt-32 pb-16 md:pt-44 md:pb-24 px-4 sm:px-6 md:px-8 text-center max-w-7xl mx-auto flex flex-col items-center">
                
                {/* Futuristic Launch Pill */}
                <div className="inline-flex items-center gap-2.5 bg-white/90 border border-amber-400/80 px-4 py-2 rounded-full shadow-xs mb-8 z-10 backdrop-blur-md">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#ffb700] animate-ping" />
                    <span className="text-xs font-black text-amber-950 uppercase tracking-wider">
                        WatchersHive 2.0 • Native iOS & Android • 100% Open Source
                    </span>
                </div>

                {/* Main Hero Headline */}
                <h1 className="text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-black tracking-tight text-stone-950 max-w-5xl mx-auto leading-[1.06] mb-6 z-10">
                    Cinema Is Better Shared.<br />
                    <span className="bg-gradient-to-r from-amber-700 via-[#e59700] to-amber-500 bg-clip-text text-transparent">
                        Curate, Connect & Experience.
                    </span>
                </h1>

                {/* Concise Hero Punchline */}
                <p className="text-base sm:text-lg md:text-xl font-medium text-stone-800 max-w-2xl mx-auto mb-10 z-10 leading-relaxed">
                    The antidote to cold algorithmic feeds. Trade heartfelt recommendations with close friends, explore your <strong className="text-stone-950 font-black">MindLens™ taste entropy</strong>, and log cinema offline with zero mobile bars.
                </p>

                {/* Primary Action Buttons */}
                <div className="flex flex-col sm:flex-row items-center gap-4 w-full max-w-md justify-center z-20 mb-12">
                    <Link
                        to="/watch-hive/signup"
                        className="w-full sm:w-auto bg-[#ffb700] hover:bg-amber-400 text-stone-950 text-base font-black px-8 py-4 rounded-2xl shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 group"
                    >
                        <span>Enter the Watchers Hive</span>
                        <span className="material-symbols-outlined text-[20px] group-hover:translate-x-1 transition-transform">arrow_forward</span>
                    </Link>

                    <a
                        href="#mobile"
                        className="w-full sm:w-auto bg-white border border-amber-300 hover:border-amber-500 text-stone-900 text-base font-extrabold px-6 py-4 rounded-2xl hover:bg-amber-50/50 transition-all flex items-center justify-center gap-2 shadow-xs"
                    >
                        <div className="flex items-center gap-1.5 text-stone-950">
                            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                                <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.61-.75 1.04-1.8 1.01-2.87-.93.04-2.02.63-2.66 1.38-.56.65-.99 1.7-0.88 2.73.99.08 2.02-.53 2.53-1.24z"/>
                            </svg>
                            <span className="material-symbols-outlined text-[18px] text-emerald-600">android</span>
                        </div>
                        <span>iOS & Android</span>
                    </a>
                </div>

                {/* ── Holographic Micro-Metrics Grid (Pictorial Badges) ── */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 w-full max-w-4xl z-10 text-left">
                    <div className="glass-panel p-4 rounded-2xl flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-900 shrink-0">
                            <span className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                        </div>
                        <div>
                            <span className="text-sm font-black text-stone-950 block">10-Point Scale</span>
                            <span className="text-[11px] font-bold text-stone-600">Dual-halved Honey Stars</span>
                        </div>
                    </div>

                    <div className="glass-panel p-4 rounded-2xl flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700 shrink-0">
                            <span className="material-symbols-outlined text-[20px]">psychology</span>
                        </div>
                        <div>
                            <span className="text-sm font-black text-stone-950 block">MindLens™ AI</span>
                            <span className="text-[11px] font-bold text-stone-600">Shannon Taste Entropy</span>
                        </div>
                    </div>

                    <div className="glass-panel p-4 rounded-2xl flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                            <span className="material-symbols-outlined text-[20px]">cloud_off</span>
                        </div>
                        <div>
                            <span className="text-sm font-black text-stone-950 block">Theater Offline</span>
                            <span className="text-[11px] font-bold text-stone-600">Zero-bar SQLite Sync</span>
                        </div>
                    </div>

                    <div className="glass-panel p-4 rounded-2xl flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-900 shrink-0">
                            <span className="material-symbols-outlined text-[20px]">bolt</span>
                        </div>
                        <div>
                            <span className="text-sm font-black text-stone-950 block">120 FPS Fluidity</span>
                            <span className="text-[11px] font-bold text-stone-600">Native ProMotion Haptics</span>
                        </div>
                    </div>
                </div>

            </section>

            {/* ── Multi-Lane Dynamic Cinema Streams (> 20 Random Titles) ── */}
            <section id="streams" className="py-12 bg-white/60 border-y border-amber-300/50 backdrop-blur-xs relative overflow-hidden">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                            <span className="text-xs font-black uppercase tracking-widest text-amber-950">
                                Live Cinema Matrix • {showcaseMovies.length}+ Titles
                            </span>
                        </div>
                        <h2 className="text-xl sm:text-2xl font-black text-stone-950">
                            Streaming Across Movies, Series, Anime & K-Dramas
                        </h2>
                    </div>

                    {/* Filter Category Chips */}
                    <div className="flex items-center gap-1.5 bg-[#FFF9F0] p-1 rounded-2xl border border-amber-300/80">
                        {(['all', 'movie', 'tv', 'anime'] as const).map(cat => (
                            <button
                                key={cat}
                                onClick={() => setPosterFilter(cat)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-black capitalize transition-all ${posterFilter === cat ? 'bg-[#ffb700] text-stone-950 shadow-xs' : 'text-stone-700 hover:text-stone-950'}`}
                            >
                                {cat === 'all' ? 'All Live' : cat === 'movie' ? 'Films' : cat === 'tv' ? 'Series' : 'Anime'}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Ribbon 1: Moving Left */}
                <div className="overflow-hidden py-2 space-y-3">
                    <div className="flex w-[200%] stream-left">
                        {[...ribbon1, ...ribbon1].map((movie, idx) => (
                            <div key={`r1-${idx}`} className="w-[140px] sm:w-[160px] md:w-[180px] shrink-0 px-2.5">
                                <div className="aspect-[2/3] w-full rounded-2xl overflow-hidden bg-stone-900 shadow-sm border border-amber-300/60 relative group transition-all duration-300 hover:scale-105 hover:shadow-lg hover:border-amber-400">
                                    <img
                                        src={`${TMDB_IMG}/w342${movie.path}`}
                                        alt={movie.title}
                                        className="w-full h-full object-cover"
                                        loading="lazy"
                                    />
                                    <div className="absolute top-2 left-2 z-10 bg-black/60 backdrop-blur-md text-amber-300 text-[10px] font-black px-2 py-0.5 rounded-md flex items-center gap-0.5">
                                        <span className="material-symbols-outlined text-[11px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                                        <span>{movie.rating}</span>
                                    </div>
                                    <div className="absolute inset-0 bg-gradient-to-t from-stone-950/95 via-stone-950/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3 text-left">
                                        <span className="text-white text-xs font-black leading-tight line-clamp-1">{movie.title}</span>
                                        <div className="flex items-center justify-between text-[10px] text-amber-300 font-bold mt-1">
                                            <span>{movie.year}</span>
                                            <span className="uppercase">{movie.genre}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Ribbon 2: Moving Right */}
                    <div className="flex w-[200%] stream-right">
                        {[...ribbon2, ...ribbon2].map((movie, idx) => (
                            <div key={`r2-${idx}`} className="w-[140px] sm:w-[160px] md:w-[180px] shrink-0 px-2.5">
                                <div className="aspect-[2/3] w-full rounded-2xl overflow-hidden bg-stone-900 shadow-sm border border-amber-300/60 relative group transition-all duration-300 hover:scale-105 hover:shadow-lg hover:border-amber-400">
                                    <img
                                        src={`${TMDB_IMG}/w342${movie.path}`}
                                        alt={movie.title}
                                        className="w-full h-full object-cover"
                                        loading="lazy"
                                    />
                                    <div className="absolute top-2 left-2 z-10 bg-black/60 backdrop-blur-md text-amber-300 text-[10px] font-black px-2 py-0.5 rounded-md flex items-center gap-0.5">
                                        <span className="material-symbols-outlined text-[11px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                                        <span>{movie.rating}</span>
                                    </div>
                                    <div className="absolute inset-0 bg-gradient-to-t from-stone-950/95 via-stone-950/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3 text-left">
                                        <span className="text-white text-xs font-black leading-tight line-clamp-1">{movie.title}</span>
                                        <div className="flex items-center justify-between text-[10px] text-amber-300 font-bold mt-1">
                                            <span>{movie.year}</span>
                                            <span className="uppercase">{movie.genre}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Ribbon 3: Moving Left (Fast Lane) */}
                    <div className="flex w-[200%] stream-left-fast">
                        {[...ribbon3, ...ribbon3].map((movie, idx) => (
                            <div key={`r3-${idx}`} className="w-[140px] sm:w-[160px] md:w-[180px] shrink-0 px-2.5">
                                <div className="aspect-[2/3] w-full rounded-2xl overflow-hidden bg-stone-900 shadow-sm border border-amber-300/60 relative group transition-all duration-300 hover:scale-105 hover:shadow-lg hover:border-amber-400">
                                    <img
                                        src={`${TMDB_IMG}/w342${movie.path}`}
                                        alt={movie.title}
                                        className="w-full h-full object-cover"
                                        loading="lazy"
                                    />
                                    <div className="absolute top-2 left-2 z-10 bg-black/60 backdrop-blur-md text-amber-300 text-[10px] font-black px-2 py-0.5 rounded-md flex items-center gap-0.5">
                                        <span className="material-symbols-outlined text-[11px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                                        <span>{movie.rating}</span>
                                    </div>
                                    <div className="absolute inset-0 bg-gradient-to-t from-stone-950/95 via-stone-950/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3 text-left">
                                        <span className="text-white text-xs font-black leading-tight line-clamp-1">{movie.title}</span>
                                        <div className="flex items-center justify-between text-[10px] text-amber-300 font-bold mt-1">
                                            <span>{movie.year}</span>
                                            <span className="uppercase">{movie.genre}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── Interactive Feature Cockpit (Widget & Pictorial Focus) ── */}
            <section id="cockpit" className="py-20 md:py-28 px-4 sm:px-6 md:px-8 max-w-7xl mx-auto">
                
                {/* Section Header */}
                <div className="text-center mb-12 max-w-3xl mx-auto">
                    <span className="text-xs font-black uppercase tracking-widest text-amber-950 bg-amber-100 px-4 py-1.5 rounded-full inline-block border border-amber-300 mb-3">
                        The Interactive Feature Deck
                    </span>
                    <h2 className="text-3xl sm:text-5xl font-black text-stone-950 tracking-tight mb-4">
                        Powerful Tools Built Exclusively for Cinephiles.
                    </h2>
                    <p className="text-base sm:text-lg text-stone-800 font-medium leading-relaxed">
                        Tap any module in the cockpit below to interact with live working replicas of our flagship features.
                    </p>
                </div>

                {/* ── Cockpit Segmented Switcher ── */}
                <div className="flex items-center justify-start sm:justify-center overflow-x-auto pb-4 gap-2 mb-8 no-scrollbar">
                    <button
                        onClick={() => setActiveCockpitTab('mindlens')}
                        className={`px-5 py-3 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap transition-all flex items-center gap-2 border ${activeCockpitTab === 'mindlens' ? 'bg-[#ffb700] text-stone-950 border-amber-400 shadow-md scale-102' : 'bg-white text-stone-700 border-amber-200/80 hover:bg-amber-50'}`}
                    >
                        <span>🧠</span>
                        <span>MindLens™ AI Radar</span>
                    </button>

                    <button
                        onClick={() => setActiveCockpitTab('suggestions')}
                        className={`px-5 py-3 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap transition-all flex items-center gap-2 border ${activeCockpitTab === 'suggestions' ? 'bg-[#ffb700] text-stone-950 border-amber-400 shadow-md scale-102' : 'bg-white text-stone-700 border-amber-200/80 hover:bg-amber-50'}`}
                    >
                        <span>💌</span>
                        <span>SmartSuggest™ Notes</span>
                    </button>

                    <button
                        onClick={() => setActiveCockpitTab('stacks')}
                        className={`px-5 py-3 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap transition-all flex items-center gap-2 border ${activeCockpitTab === 'stacks' ? 'bg-[#ffb700] text-stone-950 border-amber-400 shadow-md scale-102' : 'bg-white text-stone-700 border-amber-200/80 hover:bg-amber-50'}`}
                    >
                        <span>🏆</span>
                        <span>Cinematic Stacks</span>
                    </button>

                    <button
                        onClick={() => setActiveCockpitTab('feed')}
                        className={`px-5 py-3 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap transition-all flex items-center gap-2 border ${activeCockpitTab === 'feed' ? 'bg-[#ffb700] text-stone-950 border-amber-400 shadow-md scale-102' : 'bg-white text-stone-700 border-amber-200/80 hover:bg-amber-50'}`}
                    >
                        <span>👥</span>
                        <span>Live Co-Watching</span>
                    </button>

                    <button
                        onClick={() => setActiveCockpitTab('episodes')}
                        className={`px-5 py-3 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap transition-all flex items-center gap-2 border ${activeCockpitTab === 'episodes' ? 'bg-[#ffb700] text-stone-950 border-amber-400 shadow-md scale-102' : 'bg-white text-stone-700 border-amber-200/80 hover:bg-amber-50'}`}
                    >
                        <span>📺</span>
                        <span>Series & Episodes</span>
                    </button>
                </div>

                {/* ── Cockpit Frame Container ── */}
                <div className="glass-cockpit rounded-[36px] p-6 sm:p-10 text-left relative overflow-hidden transition-all duration-300">
                    
                    {/* ── TAB 1: MindLens Holographic Taste Radar ── */}
                    {activeCockpitTab === 'mindlens' && (
                        <div>
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-6 border-b border-amber-200/80 gap-4">
                                <div>
                                    <span className="text-[10px] font-black text-amber-900 uppercase tracking-widest bg-amber-100 px-3 py-1 rounded-full inline-block mb-1">
                                        Multi-Dimensional Shannon Entropy
                                    </span>
                                    <h3 className="text-2xl font-black text-stone-950 flex items-center gap-2">
                                        <span>Taste Isn't a Number. It's a Multi-Dimensional Energy.</span>
                                    </h3>
                                </div>

                                {/* Mood Matrix Toggle */}
                                <div className="flex bg-[#FFF9F0] p-1 rounded-2xl border border-amber-300 w-full sm:w-auto">
                                    {(['existential', 'comfort', 'dopamine'] as const).map(mood => (
                                        <button
                                            key={mood}
                                            onClick={() => setMindLensMood(mood)}
                                            className={`px-4 py-2 rounded-xl text-xs font-black transition-all capitalize ${mindLensMood === mood ? 'bg-[#ffb700] text-stone-950 shadow-xs' : 'text-stone-700 hover:text-stone-950'}`}
                                        >
                                            {mood === 'existential' ? 'Cosmic Depth' : mood === 'comfort' ? 'Comforting' : 'High Dopamine'}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-8 items-center">
                                {/* SVG Holographic Radar Polygon (6 cols) */}
                                <div className="lg:col-span-6 flex flex-col items-center justify-center p-6 bg-gradient-to-b from-amber-50/50 to-white rounded-3xl border border-amber-300/80 relative">
                                    <div className="absolute top-4 left-4 flex items-center gap-2 text-xs font-black text-amber-900 bg-white px-3 py-1 rounded-full border border-amber-200 shadow-xs">
                                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                        <span>Taste Entropy: {currentMindLens.entropy}</span>
                                    </div>

                                    {/* Holographic Radar Canvas */}
                                    <svg viewBox="0 0 300 300" className="w-64 h-64 sm:w-72 sm:h-72 drop-shadow-md">
                                        {/* Radial Web Polygons */}
                                        <polygon points="150,20 262,85 262,215 150,280 38,215 38,85" fill="none" stroke="#E5E5E5" strokeWidth="1" />
                                        <polygon points="150,55 234,103 234,197 150,245 66,197 66,103" fill="none" stroke="#E5E5E5" strokeWidth="1" />
                                        <polygon points="150,90 206,122 206,178 150,210 94,178 94,122" fill="none" stroke="#E5E5E5" strokeWidth="1" />
                                        {/* Crosshairs */}
                                        <line x1="150" y1="20" x2="150" y2="280" stroke="#E5E5E5" strokeWidth="1" strokeDasharray="3,3" />
                                        <line x1="38" y1="85" x2="262" y2="215" stroke="#E5E5E5" strokeWidth="1" strokeDasharray="3,3" />
                                        <line x1="38" y1="215" x2="262" y2="85" stroke="#E5E5E5" strokeWidth="1" strokeDasharray="3,3" />
                                        {/* Animated Radar Scanning Line */}
                                        <line x1="150" y1="150" x2="150" y2="20" stroke="rgba(255,183,0,0.5)" strokeWidth="2" className="radar-beam" />
                                        {/* Dynamic Mood Polygon */}
                                        <polygon
                                            points={currentMindLens.radarPolygon}
                                            fill="rgba(255, 183, 0, 0.45)"
                                            stroke="#e59700"
                                            strokeWidth="2.5"
                                            className="transition-all duration-700 ease-out"
                                        />
                                        {/* Radar Labels */}
                                        <text x="150" y="15" textAnchor="middle" className="text-[10px] font-black fill-stone-700">Existential Weight</text>
                                        <text x="270" y="85" textAnchor="start" className="text-[10px] font-black fill-stone-700">Artistry</text>
                                        <text x="270" y="220" textAnchor="start" className="text-[10px] font-black fill-stone-700">Catharsis</text>
                                        <text x="150" y="295" textAnchor="middle" className="text-[10px] font-black fill-stone-700">Adrenaline</text>
                                        <text x="30" y="220" textAnchor="end" className="text-[10px] font-black fill-stone-700">Awe</text>
                                        <text x="30" y="85" textAnchor="end" className="text-[10px] font-black fill-stone-700">Atmosphere</text>
                                    </svg>
                                </div>

                                {/* Persona Insights Card (6 cols) */}
                                <div className="lg:col-span-6 space-y-5">
                                    <div className="flex items-center gap-3">
                                        <div className="w-14 h-14 rounded-2xl bg-amber-100 border border-amber-300 flex items-center justify-center text-3xl shadow-xs">
                                            {currentMindLens.icon}
                                        </div>
                                        <div>
                                            <span className="text-[10px] font-black text-amber-900 uppercase tracking-widest block">
                                                Cinephile Archetype
                                            </span>
                                            <h4 className="text-xl font-black text-stone-950">
                                                {currentMindLens.persona}
                                            </h4>
                                            <span className="text-xs font-extrabold text-emerald-700">
                                                {currentMindLens.status}
                                            </span>
                                        </div>
                                    </div>

                                    <p className="text-sm text-stone-700 font-medium leading-relaxed bg-[#FFF9F0] p-4 rounded-2xl border border-amber-200">
                                        {currentMindLens.summary}
                                    </p>

                                    {/* Trait Meters */}
                                    <div className="space-y-3">
                                        {currentMindLens.traits.map((trait, i) => (
                                            <div key={i}>
                                                <div className="flex justify-between text-xs font-black text-stone-800 mb-1">
                                                    <span>{trait.name}</span>
                                                    <span>{trait.val}%</span>
                                                </div>
                                                <div className="h-2 w-full bg-stone-100 rounded-full overflow-hidden border border-stone-200/60">
                                                    <div
                                                        className={`h-full ${trait.color} rounded-full transition-all duration-700 ease-out`}
                                                        style={{ width: `${trait.val}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Movies shaping this vibe */}
                                    <div className="pt-2">
                                        <span className="text-[10px] font-black text-stone-500 uppercase tracking-wider block mb-2">
                                            Films Shaping This Profile:
                                        </span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {currentMindLens.recentTitles.map((t, idx) => (
                                                <span key={idx} className="bg-white border border-amber-300/80 px-2.5 py-1 rounded-xl text-xs font-bold text-stone-800 shadow-xs">
                                                    🎬 {t}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── TAB 2: SmartSuggest Live Friend Recommendation ── */}
                    {activeCockpitTab === 'suggestions' && (
                        <div>
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-6 border-b border-amber-200/80 gap-4">
                                <div>
                                    <span className="text-[10px] font-black text-amber-900 uppercase tracking-widest bg-amber-100 px-3 py-1 rounded-full inline-block mb-1">
                                        Peer-to-Peer Recommendations
                                    </span>
                                    <h3 className="text-2xl font-black text-stone-950">
                                        Recommendations With Soul & Personal Context
                                    </h3>
                                </div>

                                <div className="flex bg-[#FFF9F0] p-1 rounded-2xl border border-amber-300 w-full sm:w-auto">
                                    {(['maya', 'karan', 'elena'] as const).map(friendKey => (
                                        <button
                                            key={friendKey}
                                            onClick={() => setSelectedFriend(friendKey)}
                                            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 capitalize ${selectedFriend === friendKey ? 'bg-[#ffb700] text-stone-950 shadow-xs' : 'text-stone-700 hover:text-stone-950'}`}
                                        >
                                            <img src={friendProfiles[friendKey].avatarUrl} alt="" className="w-5 h-5 rounded-full object-cover" />
                                            <span>{friendProfiles[friendKey].name.split(' ')[0]}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-8 items-center">
                                {/* Suggestion Card (5 cols) */}
                                <div className="lg:col-span-5 flex justify-center">
                                    <div className="w-full max-w-xs bg-white rounded-3xl border border-amber-300 overflow-hidden shadow-md">
                                        <div className="aspect-[2/3] relative overflow-hidden bg-stone-900">
                                            <img
                                                src={`${TMDB_IMG}/w342${currentFriend.poster}`}
                                                alt={currentFriend.movieTitle}
                                                className="w-full h-full object-cover"
                                            />
                                            <div className="absolute top-3 left-3 bg-[#ffb700] text-stone-950 text-[10px] font-black px-2.5 py-1 rounded-md uppercase tracking-wider">
                                                Suggested
                                            </div>
                                            <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md text-amber-300 text-xs font-black px-2.5 py-1 rounded-md flex items-center gap-1">
                                                ★ {currentFriend.rating}
                                            </div>
                                        </div>

                                        <div className="p-4 space-y-3">
                                            <div className="flex items-center justify-between">
                                                <h4 className="font-black text-stone-950 text-base">{currentFriend.movieTitle}</h4>
                                                <span className="text-xs font-bold text-stone-500">({currentFriend.year})</span>
                                            </div>

                                            <div className="p-3 bg-amber-50/80 rounded-2xl border border-amber-200 text-xs">
                                                <div className="flex items-center gap-1.5 text-amber-900 font-black mb-1">
                                                    <span className="material-symbols-outlined text-[15px]">format_quote</span>
                                                    <span>{currentFriend.tag}</span>
                                                </div>
                                                <p className="text-stone-800 italic leading-relaxed font-medium">
                                                    "{currentFriend.personalNote}"
                                                </p>
                                            </div>

                                            <div className="pt-2 border-t border-stone-200 flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <img src={currentFriend.avatarUrl} alt="" className="w-6 h-6 rounded-full object-cover ring-2 ring-amber-300" />
                                                    <span className="text-xs font-black text-stone-900">@{currentFriend.username}</span>
                                                </div>
                                                <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                                                    Sent to you
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Suggestion Impact & Cheer Console (7 cols) */}
                                <div className="lg:col-span-7 space-y-6">
                                    <div className="bg-[#FFF9F0] p-6 rounded-3xl border border-amber-300 space-y-4">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-black text-amber-950 uppercase tracking-wider">Friend Hit Rate</span>
                                            <span className="text-xs font-black bg-white px-3 py-1 rounded-full border border-amber-300 text-amber-900">
                                                {currentFriend.hitRate}
                                            </span>
                                        </div>
                                        <h4 className="text-2xl font-black text-stone-950">
                                            Know Exactly Whose Taste Matches Yours.
                                        </h4>
                                        <p className="text-sm text-stone-700 font-medium leading-relaxed">
                                            Never lose track of great recommendations again. WatchersHive tracks hit rates so you know which friend never fails to recommend an all-time classic.
                                        </p>
                                        <div className="grid grid-cols-2 gap-3 pt-2">
                                            <div className="bg-white p-3.5 rounded-2xl border border-amber-200">
                                                <span className="text-[10px] font-black text-stone-500 uppercase tracking-wider block">Past Record</span>
                                                <span className="text-lg font-black text-stone-950">{currentFriend.history}</span>
                                            </div>
                                            <div className="bg-white p-3.5 rounded-2xl border border-amber-200">
                                                <span className="text-[10px] font-black text-stone-500 uppercase tracking-wider block">Community Rank</span>
                                                <span className="text-lg font-black text-amber-800">Top 5% Suggester</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Interactive Cheer Button */}
                                    <div className="p-4 bg-white rounded-2xl border border-amber-200 flex items-center justify-between gap-4">
                                        <div>
                                            <span className="text-xs font-black text-stone-950 block">Say thanks with a Hive Buzz</span>
                                            <span className="text-xs text-stone-600 font-medium">Send real-time appreciation to your friend.</span>
                                        </div>
                                        <button
                                            onClick={() => {
                                                setCheerCounts(prev => ({ ...prev, [selectedFriend]: prev[selectedFriend] + 1 }));
                                                setFriendCheerPopup(`🐝 Sent Buzz to ${currentFriend.name.split(' ')[0]}!`);
                                                setTimeout(() => setFriendCheerPopup(null), 2500);
                                            }}
                                            className="bg-[#ffb700] hover:bg-amber-400 text-stone-950 text-xs font-black px-5 py-3 rounded-xl transition-all shadow-xs flex items-center gap-1.5 shrink-0"
                                        >
                                            <span className="material-symbols-outlined text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>favorite</span>
                                            <span>Buzz Cheer ({cheerCounts[selectedFriend]})</span>
                                        </button>
                                    </div>

                                    {friendCheerPopup && (
                                        <div className="p-3 bg-amber-100 border border-amber-300 rounded-xl text-xs font-black text-amber-900 text-center animate-bounce">
                                            {friendCheerPopup}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── TAB 3: Cinematic Stacks (Reorderable Personal Canon) ── */}
                    {activeCockpitTab === 'stacks' && (
                        <div>
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-6 border-b border-amber-200/80 gap-4">
                                <div>
                                    <span className="text-[10px] font-black text-amber-900 uppercase tracking-widest bg-amber-100 px-3 py-1 rounded-full inline-block mb-1">
                                        Rankings & Tier Matrix
                                    </span>
                                    <h3 className="text-2xl font-black text-stone-950">
                                        Your Living, Reorderable Film Canon
                                    </h3>
                                </div>
                                <span className="text-xs font-black text-amber-900 bg-white px-3 py-1.5 rounded-xl border border-amber-300">
                                    Click ▲ / ▼ to live reorder rankings
                                </span>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-8">
                                {/* Stack Items Column (7 cols) */}
                                <div className="lg:col-span-7 space-y-3">
                                    {stackItems.map((item, index) => (
                                        <div
                                            key={item.id}
                                            className={`bg-white rounded-2xl p-4 border transition-all ${index === 0 ? 'border-amber-400 ring-2 ring-amber-300/40 shadow-sm' : 'border-stone-200'}`}
                                        >
                                            <div className="flex items-center justify-between gap-4">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${index === 0 ? 'bg-[#ffb700] text-stone-950' : 'bg-stone-100 text-stone-700'}`}>
                                                        #{index + 1}
                                                    </div>
                                                    <div className="w-10 h-14 rounded-lg overflow-hidden bg-stone-900 shrink-0">
                                                        <img src={`${TMDB_IMG}/w92${item.poster}`} alt="" className="w-full h-full object-cover" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h4 className="font-black text-sm text-stone-950 truncate">{item.title}</h4>
                                                        <div className="flex items-center gap-2 mt-0.5">
                                                            <span className="text-[10px] font-black text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded">
                                                                ★ {item.rating}
                                                            </span>
                                                            <span className="text-[10px] font-bold text-stone-500 uppercase">{item.tier}</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Reorder Buttons */}
                                                <div className="flex flex-col gap-1 shrink-0">
                                                    <button
                                                        onClick={() => moveStack(index, -1)}
                                                        disabled={index === 0}
                                                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black border ${index === 0 ? 'text-stone-300 border-stone-200 cursor-not-allowed' : 'bg-white text-stone-950 border-amber-300 hover:bg-[#ffb700]'}`}
                                                    >
                                                        ▲
                                                    </button>
                                                    <button
                                                        onClick={() => moveStack(index, 1)}
                                                        disabled={index === stackItems.length - 1}
                                                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black border ${index === stackItems.length - 1 ? 'text-stone-300 border-stone-200 cursor-not-allowed' : 'bg-white text-stone-950 border-amber-300 hover:bg-[#ffb700]'}`}
                                                    >
                                                        ▼
                                                    </button>
                                                </div>
                                            </div>

                                            <p className="text-xs text-stone-700 font-medium mt-2.5 pl-3 border-l-2 border-amber-400 italic">
                                                "{item.reflection}"
                                            </p>
                                        </div>
                                    ))}
                                </div>

                                {/* Stack Canon Meaning Card (5 cols) */}
                                <div className="lg:col-span-5 bg-[#FFF9F0] p-6 rounded-3xl border border-amber-300 space-y-4">
                                    <div className="flex items-center gap-2">
                                        <span className="material-symbols-outlined text-amber-700">workspace_premium</span>
                                        <h4 className="font-black text-xs text-amber-950 uppercase tracking-widest">
                                            Current #1 Crown
                                        </h4>
                                    </div>
                                    <h5 className="text-xl font-black text-stone-950">
                                        {stackItems[0].title} Leads Your Canon
                                    </h5>
                                    <p className="text-xs text-stone-700 font-medium leading-relaxed">
                                        Unlike disposable lists, Cinematic Stacks capture the emotional milestone of each film. When someone explores your profile, they don't just see a spreadsheet—they see what shaped you.
                                    </p>
                                    <div className="p-3 bg-white rounded-2xl border border-amber-200 text-xs font-bold text-stone-800">
                                        💡 Curate custom themes: "Rainy Night Comforts", "IMAX Earthshakers", "Mindbending Puzzles".
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── TAB 4: Live Social Feed & Co-Watching ("Watched With") ── */}
                    {activeCockpitTab === 'feed' && (
                        <div>
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-6 border-b border-amber-200/80 gap-4">
                                <div>
                                    <span className="text-[10px] font-black text-amber-900 uppercase tracking-widest bg-amber-100 px-3 py-1 rounded-full inline-block mb-1">
                                        Real-Time Social Atmosphere
                                    </span>
                                    <h3 className="text-2xl font-black text-stone-950">
                                        Co-Watching & Real Social Reaction Feed
                                    </h3>
                                </div>
                                <span className="text-xs font-black text-emerald-800 bg-emerald-100 px-3 py-1.5 rounded-full border border-emerald-300">
                                    ● 1.2k Friends Active Right Now
                                </span>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-8 items-center">
                                {/* Feed Card Replica (7 cols) */}
                                <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-amber-300 shadow-md space-y-4">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="w-11 h-11 rounded-full overflow-hidden ring-2 ring-[#ffb700] ring-offset-1">
                                                <img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80" alt="" className="w-full h-full object-cover" />
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className="text-sm font-black text-stone-950">Maya Chen</span>
                                                    <span className="text-xs text-stone-500 font-semibold">@cinephile_maya</span>
                                                </div>
                                                <span className="text-xs text-stone-500 font-medium">Logged 24m ago • In IMAX</span>
                                            </div>
                                        </div>

                                        {/* Co-Watching Badge */}
                                        <div className="inline-flex items-center gap-1.5 bg-amber-100 text-amber-950 px-3 py-1 rounded-full text-xs font-black border border-amber-300">
                                            <span>Watched with @karan</span>
                                        </div>
                                    </div>

                                    {/* Review Card Inside */}
                                    <div className="bg-[#FFF9F0] p-4 rounded-2xl border border-amber-200 space-y-2">
                                        <div className="flex items-center justify-between">
                                            <span className="font-black text-sm text-stone-950">Dune: Part Two (2024)</span>
                                            <div className="flex items-center gap-1 text-amber-500 text-xs font-black">
                                                ★ 9.5 / 10.0
                                            </div>
                                        </div>
                                        <p className="text-xs text-stone-800 font-medium leading-relaxed italic">
                                            "Denis Villeneuve made myth vibrate through my entire ribcage. Zimmer's percussion paired with Greig Fraser's infrared desert frames is pure audiovisual transcendence."
                                        </p>
                                    </div>

                                    {/* Interactive Actions */}
                                    <div className="pt-2 border-t border-stone-200 flex items-center justify-between text-xs font-black">
                                        <div className="flex items-center gap-4">
                                            <button
                                                onClick={() => {
                                                    setFeedLiked(!feedLiked);
                                                    setFeedBuzzCount(prev => feedLiked ? prev - 1 : prev + 1);
                                                }}
                                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all ${feedLiked ? 'bg-amber-100 text-amber-950' : 'text-stone-700 hover:text-amber-700'}`}
                                            >
                                                <span className="material-symbols-outlined text-[16px] text-amber-500" style={{ fontVariationSettings: feedLiked ? "'FILL' 1" : "'FILL' 0" }}>favorite</span>
                                                <span>{feedBuzzCount} Buzzes</span>
                                            </button>
                                            <span className="text-stone-700 flex items-center gap-1">
                                                <span className="material-symbols-outlined text-[16px]">chat_bubble</span>
                                                <span>18 Comments</span>
                                            </span>
                                        </div>
                                        <span className="text-emerald-700 font-extrabold flex items-center gap-1">
                                            <span className="material-symbols-outlined text-[15px]">verified</span>
                                            <span>Verified Theater Ticket</span>
                                        </span>
                                    </div>
                                </div>

                                {/* Feed Philosophy Note (5 cols) */}
                                <div className="lg:col-span-5 space-y-4">
                                    <h4 className="text-2xl font-black text-stone-950">
                                        No Ads. No Rage-Bait. Pure Cinema Friendship.
                                    </h4>
                                    <p className="text-sm text-stone-700 font-medium leading-relaxed">
                                        Commercial social networks feed on controversies and clickbait. WatchersHive was engineered from day one as a calm, warm sanctuary to rejoice in movies, discover what your friends loved, and celebrate co-watching memories.
                                    </p>
                                    <div className="p-4 bg-white rounded-2xl border border-amber-200 space-y-2">
                                        <span className="text-xs font-black text-amber-900 block">✨ Social Features Included:</span>
                                        <ul className="text-xs text-stone-700 space-y-1 font-medium list-disc list-inside">
                                            <li>"Watched with" multi-friend tagging</li>
                                            <li>Spoiler protection filters</li>
                                            <li>10-point dual-star ratings</li>
                                            <li>Custom tags: #PlotTwist #MindBending</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── TAB 5: Granular Episode & Season Tracker ── */}
                    {activeCockpitTab === 'episodes' && (
                        <div>
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-6 border-b border-amber-200/80 gap-4">
                                <div>
                                    <span className="text-[10px] font-black text-amber-900 uppercase tracking-widest bg-amber-100 px-3 py-1 rounded-full inline-block mb-1">
                                        Granular TV & Anime Tracking
                                    </span>
                                    <h3 className="text-2xl font-black text-stone-950">
                                        Episode Check-Offs & Season Progress Rings
                                    </h3>
                                </div>
                                <span className="text-xs font-black text-amber-900 bg-white px-3 py-1.5 rounded-xl border border-amber-300">
                                    Click episode squares to toggle watched status
                                </span>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-8 items-center">
                                {/* Episode Grid Interactive (7 cols) */}
                                <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-amber-300 shadow-md space-y-5">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="w-12 h-16 rounded-xl overflow-hidden bg-stone-900 shrink-0">
                                                <img src={`${TMDB_IMG}/w92/1r8tmhpomfW4jLMRdFj2S97vTz9.jpg`} alt="Silo" className="w-full h-full object-cover" />
                                            </div>
                                            <div>
                                                <h4 className="font-black text-base text-stone-950">Silo • Season 1</h4>
                                                <span className="text-xs text-stone-500 font-bold">10 Episodes • Apple TV+</span>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-xs font-black text-emerald-700 bg-emerald-100 px-3 py-1 rounded-full">
                                                {checkedEpisodes.length} / 10 Watched
                                            </span>
                                        </div>
                                    </div>

                                    {/* 10 Episode Clickable Blocks */}
                                    <div>
                                        <span className="text-[10px] font-black text-stone-500 uppercase tracking-wider block mb-2">
                                            Interactive Episode Grid:
                                        </span>
                                        <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                                            {Array.from({ length: 10 }, (_, i) => i + 1).map(ep => {
                                                const isWatched = checkedEpisodes.includes(ep);
                                                return (
                                                    <button
                                                        key={ep}
                                                        onClick={() => toggleEpisode(ep)}
                                                        className={`aspect-square rounded-xl flex flex-col items-center justify-center text-xs font-black transition-all border ${isWatched ? 'bg-[#ffb700] text-stone-950 border-amber-400 shadow-xs' : 'bg-stone-50 text-stone-400 border-stone-200 hover:border-amber-300'}`}
                                                    >
                                                        <span>E{ep}</span>
                                                        <span className="material-symbols-outlined text-[14px]">
                                                            {isWatched ? 'check' : 'add'}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Next Up Alert */}
                                    <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 flex items-center justify-between text-xs">
                                        <div className="flex items-center gap-2">
                                            <span className="material-symbols-outlined text-amber-700">play_circle</span>
                                            <span className="font-bold text-stone-800">
                                                {checkedEpisodes.length < 10
                                                    ? `Next Up: Episode ${Math.max(...checkedEpisodes, 0) + 1}`
                                                    : '🎉 Season 1 Complete!'}
                                            </span>
                                        </div>
                                        <span className="text-[10px] font-black text-amber-900 bg-white px-2 py-0.5 rounded border border-amber-300">
                                            Season 2 Ready
                                        </span>
                                    </div>
                                </div>

                                {/* TV Tracking Highlights (5 cols) */}
                                <div className="lg:col-span-5 space-y-4">
                                    <h4 className="text-2xl font-black text-stone-950">
                                        Never Ask "Which Episode Was I On?" Again.
                                    </h4>
                                    <p className="text-sm text-stone-700 font-medium leading-relaxed">
                                        Seamless episode-level tracking for K-Dramas, Anime, and prestige TV. Filter upcoming air dates, get push notifications when new seasons drop, and keep multiple seasons organized cleanly.
                                    </p>
                                    <div className="p-4 bg-white rounded-2xl border border-amber-200 space-y-2">
                                        <span className="text-xs font-black text-amber-900 block">📺 Features For TV Enthusiasts:</span>
                                        <ul className="text-xs text-stone-700 space-y-1 font-medium list-disc list-inside">
                                            <li>Single-tap 10-episode batch checkoff</li>
                                            <li>Unaired future season protection</li>
                                            <li>Smart Next-Episode cue</li>
                                            <li>Air date schedule countdown</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                </div>
            </section>

            {/* ── Native Mobile & Zero-Bar Theater Mode Section ────────── */}
            <section id="mobile" className="py-20 md:py-28 px-4 sm:px-6 md:px-8 max-w-7xl mx-auto">
                <div className="bg-gradient-to-r from-stone-950 via-stone-900 to-stone-950 text-white rounded-[40px] p-8 sm:p-12 md:p-16 border border-amber-400/40 shadow-2xl relative overflow-hidden text-left">
                    {/* Glowing Accent Orb */}
                    <div className="absolute -right-20 -bottom-20 w-96 h-96 bg-[#ffb700]/15 rounded-full blur-3xl pointer-events-none" />

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center relative z-10">
                        {/* Text & Feature Highlights (7 cols) */}
                        <div className="lg:col-span-7 space-y-6">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="bg-white/15 text-white border border-white/20 text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-md flex items-center gap-1.5 shadow-xs">
                                    <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                                        <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.61-.75 1.04-1.8 1.01-2.87-.93.04-2.02.63-2.66 1.38-.56.65-.99 1.7-0.88 2.73.99.08 2.02-.53 2.53-1.24z"/>
                                    </svg>
                                    <span>Apple iOS & TestFlight</span>
                                </span>
                                <span className="bg-emerald-500 text-stone-950 text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-md flex items-center gap-1.5 shadow-xs">
                                    <span className="material-symbols-outlined text-[13px]">android</span>
                                    <span>Google Play Android</span>
                                </span>
                                <span className="bg-amber-400/20 text-amber-300 border border-amber-400/30 text-[10px] font-bold px-3 py-1 rounded-md">
                                    Flutter Native v1.0.54
                                </span>
                            </div>

                            <h3 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight leading-tight">
                                Built for the Theater Seat.<br />
                                <span className="text-[#ffb700]">Works Even With Zero Bars.</span>
                            </h3>

                            <p className="text-stone-300 text-sm sm:text-base font-medium leading-relaxed max-w-2xl">
                                You shouldn’t wait until you get home to log what you watched. WatchersHive Mobile is built with an offline SQLite engine. Rate, review, and mark episodes straight from the dark auditorium—our app buffers your actions and syncs silently the moment you walk outside.
                            </p>

                            {/* 3 Native Perks */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                                <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                                    <span className="material-symbols-outlined text-amber-400 text-2xl mb-1">wifi_off</span>
                                    <h5 className="font-black text-xs text-white uppercase tracking-wider">Zero-Bar Sync</h5>
                                    <p className="text-[11px] text-stone-400 mt-1">Local SQLite queuing logs ratings offline in theaters.</p>
                                </div>
                                <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                                    <span className="material-symbols-outlined text-amber-400 text-2xl mb-1">vibration</span>
                                    <h5 className="font-black text-xs text-white uppercase tracking-wider">Tactile Haptics</h5>
                                    <p className="text-[11px] text-stone-400 mt-1">Silky 120Hz ProMotion with satisfying rating clicks.</p>
                                </div>
                                <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                                    <span className="material-symbols-outlined text-amber-400 text-2xl mb-1">qr_code_scanner</span>
                                    <h5 className="font-black text-xs text-white uppercase tracking-wider">QR Honey Connect</h5>
                                    <p className="text-[11px] text-stone-400 mt-1">Instant friend follow and taste chemistry comparison.</p>
                                </div>
                            </div>

                            {/* Download CTAs */}
                            <div className="pt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                                <Link
                                    to="/watch-hive/support"
                                    className="bg-[#ffb700] hover:bg-amber-400 text-stone-950 font-black text-xs px-6 py-4 rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm text-center"
                                >
                                    <span className="material-symbols-outlined text-[18px]">verified_user</span>
                                    <span>Get iOS & Android Release</span>
                                </Link>
                                <button
                                    onClick={handleInstallClick}
                                    className="bg-white/10 hover:bg-white/20 text-white font-extrabold text-xs px-5 py-4 rounded-xl border border-white/20 transition-all flex items-center justify-center gap-2 text-center"
                                >
                                    <span className="material-symbols-outlined text-[18px]">download</span>
                                    <span>{isInstalled ? 'Installed on This Device' : 'Install Instant PWA'}</span>
                                </button>
                            </div>

                            {showInstallHint && !isInstallReady && !isInstalled && (
                                <div className="p-3 bg-white/10 border border-white/20 rounded-xl text-xs text-stone-200">
                                    <span className="font-bold text-amber-300 block mb-1">To Install PWA on Your Device:</span>
                                    <p className="text-stone-300">
                                        • <strong>iOS Safari:</strong> Tap Share <span className="text-amber-300">⎋</span> → <em>Add to Home Screen</em>.<br />
                                        • <strong>Android / Chrome:</strong> Tap Menu <span className="text-amber-300">⋮</span> → <em>Install app</em>.
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Mobile Phone Mockup Illustration (5 cols) */}
                        <div className="lg:col-span-5 flex justify-center">
                            <div className="w-64 sm:w-72 aspect-[9/18.5] bg-stone-900 rounded-[44px] p-3 border-4 border-amber-400/40 shadow-2xl relative flex flex-col justify-between overflow-hidden anim-hologram">
                                {/* Dynamic Island */}
                                <div className="w-24 h-4 bg-black rounded-full mx-auto mb-3 shrink-0" />
                                
                                {/* Simulated App Screen */}
                                <div className="flex-1 bg-[#FFF9F0] rounded-[32px] p-3.5 text-stone-900 flex flex-col justify-between overflow-hidden">
                                    <div>
                                        <div className="flex items-center justify-between mb-3">
                                            <span className="text-[10px] font-black text-amber-900 uppercase">Now Showing</span>
                                            <span className="text-[9px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">Offline Ready</span>
                                        </div>
                                        <div className="w-full aspect-[16/10] bg-stone-900 rounded-2xl overflow-hidden mb-3 shadow-xs">
                                            <img src={`${TMDB_IMG}/w342/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg`} alt="" className="w-full h-full object-cover" />
                                        </div>
                                        <span className="font-black text-xs block text-stone-950">Dune: Part Two</span>
                                        <div className="flex items-center gap-1 text-amber-500 text-[10px] font-black mt-1">
                                            <span>★★★★★</span>
                                            <span className="text-stone-800 ml-1">9.8</span>
                                        </div>
                                    </div>

                                    {/* Bottom Mini Nav */}
                                    <div className="bg-white p-2 rounded-2xl border border-amber-200 flex items-center justify-around text-stone-700">
                                        <span className="material-symbols-outlined text-amber-600 text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>home</span>
                                        <span className="material-symbols-outlined text-sm">search</span>
                                        <span className="material-symbols-outlined text-sm">notifications</span>
                                        <span className="material-symbols-outlined text-sm">person</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── Open Source & Community First ─────────────────────── */}
            <section id="open-source" className="py-20 md:py-28 px-4 sm:px-6 md:px-8 max-w-7xl mx-auto">
                <div className="text-center mb-16 max-w-3xl mx-auto">
                    <span className="text-xs font-black uppercase tracking-widest text-amber-950 bg-amber-100 px-4 py-1.5 rounded-full inline-block border border-amber-300 mb-3">
                        100% Free & Transparent
                    </span>
                    <h2 className="text-3xl sm:text-5xl font-black text-stone-950 tracking-tight mb-4">
                        Built for Film Lovers. Not Wall Street.
                    </h2>
                    <p className="text-base sm:text-lg text-stone-800 font-medium leading-relaxed">
                        No surveillance ad networks, tracking pixels, or paywalled reviews. WatchersHive is an open-source public good for the love of cinema.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
                    <a
                        href="https://github.com/dasamantaraoaditya/WatchHive-Frontend"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-white p-7 rounded-3xl border border-amber-300/80 shadow-xs hover:border-amber-500 hover:shadow-md transition-all group flex flex-col justify-between"
                    >
                        <div>
                            <div className="flex justify-between items-start mb-4">
                                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-900">
                                    <span className="material-symbols-outlined text-[22px]">laptop</span>
                                </div>
                                <span className="text-[10px] font-black text-amber-900 bg-amber-100 px-2 py-0.5 rounded">Web & PWA</span>
                            </div>
                            <h4 className="text-lg font-black text-stone-950 mb-1 group-hover:text-amber-700 transition-colors">
                                Modern Web Client
                            </h4>
                            <p className="text-xs text-stone-700 font-medium leading-relaxed">
                                React 18, Vite, and Tailwind tokens with buttery-smooth PWA offline cache and instant desktop install.
                            </p>
                        </div>
                        <div className="mt-6 pt-4 border-t border-stone-200 flex items-center justify-between text-xs font-black text-amber-950">
                            <span>Explore Web Repo</span>
                            <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                        </div>
                    </a>

                    <a
                        href="https://github.com/dasamantaraoaditya/WatchHive-Mobile"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-white p-7 rounded-3xl border border-amber-300/80 shadow-xs hover:border-amber-500 hover:shadow-md transition-all group flex flex-col justify-between"
                    >
                        <div>
                            <div className="flex justify-between items-start mb-4">
                                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-stone-900">
                                    <div className="flex items-center gap-1.5">
                                        <svg className="w-4 h-4 fill-current text-stone-950" viewBox="0 0 24 24">
                                            <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.61-.75 1.04-1.8 1.01-2.87-.93.04-2.02.63-2.66 1.38-.56.65-.99 1.7-0.88 2.73.99.08 2.02-.53 2.53-1.24z"/>
                                        </svg>
                                        <span className="material-symbols-outlined text-[17px] text-emerald-600">android</span>
                                    </div>
                                </div>
                                <span className="text-[10px] font-black text-amber-900 bg-amber-100 px-2 py-0.5 rounded">iOS & Android</span>
                            </div>
                            <h4 className="text-lg font-black text-stone-950 mb-1 group-hover:text-amber-700 transition-colors">
                                Native Flutter Mobile
                            </h4>
                            <p className="text-xs text-stone-700 font-medium leading-relaxed">
                                Riverpod 2.6, GoRouter, Dio SWR caching, and local SQLite offline sync for Apple TestFlight and Google Play.
                            </p>
                        </div>
                        <div className="mt-6 pt-4 border-t border-stone-200 flex items-center justify-between text-xs font-black text-amber-950">
                            <span>Explore Mobile Repo</span>
                            <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                        </div>
                    </a>

                    <a
                        href="https://github.com/dasamantaraoaditya/WatchHive-Backend"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-white p-7 rounded-3xl border border-amber-300/80 shadow-xs hover:border-amber-500 hover:shadow-md transition-all group flex flex-col justify-between"
                    >
                        <div>
                            <div className="flex justify-between items-start mb-4">
                                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-blue-700">
                                    <span className="material-symbols-outlined text-[22px]">database</span>
                                </div>
                                <span className="text-[10px] font-black text-blue-900 bg-blue-100 px-2 py-0.5 rounded">High Performance</span>
                            </div>
                            <h4 className="text-lg font-black text-stone-950 mb-1 group-hover:text-amber-700 transition-colors">
                                Core Engine & API
                            </h4>
                            <p className="text-xs text-stone-700 font-medium leading-relaxed">
                                Bun + Node.js, Express, Drizzle ORM, PostgreSQL on Supabase, and Redis caches for sub-10ms response times.
                            </p>
                        </div>
                        <div className="mt-6 pt-4 border-t border-stone-200 flex items-center justify-between text-xs font-black text-amber-950">
                            <span>Explore API Repo</span>
                            <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                        </div>
                    </a>
                </div>
            </section>

            {/* ── Final High-Contrast Call to Action ───────────────── */}
            <section className="py-20 md:py-28 px-4 sm:px-6 md:px-8 text-center">
                <div className="bg-gradient-to-r from-[#ffb700] via-amber-400 to-[#ffb700] rounded-[44px] py-16 sm:py-20 px-6 max-w-5xl mx-auto shadow-xl relative overflow-hidden text-stone-950 border border-amber-400/80">
                    <div className="relative z-10 flex flex-col items-center">
                        <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center p-4 shadow-md border border-white/80 mb-6">
                            <img src={whLogo} alt="WatchersHive" className="w-full h-full object-contain" />
                        </div>
                        <h2 className="text-4xl sm:text-6xl font-black tracking-tight mb-4 text-stone-950">
                            Step into the Hive Today.
                        </h2>
                        <p className="text-base sm:text-xl font-bold text-stone-900 mb-10 max-w-xl mx-auto leading-relaxed">
                            Join a joyful collective of watchers. Suggest cinema that heals your friends, log your memories offline, and map your personal MindLens taste radar.
                        </p>
                        <div className="flex flex-col sm:flex-row items-center gap-4">
                            <Link
                                to="/watch-hive/signup"
                                className="w-full sm:w-auto bg-stone-950 text-white text-base font-black px-10 py-5 rounded-2xl shadow-lg hover:bg-black hover:-translate-y-0.5 transition-all"
                            >
                                Create Free Account
                            </Link>
                            <a
                                href="https://github.com/dasamantaraoaditya/WatchHive-Frontend"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full sm:w-auto bg-white text-stone-950 text-base font-black px-8 py-5 rounded-2xl shadow-xs hover:bg-stone-50 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"
                            >
                                <span>Star on GitHub</span>
                            </a>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── Footer ─────────────────────────────────────────── */}
            <footer className="bg-white border-t border-amber-300/60 py-12 px-4 sm:px-6 md:px-8 text-left">
                <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-[#FFF9F0] border border-amber-300 p-1 flex items-center justify-center">
                            <img src={whLogo} alt="WatchersHive" className="w-full h-full object-contain" />
                        </div>
                        <div>
                            <span className="font-black text-stone-950 text-lg tracking-tight block">WatchersHive</span>
                            <span className="text-[10px] font-black text-amber-900 uppercase tracking-wider">A Community of Watchers</span>
                        </div>
                    </div>

                    <p className="text-xs font-medium text-stone-600 text-center md:text-left">
                        © 2026 WatchersHive. Crafted for true cinephiles worldwide. Open source, non-commercial & ad-free. This product uses the TMDB API but is not endorsed or certified by TMDB.
                    </p>

                    <div className="flex flex-wrap items-center gap-6 text-xs font-black text-stone-800">
                        <Link to="/watch-hive/login" className="hover:text-amber-700 transition-colors">Sign In</Link>
                        <Link to="/watch-hive/signup" className="hover:text-amber-700 transition-colors">Sign Up</Link>
                        <Link to="/watch-hive/support" className="hover:text-amber-700 transition-colors">Support</Link>
                        <Link to="/watch-hive/privacy" className="hover:text-amber-700 transition-colors">Privacy Policy</Link>
                        <Link to="/watch-hive/terms" className="hover:text-amber-700 transition-colors">Terms of Service</Link>
                        <button
                            type="button"
                            onClick={() => setIsLegalModalOpen(true)}
                            className="hover:text-amber-700 transition-colors cursor-pointer"
                        >
                            Legal Disclaimer
                        </button>
                        <a
                            href="https://github.com/dasamantaraoaditya/WatchHive-Frontend"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-amber-700 transition-colors flex items-center gap-1"
                        >
                            <span>GitHub</span>
                            <span className="material-symbols-outlined text-[13px]">open_in_new</span>
                        </a>
                    </div>
                </div>
            </footer>

            <LegalDisclaimerModal
                isOpen={isLegalModalOpen}
                onClose={() => setIsLegalModalOpen(false)}
            />

        </div>
    );
};

export default LandingPage;
