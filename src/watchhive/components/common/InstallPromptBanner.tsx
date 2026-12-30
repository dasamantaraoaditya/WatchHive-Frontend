import React, { useState, useEffect } from 'react';
import { showInstallPrompt, isInstallPromptReady } from '../../../serviceWorkerRegistration';
import { ANDROID_STORE_URL, IOS_TESTFLIGHT_URL } from '../../utils/seo';
import whLogo from '../../assets/images/watchhive-logo.png';
import { openNativeApp } from '../../utils/appReachability';
import './InstallPromptBanner.css';

const DISMISS_KEY = 'watchhive-pwa-dismissed-at';
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export const InstallPromptBanner: React.FC = () => {
    const bannerRef = React.useRef<HTMLElement | null>(null);
    const [isInstallReady, setIsInstallReady] = useState(false);
    const [isInstalled, setIsInstalled] = useState(false);
    const [isDismissed, setIsDismissed] = useState(false);
    const [showMediumModal, setShowMediumModal] = useState(false);
    const [showPwaSteps, setShowPwaSteps] = useState(false);

    // Platform detection
    const userAgent = typeof window !== 'undefined' ? window.navigator.userAgent : '';
    const isIOS = /iPhone|iPad|iPod/i.test(userAgent);
    const isAndroid = /Android/i.test(userAgent);
    const isMobile = isIOS || isAndroid;

    // Check if running in standalone mode (already installed PWA or native webview)
    const isRunningAsApp = typeof window !== 'undefined' && (
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );

    useEffect(() => {
        try {
            if (localStorage.getItem('watchhive-install-dismissed') === 'true') {
                setIsDismissed(true);
            }
            const dismissedAtStr = localStorage.getItem(DISMISS_KEY);
            if (dismissedAtStr) {
                const dismissedAt = parseInt(dismissedAtStr, 10);
                if (Date.now() - dismissedAt < DISMISS_COOLDOWN_MS) {
                    setIsDismissed(true);
                }
            }
        } catch (_) {}

        setIsInstallReady(isInstallPromptReady());

        const handlePromptReady = () => setIsInstallReady(true);
        const handlePromptConsumed = () => setIsInstallReady(false);
        const handleAppInstalled = () => {
            setIsInstalled(true);
            setIsInstallReady(false);
            setShowMediumModal(false);
        };

        window.addEventListener('watchhive:install-prompt-ready', handlePromptReady);
        window.addEventListener('watchhive:install-prompt-consumed', handlePromptConsumed);
        window.addEventListener('watchhive:app-installed', handleAppInstalled);
        window.addEventListener('beforeinstallprompt', handlePromptReady);

        return () => {
            window.removeEventListener('watchhive:install-prompt-ready', handlePromptReady);
            window.removeEventListener('watchhive:install-prompt-consumed', handlePromptConsumed);
            window.removeEventListener('watchhive:app-installed', handleAppInstalled);
            window.removeEventListener('beforeinstallprompt', handlePromptReady);
        };
    }, []);

    // Close modal cleanly with Escape
    useEffect(() => {
        if (!showMediumModal) {
            setShowPwaSteps(false);
            return;
        }
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setShowMediumModal(false);
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [showMediumModal]);

    // Keep --wh-install-banner-h CSS custom property synced with actual banner height
    const shouldHideBanner = isRunningAsApp || isInstalled || isDismissed;
    useEffect(() => {
        if (typeof document === 'undefined') return;
        const root = document.documentElement;
        if (shouldHideBanner || !bannerRef.current) {
            root.style.setProperty('--wh-install-banner-h', '0px');
            return;
        }
        const updateHeight = () => {
            const h = bannerRef.current?.getBoundingClientRect().height ?? 0;
            root.style.setProperty('--wh-install-banner-h', `${Math.ceil(h)}px`);
        };
        updateHeight();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateHeight) : null;
        ro?.observe(bannerRef.current);
        return () => {
            ro?.disconnect();
            root.style.setProperty('--wh-install-banner-h', '0px');
        };
    }, [shouldHideBanner]);

    if (shouldHideBanner) {
        return null;
    }

    const handleDismiss = () => {
        setIsDismissed(true);
        try {
            localStorage.setItem('watchhive-install-dismissed', 'true');
            localStorage.setItem(DISMISS_KEY, Date.now().toString());
        } catch (_) {}
    };

    const handleOpenNativeApp = () => {
        const fullPath = window.location.pathname + window.location.search + window.location.hash;
        openNativeApp({
            rawPath: fullPath,
            isAndroid,
            isIOS,
            fallbackToStore: true,
        });
    };

    const handleTriggerPwaInstall = async () => {
        if (isInstallPromptReady()) {
            const outcome = await showInstallPrompt();
            if (outcome === 'accepted') {
                setIsInstalled(true);
                setShowMediumModal(false);
                return;
            }
        }
        setShowPwaSteps(true);
    };

    return (
        <>
            {/* Top Smart App Banner — Lets users choose Android, iOS Beta, or Web PWA */}
            <aside
                ref={bannerRef}
                className="wh-top-install-banner"
                role="region"
                aria-label="Install WatchersHive App"
            >
                <div className="wh-top-install-content">
                    <button
                        type="button"
                        className="wh-top-install-dismiss"
                        onClick={handleDismiss}
                        aria-label="Dismiss install banner"
                        title="Dismiss"
                    >
                        ✕
                    </button>
                    <img
                        src={whLogo}
                        alt="WatchersHive Logo"
                        className="wh-top-install-logo"
                    />
                    <div className="wh-top-install-text">
                        <span className="wh-top-install-title">WatchersHive</span>
                        <span className="wh-top-install-subtitle">
                            {isAndroid
                                ? 'Google Play • iOS Beta • Web App'
                                : isIOS
                                    ? 'iOS TestFlight • Android • Web App'
                                    : 'Android • iOS TestFlight • Instant Web App'}
                        </span>
                    </div>
                </div>

                <div className="wh-top-install-actions">
                    {isAndroid && (
                        <a
                            href={ANDROID_STORE_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="wh-top-store-link-btn"
                        >
                            Play Store
                        </a>
                    )}
                    {isIOS && (
                        <a
                            href={IOS_TESTFLIGHT_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="wh-top-store-link-btn"
                        >
                            TestFlight
                        </a>
                    )}
                    {!isMobile && (
                        <>
                            <a
                                href={ANDROID_STORE_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="wh-top-store-link-btn hidden sm:inline-flex"
                            >
                                Google Play
                            </a>
                            <a
                                href={IOS_TESTFLIGHT_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="wh-top-store-link-btn hidden md:inline-flex"
                            >
                                iOS TestFlight
                            </a>
                        </>
                    )}
                    <button
                        type="button"
                        className="wh-top-install-btn"
                        onClick={() => setShowMediumModal(true)}
                    >
                        <svg
                            className="w-3.5 h-3.5 mr-0.5 inline-block"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2.5}
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                            />
                        </svg>
                        Get App
                    </button>
                </div>
            </aside>

            {/* Choose Platform / Install Medium Dialog */}
            {showMediumModal && (
                <div
                    className="wh-install-popup-backdrop"
                    onClick={() => setShowMediumModal(false)}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="wh-install-popup-title"
                >
                    <div
                        className="wh-install-popup-card"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="wh-install-popup-header">
                            <div className="wh-install-popup-header-info">
                                <img
                                    src={whLogo}
                                    alt="WatchersHive Logo"
                                    className="wh-install-popup-header-logo"
                                />
                                <div>
                                    <h3
                                        id="wh-install-popup-title"
                                        className="wh-install-popup-header-title"
                                    >
                                        Get WatchersHive
                                    </h3>
                                    <p className="wh-install-popup-header-subtitle">
                                        Choose your preferred app experience
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="wh-install-popup-close"
                                onClick={() => setShowMediumModal(false)}
                                aria-label="Close"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="wh-install-popup-body">
                            <div className="wh-install-medium-list">
                                {/* 1. Android — Google Play */}
                                <a
                                    href={ANDROID_STORE_URL}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`wh-install-medium-option ${isAndroid ? 'wh-install-medium-option--recommended' : ''}`}
                                >
                                    <div className="wh-install-medium-icon wh-install-medium-icon--android">
                                        <span className="material-symbols-outlined">android</span>
                                    </div>
                                    <div className="wh-install-medium-meta">
                                        <div className="wh-install-medium-title-row">
                                            <span className="wh-install-medium-title">Android App</span>
                                            <span className="wh-install-medium-badge wh-install-medium-badge--gold">
                                                Google Play
                                            </span>
                                        </div>
                                        <span className="wh-install-medium-desc">
                                            Official Play Store app with offline queue &amp; push alerts
                                        </span>
                                    </div>
                                    <span className="material-symbols-outlined wh-install-medium-arrow">open_in_new</span>
                                </a>

                                {/* 2. iOS — TestFlight Beta */}
                                <a
                                    href={IOS_TESTFLIGHT_URL}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`wh-install-medium-option ${isIOS ? 'wh-install-medium-option--recommended' : ''}`}
                                >
                                    <div className="wh-install-medium-icon wh-install-medium-icon--ios">
                                        <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                                            <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.61-.75 1.04-1.8 1.01-2.87-.93.04-2.02.63-2.66 1.38-.56.65-.99 1.7-0.88 2.73.99.08 2.02-.53 2.53-1.24z" />
                                        </svg>
                                    </div>
                                    <div className="wh-install-medium-meta">
                                        <div className="wh-install-medium-title-row">
                                            <span className="wh-install-medium-title">iOS App</span>
                                            <span className="wh-install-medium-badge wh-install-medium-badge--cream">
                                                TestFlight Beta
                                            </span>
                                        </div>
                                        <span className="wh-install-medium-desc">
                                            Join our public iPhone &amp; iPad beta invite via TestFlight
                                        </span>
                                    </div>
                                    <span className="material-symbols-outlined wh-install-medium-arrow">open_in_new</span>
                                </a>

                                {/* 3. Web App (PWA) */}
                                <button
                                    type="button"
                                    onClick={handleTriggerPwaInstall}
                                    className="wh-install-medium-option wh-install-medium-option--button"
                                >
                                    <div className="wh-install-medium-icon wh-install-medium-icon--pwa">
                                        <span className="material-symbols-outlined">install_desktop</span>
                                    </div>
                                    <div className="wh-install-medium-meta">
                                        <div className="wh-install-medium-title-row">
                                            <span className="wh-install-medium-title">Instant Web App</span>
                                            <span className="wh-install-medium-badge wh-install-medium-badge--cream">
                                                PWA
                                            </span>
                                        </div>
                                        <span className="wh-install-medium-desc">
                                            {isInstallReady
                                                ? 'Install directly from your browser in one tap'
                                                : 'Add to your Home Screen or desktop with no download'}
                                        </span>
                                    </div>
                                    <span className="material-symbols-outlined wh-install-medium-arrow">
                                        {showPwaSteps ? 'expand_less' : 'download'}
                                    </span>
                                </button>
                            </div>

                            {showPwaSteps && (
                                <div className="wh-install-pwa-steps">
                                    {isIOS ? (
                                        <>
                                            <div className="wh-install-step">
                                                <div className="wh-install-step-num">1</div>
                                                <div className="wh-install-step-text">
                                                    Tap the <strong>Share</strong> button in Safari&apos;s bottom toolbar.
                                                </div>
                                            </div>
                                            <div className="wh-install-step">
                                                <div className="wh-install-step-num">2</div>
                                                <div className="wh-install-step-text">
                                                    Select <strong>&apos;Add to Home Screen&apos;</strong> and tap <strong>&apos;Add&apos;</strong>.
                                                </div>
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <div className="wh-install-step">
                                                <div className="wh-install-step-num">1</div>
                                                <div className="wh-install-step-text">
                                                    Open your browser menu <strong>(⋮)</strong> or click the <strong>Install (⊕)</strong> icon in the address bar.
                                                </div>
                                            </div>
                                            <div className="wh-install-step">
                                                <div className="wh-install-step-num">2</div>
                                                <div className="wh-install-step-text">
                                                    Choose <strong>&apos;Install WatchersHive&apos;</strong> or <strong>&apos;Add to Home screen&apos;</strong>.
                                                </div>
                                            </div>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="wh-install-popup-footer">
                            {isMobile && (
                                <button
                                    type="button"
                                    className="wh-install-popup-open-btn"
                                    onClick={() => {
                                        setShowMediumModal(false);
                                        handleOpenNativeApp();
                                    }}
                                >
                                    Already have the app? Open in WatchersHive
                                </button>
                            )}
                            <button
                                type="button"
                                className="wh-install-popup-confirm-btn"
                                onClick={() => setShowMediumModal(false)}
                            >
                                Continue in Browser
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};
