import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FileImage,
  FileText,
  FolderOpen,
  GitBranch,
  HelpCircle,
  Home,
  Loader2,
  LockKeyhole,
  Mail,
  MessageSquareText,
  MessageSquareWarning,
  Moon,
  PhoneCall,
  Printer,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';

interface IconProps {
  size?: number;
  className?: string;
}

const iconProps = (size: number, className?: string) => ({
  size,
  strokeWidth: 1.85,
  className,
  'aria-hidden': true as const,
  style: { flexShrink: 0 },
});

export function IconHome({ size = 20, className }: IconProps) {
  return <Home {...iconProps(size, className)} />;
}

export function IconFolder({ size = 20, className }: IconProps) {
  return <FolderOpen {...iconProps(size, className)} />;
}

export function IconHelp({ size = 20, className }: IconProps) {
  return <HelpCircle {...iconProps(size, className)} />;
}

export function IconUpload({ size = 20, className }: IconProps) {
  return <UploadCloud {...iconProps(size, className)} />;
}

export function IconShieldSeal({ size = 20, className }: IconProps) {
  return <ShieldCheck {...iconProps(size, className)} />;
}

export function IconAgentTrace({ size = 20, className }: IconProps) {
  return <GitBranch {...iconProps(size, className)} />;
}

export function IconTimeline({ size = 20, className }: IconProps) {
  return <Clock {...iconProps(size, className)} />;
}

export function IconLawBook({ size = 20, className }: IconProps) {
  return <BookOpen {...iconProps(size, className)} />;
}

export function IconHitlGate({ size = 20, className }: IconProps) {
  return <LockKeyhole {...iconProps(size, className)} />;
}

export function IconRedact({ size = 20, className }: IconProps) {
  return <EyeOff {...iconProps(size, className)} />;
}

export function IconEye({ size = 18, className }: IconProps) {
  return <Eye {...iconProps(size, className)} />;
}

export function IconCopilot({ size = 20, className }: IconProps) {
  return <MessageSquareText {...iconProps(size, className)} />;
}

export function IconSun({ size = 18, className }: IconProps) {
  return <Sun {...iconProps(size, className)} />;
}

export function IconMoon({ size = 18, className }: IconProps) {
  return <Moon {...iconProps(size, className)} />;
}

export function IconPrint({ size = 18, className }: IconProps) {
  return <Printer {...iconProps(size, className)} />;
}

export function IconMail({ size = 18, className }: IconProps) {
  return <Mail {...iconProps(size, className)} />;
}

export function IconClose({ size = 18, className }: IconProps) {
  return <X {...iconProps(size, className)} />;
}

export function IconCheck({ size = 18, className }: IconProps) {
  return <Check {...iconProps(size, className)} />;
}

export function IconCheckCircle({ size = 18, className }: IconProps) {
  return <CheckCircle2 {...iconProps(size, className)} />;
}

export function IconAlert({ size = 18, className }: IconProps) {
  return <AlertTriangle {...iconProps(size, className)} />;
}

export function IconArrowRight({ size = 18, className }: IconProps) {
  return <ArrowRight {...iconProps(size, className)} />;
}

export function IconArrowLeft({ size = 18, className }: IconProps) {
  return <ArrowLeft {...iconProps(size, className)} />;
}

export function IconChevronDown({ size = 18, className }: IconProps) {
  return <ChevronDown {...iconProps(size, className)} />;
}

export function IconFileText({ size = 18, className }: IconProps) {
  return <FileText {...iconProps(size, className)} />;
}

export function IconFileImage({ size = 18, className }: IconProps) {
  return <FileImage {...iconProps(size, className)} />;
}

export function IconCopy({ size = 16, className }: IconProps) {
  return <Copy {...iconProps(size, className)} />;
}

export function IconSearch({ size = 18, className }: IconProps) {
  return <Search {...iconProps(size, className)} />;
}

export function IconSparkles({ size = 18, className }: IconProps) {
  return <Sparkles {...iconProps(size, className)} />;
}

export function IconEdit({ size = 16, className }: IconProps) {
  return <Edit3 {...iconProps(size, className)} />;
}

export function IconUsers({ size = 18, className }: IconProps) {
  return <Users {...iconProps(size, className)} />;
}

export function IconThreatMsg({ size = 18, className }: IconProps) {
  return <MessageSquareWarning {...iconProps(size, className)} />;
}

export function IconLoader({ size = 18, className }: IconProps) {
  return <Loader2 {...iconProps(size, className)} />;
}

export function IconPhoneCall({ size = 18, className }: IconProps) {
  return <PhoneCall {...iconProps(size, className)} />;
}

export function IconTrash({ size = 16, className }: IconProps) {
  return <Trash2 {...iconProps(size, className)} />;
}
