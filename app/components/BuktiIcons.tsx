import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  Copy,
  EyeOff,
  FileText,
  GitBranch,
  LockKeyhole,
  Mail,
  MessageSquareText,
  Moon,
  Printer,
  ShieldCheck,
  Sun,
  UploadCloud,
  X,
} from 'lucide-react';

interface IconProps {
  size?: number;
}

const iconProps = (size: number) => ({
  size,
  strokeWidth: 1.75,
  'aria-hidden': true as const,
  style: { flexShrink: 0 },
});

export function IconUpload({ size = 20 }: IconProps) {
  return <UploadCloud {...iconProps(size)} />;
}

export function IconShieldSeal({ size = 20 }: IconProps) {
  return <ShieldCheck {...iconProps(size)} />;
}

export function IconAgentTrace({ size = 20 }: IconProps) {
  return <GitBranch {...iconProps(size)} />;
}

export function IconTimeline({ size = 20 }: IconProps) {
  return <Clock {...iconProps(size)} />;
}

export function IconLawBook({ size = 20 }: IconProps) {
  return <BookOpen {...iconProps(size)} />;
}

export function IconHitlGate({ size = 20 }: IconProps) {
  return <LockKeyhole {...iconProps(size)} />;
}

export function IconRedact({ size = 20 }: IconProps) {
  return <EyeOff {...iconProps(size)} />;
}

export function IconCopilot({ size = 20 }: IconProps) {
  return <MessageSquareText {...iconProps(size)} />;
}

export function IconSun({ size = 18 }: IconProps) {
  return <Sun {...iconProps(size)} />;
}

export function IconMoon({ size = 18 }: IconProps) {
  return <Moon {...iconProps(size)} />;
}

export function IconPrint({ size = 18 }: IconProps) {
  return <Printer {...iconProps(size)} />;
}

export function IconMail({ size = 18 }: IconProps) {
  return <Mail {...iconProps(size)} />;
}

export function IconClose({ size = 18 }: IconProps) {
  return <X {...iconProps(size)} />;
}

export function IconCheck({ size = 18 }: IconProps) {
  return <Check {...iconProps(size)} />;
}

export function IconAlert({ size = 18 }: IconProps) {
  return <AlertTriangle {...iconProps(size)} />;
}

export function IconArrowRight({ size = 18 }: IconProps) {
  return <ArrowRight {...iconProps(size)} />;
}

export function IconArrowLeft({ size = 18 }: IconProps) {
  return <ArrowLeft {...iconProps(size)} />;
}

export function IconChevronDown({ size = 18 }: IconProps) {
  return <ChevronDown {...iconProps(size)} />;
}

export function IconFileText({ size = 18 }: IconProps) {
  return <FileText {...iconProps(size)} />;
}

export function IconCopy({ size = 18 }: IconProps) {
  return <Copy {...iconProps(size)} />;
}
