"use client";

import {
  ApartmentOutlined,
  AuditOutlined,
  BankOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DashboardOutlined,
  EnvironmentOutlined,
  EyeOutlined,
  FileTextOutlined,
  ProfileOutlined,
  SafetyOutlined,
  SettingOutlined,
  SwapOutlined,
  TeamOutlined,
  TrophyOutlined,
  UnorderedListOutlined,
  UploadOutlined,
  UserOutlined,
} from "@ant-design/icons";
import type { NavIconName } from "./nav-config";

const icons: Record<NavIconName, typeof DashboardOutlined> = {
  LayoutDashboard: DashboardOutlined,
  Trophy: TrophyOutlined,
  CalendarDays: CalendarOutlined,
  Users: TeamOutlined,
  School: BankOutlined,
  Gavel: AuditOutlined,
  MapPin: EnvironmentOutlined,
  ClipboardList: FileTextOutlined,
  Shield: SafetyOutlined,
  ScrollText: ProfileOutlined,
  Settings: SettingOutlined,
  Building2: ApartmentOutlined,
  Clock: ClockCircleOutlined,
  ListChecks: UnorderedListOutlined,
  UserCircle: UserOutlined,
  Eye: EyeOutlined,
  Shuffle: SwapOutlined,
  CheckCircle2: CheckCircleOutlined,
  Upload: UploadOutlined,
};

export function NavIcon({ name }: { name: NavIconName }) {
  const Icon = icons[name];
  return <Icon />;
}
