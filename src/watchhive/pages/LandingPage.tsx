import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import whLogo from '../assets/images/watchhive-logo.png';
import { showInstallPrompt, isInstallPromptReady } from '../../serviceWorkerRegistration';
import { LegalDisclaimerModal } from '../components/legal/LegalDisclaimerModal';
import { IOS_STORE_URL, SITE_ORIGIN, useSeoMeta } from '../utils/seo';

/* ── TMDb poster image base URL ── */
const TMDB_IMG = 'https://image.tmdb.org/t/p';
const GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=com.watchhive.watchhive_mobile';

export const LandingPage: React.FC = () => {
    useSeoMeta({
        title: 'WatchersHive — Track Movies, Anime, K-Drama & TV Series',
        description:
            'WatchersHive (WatchHive) is your ad-free social cinema diary. Track movies, TV episodes, anime, and K-dramas, rate with half-stars, curate ranked stacks, explore MindLens insights, and share year-end reviews on Web, iOS & Android.',
        canonicalPath: '/',
        keywords:
            'WatchersHive, WatchHive, movie tracker, TV series tracker, anime tracker, K-drama tracker, episode tracker, watchlist app, MindLens, ranked stacks',
        jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: 'WatchersHive',
            alternateName: ['WatchHive', 'Watchers Hive'],
            applicationCategory: 'EntertainmentApplication',
            operatingSystem: 'Web, iOS, Android',
            url: SITE_ORIGIN,
            downloadUrl: [IOS_STORE_URL, GOOGLE_PLAY_URL],
            installUrl: [IOS_STORE_URL, GOOGLE_PLAY_URL, `${SITE_ORIGIN}/watch-hive/signup`],
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        },
    }, []);
    const [navSolid, setNavSolid] = useState(false);
    const [scrollPercent, setScrollPercent] = useState(0);
    const [isInstallReady, setIsInstallReady] = useState(false);
    const [isInstalled, setIsInstalled] = useState(false);
    const [showInstallHint, setShowInstallHint] = useState(false);
    const [isLegalModalOpen, setIsLegalModalOpen] = useState(false);

    // ── Scrollytelling Active Step State ──
    const [activeStoryStep, setActiveStoryStep] = useState<number>(0);
    const stepRefs = [
        useRef<HTMLDivElement>(null),
        useRef<HTMLDivElement>(null),
        useRef<HTMLDivElement>(null),
        useRef<HTMLDivElement>(null),
        useRef<HTMLDivElement>(null),
    ];

    // ── Interactive Widget 1: Quick Log & 10-Star Rating State ──
    const [logRating, setLogRating] = useState<number>(9.5);
    const [logHoverRating, setLogHoverRating] = useState<number | null>(null);
    const [selectedTags, setSelectedTags] = useState<string[]>(['MindBending', 'Sci-Fi']);
    const [coWatchingFriend, setCoWatchingFriend] = useState<string>('maya');
    const [isSavedLog, setIsSavedLog] = useState<boolean>(false);

    // ── Interactive Widget 2: Real Social Feed Card State ──
    const [feedLiked, setFeedLiked] = useState<boolean>(false);
    const [feedBuzzCount, setFeedBuzzCount] = useState<number>(48);
    const [commentInput, setCommentInput] = useState<string>('');
    const [feedComments, setFeedComments] = useState<Array<{ name: string; text: string }>>([
        { name: 'Karan', text: 'Zimmer’s organ chord in the wormhole sequence gave me chills in IMAX!' },
    ]);

    // ── Interactive Widget 3: SmartSuggest Inbox State ──
    const [suggestedFriend, setSuggestedFriend] = useState<'maya' | 'karan' | 'elena'>('maya');
    const [watchlistSaved, setWatchlistSaved] = useState<Record<string, boolean>>({});
    const [cheerNotice, setCheerNotice] = useState<string | null>(null);

    // ── Interactive Widget 4: Cinematic Stacks (Reorderable Rankings) ──
    const [stackTheme, setStackTheme] = useState<'worldview' | 'comfort'>('worldview');
    const [worldviewStack, setWorldviewStack] = useState([
        {
            id: 'w1',
            rank: 1,
            title: 'Interstellar',
            year: '2014',
            rating: '9.8',
            poster: '/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
            reflection: 'Made me realize that love is the only dimensional constant across time and space.'
        },
        {
            id: 'w2',
            rank: 2,
            title: 'Past Lives',
            year: '2023',
            rating: '9.5',
            poster: '/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg',
            reflection: 'Helped me make peace with parallel versions of my life left behind in earlier chapters.'
        },
        {
            id: 'w3',
            rank: 3,
            title: 'Dune: Part Two',
            year: '2024',
            rating: '9.4',
            poster: '/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg',
            reflection: 'Audiovisual perfection. Showed me how myth and sound design can physically vibrate in IMAX.'
        }
    ]);

    const [comfortStack, setComfortStack] = useState([
        {
            id: 'c1',
            rank: 1,
            title: 'Spirited Away',
            year: '2001',
            rating: '9.7',
            poster: '/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg',
            reflection: 'My safe haven since childhood. Whenever burnout sets in, this world restores my spirit.'
        },
        {
            id: 'c2',
            rank: 2,
            title: 'The Truman Show',
            year: '1998',
            rating: '9.4',
            poster: '/vuza0WqY239cuGhKVYhaioGjjmj.jpg',
            reflection: 'Inspires me to choose genuine truth and courage over comfortable illusions.'
        },
        {
            id: 'c3',
            rank: 3,
            title: 'La La Land',
            year: '2016',
            rating: '9.2',
            poster: '/uDO8zWDhfWwoFdKS4fzkVJb0Rf0.jpg',
            reflection: 'A bittersweet celebration of dreams, sacrifices, and the fleeting beauty of who we meet.'
        }
    ]);

    const activeStack = stackTheme === 'worldview' ? worldviewStack : comfortStack;
    const setActiveStack = stackTheme === 'worldview' ? setWorldviewStack : setComfortStack;

    const moveStackItem = (idx: number, dir: -1 | 1) => {
        const target = idx + dir;
        if (target < 0 || target >= activeStack.length) return;
        const copy = [...activeStack];
        const temp = copy[idx];
        copy[idx] = copy[target];
        copy[target] = temp;
        setActiveStack(copy);
    };

    // ── Interactive Widget 5: MindLens™ Taste Radar State ──
    const [mindLensMood, setMindLensMood] = useState<'existential' | 'comfort' | 'dopamine'>('existential');
    const mindLensData = {
        existential: {
            icon: "🌌",
            persona: "The Cosmic Visionary",
            dominantGenre: "Philosophical Sci-Fi & Psychological Drama",
            status: "High Existential & Non-Linear Resonance",
            summary: "Your viewing pattern leans into sweeping timelines, cosmic loneliness, and poignant questions about human purpose.",
            radarPolygon: "150,30 240,80 220,200 130,230 60,180 80,70",
            traits: [
                { name: "Existential Weight", val: 98 },
                { name: "Visual Artistry", val: 94 },
                { name: "Atmospheric Immersion", val: 92 },
                { name: "Kinetic Velocity", val: 62 },
            ],
            topPicks: ["Interstellar", "Arrival", "Blade Runner 2049"]
        },
        comfort: {
            icon: "🌿",
            persona: "The Sanctuary Keeper",
            dominantGenre: "Hand-Drawn Animation & Domestic Romance",
            status: "High Emotional Healing & Catharsis",
            summary: "You seek handcrafted warmth, quiet domestic intimacy, and gentle escapism that cures cognitive fatigue.",
            radarPolygon: "150,60 210,110 190,210 150,220 90,210 70,110",
            traits: [
                { name: "Existential Weight", val: 76 },
                { name: "Visual Artistry", val: 96 },
                { name: "Atmospheric Immersion", val: 95 },
                { name: "Kinetic Velocity", val: 40 },
            ],
            topPicks: ["Spirited Away", "Past Lives", "My Neighbor Totoro"]
        },
        dopamine: {
            icon: "⚡",
            persona: "The Mythic Seeker",
            dominantGenre: "Mythic Epics & High-Concept Action",
            status: "High Kinetic Drive & Grand Scale",
            summary: "You crave thunderous percussion, high-velocity narrative friction, and immense worldbuilding with high stakes.",
            radarPolygon: "150,40 250,60 240,180 140,240 80,190 60,80",
            traits: [
                { name: "Existential Weight", val: 86 },
                { name: "Visual Artistry", val: 95 },
                { name: "Atmospheric Immersion", val: 90 },
                { name: "Kinetic Velocity", val: 98 },
            ],
            topPicks: ["Dune: Part Two", "Oppenheimer", "The Batman"]
        }
    };

    // ── Friend Profiles for SmartSuggest ──
    const friendSuggestions = {
        maya: {
            name: "Maya Chen",
            username: "cinephile_maya",
            avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80",
            title: "Past Lives",
            year: "2023",
            rating: "8.4",
            poster: "/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg",
            tag: "To Heal Your Heart",
            note: "You mentioned having a contemplative week. Put your phone in another room and let this film breathe. It touched parallel versions of my own life.",
            hitRate: "94% Taste Resonance",
            history: "15 of 16 suggestions loved"
        },
        karan: {
            name: "Karan Mehta",
            username: "scifi_karan",
            avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80",
            title: "Interstellar",
            year: "2014",
            rating: "8.7",
            poster: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
            tag: "Cosmic Odyssey",
            note: "Turn up your speakers for Zimmer's organ score. Whenever the modern world feels small, this reminds me that curiosity and love cross dimensions.",
            hitRate: "98% Cosmic Resonance",
            history: "19 of 20 suggestions loved"
        },
        elena: {
            name: "Elena Rostova",
            username: "cinema_elena",
            avatarUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120&auto=format&fit=crop&q=80",
            title: "Spirited Away",
            year: "2001",
            rating: "8.6",
            poster: "/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg",
            tag: "Instant Comfort",
            note: "Hand-drawn perfection. Whenever work burnout sets in, this whimsical world grounds my spirit with pure childhood tenderness.",
            hitRate: "100% Sanctuary Hit",
            history: "12 of 12 suggestions loved"
        }
    };

    const currentFriend = friendSuggestions[suggestedFriend];
    const currentMindLens = mindLensData[mindLensMood];

    // ── Global Scroll & Progress Bar Listener ──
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

    // ── Scrollytelling Intersection Observer ──
    useEffect(() => {
        const observers: IntersectionObserver[] = [];
        stepRefs.forEach((ref, index) => {
            if (!ref.current) return;
            const obs = new IntersectionObserver(
                ([entry]) => {
                    if (entry.isIntersecting) {
                        setActiveStoryStep(index);
                    }
                },
                { threshold: 0.5, rootMargin: '-10% 0px -20% 0px' }
            );
            obs.observe(ref.current);
            observers.push(obs);
        });

        return () => {
            observers.forEach(obs => obs.disconnect());
        };
    }, []);

    const scrollToStep = (index: number) => {
        stepRefs[index]?.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    // ── PWA Installation Listener ──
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

    return (
        <div className="min-h-screen bg-[#FFF9F0] text-stone-900 font-sans overflow-x-hidden selection:bg-[#ffb700] selection:text-stone-900 relative">

            {/* ── Scroll Progress Beam ─────────────────────────────── */}
            <div
                className="fixed left-0 h-[3px] bg-gradient-to-r from-amber-500 via-[#ffb700] to-amber-400 z-[100] transition-all duration-75 shadow-[0_0_10px_rgba(255,183,0,0.8)]"
                style={{ width: `${scrollPercent}%`, top: 'var(--wh-install-banner-h, 0px)' }}
            />

            {/* ── Background Honey Ambient Glows ────────────────────── */}
            <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
                <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[800px] h-[450px] bg-[#ffb700]/15 rounded-full blur-[140px]" />
                <div className="absolute top-[45%] -left-32 w-[550px] h-[550px] bg-amber-200/20 rounded-full blur-[130px]" />
                <div className="absolute top-[75%] -right-32 w-[550px] h-[550px] bg-[#ffb700]/15 rounded-full blur-[130px]" />
            </div>

            {/* ── 1. Top Navigation Bar (Correctly Ordered) ─────────── */}
            <nav
                className={`fixed left-0 right-0 z-50 transition-all duration-300 ${navSolid ? 'bg-[#FFF9F0]/95 backdrop-blur-md shadow-xs border-b border-amber-300/60 py-2.5 sm:py-3.5' : 'bg-[#FFF9F0]/75 sm:bg-transparent backdrop-blur-sm sm:backdrop-blur-none py-3 sm:py-5'}`}
                style={{ top: 'var(--wh-install-banner-h, 0px)' }}
            >
                <div className="max-w-7xl mx-auto px-3 sm:px-6 md:px-8 w-full flex items-center justify-between gap-2">
                    {/* Left: Brand Identity */}
                    <Link to="/watch-hive" className="!min-h-0 !min-w-0 flex items-center gap-2 sm:gap-3 group shrink-0">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-white border border-amber-300 p-1.5 sm:p-2 shadow-xs flex items-center justify-center transition-transform group-hover:scale-105 shrink-0">
                            <img src={whLogo} alt="WatchersHive" className="w-full h-full object-contain" />
                        </div>
                        <div className="flex flex-col text-left">
                            <span className="text-base sm:text-xl font-black tracking-tight text-stone-950 flex items-center whitespace-nowrap">
                                Watchers<span className="text-amber-600">Hive</span>
                            </span>
                            <span className="text-[10px] font-extrabold text-amber-900 tracking-wider uppercase -mt-1 hidden sm:block">
                                A Community of Watchers
                            </span>
                        </div>
                    </Link>

                    {/* Center: Correctly Ordered Navigation Anchors */}
                    <div className="hidden md:flex items-center gap-8 font-extrabold text-xs tracking-wider uppercase text-stone-800">
                        <a href="#features" className="hover:text-amber-700 transition-colors">Features</a>
                        <a href="#how-it-works" className="hover:text-amber-700 transition-colors">How It Works</a>
                        <a href="#mobile" className="hover:text-amber-700 transition-colors">Mobile App</a>
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                        <Link
                            to="/watch-hive/login"
                            className="!min-h-0 !min-w-0 text-xs sm:text-sm font-extrabold text-stone-900 hover:text-amber-700 transition-colors px-2.5 sm:px-3 py-1.5 whitespace-nowrap"
                        >
                            Sign In
                        </Link>
                        <Link
                            to="/watch-hive/signup"
                            className="!min-h-0 !min-w-0 bg-[#ffb700] hover:bg-amber-400 text-stone-950 text-xs sm:text-sm font-black tracking-wide px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-full shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0"
                        >
                            <span>Get Started</span>
                            <span className="material-symbols-outlined text-[14px] sm:text-[16px]">arrow_forward</span>
                        </Link>
                    </div>
                </div>
            </nav>

            {/* ── 2. Hero Section (Simple, Catchy, Proportionate) ──── */}
            <section
                className="relative pb-12 sm:pb-16 md:pb-20 px-4 sm:px-6 md:px-8 text-center max-w-7xl mx-auto flex flex-col items-center"
                style={{ paddingTop: 'calc(var(--wh-install-banner-h, 0px) + 5.5rem)' }}
            >
                
                {/* Clean, Catchy Headline (Proportionate Size) */}
                <h1 className="text-[28px] sm:text-5xl md:text-6xl font-black tracking-tight text-stone-950 max-w-4xl mx-auto leading-[1.14] mb-4 sm:mb-6">
                    Track What You Watch.<br />
                    <span className="bg-gradient-to-r from-amber-700 via-[#e59700] to-amber-500 bg-clip-text text-transparent">
                        Share What You Love.
                    </span>
                </h1>

                {/* Apt, Professional Tracking App Narrative */}
                <p className="text-sm sm:text-lg md:text-xl font-medium text-stone-800 max-w-2xl mx-auto mb-7 sm:mb-10 leading-relaxed px-1">
                    WatchersHive is your all-in-one social tracker for movies, TV series, anime, and K-dramas. Log your watches with 10-point precision, trade heartfelt recommendations with friends, curate personal rankings, and discover your cinematic taste.
                </p>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4 w-full max-w-md sm:max-w-none justify-center z-20 mb-9 sm:mb-14">
                    <Link
                        to="/watch-hive/signup"
                        className="w-full sm:w-auto whitespace-nowrap bg-[#ffb700] hover:bg-amber-400 text-stone-950 text-sm sm:text-base font-black px-8 py-3.5 sm:py-4 rounded-2xl shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 group"
                    >
                        <span>Get Started Free</span>
                        <span className="material-symbols-outlined text-[20px] group-hover:translate-x-1 transition-transform">arrow_forward</span>
                    </Link>

                    <a
                        href="#mobile"
                        className="w-full sm:w-auto whitespace-nowrap bg-white border border-amber-300 hover:border-amber-500 text-stone-950 text-sm sm:text-base font-extrabold px-6 py-3.5 sm:py-4 rounded-2xl hover:bg-amber-50/50 transition-all flex items-center justify-center gap-2 shadow-xs"
                    >
                        <div className="flex items-center gap-1.5 text-stone-950">
                            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                                <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.61-.75 1.04-1.8 1.01-2.87-.93.04-2.02.63-2.66 1.38-.56.65-.99 1.7-0.88 2.73.99.08 2.02-.53 2.53-1.24z"/>
                            </svg>
                            <span className="material-symbols-outlined text-[17px] text-emerald-600">android</span>
                        </div>
                        <span>iOS & Android App</span>
                    </a>
                </div>

                {/* 4 Core Pillars Micro-Badges */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 w-full max-w-4xl text-left">
                    <div className="bg-white/85 backdrop-blur-md p-3 sm:p-4 rounded-2xl border border-amber-300/60 shadow-xs flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-900 shrink-0">
                            <span className="material-symbols-outlined text-[18px] sm:text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                        </div>
                        <div className="min-w-0">
                            <span className="text-xs font-black text-stone-950 block leading-tight">10-Point Scale</span>
                            <span className="text-[11px] font-medium text-stone-600 block leading-tight mt-0.5">Half-star precision</span>
                        </div>
                    </div>

                    <div className="bg-white/85 backdrop-blur-md p-3 sm:p-4 rounded-2xl border border-amber-300/60 shadow-xs flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-900 shrink-0">
                            <span className="material-symbols-outlined text-[18px] sm:text-[20px]">people</span>
                        </div>
                        <div className="min-w-0">
                            <span className="text-xs font-black text-stone-950 block leading-tight">Co-Watching</span>
                            <span className="text-[11px] font-medium text-stone-600 block leading-tight mt-0.5">Tag watch friends</span>
                        </div>
                    </div>

                    <div className="bg-white/85 backdrop-blur-md p-3 sm:p-4 rounded-2xl border border-amber-300/60 shadow-xs flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-900 shrink-0">
                            <span className="material-symbols-outlined text-[18px] sm:text-[20px]">recommend</span>
                        </div>
                        <div className="min-w-0">
                            <span className="text-xs font-black text-stone-950 block leading-tight">SmartSuggest</span>
                            <span className="text-[11px] font-medium text-stone-600 block leading-tight mt-0.5">Friend note picks</span>
                        </div>
                    </div>

                    <div className="bg-white/85 backdrop-blur-md p-3 sm:p-4 rounded-2xl border border-amber-300/60 shadow-xs flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-900 shrink-0">
                            <span className="material-symbols-outlined text-[18px] sm:text-[20px]">psychology</span>
                        </div>
                        <div className="min-w-0">
                            <span className="text-xs font-black text-stone-950 block leading-tight">MindLens™ AI</span>
                            <span className="text-[11px] font-medium text-stone-600 block leading-tight mt-0.5">Your taste profile</span>
                        </div>
                    </div>
                </div>

            </section>

            {/* ── 3. Scrollytelling Features (Scroll-Paced Interactive Showcase) ── */}
            <section id="features" className="py-12 sm:py-20 md:py-28 px-3.5 sm:px-6 md:px-8 max-w-7xl mx-auto">
                <div id="how-it-works" className="text-center mb-10 sm:mb-16 max-w-2xl mx-auto">
                    <span className="text-[11px] sm:text-xs font-black uppercase tracking-widest text-amber-950 bg-amber-100 px-3.5 sm:px-4 py-1.5 rounded-full inline-block border border-amber-300 mb-3">
                        Actual App Experience
                    </span>
                    <h2 className="text-2xl sm:text-4xl md:text-5xl font-black text-stone-950 tracking-tight mb-3 sm:mb-4">
                        Explore What’s Inside WatchersHive
                    </h2>
                    <p className="text-sm sm:text-base text-stone-700 font-medium px-1">
                        Scroll through the story below to see the exact tools and workflows you’ll use every day in the app.
                    </p>

                    {/* Step Navigation Indicator Pills */}
                    <div className="flex items-center justify-center gap-1.5 sm:gap-2 mt-5 sm:mt-6 flex-wrap">
                        {['01 Log & Rate', '02 Social Feed', '03 SmartSuggest', '04 Stacks', '05 MindLens™'].map((label, idx) => (
                            <button
                                key={idx}
                                onClick={() => scrollToStep(idx)}
                                className={`!min-h-0 !min-w-0 px-3 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-black transition-all border cursor-pointer whitespace-nowrap ${activeStoryStep === idx ? 'bg-[#ffb700] text-stone-950 border-amber-400 shadow-xs' : 'bg-white text-stone-700 border-amber-200 hover:bg-amber-50'}`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* ── Scrollytelling Stage ── */}
                <div className="space-y-8 sm:space-y-16 lg:space-y-24">

                    {/* ── STEP 1: Log & Rate with 10-Star Precision ── */}
                    <div
                        ref={stepRefs[0]}
                        className={`transition-all duration-700 ease-out p-4 sm:p-8 lg:p-10 rounded-3xl sm:rounded-[36px] bg-white border border-amber-300/80 shadow-[0_12px_40px_rgba(255,183,0,0.08)] ${activeStoryStep === 0 ? 'ring-2 ring-amber-400/50 lg:scale-[1.01]' : 'opacity-90 lg:opacity-85'}`}
                    >
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-center">
                            {/* Narrative Column */}
                            <div className="lg:col-span-5 text-left space-y-3 sm:space-y-4">
                                <span className="text-[11px] sm:text-xs font-black text-amber-900 uppercase tracking-widest bg-amber-100 px-3 py-1 rounded-full inline-block">
                                    Step 01 • The Logging Flow
                                </span>
                                <h3 className="text-xl sm:text-3xl font-black text-stone-950 tracking-tight">
                                    Log Any Film with 10-Point Star Precision
                                </h3>
                                <p className="text-sm text-stone-700 font-medium leading-relaxed">
                                    Standard 5-star ratings flatten your opinions. WatchersHive gives you a 10-point rating scale with half-star increments (0.5 to 10.0), co-watching tags, custom mood tags, and private reflections.
                                </p>

                                <div className="space-y-2 pt-1 sm:pt-2">
                                    <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">check_circle</span>
                                        <span>5 dual-halved golden stars (0.5 to 10.0)</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">check_circle</span>
                                        <span>Tag co-watchers with "Watched with" badges</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">check_circle</span>
                                        <span>Tag emotions like #PlotTwist and #MindBending</span>
                                    </div>
                                </div>
                            </div>

                            {/* Working Interactive Component Column */}
                            <div className="lg:col-span-7 bg-[#FFF9F0] p-4 sm:p-6 lg:p-8 rounded-2xl sm:rounded-3xl border border-amber-300/80 text-left space-y-4 sm:space-y-5 min-w-0">
                                <div className="flex items-center justify-between gap-2 pb-3 border-b border-amber-200">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-11 h-16 sm:w-12 rounded-xl overflow-hidden bg-stone-900 shrink-0 shadow-xs">
                                            <img src={`${TMDB_IMG}/w185/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg`} alt="Dune 2" className="w-full h-full object-cover" />
                                        </div>
                                        <div className="min-w-0">
                                            <h4 className="font-black text-sm sm:text-base text-stone-950 truncate">Dune: Part Two (2024)</h4>
                                            <span className="text-xs text-stone-500 font-medium block truncate">Denis Villeneuve • 2h 46m</span>
                                        </div>
                                    </div>
                                    <span className="text-[11px] sm:text-xs font-black text-amber-950 bg-amber-200/80 px-2.5 py-1 rounded-md shrink-0 whitespace-nowrap">
                                        Quick Log
                                    </span>
                                </div>

                                {/* Interactive 10-Point Rating Stars */}
                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-2">
                                        <span className="text-xs font-black text-stone-800 uppercase tracking-wider">
                                            Your Rating:
                                        </span>
                                        <span className="text-xs sm:text-sm font-black text-stone-950 bg-white px-2.5 sm:px-3 py-0.5 rounded-full border border-amber-300 whitespace-nowrap">
                                            {logHoverRating !== null ? logHoverRating : logRating} / 10.0
                                        </span>
                                    </div>

                                    {/* 10 Rating Chips (Clickable 1.0 to 10.0) */}
                                    <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(val => (
                                            <button
                                                key={val}
                                                type="button"
                                                onClick={() => setLogRating(val)}
                                                onMouseEnter={() => setLogHoverRating(val)}
                                                onMouseLeave={() => setLogHoverRating(null)}
                                                className={`!min-h-0 !min-w-0 py-2 rounded-xl text-xs font-black transition-all border cursor-pointer ${logRating >= val ? 'bg-[#ffb700] text-stone-950 border-amber-400' : 'bg-white text-stone-500 border-stone-200 hover:border-amber-300'}`}
                                            >
                                                {val}.0
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Co-Watching Tag Selector */}
                                <div>
                                    <span className="text-xs font-black text-stone-800 uppercase tracking-wider block mb-2">
                                        Watching With:
                                    </span>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {(['maya', 'karan', 'solo'] as const).map(friendKey => (
                                            <button
                                                key={friendKey}
                                                type="button"
                                                onClick={() => setCoWatchingFriend(friendKey)}
                                                className={`!min-h-0 !min-w-0 px-3 py-1.5 rounded-xl text-xs font-black transition-all border whitespace-nowrap cursor-pointer ${coWatchingFriend === friendKey ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-700 border-amber-200 hover:bg-amber-50'}`}
                                            >
                                                {friendKey === 'solo' ? 'Watched Solo' : `@${friendKey}`}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Custom Tags */}
                                <div>
                                    <span className="text-xs font-black text-stone-800 uppercase tracking-wider block mb-2">
                                        Experience Tags:
                                    </span>
                                    <div className="flex flex-wrap gap-1.5">
                                        {['MindBending', 'Sci-Fi', 'AudioMasterpiece', 'PlotTwist', 'ComfortWatch'].map(tag => {
                                            const isSelected = selectedTags.includes(tag);
                                            return (
                                                <button
                                                    key={tag}
                                                    type="button"
                                                    onClick={() => setSelectedTags(prev =>
                                                        isSelected ? prev.filter(t => t !== tag) : [...prev, tag]
                                                    )}
                                                    className={`!min-h-0 !min-w-0 px-2.5 py-1 rounded-lg text-xs font-bold transition-all border whitespace-nowrap cursor-pointer ${isSelected ? 'bg-amber-200 text-amber-950 border-amber-400' : 'bg-white text-stone-600 border-stone-200'}`}
                                                >
                                                    #{tag}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Save Button */}
                                <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsSavedLog(true);
                                            setTimeout(() => setIsSavedLog(false), 2500);
                                        }}
                                        className="!min-h-0 !min-w-0 bg-[#ffb700] hover:bg-amber-400 text-stone-950 text-xs font-black px-5 py-2.5 rounded-xl transition-all shadow-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                        <span className="material-symbols-outlined text-[16px]">done</span>
                                        <span>{isSavedLog ? 'Saved to Your Hive!' : 'Save Entry'}</span>
                                    </button>
                                    <span className="text-[11px] sm:text-xs text-stone-500 font-medium whitespace-nowrap">Logged on Nov 29, 2026</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── STEP 2: Social Feed & Co-Watching ── */}
                    <div
                        ref={stepRefs[1]}
                        className={`transition-all duration-700 ease-out p-4 sm:p-8 lg:p-10 rounded-3xl sm:rounded-[36px] bg-white border border-amber-300/80 shadow-[0_12px_40px_rgba(255,183,0,0.08)] ${activeStoryStep === 1 ? 'ring-2 ring-amber-400/50 lg:scale-[1.01]' : 'opacity-90 lg:opacity-85'}`}
                    >
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-center">
                            {/* Narrative Column */}
                            <div className="lg:col-span-5 text-left space-y-3 sm:space-y-4">
                                <span className="text-[11px] sm:text-xs font-black text-amber-900 uppercase tracking-widest bg-amber-100 px-3 py-1 rounded-full inline-block">
                                    Step 02 • Pure Community
                                </span>
                                <h3 className="text-xl sm:text-3xl font-black text-stone-950 tracking-tight">
                                    See What Friends Watched — Without Corporate Ads
                                </h3>
                                <p className="text-sm text-stone-700 font-medium leading-relaxed">
                                    A calm, distraction-free feed. See when friends finish a series or hit the cinema together. Send a quick "Hive Buzz" to cheer them on, and exchange genuine thoughts in comments.
                                </p>

                                <div className="space-y-2 pt-1 sm:pt-2">
                                    <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">check_circle</span>
                                        <span>"Watched with" multi-friend tagging</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">check_circle</span>
                                        <span>Interactive Buzz cheer reactions</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">check_circle</span>
                                        <span>Spoiler protection built-in</span>
                                    </div>
                                </div>
                            </div>

                            {/* Working Interactive Component Column */}
                            <div className="lg:col-span-7 bg-[#FFF9F0] p-4 sm:p-6 lg:p-8 rounded-2xl sm:rounded-3xl border border-amber-300/80 text-left space-y-4 min-w-0">
                                {/* Feed Card Header */}
                                <div className="flex flex-wrap items-start sm:items-center justify-between gap-2.5">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden ring-2 ring-[#ffb700] ring-offset-2 shrink-0">
                                            <img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80" alt="" className="w-full h-full object-cover" />
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <span className="text-sm font-black text-stone-950">Maya Chen</span>
                                                <span className="text-xs text-stone-500 font-semibold">@cinephile_maya</span>
                                            </div>
                                            <span className="text-xs text-stone-500 font-medium block">Logged 2 hours ago</span>
                                        </div>
                                    </div>

                                    <div className="inline-flex items-center gap-1.5 bg-amber-100 text-amber-950 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-black border border-amber-300 whitespace-nowrap shrink-0">
                                        <span>Watched with @karan</span>
                                    </div>
                                </div>

                                {/* Review Content */}
                                <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-amber-200/80 space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-black text-sm text-stone-950 truncate">Dune: Part Two (2024)</span>
                                        <div className="flex items-center gap-1 text-amber-600 text-xs font-black whitespace-nowrap shrink-0">
                                            ★ 9.5 / 10.0
                                        </div>
                                    </div>
                                    <p className="text-xs text-stone-800 font-medium leading-relaxed italic">
                                        "Denis Villeneuve made myth vibrate through my entire ribcage. Zimmer's percussion paired with Fraser's desert frames is pure audiovisual transcendence."
                                    </p>
                                </div>

                                {/* Interactive Like & Comments */}
                                <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs font-black">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFeedLiked(!feedLiked);
                                            setFeedBuzzCount(prev => feedLiked ? prev - 1 : prev + 1);
                                        }}
                                        className={`!min-h-0 !min-w-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all border whitespace-nowrap cursor-pointer ${feedLiked ? 'bg-amber-100 text-amber-950 border-amber-300' : 'bg-white text-stone-700 border-stone-200'}`}
                                    >
                                        <span className="material-symbols-outlined text-[16px] text-amber-500" style={{ fontVariationSettings: feedLiked ? "'FILL' 1" : "'FILL' 0" }}>favorite</span>
                                        <span>{feedBuzzCount} Buzzes</span>
                                    </button>

                                    <span className="text-emerald-700 font-extrabold flex items-center gap-1 whitespace-nowrap">
                                        <span className="material-symbols-outlined text-[15px]">verified</span>
                                        <span>Verified Theater Watch</span>
                                    </span>
                                </div>

                                {/* Live Comment Thread Preview */}
                                <div className="space-y-2 pt-2 border-t border-amber-200">
                                    {feedComments.map((c, i) => (
                                        <div key={i} className="text-xs bg-white/75 p-2.5 rounded-xl text-stone-800 break-words">
                                            <span className="font-black text-amber-900 mr-1.5">@{c.name}:</span>
                                            <span>{c.text}</span>
                                        </div>
                                    ))}

                                    <div className="flex items-center gap-2 pt-1 w-full">
                                        <input
                                            type="text"
                                            value={commentInput}
                                            onChange={e => setCommentInput(e.target.value)}
                                            placeholder="Write a friendly reply..."
                                            className="flex-1 min-w-0 bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-amber-500"
                                            onKeyDown={e => {
                                                if (e.key === 'Enter' && commentInput.trim()) {
                                                    setFeedComments(prev => [...prev, { name: 'You', text: commentInput.trim() }]);
                                                    setCommentInput('');
                                                }
                                            }}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (commentInput.trim()) {
                                                    setFeedComments(prev => [...prev, { name: 'You', text: commentInput.trim() }]);
                                                    setCommentInput('');
                                                }
                                            }}
                                            className="!min-h-0 !min-w-0 bg-[#ffb700] hover:bg-amber-400 text-stone-950 font-black text-xs px-3.5 py-2 rounded-xl shrink-0 whitespace-nowrap cursor-pointer"
                                        >
                                            Reply
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── STEP 3: SmartSuggest — Friend Recommendations ── */}
                    <div
                        ref={stepRefs[2]}
                        className={`transition-all duration-700 ease-out p-4 sm:p-8 lg:p-10 rounded-3xl sm:rounded-[36px] bg-white border border-amber-300/80 shadow-[0_12px_40px_rgba(255,183,0,0.08)] ${activeStoryStep === 2 ? 'ring-2 ring-amber-400/50 lg:scale-[1.01]' : 'opacity-90 lg:opacity-85'}`}
                    >
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-center">
                            {/* Narrative Column */}
                            <div className="lg:col-span-5 text-left space-y-3 sm:space-y-4">
                                <span className="text-[11px] sm:text-xs font-black text-amber-900 uppercase tracking-widest bg-amber-100 px-3 py-1 rounded-full inline-block">
                                    Step 03 • Word of Mouth
                                </span>
                                <h3 className="text-xl sm:text-3xl font-black text-stone-950 tracking-tight">
                                    Recommendations From People Who Actually Know You
                                </h3>
                                <p className="text-sm text-stone-700 font-medium leading-relaxed">
                                    Stop wasting 30 minutes scrolling algorithmic carousels. Friends recommend titles directly to your inbox with heartfelt notes explaining why you’ll love it.
                                </p>

                                <div className="space-y-2 pt-1 sm:pt-2">
                                    <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">check_circle</span>
                                        <span>Personal notes attached to every pick</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">check_circle</span>
                                        <span>One-tap "Add to Watchlist" or "Log Watch"</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">check_circle</span>
                                        <span>Friend taste hit-rate tracking</span>
                                    </div>
                                </div>
                            </div>

                            {/* Working Interactive Component Column */}
                            <div className="lg:col-span-7 bg-[#FFF9F0] p-4 sm:p-6 lg:p-8 rounded-2xl sm:rounded-3xl border border-amber-300/80 text-left space-y-4 sm:space-y-5 min-w-0">
                                {/* Friend Switcher */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-amber-200">
                                    <span className="text-xs font-black text-stone-800 uppercase tracking-wider">
                                        Friend Recommendation:
                                    </span>
                                    <div className="flex flex-wrap gap-1.5">
                                        {(['maya', 'karan', 'elena'] as const).map(friendKey => (
                                            <button
                                                key={friendKey}
                                                type="button"
                                                onClick={() => setSuggestedFriend(friendKey)}
                                                className={`!min-h-0 !min-w-0 px-3 py-1.5 rounded-xl text-xs font-black transition-all capitalize border whitespace-nowrap cursor-pointer ${suggestedFriend === friendKey ? 'bg-[#ffb700] text-stone-950 border-amber-400' : 'bg-white text-stone-700 border-stone-200'}`}
                                            >
                                                {friendKey}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Suggestion Card */}
                                <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-amber-300 shadow-sm space-y-3">
                                    <div className="flex items-start gap-3 sm:gap-4">
                                        <div className="w-16 h-24 sm:w-20 sm:h-28 rounded-xl overflow-hidden bg-stone-900 shrink-0">
                                            <img src={`${TMDB_IMG}/w185${currentFriend.poster}`} alt={currentFriend.title} className="w-full h-full object-cover" />
                                        </div>
                                        <div className="flex-1 min-w-0 space-y-2">
                                            <div className="flex items-start justify-between gap-2">
                                                <h4 className="font-black text-sm sm:text-base text-stone-950 leading-snug">{currentFriend.title} ({currentFriend.year})</h4>
                                                <span className="text-[10px] font-black text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
                                                    ★ {currentFriend.rating}
                                                </span>
                                            </div>
                                            <div className="hidden sm:block p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs">
                                                <div className="text-[10px] font-black text-amber-900 uppercase mb-0.5">
                                                    {currentFriend.tag}
                                                </div>
                                                <p className="text-stone-800 italic font-medium leading-relaxed">
                                                    "{currentFriend.note}"
                                                </p>
                                            </div>
                                            <div className="sm:hidden text-[11px] font-bold text-emerald-800">
                                                {currentFriend.hitRate} • {currentFriend.history}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="sm:hidden p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs">
                                        <div className="text-[10px] font-black text-amber-900 uppercase mb-0.5">
                                            {currentFriend.tag}
                                        </div>
                                        <p className="text-stone-800 italic font-medium leading-relaxed">
                                            "{currentFriend.note}"
                                        </p>
                                    </div>

                                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <img src={currentFriend.avatarUrl} alt="" className="w-5 h-5 rounded-full object-cover ring-1 ring-amber-300 shrink-0" />
                                            <span className="text-xs font-bold text-stone-800 truncate">From @{currentFriend.username}</span>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setWatchlistSaved(prev => ({ ...prev, [suggestedFriend]: !prev[suggestedFriend] }));
                                                setCheerNotice(`Saved to your watchlist!`);
                                                setTimeout(() => setCheerNotice(null), 2000);
                                            }}
                                            className={`!min-h-0 !min-w-0 px-3 py-1.5 rounded-xl text-xs font-black transition-all border whitespace-nowrap shrink-0 cursor-pointer ${watchlistSaved[suggestedFriend] ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-stone-900 text-white border-stone-900 hover:bg-stone-800'}`}
                                        >
                                            {watchlistSaved[suggestedFriend] ? '✓ Saved' : '+ Watchlist'}
                                        </button>
                                    </div>
                                </div>

                                {cheerNotice && (
                                    <div className="p-2.5 bg-amber-100 text-amber-950 font-black text-xs text-center rounded-xl border border-amber-300 animate-pulse">
                                        {cheerNotice}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* ── STEP 4: Cinematic Stacks — Reorderable Rankings ── */}
                    <div
                        ref={stepRefs[3]}
                        className={`transition-all duration-700 ease-out p-4 sm:p-8 lg:p-10 rounded-3xl sm:rounded-[36px] bg-white border border-amber-300/80 shadow-[0_12px_40px_rgba(255,183,0,0.08)] ${activeStoryStep === 3 ? 'ring-2 ring-amber-400/50 lg:scale-[1.01]' : 'opacity-90 lg:opacity-85'}`}
                    >
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-center">
                            {/* Narrative Column */}
                            <div className="lg:col-span-5 text-left space-y-3 sm:space-y-4">
                                <span className="text-[11px] sm:text-xs font-black text-amber-900 uppercase tracking-widest bg-amber-100 px-3 py-1 rounded-full inline-block">
                                    Step 04 • Curated Rankings
                                </span>
                                <h3 className="text-xl sm:text-3xl font-black text-stone-950 tracking-tight">
                                    Cinematic Stacks: Your Living Film Canon
                                </h3>
                                <p className="text-sm text-stone-700 font-medium leading-relaxed">
                                    Rankings shouldn't be rigid numbers. Cinematic Stacks let you organize movies into living themes: rank films that shifted your worldview, comfort watches, or mind-bending masterpieces with live reordering.
                                </p>

                                <div className="space-y-2 pt-1 sm:pt-2">
                                    <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">check_circle</span>
                                        <span>Click ▲ / ▼ to reorder films on the fly</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">check_circle</span>
                                        <span>Personal reflection attached to each rank</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">check_circle</span>
                                        <span>Publicly shareable profile collections</span>
                                    </div>
                                </div>
                            </div>

                            {/* Working Interactive Component Column */}
                            <div className="lg:col-span-7 bg-[#FFF9F0] p-4 sm:p-6 lg:p-8 rounded-2xl sm:rounded-3xl border border-amber-300/80 text-left space-y-4 min-w-0">
                                {/* Stack Theme Toggle */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-amber-200">
                                    <span className="text-xs font-black text-stone-800 uppercase tracking-wider">
                                        Stack Theme:
                                    </span>
                                    <div className="flex flex-wrap gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => setStackTheme('worldview')}
                                            className={`!min-h-0 !min-w-0 px-3 py-1.5 rounded-xl text-xs font-black transition-all border whitespace-nowrap cursor-pointer ${stackTheme === 'worldview' ? 'bg-[#ffb700] text-stone-950 border-amber-400' : 'bg-white text-stone-700 border-stone-200'}`}
                                        >
                                            Worldview Shifters
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setStackTheme('comfort')}
                                            className={`!min-h-0 !min-w-0 px-3 py-1.5 rounded-xl text-xs font-black transition-all border whitespace-nowrap cursor-pointer ${stackTheme === 'comfort' ? 'bg-[#ffb700] text-stone-950 border-amber-400' : 'bg-white text-stone-700 border-stone-200'}`}
                                        >
                                            Soul Comforts
                                        </button>
                                    </div>
                                </div>

                                {/* Stack List Items */}
                                <div className="space-y-2.5">
                                    {activeStack.map((item, idx) => (
                                        <div
                                            key={item.id}
                                            className={`bg-white p-3 sm:p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-2.5 sm:gap-3 ${idx === 0 ? 'border-amber-400 ring-2 ring-amber-300/40 shadow-xs' : 'border-stone-200'}`}
                                        >
                                            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                                                <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs shrink-0 ${idx === 0 ? 'bg-[#ffb700] text-stone-950' : 'bg-stone-100 text-stone-700'}`}>
                                                    #{idx + 1}
                                                </div>
                                                <div className="w-9 h-[52px] rounded-md overflow-hidden bg-stone-900 shrink-0">
                                                    <img src={`${TMDB_IMG}/w92${item.poster}`} alt={item.title} className="w-full h-full object-cover" />
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <h5 className="font-black text-xs sm:text-sm text-stone-950 truncate">{item.title} ({item.year})</h5>
                                                    <p className="text-[11px] text-stone-600 line-clamp-1 italic mt-0.5">"{item.reflection}"</p>
                                                </div>
                                            </div>

                                            {/* Reorder Buttons */}
                                            <div className="flex flex-col gap-1 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => moveStackItem(idx, -1)}
                                                    disabled={idx === 0}
                                                    className={`!min-h-0 !min-w-0 w-7 h-7 rounded flex items-center justify-center text-[10px] font-black border cursor-pointer ${idx === 0 ? 'text-stone-300 border-stone-200 cursor-not-allowed' : 'bg-white text-stone-950 border-amber-300 hover:bg-[#ffb700]'}`}
                                                    aria-label={`Move ${item.title} up`}
                                                >
                                                    ▲
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => moveStackItem(idx, 1)}
                                                    disabled={idx === activeStack.length - 1}
                                                    className={`!min-h-0 !min-w-0 w-7 h-7 rounded flex items-center justify-center text-[10px] font-black border cursor-pointer ${idx === activeStack.length - 1 ? 'text-stone-300 border-stone-200 cursor-not-allowed' : 'bg-white text-stone-950 border-amber-300 hover:bg-[#ffb700]'}`}
                                                    aria-label={`Move ${item.title} down`}
                                                >
                                                    ▼
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ── STEP 5: MindLens™ — Taste Profile Analytics ── */}
                    <div
                        ref={stepRefs[4]}
                        className={`transition-all duration-700 ease-out p-4 sm:p-8 lg:p-10 rounded-3xl sm:rounded-[36px] bg-white border border-amber-300/80 shadow-[0_12px_40px_rgba(255,183,0,0.08)] ${activeStoryStep === 4 ? 'ring-2 ring-amber-400/50 lg:scale-[1.01]' : 'opacity-90 lg:opacity-85'}`}
                    >
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-center">
                            {/* Narrative Column */}
                            <div className="lg:col-span-5 text-left space-y-3 sm:space-y-4">
                                <span className="text-[11px] sm:text-xs font-black text-amber-900 uppercase tracking-widest bg-amber-100 px-3 py-1 rounded-full inline-block">
                                    Step 05 • Cinephile Taste DNA
                                </span>
                                <h3 className="text-xl sm:text-3xl font-black text-stone-950 tracking-tight">
                                    MindLens™: Discover What Moves Your Soul
                                </h3>
                                <p className="text-sm text-stone-700 font-medium leading-relaxed">
                                    MindLens maps the emotional spectrum of your watch history. It reveals your cinephile archetype, dominant moods, and taste resonance across existential depth, visual artistry, and atmospheric immersion.
                                </p>

                                <div className="space-y-2 pt-1 sm:pt-2">
                                    <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">check_circle</span>
                                        <span>Multi-dimensional taste radar chart</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">check_circle</span>
                                        <span>Cinephile archetype & mood spectrum</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">check_circle</span>
                                        <span>Compare taste resonance with friends</span>
                                    </div>
                                </div>
                            </div>

                            {/* Working Interactive Component Column */}
                            <div className="lg:col-span-7 bg-[#FFF9F0] p-4 sm:p-6 lg:p-8 rounded-2xl sm:rounded-3xl border border-amber-300/80 text-left space-y-4 sm:space-y-5 min-w-0">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-amber-200">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span className="text-2xl shrink-0">{currentMindLens.icon}</span>
                                        <div className="min-w-0">
                                            <h4 className="font-black text-sm text-stone-950 truncate">{currentMindLens.persona}</h4>
                                            <span className="text-[11px] font-bold text-emerald-800 block leading-snug">{currentMindLens.status}</span>
                                        </div>
                                    </div>

                                    {/* Mood Switcher */}
                                    <div className="flex flex-wrap gap-1.5 shrink-0">
                                        {(['existential', 'comfort', 'dopamine'] as const).map(m => (
                                            <button
                                                key={m}
                                                type="button"
                                                onClick={() => setMindLensMood(m)}
                                                className={`!min-h-0 !min-w-0 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-black transition-all capitalize border whitespace-nowrap cursor-pointer ${mindLensMood === m ? 'bg-[#ffb700] text-stone-950 border-amber-400' : 'bg-white text-stone-700 border-stone-200'}`}
                                            >
                                                {m === 'existential' ? 'Cosmic' : m === 'comfort' ? 'Comfort' : 'Adrenaline'}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <p className="text-xs text-stone-700 font-medium leading-relaxed bg-white p-3 rounded-2xl border border-amber-200">
                                    {currentMindLens.summary}
                                </p>

                                {/* Trait Meters */}
                                <div className="space-y-2.5">
                                    {currentMindLens.traits.map((t, idx) => (
                                        <div key={idx}>
                                            <div className="flex justify-between text-xs font-bold text-stone-800 mb-1">
                                                <span>{t.name}</span>
                                                <span>{t.val}%</span>
                                            </div>
                                            <div className="h-2 w-full bg-stone-200 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-amber-500 rounded-full transition-all duration-500"
                                                    style={{ width: `${t.val}%` }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Shaping Titles */}
                                <div className="pt-1 flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[10px] font-black text-stone-500 uppercase">Top Anchors:</span>
                                    {currentMindLens.topPicks.map((pick, i) => (
                                        <span key={i} className="text-xs font-bold text-stone-800 bg-white px-2.5 py-0.5 rounded-lg border border-amber-300/80 whitespace-nowrap">
                                            🎬 {pick}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                </div>
            </section>

            {/* ── 4. Native Mobile Experience & Theater Mode ───────── */}
            <section id="mobile" className="py-12 sm:py-20 md:py-24 px-3.5 sm:px-6 md:px-8 max-w-7xl mx-auto">
                <div className="bg-gradient-to-r from-stone-950 via-stone-900 to-stone-950 text-white rounded-3xl sm:rounded-[40px] p-5 sm:p-12 md:p-16 border border-amber-400/40 shadow-2xl relative overflow-hidden text-left">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 items-center relative z-10">
                        {/* Narrative & Highlights */}
                        <div className="lg:col-span-7 space-y-5 sm:space-y-6">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="bg-white/15 text-white border border-white/20 text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-md flex items-center gap-1.5 shadow-xs">
                                    <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                                        <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.61-.75 1.04-1.8 1.01-2.87-.93.04-2.02.63-2.66 1.38-.56.65-.99 1.7-0.88 2.73.99.08 2.02-.53 2.53-1.24z"/>
                                    </svg>
                                    <span>Apple iOS & TestFlight</span>
                                </span>
                                <a
                                    href={GOOGLE_PLAY_URL}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-md flex items-center gap-1.5 shadow-xs transition-colors"
                                >
                                    <span className="material-symbols-outlined text-[13px]">android</span>
                                    <span>Google Play • Live</span>
                                </a>
                            </div>

                            <h3 className="text-2xl sm:text-4xl md:text-5xl font-black text-white tracking-tight leading-tight">
                                Built for the Theater Seat.<br />
                                <span className="text-[#ffb700]">Works Even With Zero Bars.</span>
                            </h3>

                            <p className="text-stone-300 text-sm sm:text-base font-medium leading-relaxed max-w-2xl">
                                Never forget to log a film on the ride home. WatchersHive Mobile is built with an offline SQLite engine. Rate, review, and log episodes straight from the dark auditorium—the app buffers your actions and syncs silently the moment you walk outside.
                            </p>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 sm:pt-2">
                                <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5 sm:p-4">
                                    <span className="material-symbols-outlined text-amber-400 text-2xl mb-1">wifi_off</span>
                                    <h5 className="font-black text-xs text-white uppercase tracking-wider">Zero-Bar Sync</h5>
                                    <p className="text-[11px] text-stone-400 mt-1">Local SQLite queuing logs ratings offline in theaters.</p>
                                </div>
                                <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5 sm:p-4">
                                    <span className="material-symbols-outlined text-amber-400 text-2xl mb-1">vibration</span>
                                    <h5 className="font-black text-xs text-white uppercase tracking-wider">Tactile Haptics</h5>
                                    <p className="text-[11px] text-stone-400 mt-1">Silky 120Hz ProMotion with satisfying rating clicks.</p>
                                </div>
                                <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5 sm:p-4">
                                    <span className="material-symbols-outlined text-amber-400 text-2xl mb-1">qr_code_scanner</span>
                                    <h5 className="font-black text-xs text-white uppercase tracking-wider">QR Honey Connect</h5>
                                    <p className="text-[11px] text-stone-400 mt-1">Instant friend follow and taste comparison.</p>
                                </div>
                            </div>

                            {/* Download Buttons */}
                            <div className="pt-2 sm:pt-4 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
                                <a
                                    href={IOS_STORE_URL}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="bg-[#ffb700] hover:bg-amber-400 text-stone-950 font-black text-xs px-6 py-4 rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm text-center"
                                >
                                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                                        <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.61-.75 1.04-1.8 1.01-2.87-.93.04-2.02.63-2.66 1.38-.56.65-.99 1.7-0.88 2.73.99.08 2.02-.53 2.53-1.24z"/>
                                    </svg>
                                    <span>Download on App Store</span>
                                </a>
                                <a
                                    href={GOOGLE_PLAY_URL}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="bg-[#ffb700] hover:bg-amber-400 text-stone-950 font-black text-xs px-6 py-4 rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm text-center"
                                >
                                    <span className="material-symbols-outlined text-[18px]">android</span>
                                    <span>Get it on Google Play</span>
                                </a>
                                <Link
                                    to="/watch-hive/support"
                                    className="bg-white/10 hover:bg-white/20 text-white font-extrabold text-xs px-5 py-4 rounded-xl border border-white/20 transition-all flex items-center justify-center gap-2 text-center"
                                >
                                    <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                                        <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.61-.75 1.04-1.8 1.01-2.87-.93.04-2.02.63-2.66 1.38-.56.65-.99 1.7-0.88 2.73.99.08 2.02-.53 2.53-1.24z"/>
                                    </svg>
                                    <span>iOS Early Access (Coming Soon)</span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={handleInstallClick}
                                    className="bg-white/10 hover:bg-white/20 text-white font-extrabold text-xs px-5 py-4 rounded-xl border border-white/20 transition-all flex items-center justify-center gap-2 text-center cursor-pointer"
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

                        {/* Phone Mockup */}
                        <div className="lg:col-span-5 flex justify-center">
                            <div className="w-60 sm:w-72 aspect-[9/18.5] bg-stone-900 rounded-[40px] sm:rounded-[44px] p-3 border-4 border-amber-400/40 shadow-2xl relative flex flex-col justify-between overflow-hidden">
                                <div className="w-24 h-4 bg-black rounded-full mx-auto mb-3 shrink-0" />
                                
                                <div className="flex-1 bg-[#FFF9F0] rounded-[28px] sm:rounded-[32px] p-3.5 text-stone-900 flex flex-col justify-between overflow-hidden text-left">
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
                                        <div className="mt-2.5 space-y-1.5">
                                            <div className="flex flex-wrap gap-1">
                                                <span className="text-[9px] font-bold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">#IMAX</span>
                                                <span className="text-[9px] font-bold bg-stone-100 text-stone-700 px-1.5 py-0.5 rounded">@maya</span>
                                            </div>
                                            <p className="text-[10px] leading-snug text-stone-700 bg-white p-2 rounded-xl border border-amber-200/80">
                                                &ldquo;Queued offline in Theater 7 — synced right outside.&rdquo;
                                            </p>
                                        </div>
                                    </div>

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

            {/* ── 5. Clean, Professional Footer ───────────────────── */}
            <footer className="bg-white border-t border-amber-300/60 py-10 sm:py-12 px-4 sm:px-6 md:px-8 text-center md:text-left">
                <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-5 sm:gap-6">
                    <div className="flex items-center gap-3 text-left">
                        <div className="w-8 h-8 rounded-xl bg-[#FFF9F0] border border-amber-300 p-1 flex items-center justify-center shrink-0">
                            <img src={whLogo} alt="WatchersHive" className="w-full h-full object-contain" />
                        </div>
                        <div>
                            <span className="font-black text-stone-950 text-lg tracking-tight block">WatchersHive</span>
                            <span className="text-[10px] font-black text-amber-900 uppercase tracking-wider">A Community of Watchers</span>
                        </div>
                    </div>

                    <p className="text-xs font-medium text-stone-600 text-center md:text-left max-w-md leading-relaxed">
                        © 2026 WatchersHive. Crafted for true cinephiles worldwide. Non-commercial & ad-free. This product uses the TMDB API but is not endorsed or certified by TMDB.
                    </p>

                    <div className="flex flex-wrap items-center justify-center md:justify-end gap-x-5 gap-y-2 text-xs font-black text-stone-800">
                        <Link to="/watch-hive/login" className="!min-h-0 !min-w-0 py-1 hover:text-amber-700 transition-colors whitespace-nowrap">Sign In</Link>
                        <Link to="/watch-hive/signup" className="!min-h-0 !min-w-0 py-1 hover:text-amber-700 transition-colors whitespace-nowrap">Sign Up</Link>
                        <Link to="/watch-hive/support" className="!min-h-0 !min-w-0 py-1 hover:text-amber-700 transition-colors whitespace-nowrap">Support</Link>
                        <Link to="/watch-hive/privacy" className="!min-h-0 !min-w-0 py-1 hover:text-amber-700 transition-colors whitespace-nowrap">Privacy Policy</Link>
                        <Link to="/watch-hive/terms" className="!min-h-0 !min-w-0 py-1 hover:text-amber-700 transition-colors whitespace-nowrap">Terms of Service</Link>
                        <button
                            type="button"
                            onClick={() => setIsLegalModalOpen(true)}
                            className="!min-h-0 !min-w-0 py-1 hover:text-amber-700 transition-colors cursor-pointer whitespace-nowrap"
                        >
                            Legal Disclaimer
                        </button>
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
