import React, { useEffect } from 'react';
import { PageLayout } from '../components/layout';
import { useSeoMeta } from '../utils/seo';

export const PrivacyPolicyPage: React.FC = () => {
    useSeoMeta({
        title: 'Privacy Policy — WatchersHive',
        description:
            'Read how WatchersHive protects your watch history, MindLens metrics, and account visibility controls across Web, iOS, and Android.',
        canonicalPath: '/watch-hive/privacy',
    }, []);
    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    return (
        <PageLayout maxWidth="3xl" className="font-sans">
            <div className="bg-white border border-black/5 rounded-[40px] p-8 md:p-12 shadow-sm animate-slide-up">
                <header className="mb-12">
                    <h1 className="text-4xl font-black text-[#2D2926] tracking-tighter mb-4">Privacy Policy</h1>
                    <div className="inline-flex items-center gap-2 bg-[#ffb700]/10 text-[#ffb700] px-4 py-1.5 rounded-full border border-[#ffb700]/20">
                        <span className="material-symbols-outlined text-sm font-black">update</span>
                        <span className="text-[10px] font-black uppercase tracking-widest">Last Updated: June 2, 2026</span>
                    </div>
                </header>

                <div className="space-y-12 text-slate-600 leading-relaxed">
                    <section>
                        <h2 className="text-xl font-black text-slate-900 mb-4 flex items-center gap-3">
                            <span className="w-8 h-8 rounded-lg bg-[#ffb700]/10 text-[#ffb700] flex items-center justify-center text-sm">1</span>
                            Introduction
                        </h2>
                        <p className="font-medium">
                            Welcome to WatchersHive. We respect your privacy and are committed to protecting your personal data.
                            This privacy policy will inform you about how we look after your personal data when you visit our website,
                            use our offline-capable standalone Progressive Web Application (PWA), and engage with other members of the hive.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-xl font-black text-slate-900 mb-4 flex items-center gap-3">
                            <span className="w-8 h-8 rounded-lg bg-[#ffb700]/10 text-[#ffb700] flex items-center justify-center text-sm">2</span>
                            The Data We Collect
                        </h2>
                        <p className="mb-4 font-medium">
                            We may collect, use, store and transfer different kinds of personal data about you which we have grouped together as follows:
                        </p>
                        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {[
                                { label: 'Identity Data', desc: 'Username, display name, and custom profile avatar.' },
                                { label: 'Contact Data', desc: 'Email address.' },
                                { label: 'Technical Data', desc: 'IP address, login data, browser type, and standalone PWA state.' },
                                { label: 'Profile Data', desc: 'Watch history, custom ratings, reviews, cinematic stacks, and likes.' },
                                { label: 'Psychology Metrics', desc: 'MindLens mood and atmosphere attributes correlating to your watch patterns.' }
                            ].map((item, i) => (
                                <li key={i} className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                                    <div className="text-xs font-black text-slate-900 uppercase tracking-widest mb-1">{item.label}</div>
                                    <div className="text-[13px] font-medium text-slate-500">{item.desc}</div>
                                </li>
                            ))}
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-xl font-black text-slate-900 mb-4 flex items-center gap-3">
                            <span className="w-8 h-8 rounded-lg bg-[#ffb700]/10 text-[#ffb700] flex items-center justify-center text-sm">3</span>
                            Core Feature Analytics & MindLens
                        </h2>
                        <p className="font-medium mb-3">
                            WatchersHive processes your cinematic logs to formulate the **MindLens Psychological Profile**:
                        </p>
                        <div className="p-5 rounded-2xl bg-[#FFF9F0] border border-[#ffb700]/20 text-slate-700">
                            <div className="flex gap-3 mb-2.5">
                                <span className="material-symbols-outlined text-[#ffb700]">psychology</span>
                                <h3 className="font-bold text-[14px] text-slate-900">MindLens Computation</h3>
                            </div>
                            <p className="text-[13px] font-semibold leading-relaxed">
                                We utilize mood correlations, genre frequencies, and atmosphere ratings to construct visualization metrics. This analytical assessment is computed securely and used solely to build your dashboard graphics. We do **not** sell, rent, or distribute your MindLens datasets to advertisers or third-party marketing services.
                            </p>
                        </div>
                    </section>

                    <section>
                        <h2 className="text-xl font-black text-slate-900 mb-4 flex items-center gap-3">
                            <span className="w-8 h-8 rounded-lg bg-[#ffb700]/10 text-[#ffb700] flex items-center justify-center text-sm">4</span>
                            Swarm Feed & Social Visibility Controls
                        </h2>
                        <p className="font-medium mb-3">
                            Your rating updates, review logs, and cinematic stacks are shared on the community feed depending entirely on the **Privacy & Visibility level** you choose:
                        </p>
                        <div className="space-y-3">
                            {[
                                { title: 'Public Visiblity', desc: 'Any user of the hive can view your posts, reviews, ratings, and stacks, and buzz your entries.' },
                                { title: 'Followers Only Visiblity', desc: 'Only approved follower accounts can browse your entries page or view your activity on the Swarm Feed.' },
                                { title: 'Strict Private Visiblity', desc: 'Your watch history, MindLens profiles, and stacks are strictly visible only to you. Social features are completely restricted.' }
                            ].map((level, i) => (
                                <div key={i} className="flex gap-3.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                                    <span className="material-symbols-outlined text-[#ffb700] text-lg">visibility</span>
                                    <div className="text-left">
                                        <div className="text-xs font-black text-slate-900 uppercase tracking-widest">{level.title}</div>
                                        <div className="text-[12px] font-medium text-slate-500 mt-0.5">{level.desc}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section className="p-6 rounded-3xl bg-slate-900 text-white">
                        <h2 className="text-xl font-black mb-4 flex items-center gap-3">
                            <span className="material-symbols-outlined text-[#ffb700]">cloud_done</span>
                            PWA Local Cache & Offline Logging
                        </h2>
                        <p className="text-slate-400 font-semibold text-[13px] leading-relaxed">
                            To ensure high-resilience cataloging, our Progressive Web App (PWA) relies on client-side caching (IndexedDB/Local Storage). When you log a film offline, records are securely stored on your local device. Once a network connection is established, these records are synced automatically to our secure database servers.
                        </p>
                    </section>

                    <section className="p-6 rounded-3xl bg-slate-100 text-slate-700 border border-slate-200">
                        <h2 className="text-xl font-black mb-4 flex items-center gap-3 text-slate-900">
                            <span className="material-symbols-outlined text-[#ffb700]">google</span>
                            Google OAuth Integration
                        </h2>
                        <p className="font-semibold text-[13px] leading-relaxed text-slate-600">
                            WatchersHive allows you to sign in using your Google account. When you use Google OAuth, we receive
                            your email address, name, and profile picture from Google. We use this information only to create
                            and manage your WatchersHive account. We do not share this information with third parties for marketing purposes.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-xl font-black text-slate-900 mb-4 flex items-center gap-3">
                            <span className="w-8 h-8 rounded-lg bg-[#ffb700]/10 text-[#ffb700] flex items-center justify-center text-sm">7</span>
                            Data Security & Encryption
                        </h2>
                        <p className="font-medium">
                            We have put in place appropriate security measures to prevent your personal data from being accidentally lost,
                            used or accessed in an unauthorized way, altered or disclosed. All transfers are protected by standard Transport Layer Security (TLS) encryption protocols.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-xl font-black text-slate-900 mb-4 flex items-center gap-3">
                            <span className="w-8 h-8 rounded-lg bg-[#ffb700]/10 text-[#ffb700] flex items-center justify-center text-sm">8</span>
                            Your Legal Rights (GDPR & CCPA/CPRA)
                        </h2>
                        <p className="font-medium text-slate-600 mb-4">
                            Under the General Data Protection Regulation (EU/UK GDPR) and the California Consumer Privacy Act (CCPA/CPRA), you have enforceable statutory rights regarding your personal information:
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                                <h3 className="text-xs font-black text-slate-900 uppercase tracking-widest mb-1">Right to Access & Portability</h3>
                                <p className="text-[12px] font-medium text-slate-500">
                                    You can obtain a full JSON export of all your logged movies, episodes, ratings, and lists via the "Export Data" button in your profile settings at any time (GDPR Art. 15 & 20).
                                </p>
                            </div>
                            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                                <h3 className="text-xs font-black text-slate-900 uppercase tracking-widest mb-1">Right to Erasure ("To Be Forgotten")</h3>
                                <p className="text-[12px] font-medium text-slate-500">
                                    You can permanently delete your account and all associated records directly inside the app under Profile Danger Zone (GDPR Art. 17).
                                </p>
                            </div>
                            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                                <h3 className="text-xs font-black text-slate-900 uppercase tracking-widest mb-1">Right to Rectification</h3>
                                <p className="text-[12px] font-medium text-slate-500">
                                    You have full ability to correct or update your username, bio, avatar, and watch history records directly from your dashboard (GDPR Art. 16).
                                </p>
                            </div>
                            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                                <h3 className="text-xs font-black text-slate-900 uppercase tracking-widest mb-1">CCPA "Do Not Sell My Info"</h3>
                                <p className="text-[12px] font-medium text-slate-500">
                                    WatchersHive does <strong>NOT sell, rent, or commercialize</strong> your personal information or watch patterns to third-party data brokers or advertisers.
                                </p>
                            </div>
                        </div>
                    </section>

                    <section className="p-6 rounded-3xl bg-slate-50 border border-slate-200">
                        <h2 className="text-lg font-black text-slate-900 mb-2 flex items-center gap-2">
                            <span className="material-symbols-outlined text-[#ffb700] text-xl">child_care</span>
                            Children's Privacy Protection (COPPA & GDPR Minors)
                        </h2>
                        <p className="text-xs font-medium text-slate-600 leading-relaxed">
                            WatchersHive does not knowingly solicit or collect personal information from children under the age of 13 (or under 16 in certain EU member states). If we discover that a user under the legal age has registered an account without verified parental consent, we will promptly delete the account and associated data. If you believe a child has provided us with personal data, please contact us at <a href="mailto:watchershive@gmail.com" className="font-bold text-[#ffb700] hover:underline">watchershive@gmail.com</a>.
                        </p>
                    </section>

                    <section className="p-6 rounded-3xl bg-amber-50 border border-amber-200/60 text-slate-700">
                        <h2 className="text-xl font-black mb-3 flex items-center gap-3 text-slate-900">
                            <span className="material-symbols-outlined text-[#ffb700]">gavel</span>
                            Non-Commercial Notice & TMDb Attribution
                        </h2>
                        <p className="text-[13px] font-medium leading-relaxed mb-3">
                            <strong>Strict Non-Commercial Purpose:</strong> WatchersHive is an independent, non-commercial, fan-made social movie and TV tracking community application built strictly for educational, personal cataloging, and entertainment purposes. We generate zero revenue, display no advertisements, and charge no fees or subscriptions.
                        </p>
                        <p className="text-[13px] font-medium leading-relaxed mb-3">
                            <strong>TMDb API Attribution:</strong> This product uses the TMDB API but is not endorsed or certified by TMDB. All movie/TV metadata, titles, and promotional posters are queried via TMDb under standard developer terms.
                        </p>
                        <p className="text-[13px] font-medium leading-relaxed text-slate-500">
                            <strong>Intellectual Property:</strong> All trademarks, poster art, character names, and still imagery belong to their respective copyright holders under fair use and fair dealing doctrines.
                        </p>
                    </section>

                    <section className="pt-8 border-t border-slate-100">
                        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                            <div>
                                <h2 className="text-xl font-black text-slate-900 mb-1">Contact Us</h2>
                                <p className="text-[13px] font-medium text-slate-500">Have questions about your data? Reach out.</p>
                            </div>
                            <a href="mailto:watchershive@gmail.com" className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-900 px-6 py-3 rounded-2xl font-black text-xs transition-colors">
                                <span className="material-symbols-outlined text-sm">mail</span>
                                watchershive@gmail.com
                            </a>
                        </div>
                    </section>
                </div>

                <div className="mt-16 flex justify-center">
                    <button onClick={() => window.history.back()} className="inline-flex items-center gap-2 text-slate-400 hover:text-slate-900 font-black text-[10px] uppercase tracking-[0.2em] transition-colors">
                        <span className="material-symbols-outlined text-lg">arrow_back</span>
                        Go back to hive
                    </button>
                </div>
            </div>
        </PageLayout>
    );
};

export default PrivacyPolicyPage;
