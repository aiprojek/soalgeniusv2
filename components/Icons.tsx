import React from 'react';

type IconProps = { className?: string };

export const AppMarkIcon = ({ className }: IconProps) => (
    <svg viewBox="0 0 64 64" className={className} xmlns="http://www.w3.org/2000/svg" fill="none" aria-hidden="true">
        <defs>
            <linearGradient id="sg-appmark-bg" x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
                <stop stopColor="#2D60DF" />
                <stop offset="1" stopColor="#5F86EC" />
            </linearGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="18" fill="url(#sg-appmark-bg)" />
        <path d="M32 13L11 23L32 33L53 23L32 13Z" fill="white" fillOpacity="0.96" />
        <path d="M14 25.5V38.5C14 38.5 21.5 43 32 43C42.5 43 50 38.5 50 38.5V25.5" fill="white" fillOpacity="0.82" />
        <path d="M26.5 32.5L30.5 36.5L39.5 27.5" stroke="#2457D6" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="46.5" cy="20" r="2.2" fill="#FBBF24" />
        <path d="M46.5 24.5V30.5" stroke="#FBBF24" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
);

export const PlusIcon = ({ className }: IconProps) => <i className={`bi bi-plus-lg ${className || ''}`}></i>;
export const TrashIcon = ({ className }: IconProps) => <i className={`bi bi-trash3-fill ${className || ''}`}></i>;
export const PrinterIcon = ({ className }: IconProps) => <i className={`bi bi-printer-fill ${className || ''}`}></i>;
export const DownloadIcon = ({ className }: IconProps) => <i className={`bi bi-download ${className || ''}`}></i>;
export const EditIcon = ({ className }: IconProps) => <i className={`bi bi-pencil-fill ${className || ''}`}></i>;
export const CopyIcon = ({ className }: IconProps) => <i className={`bi bi-copy ${className || ''}`}></i>;
export const ShuffleIcon = ({ className }: IconProps) => <i className={`bi bi-shuffle ${className || ''}`}></i>;
export const ChevronLeftIcon = ({ className }: IconProps) => <i className={`bi bi-chevron-left ${className || ''}`}></i>;
export const SaveIcon = ({ className }: IconProps) => <i className={`bi bi-floppy-fill ${className || ''}`}></i>;
export const CheckIcon = ({ className }: IconProps) => <i className={`bi bi-check-circle-fill ${className || ''}`}></i>;
export const UndoIcon = ({ className }: IconProps) => <i className={`bi bi-arrow-counterclockwise ${className || ''}`}></i>;
export const RedoIcon = ({ className }: IconProps) => <i className={`bi bi-arrow-clockwise ${className || ''}`}></i>;

// Icons for Toast notifications
export const ErrorIcon = ({ className }: IconProps) => <i className={`bi bi-x-circle-fill ${className || ''}`}></i>;
export const InfoIcon = ({ className }: IconProps) => <i className={`bi bi-info-circle-fill ${className || ''}`}></i>;

// New Icons for Sidebar and header
export const BurgerMenuIcon = ({ className }: IconProps) => <i className={`bi bi-list ${className || ''}`}></i>;
export const CloseIcon = ({ className }: IconProps) => <i className={`bi bi-x-lg ${className || ''}`}></i>;
export const ArchiveIcon = ({ className }: IconProps) => <i className={`bi bi-archive-fill ${className || ''}`}></i>;
export const BankIcon = ({ className }: IconProps) => <i className={`bi bi-journal-richtext ${className || ''}`}></i>;
export const BackupIcon = ({ className }: IconProps) => <i className={`bi bi-cloud-arrow-up-fill ${className || ''}`}></i>;
export const RestoreIcon = ({ className }: IconProps) => <i className={`bi bi-cloud-arrow-down-fill ${className || ''}`}></i>;
export const SettingsIcon = ({ className }: IconProps) => <i className={`bi bi-gear-fill ${className || ''}`}></i>;
export const HelpIcon = ({ className }: IconProps) => <i className={`bi bi-question-circle-fill ${className || ''}`}></i>;

// Icons for Preview View
export const ZoomInIcon = ({ className }: IconProps) => <i className={`bi bi-zoom-in ${className || ''}`}></i>;
export const ZoomOutIcon = ({ className }: IconProps) => <i className={`bi bi-zoom-out ${className || ''}`}></i>;

// Icons for Rich Text Editor Toolbar
export const BoldIcon = ({ className }: IconProps) => <i className={`bi bi-type-bold ${className || ''}`}></i>;
export const ItalicIcon = ({ className }: IconProps) => <i className={`bi bi-type-italic ${className || ''}`}></i>;
export const UnderlineIcon = ({ className }: IconProps) => <i className={`bi bi-type-underline ${className || ''}`}></i>;
export const AlignLeftIcon = ({ className }: IconProps) => <i className={`bi bi-text-left ${className || ''}`}></i>;
export const AlignCenterIcon = ({ className }: IconProps) => <i className={`bi bi-text-center ${className || ''}`}></i>;
export const AlignRightIcon = ({ className }: IconProps) => <i className={`bi bi-text-right ${className || ''}`}></i>;
export const JustifyIcon = ({ className }: IconProps) => <i className={`bi bi-justify ${className || ''}`}></i>;
export const TextColorIcon = ({ className }: IconProps) => <i className={`bi bi-palette-fill ${className || ''}`}></i>;

// Icon for Bank Soal
export const BookmarkPlusIcon = ({ className }: IconProps) => <i className={`bi bi-bookmark-plus-fill ${className || ''}`}></i>;

// Icons for Archive View Search/Filter
export const FunnelIcon = ({ className }: IconProps) => <i className={`bi bi-funnel-fill ${className || ''}`}></i>;
export const SearchIcon = ({ className }: IconProps) => <i className={`bi bi-search ${className || ''}`}></i>;

// Icons for Folder & Tag
export const FolderIcon = ({ className }: IconProps) => <i className={`bi bi-folder-fill ${className || ''}`}></i>;
export const FolderOpenIcon = ({ className }: IconProps) => <i className={`bi bi-folder2-open ${className || ''}`}></i>;
export const TagIcon = ({ className }: IconProps) => <i className={`bi bi-tags-fill ${className || ''}`}></i>;
export const MoveIcon = ({ className }: IconProps) => <i className={`bi bi-arrow-right-square-fill ${className || ''}`}></i>;
export const MoreIcon = ({ className }: IconProps) => <i className={`bi bi-three-dots ${className || ''}`}></i>;

// Icons for Help View
export const CoffeeIcon = ({ className }: IconProps) => <i className={`bi bi-cup-hot-fill ${className || ''}`}></i>;
export const GithubIcon = ({ className }: IconProps) => <i className={`bi bi-github ${className || ''}`}></i>;
export const DiscussionIcon = ({ className }: IconProps) => <i className={`bi bi-telegram ${className || ''}`}></i>;
export const BuildingIcon = ({ className }: IconProps) => <i className={`bi bi-buildings-fill ${className || ''}`}></i>;
export const BriefcaseIcon = ({ className }: IconProps) => <i className={`bi bi-briefcase-fill ${className || ''}`}></i>;
export const WhatsappIcon = ({ className }: IconProps) => <i className={`bi bi-whatsapp ${className || ''}`}></i>;

// Icons for Column Layout
export const CardTextIcon = ({ className }: IconProps) => <i className={`bi bi-card-text ${className || ''}`}></i>;
export const LayoutSplitIcon = ({ className }: IconProps) => <i className={`bi bi-layout-split ${className || ''}`}></i>;

// Icons for Dropbox Sync
export const DropboxIcon = ({ className }: IconProps) => <i className={`bi bi-dropbox ${className || ''}`}></i>;
export const CloudUploadIcon = ({ className }: IconProps) => <i className={`bi bi-cloud-upload-fill ${className || ''}`}></i>;
export const CloudDownloadIcon = ({ className }: IconProps) => <i className={`bi bi-cloud-download-fill ${className || ''}`}></i>;
export const CloudCheckIcon = ({ className }: IconProps) => <i className={`bi bi-cloud-check-fill ${className || ''}`}></i>;

// Icons for Pairing
export const QrCodeIcon = ({ className }: IconProps) => <i className={`bi bi-qr-code ${className || ''}`}></i>;
export const ScanIcon = ({ className }: IconProps) => <i className={`bi bi-upc-scan ${className || ''}`}></i>;

// Icons for AI Features
export const StarsIcon = ({ className }: IconProps) => <i className={`bi bi-stars ${className || ''}`}></i>;
export const RobotIcon = ({ className }: IconProps) => <i className={`bi bi-robot ${className || ''}`}></i>;
export const LightningIcon = ({ className }: IconProps) => <i className={`bi bi-lightning-charge-fill ${className || ''}`}></i>;
export const BookIcon = ({ className }: IconProps) => <i className={`bi bi-book-half ${className || ''}`}></i>;

// Icons for Packet Generator
export const StackIcon = ({ className }: IconProps) => <i className={`bi bi-collection-fill ${className || ''}`}></i>;

// Icons for Export & Formats
export const WordIcon = ({ className }: IconProps) => <i className={`bi bi-file-earmark-word-fill ${className || ''}`}></i>;
export const FileCodeIcon = ({ className }: IconProps) => <i className={`bi bi-file-earmark-code-fill ${className || ''}`}></i>;
export const FilePdfIcon = ({ className }: IconProps) => <i className={`bi bi-file-earmark-pdf-fill ${className || ''}`}></i>;
export const ServerIcon = ({ className }: IconProps) => <i className={`bi bi-hdd-network-fill ${className || ''}`}></i>;
export const FileSpreadsheetIcon = ({ className }: IconProps) => <i className={`bi bi-file-earmark-spreadsheet-fill ${className || ''}`}></i>;
export const FileTextIcon = ({ className }: IconProps) => <i className={`bi bi-file-earmark-text-fill ${className || ''}`}></i>;

// Icons for Audit & Validation
export const ShieldCheckIcon = ({ className }: IconProps) => <i className={`bi bi-shield-check ${className || ''}`}></i>;
export const ExclamationTriangleIcon = ({ className }: IconProps) => <i className={`bi bi-exclamation-triangle-fill ${className || ''}`}></i>;
export const EyeIcon = ({ className }: IconProps) => <i className={`bi bi-eye-fill ${className || ''}`}></i>;
export const SparklesIcon = ({ className }: IconProps) => <i className={`bi bi-stars ${className || ''}`}></i>;

// Icons for Storage Settings
export const HddIcon = ({ className }: IconProps) => <i className={`bi bi-hdd-fill ${className || ''}`}></i>;

// Icons for Visual Presets & Templates
export const PaletteIcon = ({ className }: IconProps) => <i className={`bi bi-palette-fill ${className || ''}`}></i>;
export const MortarboardIcon = ({ className }: IconProps) => <i className={`bi bi-mortarboard-fill ${className || ''}`}></i>;
export const MoonStarsIcon = ({ className }: IconProps) => <i className={`bi bi-moon-stars-fill ${className || ''}`}></i>;
export const GlobeIcon = ({ className }: IconProps) => <i className={`bi bi-globe-americas ${className || ''}`}></i>;
export const TreeIcon = ({ className }: IconProps) => <i className={`bi bi-tree-fill ${className || ''}`}></i>;
export const LayoutTemplateIcon = ({ className }: IconProps) => <i className={`bi bi-layout-text-window-reverse ${className || ''}`}></i>;
export const CheckCircleIcon = CheckIcon;
export const ArrowLeftIcon = ChevronLeftIcon;
export const ArrowUpIcon = ({ className }: IconProps) => <i className={`bi bi-arrow-up ${className || ''}`}></i>;
export const ArrowDownIcon = ({ className }: IconProps) => <i className={`bi bi-arrow-down ${className || ''}`}></i>;

// Icons for Feedback & Telemetry UI
export const ChatDotsIcon = ({ className }: IconProps) => <i className={`bi bi-chat-square-text-fill ${className || ''}`}></i>;
export const BugIcon = ({ className }: IconProps) => <i className={`bi bi-bug-fill ${className || ''}`}></i>;
export const LightbulbIcon = ({ className }: IconProps) => <i className={`bi bi-lightbulb-fill ${className || ''}`}></i>;
export const SendIcon = ({ className }: IconProps) => <i className={`bi bi-send-fill ${className || ''}`}></i>;
export const EnvelopeIcon = ({ className }: IconProps) => <i className={`bi bi-envelope-fill ${className || ''}`}></i>;

