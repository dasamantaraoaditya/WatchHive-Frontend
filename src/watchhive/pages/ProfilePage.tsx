import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, useUI } from '../contexts';
import { userService, dataService } from '../services';
import { FollowListModal, AddFriendsModal } from '../components/profile';
import { User, UpdateUserData } from '../types';
import { ProfileSkeleton, Skeleton } from '../components/common/Skeleton';
import { PageLayout } from '../components/layout';
import { ImportPreviewModal } from '../components/profile/ImportPreviewModal';
import { ExportFormat, ImportResult, ImportPreviewResult, AI_IMPORT_PROMPT } from '../services/data.service';
import { resolveAvatarUrl } from '../components/common/Avatar';
import { AvatarLightboxModal, ModalBeeOverlay, BadgeModal, StreakBadge, BeeSpinner } from '../components/common';
import { LegalDisclaimerModal } from '../components/legal/LegalDisclaimerModal';
import { WatchPreferencesModal } from '../components/onboarding/WatchPreferencesModal';

export const ProfilePage: React.FC = () => {
    const { user, updateUser, logout } = useAuth();
    const { setPageTitle, setPageIcon } = useUI();
    const navigate = useNavigate();

    useEffect(() => {
        setPageTitle('My Profile');
        setPageIcon('person');
    }, [setPageTitle, setPageIcon]);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const dataManagementRef = useRef<HTMLDivElement>(null);
    const [uploading, setUploading] = useState(false);
    const [avatarError, setAvatarError] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);
    const [stats, setStats] = useState<{ followersCount: number; followingCount: number } | null>(null);
    const [modalConfig, setModalConfig] = useState<{ isOpen: boolean; type: 'followers' | 'following' }>({ isOpen: false, type: 'followers' });
    const [privacyUpdating, setPrivacyUpdating] = useState(false);
    const [isAddFriendsModalOpen, setIsAddFriendsModalOpen] = useState(false);
    const [isLegalModalOpen, setIsLegalModalOpen] = useState(false);
    const [isPreferencesModalOpen, setIsPreferencesModalOpen] = useState(false);
    
    // Danger Zone / Account deletion state
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleteAcknowledged, setDeleteAcknowledged] = useState(false);
    const [deleteConfirmationText, setDeleteConfirmationText] = useState('');
    const [isDeleting, setIsDeleting] = useState(false);
    
    // Data export / import state
    const [dataActionTab, setDataActionTab] = useState<'import' | 'export'>('import');
    const [defaultToCurrentYear, setDefaultToCurrentYear] = useState(false);
    const [exportFormat, setExportFormat] = useState<ExportFormat>('json');
    const [includeEntries, setIncludeEntries] = useState(true);
    const [includeLists, setIncludeLists] = useState(true);
    const [dataLoading, setDataLoading] = useState(false);
    const [importResult, setImportResult] = useState<ImportResult | null>(null);
    const [previewData, setPreviewData] = useState<ImportPreviewResult | null>(null);
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [isCommittingImport, setIsCommittingImport] = useState(false);
    const [isExportingGdpr, setIsExportingGdpr] = useState(false);
    const [copiedPrompt, setCopiedPrompt] = useState(false);
    const importFileRef = useRef<HTMLInputElement>(null);

    const handleCopyAiPrompt = () => {
        navigator.clipboard.writeText(AI_IMPORT_PROMPT);
        setCopiedPrompt(true);
        setTimeout(() => setCopiedPrompt(false), 2000);
    };

    const [isProfileFetching, setIsProfileFetching] = useState(!user);

    // Actively hydrate fresh profile data on mount to ensure immediate loading without manual page refresh
    useEffect(() => {
        let isMounted = true;
        const fetchCurrentProfile = async () => {
            try {
                const freshUser = await userService.getMe();
                if (isMounted && freshUser) {
                    updateUser(freshUser);
                }
            } catch (err) {
                console.error('Failed to sync profile on mount:', err);
            } finally {
                if (isMounted) {
                    setIsProfileFetching(false);
                }
            }
        };

        fetchCurrentProfile();
        return () => {
            isMounted = false;
        };
    }, []);

    useEffect(() => {
        if (user?.id) {
            userService.getFollowStats(user.id).then(setStats).catch(console.error);
        }
    }, [user?.id]);

    const [isEditingBio, setIsEditingBio] = useState(false);
    const [bioText, setBioText] = useState(user?.bio || '');

    useEffect(() => {
        if (user) setBioText(user.bio || '');
    }, [user?.bio]);

    const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
    const [isBadgeModalOpen, setIsBadgeModalOpen] = useState(false);

    useEffect(() => {
        if (isDeleteModalOpen) {
            document.body.style.overflow = 'hidden';
            document.body.setAttribute('data-modal-open', 'true');
        } else {
            document.body.style.overflow = 'unset';
            document.body.removeAttribute('data-modal-open');
        }
        return () => {
            document.body.style.overflow = 'unset';
            document.body.removeAttribute('data-modal-open');
        };
    }, [isDeleteModalOpen]);

    if (!user && isProfileFetching) return <ProfileSkeleton />;

    if (!user) {
        return (
            <PageLayout maxWidth="5xl" className="font-sans text-slate-900 py-12 text-center">
                <div className="bg-white rounded-3xl p-8 border border-slate-200 max-w-md mx-auto shadow-sm">
                    <span className="material-symbols-outlined text-4xl text-[#ffb700] mb-3">person_off</span>
                    <h2 className="text-xl font-bold text-slate-800">Profile Not Found</h2>
                    <p className="text-sm text-slate-500 mt-2">We couldn't load your profile. Please try logging in again.</p>
                    <button
                        onClick={() => navigate('/watch-hive/login')}
                        className="mt-6 px-6 py-2.5 bg-[#ffb700] hover:bg-[#e6a500] text-[#2D2926] font-bold rounded-xl transition-all shadow-md"
                    >
                        Go to Login
                    </button>
                </div>
            </PageLayout>
        );
    }

    const handleUploadClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        fileInputRef.current?.click();
    };

    const handleSaveBio = async () => {
        if (bioText.length > 500) {
            setError('Bio must be less than 500 characters');
            return;
        }
        try {
            const updatedUser = await userService.updateUserData({ bio: bioText });
            updateUser(updatedUser);
            setIsEditingBio(false);
            setSuccessMsg('Bio updated successfully!');
            setTimeout(() => setSuccessMsg(null), 3000);
        } catch (err: any) {
            setError(err.message || 'Failed to update bio');
        }
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) { setError('Image must be smaller than 5 MB'); return; }
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        if (!allowedTypes.includes(file.type)) { setError('Only JPEG, PNG, WebP, and GIF images are allowed'); return; }

        setError(null);
        setSuccessMsg(null);
        setUploading(true);

        try {
            const updatedUser = await userService.uploadAvatar(file);
            setAvatarError(false);
            updateUser({ ...user, profilePictureUrl: updatedUser.profilePictureUrl });
            setSuccessMsg('Profile picture updated!');
            setTimeout(() => setSuccessMsg(null), 3000);
        } catch (err: any) {
            setError(err.message || 'Failed to upload image');
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const showSuccess = (msg: string) => { setSuccessMsg(msg); setTimeout(() => setSuccessMsg(null), 4000); };
    const showError   = (msg: string) => { setError(msg);      setTimeout(() => setError(null),      5000); };

    const handleExport = async () => {
        if (!includeEntries && !includeLists) { showError('Select at least one data type to export.'); return; }
        setDataLoading(true);
        try {
            await dataService.exportData({ includeEntries, includeLists, format: exportFormat });
            const what = [includeEntries && 'Entries', includeLists && 'Lists'].filter(Boolean).join(' & ');
            showSuccess(`${what} exported as ${exportFormat.toUpperCase()}!`);
        } catch (err: any) {
            showError(err?.response?.data?.error || err.message || 'Export failed');
        } finally {
            setDataLoading(false);
        }
    };

    const handleGdprExport = async () => {
        setIsExportingGdpr(true);
        try {
            const data = await userService.exportData();
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `watchhive-archive-${user?.username || 'user'}-${new Date().toISOString().split('T')[0]}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            showSuccess('Complete GDPR personal archive downloaded! 📦');
        } catch (err: any) {
            showError(err?.response?.data?.message || err.message || 'Failed to export data');
        } finally {
            setIsExportingGdpr(false);
        }
    };

    const handleImportFile = async (file: File | undefined) => {
        if (!file) return;
        setDataLoading(true);
        setImportResult(null);
        try {
            const preview = await dataService.previewImport(file, { defaultToCurrentYear });
            setPreviewData(preview);
            setIsPreviewOpen(true);
        } catch (err: any) {
            showError(err?.response?.data?.error || err.message || 'Failed to analyze file');
        } finally {
            setDataLoading(false);
            if (importFileRef.current) importFileRef.current.value = '';
        }
    };

    const handleConfirmImport = async (payload: { entries: any[]; lists?: any[]; defaultToCurrentYear?: boolean }) => {
        setIsCommittingImport(true);
        try {
            const result = await dataService.commitImport({
                ...payload,
                defaultToCurrentYear: payload.defaultToCurrentYear ?? defaultToCurrentYear,
            });
            setImportResult(result);
            setIsPreviewOpen(false);
            setPreviewData(null);
            showSuccess('Import complete!');
        } catch (err: any) {
            showError(err?.response?.data?.error || err.message || 'Import failed');
        } finally {
            setIsCommittingImport(false);
        }
    };

    const handleRemoveAvatar = async () => {
        setError(null); setSuccessMsg(null); setUploading(true);
        try {
            await userService.deleteAvatar();
            updateUser({ ...user, profilePictureUrl: null });
            setSuccessMsg('Profile picture removed');
            setTimeout(() => setSuccessMsg(null), 3000);
        } catch (err: any) {
            setError(err.message || 'Failed to remove picture');
        } finally {
            setUploading(false);
        }
    };

    const scrollToDataManagement = () => {
        dataManagementRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        showSuccess('Choose JSON or CSV above and click "Export Data" to download your archive 📦');
    };

    const handlePermanentDeleteAccount = async () => {
        if (!deleteAcknowledged || deleteConfirmationText.trim().toUpperCase() !== 'DELETE' || isDeleting) return;
        setIsDeleting(true);
        try {
            await userService.deleteAccount();
            logout();
            window.location.href = '/watch-hive/login';
        } catch (err: any) {
            setIsDeleting(false);
            showError(err?.response?.data?.error || err.message || 'Failed to delete account. Please try again.');
        }
    };

    const handleTogglePrivacy = async (field: keyof UpdateUserData, value: any) => {
        setPrivacyUpdating(true);
        setError(null);
        try {
            const updatedUser = await userService.updateUserData({ [field]: value });
            updateUser(updatedUser);
            setSuccessMsg(`${field === 'privacyLevel' ? 'Visibility' : 'Setting'} updated successfully!`);
            setTimeout(() => setSuccessMsg(null), 3000);
        } catch (err: any) {
            setError(err.message || 'Failed to update privacy settings');
        } finally {
            setPrivacyUpdating(false);
        }
    };

    const Toggle: React.FC<{ checked: boolean; onChange: (val: boolean) => void }> = ({ checked, onChange }) => (
        <label className="relative inline-flex items-center cursor-pointer group">
            <input type="checkbox" className="sr-only peer" checked={checked} onChange={(e) => onChange(e.target.checked)} />
            <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#ffb700]"></div>
        </label>
    );

    return (
        <PageLayout maxWidth="5xl" className="font-sans text-slate-900">
            {/* Alerts (Toast-like) */}
            {(error || successMsg) && (
                <div className={`p-3 rounded-xl text-[11px] font-black text-center border animate-[slide-down_0.3s_ease-out] ${error ? 'bg-rose-50 text-rose-600 border-rose-100' : 'bg-emerald-50 text-emerald-700 border-emerald-100'}`}>
                    {error || successMsg}
                </div>
            )}

            {/* Profile Hero Block */}
            <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 md:p-10 shadow-sm">
                
                {/* Status Badge */}
                <div className="absolute hidden md:flex top-0 right-0 p-4">
                    <div className="flex items-center gap-2 bg-[#ffb700]/10 text-[#ffb700] px-4 py-1.5 rounded-full border border-[#ffb700]/20">
                        <span className="material-symbols-outlined text-sm">stars</span>
                        <span className="text-xs font-bold uppercase tracking-wider">Soul Persona: The Collector</span>
                    </div>
                </div>

                <div className="flex flex-col md:flex-row items-center gap-8 mt-2 md:mt-0">
                    
                    {/* Avatar */}
                    <div 
                        className="relative group cursor-pointer shrink-0" 
                        onClick={() => setIsAvatarModalOpen(true)}
                        title="Click to view full picture"
                    >
                        <div className="absolute -inset-2 bg-[#ffb700]/20 rounded-full blur-xl opacity-50 pointer-events-none transition-all duration-500 group-hover:bg-[#ffb700]/40"></div>
                        <div className="relative p-1 bg-gradient-to-br from-[#ffb700] via-[#ffaa00] to-transparent rounded-full shadow-lg transition-transform group-hover:scale-105 duration-300">
                            <div className="bg-white rounded-full p-1 w-32 h-32 md:w-40 md:h-40 overflow-hidden relative">
                                {resolveAvatarUrl(user.profilePictureUrl) && !avatarError ? (
                                    <img 
                                        className={`w-full h-full object-cover rounded-full ${uploading ? 'opacity-50' : ''}`} 
                                        src={resolveAvatarUrl(user.profilePictureUrl)!} 
                                        alt={user.username}
                                        onError={() => setAvatarError(true)} 
                                    />
                                ) : (
                                    <div className="w-full h-full rounded-full bg-[#ffb700]/5 flex items-center justify-center text-[#ffb700]">
                                        <span className="material-symbols-outlined text-[3rem]">face</span>
                                    </div>
                                )}
                                <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 rounded-full flex flex-col items-center justify-center transition-opacity">
                                    <span className="material-symbols-outlined text-white text-2xl drop-shadow">zoom_in</span>
                                    <span className="text-[10px] font-black text-white uppercase tracking-wider mt-0.5">View</span>
                                </div>
                            </div>
                        </div>
                        <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                        
                        {/* Camera upload button */}
                        <button
                            type="button"
                            onClick={handleUploadClick}
                            className="absolute bottom-0 right-0 sm:right-1 w-9 h-9 bg-[#ffb700] text-black rounded-full shadow-md flex items-center justify-center hover:brightness-105 active:scale-95 transition-all z-10 border-2 border-white"
                            title="Change Profile Picture"
                        >
                            <span className="material-symbols-outlined text-sm font-bold">photo_camera</span>
                        </button>

                        {user.profilePictureUrl && (
                            <button onClick={(e) => { e.stopPropagation(); handleRemoveAvatar(); }} className="absolute -top-1 right-0 sm:-right-2 w-8 h-8 bg-white text-rose-500 rounded-full shadow-md flex items-center justify-center hover:bg-rose-50 hover:scale-110 transition-transform z-10" title="Delete Photo">
                                <span className="material-symbols-outlined text-sm">close</span>
                            </button>
                        )}
                    </div>

                    {/* User Info */}
                    <div className="flex-1 text-center md:text-left space-y-4">
                        <div>
                            <h1 className="text-3xl font-black tracking-tight text-slate-900">{user.displayName || user.username}</h1>
                            <div className="flex items-center gap-2 mt-1.5 flex-wrap justify-center md:justify-start">
                                <p className="text-[#ffb700] font-bold text-sm uppercase tracking-widest">@{user.username}</p>
                                <span className="text-slate-300">•</span>
                                <span className="text-[11px] font-black bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                                    LVL {user.level || 1} · {user.xp || 0} XP
                                </span>
                                {user.watchStreak && user.watchStreak > 0 ? (
                                    <StreakBadge streak={user.watchStreak} onClick={() => setIsBadgeModalOpen(true)} />
                                ) : null}
                                <button 
                                    type="button" 
                                    onClick={() => setIsBadgeModalOpen(true)}
                                    className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#ffb700]/15 hover:bg-[#ffb700]/25 text-[#92400e] px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                                    title="View Honey Level Badges"
                                >
                                    <span className="material-symbols-outlined text-[13px]">military_tech</span>
                                    <span>{(user.badges || []).length} Badges</span>
                                </button>
                            </div>
                        </div>
                        
                        {isEditingBio ? (
                            <div className="flex flex-col sm:flex-row gap-2 max-w-lg mx-auto md:mx-0 py-2">
                                <textarea
                                    value={bioText}
                                    onChange={(e) => setBioText(e.target.value)}
                                    maxLength={500}
                                    className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 outline-none resize-none min-h-[60px] focus:ring-2 focus:ring-[#ffb700]/30"
                                    autoFocus
                                    placeholder="Write your cinematic bio..."
                                />
                                <div className="flex flex-row sm:flex-col gap-1 shrink-0 justify-center">
                                    <button onClick={handleSaveBio} className="px-4 py-2 bg-[#ffb700] hover:bg-[#ffaa00] text-[#2D2926] text-xs font-black uppercase rounded-lg transition-colors shadow-sm">Save</button>
                                    <button onClick={() => setIsEditingBio(false)} className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-600 text-xs font-black uppercase rounded-lg transition-colors">Cancel</button>
                                </div>
                            </div>
                        ) : (
                            <p className="text-slate-600 max-w-lg mx-auto md:mx-0 text-sm leading-relaxed cursor-pointer hover:text-slate-900 transition-colors py-2" onClick={() => setIsEditingBio(true)}>
                                {user.bio ? `"${user.bio}"` : "Add a bio to express your cinematic taste..."}
                            </p>
                        )}

                        <div className="flex flex-wrap justify-center md:justify-start gap-2 sm:gap-3 md:gap-4 pt-2 w-full max-w-sm sm:max-w-none">
                            <div className="bg-[#ffb700]/5 border border-[#ffb700]/10 px-2.5 sm:px-4 md:px-5 py-2 sm:py-2.5 rounded-xl text-center flex-1 sm:flex-initial min-w-[74px] sm:min-w-[90px] md:min-w-[100px] hover:shadow-sm transition-shadow">
                                <p className="text-xl md:text-2xl font-black text-[#ffb700]">{user._count?.entries ?? user.entriesCount ?? 0}</p>
                                <p className="text-[9px] md:text-[10px] uppercase font-bold tracking-widest text-slate-500">Watches</p>
                            </div>
                            <div 
                                className="bg-slate-50 border border-slate-100 px-2.5 sm:px-4 md:px-5 py-2 sm:py-2.5 rounded-xl text-center flex-1 sm:flex-initial min-w-[74px] sm:min-w-[90px] md:min-w-[100px] cursor-pointer hover:bg-slate-100 hover:shadow-sm transition-all flex flex-col items-center gap-1"
                                onClick={() => stats && setModalConfig({ isOpen: true, type: 'followers' })}
                            >
                                {stats ? (
                                    <p className="text-xl md:text-2xl font-black text-slate-700">{stats.followersCount}</p>
                                ) : (
                                    <Skeleton variant="text" width={40} height={24} />
                                )}
                                <p className="text-[9px] md:text-[10px] uppercase font-bold tracking-widest text-slate-500">Followers</p>
                            </div>
                            <div 
                                className="bg-slate-50 border border-slate-100 px-2.5 sm:px-4 md:px-5 py-2 sm:py-2.5 rounded-xl text-center flex-1 sm:flex-initial min-w-[74px] sm:min-w-[90px] md:min-w-[100px] cursor-pointer hover:bg-slate-100 hover:shadow-sm transition-all flex flex-col items-center gap-1"
                                onClick={() => stats && setModalConfig({ isOpen: true, type: 'following' })}
                            >
                                {stats ? (
                                    <p className="text-xl md:text-2xl font-black text-slate-700">{stats.followingCount}</p>
                                ) : (
                                    <Skeleton variant="text" width={40} height={24} />
                                )}
                                <p className="text-[9px] md:text-[10px] uppercase font-bold tracking-widest text-slate-500">Following</p>
                            </div>
                        </div>
                    </div>
                    
                    {/* Buttons Container */}
                    <div className="flex flex-col sm:flex-row sm:flex-wrap md:flex-col gap-2.5 w-full md:w-auto md:min-w-[220px] shrink-0 justify-center md:pt-4">
                        <button 
                            onClick={() => setIsEditingBio(true)} 
                            className="w-full sm:w-auto md:w-full bg-[#ffb700] hover:bg-[#ffaa00] text-[#2D2926] font-bold py-3 px-4 rounded-xl transition-all text-[13px] shadow-md shadow-[#ffb700]/20 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                        >
                            <span className="material-symbols-outlined text-[18px]">edit</span>
                            <span>Edit Profile</span>
                        </button>
                        <div className="flex items-center gap-2 w-full sm:w-auto md:w-full">
                            <button 
                                onClick={() => navigate(`/watch-hive/profile/${user.id}?preview=true`)} 
                                className="flex-1 bg-white border border-slate-200 text-slate-700 font-bold py-3 px-3 rounded-xl hover:bg-slate-50 transition-all text-[13px] flex items-center justify-center gap-2 shadow-sm cursor-pointer whitespace-nowrap"
                                title="View your public profile as others see it"
                            >
                                <span className="material-symbols-outlined text-[18px]">visibility</span>
                                <span>Public View</span>
                            </button>
                            <button 
                                onClick={() => setIsAddFriendsModalOpen(true)} 
                                className="w-12 h-12 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 border border-amber-500/30 font-bold rounded-xl transition-all flex items-center justify-center shadow-sm shrink-0 cursor-pointer"
                                title="Add Friends to your Hive"
                                aria-label="Add Friends"
                            >
                                <span className="material-symbols-outlined text-[20px]">person_add</span>
                            </button>
                        </div>
                        <button
                            type="button"
                            onClick={() => navigate(`/watch-hive/year-review?year=${new Date().getFullYear()}`)}
                            className="w-full sm:w-auto md:w-full bg-[#FFF3E0] hover:bg-[#ffb700]/25 text-[#2D2926] border border-[#ffb700]/60 font-black py-2.5 px-3.5 rounded-xl transition-all text-[12px] flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
                        >
                            <span className="material-symbols-outlined text-[17px] text-[#e59700]">auto_awesome</span>
                            <span>Show Your Year-End Review</span>
                        </button>
                    </div>

                </div>
            </div>

            {/* Privacy Settings Block */}
            <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 md:p-8 shadow-sm">
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-full bg-[#ffb700]/10 flex items-center justify-center text-[#ffb700]">
                        <span className="material-symbols-outlined">lock</span>
                    </div>
                    <div>
                        <h2 className="text-xl font-black text-slate-800">Privacy & Visibility</h2>
                        <p className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">Control how others see your hive</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Visibility Tier */}
                    <div className="bg-white border border-slate-100 shadow-sm rounded-3xl p-6 md:p-8 md:col-span-2">
                        <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                            <span className="material-symbols-outlined text-[#ffb700]">visibility</span>
                            Profile Visibility
                        </h3>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 relative">
                            {privacyUpdating && <ModalBeeOverlay message="Applying changes..." />}
                            {[
                                { 
                                    id: 'PUBLIC', 
                                    label: 'Public', 
                                    icon: 'public', 
                                    desc: 'Everyone can see your profile and activity.',
                                    color: 'bg-emerald-50 text-emerald-600'
                                },
                                { 
                                    id: 'FOLLOWERS_ONLY', 
                                    label: 'Followers Only', 
                                    icon: 'group', 
                                    desc: 'Only approved followers can see your watch history.',
                                    color: 'bg-[#ffb700]/10 text-[#ffb700]'
                                },
                                { 
                                    id: 'PRIVATE', 
                                    label: 'Strictly Private', 
                                    icon: 'lock', 
                                    desc: 'Only you can see your profile details and entries.',
                                    color: 'bg-slate-100 text-slate-600'
                                }
                            ].map((tier) => {
                                const currentPrivacyLevel = user.privacyLevel || (user.isPrivate ? 'FOLLOWERS_ONLY' : 'PUBLIC');
                                const isActive = currentPrivacyLevel === tier.id;

                                return (
                                    <button
                                        key={tier.id}
                                        onClick={() => handleTogglePrivacy('privacyLevel', tier.id)}
                                        className={`flex flex-col items-center text-center p-5 rounded-2xl border-2 transition-all group ${
                                            isActive 
                                            ? 'border-[#ffb700] bg-[#ffb700]/5' 
                                            : 'border-slate-100 hover:border-[#ffb700]/30 hover:bg-slate-50'
                                        }`}
                                    >
                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-3 transition-transform group-hover:scale-110 ${tier.color}`}>
                                            <span className="material-symbols-outlined text-2xl">{tier.icon}</span>
                                        </div>
                                        <div className="font-bold text-slate-900 mb-1">{tier.label}</div>
                                        <div className="text-[11px] leading-relaxed text-slate-400 font-medium">
                                            {tier.desc}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        {user.privacyLevel === 'PUBLIC' && (
                            <div className="mt-6 p-4 bg-emerald-50/50 rounded-2xl border border-emerald-100 flex items-start gap-3">
                                <span className="material-symbols-outlined text-emerald-500 text-lg">info</span>
                                <p className="text-sm text-emerald-800 leading-relaxed font-medium">
                                    Your entries, watchlist, and ratings will be visible to all members of the hive. This helps in discovering new content!
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Visibility Details - Conditional */}
                    {(user.privacyLevel || (user.isPrivate ? 'FOLLOWERS_ONLY' : 'PUBLIC')) !== 'PRIVATE' && (
                        <>
                            {[
                                { id: 'showWatchEntries', label: 'Show Watch Entries', icon: 'history', desc: 'Display your movie/show history' },
                                { id: 'showCurrentlyWatching', label: 'Currently Watching', icon: 'visibility', desc: 'Show what you are eyeing right now' },
                                { id: 'showWatchlist', label: 'Show Watchlist', icon: 'list_alt', desc: 'Let others see your future picks' },
                                { id: 'showRankings', label: 'Show Rankings & Stacks', icon: 'format_list_numbered', desc: 'Allow others to view your ranked stacks' }
                            ].map((item) => (
                                <div key={item.id} className="flex items-center justify-between p-4 rounded-3xl bg-white border border-slate-100 group transition-all hover:bg-slate-50/50">
                                    <div className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:text-[#ffb700] group-hover:bg-[#ffb700]/5 transition-all">
                                            <span className="material-symbols-outlined text-xl">{item.icon}</span>
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-sm font-bold text-slate-700">{item.label}</span>
                                            <span className="text-[10px] text-slate-400 font-medium">{item.desc}</span>
                                        </div>
                                    </div>
                                    <Toggle
                                        checked={user[item.id as keyof User] as boolean}
                                        onChange={(val) => handleTogglePrivacy(item.id as keyof UpdateUserData, val)}
                                    />
                                </div>
                            ))}
                        </>
                    )}
                </div>
            </div>

            {/* Notification Preferences Block */}
            <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 md:p-8 shadow-sm">
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-full bg-[#ffb700]/10 flex items-center justify-center text-[#ffb700]">
                        <span className="material-symbols-outlined">notifications</span>
                    </div>
                    <div>
                        <h2 className="text-xl font-black text-slate-800">Notification Preferences</h2>
                        <p className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">Manage push alerts & activity updates</p>
                    </div>
                </div>

                <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 rounded-3xl bg-white border border-slate-100 group transition-all hover:bg-slate-50/50">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:text-[#ffb700] group-hover:bg-[#ffb700]/5 transition-all">
                                <span className="material-symbols-outlined text-xl">movie</span>
                            </div>
                            <div className="flex flex-col">
                                <span className="text-sm font-bold text-slate-700">Friends' Watching Activity Alerts</span>
                                <span className="text-[10px] text-slate-400 font-medium">Receive push notifications when people you follow start watching or log a title</span>
                            </div>
                        </div>
                        <Toggle
                            checked={user.notifyFollowingActivity !== false}
                            onChange={(val) => handleTogglePrivacy('notifyFollowingActivity', val)}
                        />
                    </div>
                </div>
            </div>

            {/* Watch Preferences Block */}
            <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 md:p-8 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#ffb700]/10 flex items-center justify-center text-[#ffb700] shrink-0">
                            <span className="material-symbols-outlined">tune</span>
                        </div>
                        <div>
                            <h2 className="text-xl font-black text-slate-800">Watch Preferences</h2>
                            <p className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">Languages, genres & streaming services</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsPreferencesModalOpen(true)}
                        className="px-4 py-2.5 bg-[#ffb700] hover:bg-[#ffa700] text-[#2D2926] font-black text-xs uppercase tracking-wider rounded-xl shadow-sm transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer self-start sm:self-auto"
                    >
                        <span className="material-symbols-outlined text-[16px]">edit</span>
                        <span>Customize</span>
                    </button>
                </div>

                {/* Summary chips */}
                <div className="flex flex-wrap gap-2 pt-2">
                    {(user.preferences?.languages || []).map(lang => (
                        <span key={lang} className="text-xs font-bold px-3 py-1 bg-amber-50 text-amber-800 border border-amber-200/60 rounded-full flex items-center gap-1">
                            <span>🌐</span> {lang.toUpperCase()}
                        </span>
                    ))}
                    {(user.preferences?.genres || []).map(genre => (
                        <span key={genre} className="text-xs font-bold px-3 py-1 bg-slate-50 text-slate-700 border border-slate-200 rounded-full flex items-center gap-1">
                            <span>🎭</span> {genre}
                        </span>
                    ))}
                    {(user.preferences?.streamingPlatforms || []).map(plat => (
                        <span key={plat} className="text-xs font-bold px-3 py-1 bg-slate-50 text-slate-700 border border-slate-200 rounded-full flex items-center gap-1">
                            <span>📺</span> {plat}
                        </span>
                    ))}
                    {(!user.preferences || (
                        (!user.preferences.languages || user.preferences.languages.length === 0) &&
                        (!user.preferences.genres || user.preferences.genres.length === 0) &&
                        (!user.preferences.streamingPlatforms || user.preferences.streamingPlatforms.length === 0)
                    )) && (
                        <p className="text-xs text-slate-400 font-medium">No preferences set yet. Tap Customize to personalize your feed & recommendations.</p>
                    )}
                </div>
            </div>


            {/* Data Management Block */}
            <div id="data-management" ref={dataManagementRef} className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 md:p-8 shadow-sm">
                {/* Hidden file input supporting JSON and CSV */}
                <input
                    ref={importFileRef}
                    type="file"
                    accept=".json,.csv,text/csv,application/json"
                    className="hidden"
                    onChange={e => handleImportFile(e.target.files?.[0])}
                />

                <div className="flex items-start justify-between gap-3 sm:gap-4 mb-6">
                    <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[#ffb700]/10 flex items-center justify-center text-[#ffb700] shrink-0 mt-0.5">
                            <span className="material-symbols-outlined">{dataActionTab === 'import' ? 'file_upload' : 'file_download'}</span>
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-lg sm:text-xl font-black text-slate-800 truncate">Data Management</h2>
                            <p className="text-[10px] sm:text-[11px] text-slate-500 font-bold uppercase tracking-wider truncate">
                                {dataActionTab === 'import' ? 'Import your watch history' : 'Export your hive data'}
                            </p>
                        </div>
                    </div>

                    {/* Mode Toggle Switch: Import / Export */}
                    <div className="flex items-center gap-1 bg-slate-100 border border-slate-200/80 rounded-2xl p-1 shadow-sm shrink-0">
                        <button
                            type="button"
                            onClick={() => { setDataActionTab('import'); setImportResult(null); }}
                            className={`px-3 sm:px-4 py-1 sm:py-1.5 rounded-xl text-[9px] sm:text-[10px] font-black uppercase tracking-widest transition-all ${dataActionTab === 'import' ? 'bg-[#ffb700] text-white shadow-md' : 'text-slate-500 hover:text-slate-800'
                                }`}
                        >
                            Import
                        </button>
                        <button
                            type="button"
                            onClick={() => { setDataActionTab('export'); setImportResult(null); }}
                            className={`px-3 sm:px-4 py-1 sm:py-1.5 rounded-xl text-[9px] sm:text-[10px] font-black uppercase tracking-widest transition-all ${dataActionTab === 'export' ? 'bg-[#ffb700] text-white shadow-md' : 'text-slate-500 hover:text-slate-800'
                                }`}
                        >
                            Export
                        </button>
                    </div>
                </div>

                {dataActionTab === 'import' ? (
                    /* ─── IMPORT VIEW (Compact & AI First) ─────────────────── */
                    <div className="space-y-4 animate-[fade-in_0.2s_ease-out]">
                        {/* 1. Format Your Watch History with AI (Compact space-efficient bar) */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-50/80 via-white to-amber-50/50 border border-amber-200/70 shadow-2xs">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-7 h-7 rounded-lg bg-[#ffb700]/15 text-[#ffb700] flex items-center justify-center shrink-0">
                                    <span className="material-symbols-outlined text-base">auto_fix_high</span>
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-bold text-slate-800 truncate">
                                        Format Watch History with AI
                                        <span className="hidden md:inline font-normal text-slate-500 ml-1.5">— Turn raw lists into JSON via ChatGPT or Claude</span>
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={handleCopyAiPrompt}
                                className="px-3 py-1.5 rounded-xl bg-[#ffb700] hover:bg-[#ffaa00] text-white text-[10px] font-black uppercase tracking-wider shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0 active:scale-95 self-end sm:self-auto"
                                title="Copy AI prompt to format unstructured notes into JSON"
                            >
                                <span className="material-symbols-outlined text-sm">
                                    {copiedPrompt ? 'check' : 'content_copy'}
                                </span>
                                <span>{copiedPrompt ? 'Copied Prompt!' : 'Copy AI Prompt'}</span>
                            </button>
                        </div>

                        {/* 3. Compact Dropzone */}
                        <div
                            onClick={() => !dataLoading && importFileRef.current?.click()}
                            className={`border-2 border-dashed rounded-2xl p-6 sm:p-7 text-center cursor-pointer transition-all ${dataLoading
                                ? 'border-[#ffb700]/50 bg-[#ffb700]/5 pointer-events-none'
                                : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-[#ffb700]/60'
                                }`}
                        >
                            <div className="w-12 h-12 rounded-2xl bg-[#ffb700]/10 text-[#ffb700] flex items-center justify-center mx-auto mb-3">
                                <span className="material-symbols-outlined text-2xl">upload_file</span>
                            </div>

                            <h3 className="text-sm sm:text-base font-black text-slate-800">
                                {dataLoading ? 'Analyzing file...' : 'Choose or Drop File to Import'}
                            </h3>
                            <p className="text-xs text-slate-500 font-medium max-w-md mx-auto mt-1 leading-relaxed">
                                Upload a <strong className="text-slate-700">Letterboxd, IMDb, Trakt, Notion CSV</strong> or a <strong className="text-slate-700">WatchersHive backup</strong>.
                            </p>

                            {/* Format chips */}
                            <div className="flex flex-wrap items-center justify-center gap-1.5 mt-3">
                                <span className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-600 shadow-2xs">
                                    🟩 Letterboxd
                                </span>
                                <span className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-600 shadow-2xs">
                                    🟨 IMDb
                                </span>
                                <span className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-600 shadow-2xs">
                                    🟥 Trakt
                                </span>
                                <span className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-600 shadow-2xs">
                                    📄 Notion CSV / JSON
                                </span>
                                <span className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700 shadow-2xs flex items-center gap-1">
                                    <span className="material-symbols-outlined text-xs">auto_awesome</span> Auto TMDb Match
                                </span>
                            </div>

                            <div className="mt-4 max-w-xs mx-auto">
                                <button
                                    type="button"
                                    disabled={dataLoading}
                                    onClick={(e) => { e.stopPropagation(); importFileRef.current?.click(); }}
                                    className="flex items-center justify-center gap-2 py-3 px-5 bg-[#ffb700] hover:bg-[#ffaa00] text-white font-black text-[10px] uppercase tracking-[0.15em] rounded-xl transition-all shadow-md shadow-[#ffb700]/20 disabled:opacity-40 w-full"
                                >
                                    {dataLoading ? (
                                        <Skeleton variant="circle" width={14} height={14} />
                                    ) : (
                                        <span className="material-symbols-outlined text-base">cloud_upload</span>
                                    )}
                                    {dataLoading ? 'Processing...' : 'Select File'}
                                </button>
                            </div>
                        </div>

                        {/* 4. Compact Collapsible Migration Tips */}
                        <details className="group rounded-2xl border border-slate-200/80 bg-white p-3.5 text-xs text-slate-600 transition-all [&_summary::-webkit-details-marker]:hidden">
                            <summary className="flex items-center justify-between cursor-pointer font-bold text-slate-700 select-none">
                                <div className="flex items-center gap-2">
                                    <span className="material-symbols-outlined text-amber-500 text-base">help_outline</span>
                                    <span>Migration tips for Letterboxd, IMDb & Trakt</span>
                                </div>
                                <span className="material-symbols-outlined text-sm text-slate-400 transition-transform group-open:rotate-180">expand_more</span>
                            </summary>
                            <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px] leading-snug">
                                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                                    <div className="font-bold text-slate-800 mb-0.5">🟩 Letterboxd</div>
                                    Export from <em>Settings &gt; Data &gt; Export</em>. Drop <strong className="text-slate-700">diary.csv</strong> or <strong className="text-slate-700">ratings.csv</strong>. Ratings scale 2x automatically.
                                </div>
                                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                                    <div className="font-bold text-slate-800 mb-0.5">🟨 IMDb</div>
                                    Go to <em>Your Ratings &gt; Export</em>. Drop <strong className="text-slate-700">ratings.csv</strong>. Const IDs ensure instant TMDb matches.
                                </div>
                                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                                    <div className="font-bold text-slate-800 mb-0.5">🟥 Trakt / Notion</div>
                                    Export watched history CSV. Dates, rewatches, and ratings are automatically mapped.
                                </div>
                            </div>
                        </details>

                        {/* Import Result Notification */}
                        {importResult && (
                            <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-5 animate-[slide-down_0.2s_ease-out]">
                                <div className="flex items-start gap-3">
                                    <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                                        <span className="material-symbols-outlined text-lg">check</span>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-black text-emerald-800">
                                            {importResult.message || 'Import completed successfully'}
                                        </p>
                                        <div className="flex flex-wrap gap-2 mt-2.5">
                                            {importResult.entriesImported !== undefined && (
                                                <span className="px-3 py-1 rounded-xl bg-white border border-emerald-200 text-emerald-700 text-[10px] font-black uppercase tracking-wider shadow-xs">
                                                    ✓ {importResult.entriesImported} entries imported
                                                </span>
                                            )}
                                            {(importResult.entriesSkipped ?? 0) > 0 && (
                                                <span className="px-3 py-1 rounded-xl bg-white border border-slate-200 text-slate-500 text-[10px] font-black uppercase tracking-wider shadow-xs">
                                                    {importResult.entriesSkipped} skipped (duplicate/unmatched)
                                                </span>
                                            )}
                                            {importResult.listsImported !== undefined && importResult.listsImported > 0 && (
                                                <span className="px-3 py-1 rounded-xl bg-white border border-emerald-200 text-emerald-700 text-[10px] font-black uppercase tracking-wider shadow-xs">
                                                    ✓ {importResult.listsImported} lists · {importResult.itemsImported ?? 0} items
                                                </span>
                                            )}
                                        </div>

                                        {importResult.entriesErrors && importResult.entriesErrors.length > 0 && (
                                            <div className="mt-3 pt-2.5 border-t border-emerald-200/60">
                                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                                    Skipped Details:
                                                </p>
                                                <ul className="text-xs text-slate-600 space-y-1 list-disc list-inside">
                                                    {importResult.entriesErrors.slice(0, 5).map((err, i) => (
                                                        <li key={i} className="truncate">{err}</li>
                                                    ))}
                                                    {importResult.entriesErrors.length > 5 && (
                                                        <li className="text-slate-400 italic">
                                                            ...and {importResult.entriesErrors.length - 5} more
                                                        </li>
                                                    )}
                                                </ul>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    /* ─── EXPORT VIEW ─────────────────────────────────────── */
                    <div className="space-y-6 animate-[fade-in_0.2s_ease-out]">
                        {/* Checkboxes — only for export data selection */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {[
                                { id: 'cb-entries', label: 'Watch Entries', icon: 'history', desc: 'Ratings & reviews', checked: includeEntries, onChange: setIncludeEntries },
                                { id: 'cb-lists', label: 'Watch Lists', icon: 'list_alt', desc: 'Saved collections', checked: includeLists, onChange: setIncludeLists },
                            ].map(item => (
                                <label
                                    key={item.id}
                                    htmlFor={item.id}
                                    className={`relative flex items-center gap-4 p-4 rounded-[28px] border-2 cursor-pointer transition-all duration-300 select-none overflow-hidden group active:scale-[0.98] ${item.checked
                                        ? 'border-[#ffb700] bg-[#ffb700]/5 shadow-sm'
                                        : 'border-slate-100 bg-white hover:border-[#ffb700]/30 hover:shadow-sm'
                                        }`}
                                >
                                    <input id={item.id} type="checkbox" checked={item.checked} onChange={e => item.onChange(e.target.checked)} className="sr-only" />

                                    <div className={`relative w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-300 ${item.checked
                                        ? 'bg-[#ffb700] text-white'
                                        : 'bg-slate-50 text-slate-400'
                                        }`}>
                                        <span className="material-symbols-outlined text-2xl">{item.icon}</span>
                                    </div>

                                    <div className="min-w-0 pr-2">
                                        <p className={`text-sm font-black tracking-tight leading-tight ${item.checked ? 'text-slate-800' : 'text-slate-600'}`}>{item.label}</p>
                                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">{item.desc}</p>
                                    </div>
                                    {item.checked && (
                                        <div className="ml-auto w-6 h-6 bg-white rounded-full flex items-center justify-center shadow-sm border border-slate-100">
                                            <span className="material-symbols-outlined text-emerald-500 text-sm font-black">check</span>
                                        </div>
                                    )}
                                </label>
                            ))}
                        </div>

                        {/* Format toggle and Export Action */}
                        <div className="bg-slate-50 rounded-[32px] p-6 space-y-6 border border-black/5">
                            <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-sm font-black text-slate-700">Export format</p>
                                    <p className="text-[10px] sm:text-[11px] text-slate-400 font-bold uppercase tracking-widest mt-1 truncate">
                                        {exportFormat === 'json' ? 'JSON' : 'CSV'}
                                    </p>
                                </div>
                                <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-2xl p-1 sm:p-1.5 transition-all shadow-sm shrink-0">
                                    {(['json', 'csv'] as ExportFormat[]).map(fmt => (
                                        <button
                                            key={fmt}
                                            type="button"
                                            onClick={() => setExportFormat(fmt)}
                                            className={`px-3 sm:px-4 py-1 sm:py-1.5 rounded-xl text-[9px] sm:text-[10px] font-black uppercase tracking-widest transition-all ${exportFormat === fmt ? 'bg-[#ffb700] text-white shadow-md' : 'text-slate-400 hover:text-slate-600'
                                                }`}
                                        >
                                            {fmt}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <button
                                onClick={handleExport}
                                disabled={dataLoading || (!includeEntries && !includeLists)}
                                className="flex items-center justify-center gap-2 py-5 bg-[#ffb700] hover:bg-[#ffaa00] text-[#2D2926] font-black text-[10px] uppercase tracking-[0.2em] rounded-2xl transition-all shadow-xl shadow-[#ffb700]/20 disabled:opacity-40 w-full"
                            >
                                {dataLoading ? <Skeleton variant="circle" width={16} height={16} /> : <span className="material-symbols-outlined text-lg">download</span>}
                                Export Data
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Danger Zone: Account Deletion */}
            <div className="relative overflow-hidden rounded-3xl border border-rose-200 bg-white p-6 md:p-8 shadow-sm">
                <div className="flex items-start justify-between flex-wrap gap-4 mb-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-500">
                            <span className="material-symbols-outlined text-xl">warning</span>
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-xl font-black text-rose-600">Danger Zone</h2>
                                <span className="bg-rose-100 text-rose-700 text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border border-rose-200">
                                    Irreversible
                                </span>
                            </div>
                            <p className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">Permanent account erasure & data removal</p>
                        </div>
                    </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed mb-5">
                    Deleting your account permanently removes your profile, all logged movies, ratings, reviews, custom watchlists, cinematic stacks, and follower relationships from our servers.
                </p>

                {/* Backup Advisory Box */}
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 mb-6">
                    <div className="flex items-center gap-2 mb-2">
                        <span className="material-symbols-outlined text-amber-600 text-lg">backup</span>
                        <h4 className="text-xs sm:text-sm font-black text-amber-900">Important: Back up your Hive data first</h4>
                    </div>
                    <p className="text-xs text-amber-800 leading-relaxed mb-3">
                        Your watch history, reviews, and ratings are deeply valuable. Under GDPR Article 20 and data portability laws, you have the right to download a complete, machine-readable archive of your personal account, watches, episode logs, and comments at any time.
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <button
                            type="button"
                            onClick={handleGdprExport}
                            disabled={isExportingGdpr}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-[#ffb700] hover:bg-[#e5a500] text-[#2D2926] text-xs font-black rounded-xl border border-amber-400 transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                        >
                            <span className="material-symbols-outlined text-sm">download</span>
                            <span>{isExportingGdpr ? 'Preparing Archive...' : 'Download Full GDPR Archive (JSON)'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={scrollToDataManagement}
                            className="inline-flex items-center gap-2 px-3.5 py-2 bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-black rounded-xl border border-amber-300 transition-colors cursor-pointer"
                        >
                            <span>CSV / JSON Migration Tool</span>
                            <span className="material-symbols-outlined text-xs">arrow_upward</span>
                        </button>
                    </div>
                </div>

                <button
                    onClick={() => setIsDeleteModalOpen(true)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-300 hover:border-rose-400 font-black text-xs uppercase tracking-wider rounded-2xl transition-all shadow-xs"
                >
                    <span className="material-symbols-outlined text-lg">delete_forever</span>
                    <span>Delete Account Permanently</span>
                </button>
            </div>

            {/* Help & Support Card */}
            <div className="bg-white border border-black/5 rounded-[32px] p-6 sm:p-8 shadow-sm">
                <div className="flex items-center justify-between flex-wrap gap-4">
                    <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-[#ffb700]/15 flex items-center justify-center text-[#ffb700] border border-[#ffb700]/25">
                            <span className="material-symbols-outlined text-2xl font-bold">support_agent</span>
                        </div>
                        <div>
                            <h3 className="text-base font-black text-[#2D2926]">Help & Support</h3>
                            <p className="text-xs text-slate-400 font-bold">Report an issue, request features, or reach us at watchershive@gmail.com</p>
                        </div>
                    </div>
                    <Link
                        to="/watch-hive/support"
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#FFF9F0] border border-[#ffb700]/30 hover:border-[#ffb700] text-xs font-black uppercase tracking-wider text-slate-800 transition-all hover:shadow-sm"
                    >
                        <span>Open Support Hub</span>
                        <span className="material-symbols-outlined text-sm font-bold text-[#ffb700]">arrow_forward</span>
                    </Link>
                </div>
            </div>

            {/* Legal & Non-Commercial Disclaimer Card */}
            <div className="bg-white border border-black/5 rounded-[32px] p-6 sm:p-8 shadow-sm">
                <div className="flex items-center justify-between flex-wrap gap-4">
                    <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-amber-500/15 flex items-center justify-center text-amber-700 border border-amber-500/25">
                            <span className="material-symbols-outlined text-2xl font-bold">gavel</span>
                        </div>
                        <div>
                            <h3 className="text-base font-black text-[#2D2926]">Legal & Non-Commercial Notice</h3>
                            <p className="text-xs text-slate-400 font-bold">Non-profit status, TMDb API attribution & copyright protection</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsLegalModalOpen(true)}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#FFF9F0] border border-[#ffb700]/30 hover:border-[#ffb700] text-xs font-black uppercase tracking-wider text-slate-800 transition-all hover:shadow-sm cursor-pointer"
                    >
                        <span>View Disclaimer</span>
                        <span className="material-symbols-outlined text-sm font-bold text-[#ffb700]">arrow_forward</span>
                    </button>
                </div>
            </div>

            <FollowListModal
                isOpen={modalConfig.isOpen}
                onClose={() => setModalConfig({ ...modalConfig, isOpen: false })}
                userId={user.id}
                type={modalConfig.type}
            />

            <ImportPreviewModal
                isOpen={isPreviewOpen}
                onClose={() => { setIsPreviewOpen(false); setPreviewData(null); }}
                previewData={previewData}
                onConfirm={handleConfirmImport}
                isImporting={isCommittingImport}
                defaultToCurrentYear={defaultToCurrentYear}
                onToggleDefaultToCurrentYear={setDefaultToCurrentYear}
            />

            <AddFriendsModal
                isOpen={isAddFriendsModalOpen}
                onClose={() => setIsAddFriendsModalOpen(false)}
                currentUser={user}
            />

            <AvatarLightboxModal
                isOpen={isAvatarModalOpen}
                onClose={() => setIsAvatarModalOpen(false)}
                src={resolveAvatarUrl(user.profilePictureUrl)}
                name={user.displayName || user.username}
                username={user.username}
            />

            <BadgeModal
                isOpen={isBadgeModalOpen}
                onClose={() => setIsBadgeModalOpen(false)}
                userBadges={user.badges || []}
                watchStreak={user.watchStreak || 0}
                userName={user.displayName || user.username}
            />

            <LegalDisclaimerModal
                isOpen={isLegalModalOpen}
                onClose={() => setIsLegalModalOpen(false)}
            />

            <WatchPreferencesModal
                isOpen={isPreferencesModalOpen}
                onClose={() => setIsPreferencesModalOpen(false)}
                isEditing={true}
            />

            {/* Account Deletion Safety Modal */}
            {isDeleteModalOpen && createPortal(
                <div 
                    role="dialog"
                    aria-modal="true"
                    data-modal-open="true"
                    className="fixed inset-0 z-[3500] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-[fade-in_0.2s_ease-out]"
                >
                    <div className="bg-white rounded-[32px] border border-rose-200 max-w-lg w-full p-6 sm:p-8 shadow-2xl relative overflow-hidden text-left">
                        <div className="flex items-center gap-3.5 mb-5">
                            <div className="w-12 h-12 rounded-2xl bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                                <span className="material-symbols-outlined text-2xl">delete_forever</span>
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-slate-900">Permanently Delete Account?</h3>
                                <span className="inline-block bg-rose-100 text-rose-700 text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded border border-rose-200">
                                    This action cannot be undone
                                </span>
                            </div>
                        </div>

                        <p className="text-xs font-bold text-slate-700 mb-2">
                            The following data will be immediately and irreversibly destroyed:
                        </p>
                        <ul className="space-y-1.5 text-xs text-slate-600 mb-5">
                            <li className="flex items-start gap-2">
                                <span className="material-symbols-outlined text-rose-500 text-sm shrink-0">cancel</span>
                                <span>All movie logs, watched dates, ratings, and written reviews</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="material-symbols-outlined text-rose-500 text-sm shrink-0">cancel</span>
                                <span>All custom watchlists, stacks, and ranked collections</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="material-symbols-outlined text-rose-500 text-sm shrink-0">cancel</span>
                                <span>Follower connections, friend suggestions, and shared notes</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="material-symbols-outlined text-rose-500 text-sm shrink-0">cancel</span>
                                <span>Zero server retention: no backup copy will be kept</span>
                            </li>
                        </ul>

                        {/* Backup Advisory Box in Modal */}
                        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-5">
                            <div className="flex items-center gap-2 mb-1">
                                <span className="material-symbols-outlined text-amber-600 text-base">backup</span>
                                <span className="text-xs font-black text-amber-900">Take your data with you first</span>
                            </div>
                            <p className="text-[11px] text-amber-800 leading-snug mb-2.5">
                                Don’t lose your years of film tracking. Download your JSON or CSV archive in Data Management right now before confirming deletion.
                            </p>
                            <button
                                onClick={() => {
                                    setIsDeleteModalOpen(false);
                                    scrollToDataManagement();
                                }}
                                className="w-full py-2 bg-amber-400 hover:bg-amber-500 text-[#2D2926] font-black text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5"
                            >
                                <span className="material-symbols-outlined text-sm">download</span>
                                <span>Cancel & Export My Data First (Recommended)</span>
                            </button>
                        </div>

                        {/* Double-Lock Confirmation Checkbox & Text Input */}
                        <div className="space-y-3 pt-3 border-t border-slate-100 mb-6">
                            <label className="flex items-start gap-2.5 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={deleteAcknowledged}
                                    onChange={e => setDeleteAcknowledged(e.target.checked)}
                                    className="mt-0.5 rounded text-rose-600 focus:ring-rose-500 h-4 w-4"
                                />
                                <span className="text-xs font-bold text-slate-700 leading-tight">
                                    I understand that this action is permanent, cannot be undone, and all my movie history will be wiped immediately.
                                </span>
                            </label>

                            <div>
                                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1">
                                    To confirm, please type <span className="text-rose-600 font-black">DELETE</span> below:
                                </label>
                                <input
                                    type="text"
                                    value={deleteConfirmationText}
                                    onChange={e => setDeleteConfirmationText(e.target.value)}
                                    placeholder='Type "DELETE" to confirm'
                                    className="w-full px-3.5 py-2.5 text-xs font-bold rounded-xl border border-slate-200 focus:border-rose-500 focus:outline-hidden uppercase"
                                />
                            </div>
                        </div>

                        {/* Modal Action Buttons */}
                        <div className="flex flex-col sm:flex-row items-center gap-3">
                            <button
                                onClick={() => {
                                    setIsDeleteModalOpen(false);
                                    setDeleteConfirmationText('');
                                    setDeleteAcknowledged(false);
                                }}
                                disabled={isDeleting}
                                className="w-full sm:w-1/2 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs rounded-xl transition-colors"
                            >
                                Keep Account
                            </button>
                            <button
                                onClick={handlePermanentDeleteAccount}
                                disabled={!deleteAcknowledged || deleteConfirmationText.trim().toUpperCase() !== 'DELETE' || isDeleting}
                                className="w-full sm:w-1/2 py-3 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md shadow-rose-600/20 transition-all flex items-center justify-center gap-2"
                            >
                                {isDeleting ? (
                                    <BeeSpinner size="sm" />
                                ) : (
                                    <span className="material-symbols-outlined text-sm">delete_forever</span>
                                )}
                                <span>Permanently Delete</span>
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            <style>{`
                @keyframes slide-down { from { transform: translateY(-10px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
                @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
                .no-scrollbar::-webkit-scrollbar { display: none; }
                .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
            `}</style>
        </PageLayout>
    );
};

export default ProfilePage;
